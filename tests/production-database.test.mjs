import assert from "node:assert/strict";
import test from "node:test";
import net from "node:net";
import tls from "node:tls";
import { once } from "node:events";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { validateProductionDatabaseUrl, directDatabaseUrl, assertMigrationDatabaseIdentity, guardProductionDatabaseClient } from "../src/lib/production-database-policy.ts";
import { runProductionMigration } from "../scripts/production-migration-core.mjs";

const runtime = "postgresql://khothiep_app:synthetic-test-only@db.example.net:5432/khothiep_prod?schema=public&sslmode=require&sslaccept=strict&connection_limit=1&connect_timeout=1";
const migration = runtime.replace("khothiep_app:", "khothiep_migrate:");
const env = { NODE_ENV: "production", DATABASE_URL: runtime, DIRECT_DATABASE_URL: migration };
const identity = { database: "khothiep_prod", role: "khothiep_migrate", sessionRole: "khothiep_migrate", databaseOwner: "khothiep_migrate", superuser: false, createDatabase: false, createRole: false, replication: false, bypassRls: false, recovery: false, readOnly: false, tls: true, serverAddress: "192.0.2.10", serverPort: 5432 };

test("production requires Prisma-native TLS with explicit certificate verification", () => {
  assert.doesNotThrow(() => validateProductionDatabaseUrl(runtime, "runtime", env));
  for (const mode of ["disable", "prefer", "verify-ca", "verify-full", "unsupported", ""]) {
    assert.throws(() => validateProductionDatabaseUrl(runtime.replace("sslmode=require", `sslmode=${mode}`), "runtime", env));
  }
  for (const url of [runtime.replace("&sslaccept=strict", ""), runtime.replace("sslaccept=strict", "sslaccept=accept_invalid_certs"), runtime + "&sslmode=prefer", runtime + "&sslrootcert=ignored.crt"]) {
    assert.throws(() => validateProductionDatabaseUrl(url, "runtime", env));
  }
});

test("runtime and migration reject Tradon/development, wrong roles, overrides and loopback", () => {
  for (const [url, purpose] of [[runtime, "runtime"], [migration, "migration"]]) {
    assert.doesNotThrow(() => validateProductionDatabaseUrl(url, purpose, env));
    for (const db of ["tradon", "khothiep_dev", "khothiep_ci", "tradon_restore_test"]) {
      assert.throws(() => validateProductionDatabaseUrl(url.replace("khothiep_prod", db), purpose, env));
    }
    for (const role of ["tradon_app", "postgres", purpose === "runtime" ? "khothiep_migrate" : "khothiep_app"]) {
      const wrong = new URL(url); wrong.username = role;
      assert.throws(() => validateProductionDatabaseUrl(wrong.toString(), purpose, env));
    }
    for (const suffix of ["&host=127.0.0.1", "&user=tradon_app", "&options=-crole%3Dpostgres", "#fragment", "&schema=other"]) {
      assert.throws(() => validateProductionDatabaseUrl(url + suffix, purpose, env));
    }
    for (const host of ["127.0.0.1", "127.1", "2130706433", "localhost.", "[::1]", "[::ffff:127.0.0.1]"]) {
      assert.throws(() => validateProductionDatabaseUrl(url.replace("db.example.net", host), purpose, env));
    }
  }
  assert.throws(() => validateProductionDatabaseUrl(runtime, "runtime", { ...env, DEPLOYMENT_MODE: "self-hosted" }));
  assert.throws(() => directDatabaseUrl({ DIRECT_DATABASE_URL: migration, DIRECT_URL: runtime }));
  assert.equal(directDatabaseUrl({ DIRECT_URL: migration }), migration);
});

test("runtime policy refuses before Prisma construction, including raw SQL and connect", () => {
  let constructed = 0;
  const client = guardProductionDatabaseClient(() => { constructed++; return {}; }, () => ({ ...env, DATABASE_URL: runtime.replace("khothiep_prod", "tradon") }));
  for (const property of ["user", "$connect", "$queryRaw", "$transaction"]) assert.throws(() => client[property]);
  assert.equal(constructed, 0);
});

test("approval cannot bypass identity/owner/privilege/TLS/primary checks", async () => {
  const approved = { ...env, PRODUCTION_MIGRATION_APPROVED: "true" };
  const patches = [{ database: "tradon" }, { role: "tradon_app" }, { sessionRole: "postgres" }, { databaseOwner: "postgres" }, { tls: false },
    ...["superuser", "createDatabase", "createRole", "replication", "bypassRls", "recovery", "readOnly"].map(key => ({ [key]: true }))];
  let applied = 0;
  assert.doesNotThrow(() => assertMigrationDatabaseIdentity(identity));
  for (const patch of patches) {
    const result = await runProductionMigration({ mode: "--apply", env: approved, readIdentity: async () => ({ ...identity, ...patch }), apply: async () => { applied++; return true; } });
    assert.equal(result.error, "DATABASE_IDENTITY"); assert.equal(result.applied, false);
  }
  const unavailable = await runProductionMigration({ mode: "--apply", env: approved, readIdentity: async () => { throw Error("sensitive-connection-details"); }, apply: async () => { applied++; } });
  assert.equal(unavailable.error, "DATABASE_IDENTITY"); assert.ok(!JSON.stringify(unavailable).includes("sensitive"));
  assert.equal(applied, 0);
});

test("offline check is explicitly not connectivity/identity PASS; only valid identity can invoke mock migration", async () => {
  let reads = 0, writes = 0;
  const deps = { readIdentity: async () => { reads++; return identity; }, apply: async () => { writes++; return true; } };
  const approved = { ...env, PRODUCTION_MIGRATION_APPROVED: "true" };
  const offline = await runProductionMigration({ mode: "--check", env: approved, ...deps });
  assert.equal(offline.checkMode, "offline-policy"); assert.equal(offline.databaseConnectivityVerified, false); assert.equal(offline.identityVerified, false);
  assert.equal(reads, 0); assert.equal(writes, 0);
  assert.equal((await runProductionMigration({ mode: "--apply", env, ...deps })).error, "APPROVAL_REQUIRED");
  assert.equal(reads, 0);
  assert.equal((await runProductionMigration({ mode: "--apply", env: { ...approved, DIRECT_DATABASE_URL: migration.replace("khothiep_prod", "tradon") }, ...deps })).error, "DATABASE_POLICY");
  assert.equal(reads, 0);
  assert.equal((await runProductionMigration({ mode: "--apply", env: approved, ...deps })).applied, true);
  assert.equal(reads, 1); assert.equal(writes, 1);
  const cli = spawnSync(process.execPath, ["scripts/production-migrate.mjs", "--check"], { env: { ...process.env, ...env, DIRECT_URL: "", DEPLOYMENT_MODE: "managed" }, encoding: "utf8" });
  assert.equal(cli.status, 0); assert.equal(JSON.parse(cli.stdout).databaseConnectivityVerified, false);
  assert.ok(!`${cli.stdout}${cli.stderr}`.includes("synthetic-test-only"));
});

// These sockets implement only PostgreSQL's TLS preamble/startup, never SQL,
// authentication or a real database. Credentials are synthetic and stay local.
async function nativeDriverProbe({ secureContext, caFile } = {}) {
  let tlsRequested = false, plaintextStartup = false, encryptedStartup = false;
  const sockets = new Set();
  const server = net.createServer(socket => {
    sockets.add(socket); socket.on("error", () => {}); socket.on("close", () => sockets.delete(socket));
    let buffer = Buffer.alloc(0), rejected = false;
    const onData = chunk => {
      buffer = Buffer.concat([buffer, chunk]);
      if (!rejected && buffer.length >= 8 && buffer.readInt32BE(0) === 8 && buffer.readInt32BE(4) === 80877103) {
        tlsRequested = true; buffer = buffer.subarray(8);
        if (secureContext) {
          socket.removeListener("data", onData); socket.write("S");
          const secure = new tls.TLSSocket(socket, { isServer: true, secureContext });
          sockets.add(secure); secure.on("error", () => {}); secure.on("close", () => sockets.delete(secure));
          secure.on("data", bytes => { encryptedStartup = bytes.length >= 8 && bytes.readInt32BE(4) === 196608; secure.destroy(); });
          return;
        }
        rejected = true; socket.write("N");
      }
      if (rejected && buffer.length >= 8) { plaintextStartup = buffer.readInt32BE(4) === 196608; socket.destroy(); }
    };
    socket.on("data", onData);
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  // The production URI is policy-checked; only this test transports its TLS
  // parameters to a disposable loopback fake at an ephemeral port.
  const url = validateProductionDatabaseUrl(runtime, "runtime", env);
  url.hostname = "127.0.0.1"; url.port = String(server.address().port);
  if (caFile) url.searchParams.set("sslcert", caFile);
  const client = new PrismaClient({ log: [], datasources: { db: { url: url.toString() } } });
  let error;
  try { await client.$connect(); } catch (failure) { error = failure; }
  finally { await client.$disconnect(); for (const socket of sockets) socket.destroy(); await new Promise(resolve => server.close(resolve)); }
  return { tlsRequested, plaintextStartup, encryptedStartup, error };
}

test("native Prisma engine cannot downgrade to plaintext when PostgreSQL refuses TLS", { timeout: 10000 }, async () => {
  const result = await nativeDriverProbe();
  assert.equal(result.tlsRequested, true); assert.equal(result.plaintextStartup, false); assert.ok(result.error);
});

test("native Prisma engine rejects an untrusted certificate; trusted CA positive control reaches TLS startup", { timeout: 20000 }, async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "khothiep-tls-test-"));
  try {
    const key = path.join(directory, "key.pem"), cert = path.join(directory, "cert.pem"), ca = path.join(directory, "ca.pem");
    const run = args => assert.equal(spawnSync("openssl", args, { stdio: "ignore" }).status, 0, "OpenSSL must generate ephemeral test certificates");
    run(["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", path.join(directory, "ca-key.pem"), "-out", ca, "-days", "1", "-subj", "/CN=KhoThiepEphemeralTestCA", "-addext", "basicConstraints=critical,CA:TRUE", "-addext", "keyUsage=critical,keyCertSign,cRLSign"]);
    run(["req", "-new", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", path.join(directory, "request.csr"), "-subj", "/CN=localhost"]);
    await writeFile(path.join(directory, "extensions.cnf"), "basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost,IP:127.0.0.1\n");
    run(["x509", "-req", "-in", path.join(directory, "request.csr"), "-CA", ca, "-CAkey", path.join(directory, "ca-key.pem"), "-CAcreateserial", "-out", cert, "-days", "1", "-sha256", "-extfile", path.join(directory, "extensions.cnf")]);
    const secureContext = tls.createSecureContext({ key: await readFile(key), cert: await readFile(cert) });
    const rejected = await nativeDriverProbe({ secureContext });
    assert.equal(rejected.tlsRequested, true); assert.equal(rejected.encryptedStartup, false); assert.equal(rejected.plaintextStartup, false);
    assert.equal(rejected.error?.errorCode, "P1011");
    const trusted = await nativeDriverProbe({ secureContext, caFile: ca });
    assert.equal(trusted.encryptedStartup, true, String(trusted.error?.message).split("\n").at(-1)); assert.equal(trusted.plaintextStartup, false);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
