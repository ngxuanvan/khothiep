import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { validateProductionDatabaseUrl, directDatabaseUrl, assertMigrationDatabaseIdentity, guardProductionDatabaseClient } from "../src/lib/production-database-policy.ts";
import { productionConfigurationIssues } from "../src/lib/deployment-policy.ts";
import { getClientAddress, normalizeClientAddress } from "../src/lib/client-address.ts";
import { runProductionMigration } from "../scripts/production-migration-core.mjs";
import { GET } from "../src/app/api/health/route.ts";

const runtime = "postgresql://khothiep_app:synthetic-test-password@127.0.0.1:5432/khothiep_prod?schema=public&sslmode=require&sslaccept=strict&connection_limit=5";
const migration = runtime.replace("khothiep_app:", "khothiep_migrate:");
const proxySecret = "test-only-hop-token-" + "a".repeat(32);
const env = { NODE_ENV: "production", DEPLOYMENT_MODE: "self-hosted", DATABASE_URL: runtime, DIRECT_DATABASE_URL: migration, TRUSTED_PROXY: "nginx", NGINX_PROXY_SECRET: proxySecret };
const identity = { database: "khothiep_prod", role: "khothiep_migrate", sessionRole: "khothiep_migrate", databaseOwner: "khothiep_migrate", superuser: false, createDatabase: false, createRole: false, replication: false, bypassRls: false, recovery: false, readOnly: false, tls: true, serverAddress: "127.0.0.1", serverPort: 5432 };

test("self-hosted PostgreSQL requires explicit mode, canonical DB/role, TLS and bounded pool", () => {
  assert.equal(validateProductionDatabaseUrl(runtime, "runtime", env).hostname, "127.0.0.1");
  assert.doesNotThrow(() => validateProductionDatabaseUrl(migration, "migration", env));
  const bad = [
    runtime.replace("khothiep_prod", "tradon"), runtime.replace("khothiep_prod", "khothiep_dev"),
    runtime.replace("khothiep_prod", "khothiep_ci"), runtime.replace("khothiep_prod", "khothiep_restore_test"),
    runtime.replace("khothiep_app:", "tradon_app:"), runtime.replace("khothiep_app:", "postgres:"),
    runtime.replace("127.0.0.1", "localhost"), runtime.replace("127.0.0.1", "203.0.113.8"),
    runtime.replace("5432", "5433"), runtime.replace("sslmode=require", "sslmode=disable"),
    runtime.replace("sslmode=require", "sslmode=verify-ca"), runtime.replace("sslmode=require", "sslmode=verify-full"),
    runtime.replace("&sslaccept=strict", ""), runtime.replace("sslaccept=strict", "sslaccept=accept_invalid_certs"),
    runtime + "&sslrootcert=ignored-by-native-engine.crt",
    runtime.replace("&connection_limit=5", ""), runtime.replace("connection_limit=5", "connection_limit=11"),
    runtime.replace("connection_limit=5", "connection_limit=0"), runtime + "&host=other-host", runtime + "&user=tradon_app",
    runtime + "&options=-crole%3Dtradon_app", runtime + "&sslmode=disable", runtime + "#hidden", runtime + "&pgbouncer=true",
    runtime.replace("schema=public", "schema=other"), runtime.replace("synthetic-test-password", ""), runtime + "&sslaccept=accept_invalid_certs",
  ];
  for (const url of bad) assert.throws(() => validateProductionDatabaseUrl(url, "runtime", env));
  for (const mode of [undefined, "managed", "selfhosted", "unknown"]) assert.throws(() => validateProductionDatabaseUrl(runtime, "runtime", { ...env, DEPLOYMENT_MODE: mode }));
  assert.throws(() => validateProductionDatabaseUrl(runtime, "migration", env));
  assert.throws(() => validateProductionDatabaseUrl(migration, "runtime", env));
});

test("managed PostgreSQL keeps TLS protection and rejects loopback aliases", () => {
  const remote = runtime.replace("127.0.0.1", "db.example.net");
  assert.doesNotThrow(() => validateProductionDatabaseUrl(remote, "runtime", {}));
  for (const host of ["localhost", "LOCALHOST", "localhost.", "127.0.0.2", "127.1", "2130706433", "[::1]", "[::ffff:127.0.0.1]"]) {
    assert.throws(() => validateProductionDatabaseUrl(runtime.replace("127.0.0.1", host), "runtime", {}));
  }
  assert.throws(() => validateProductionDatabaseUrl(remote.replace("sslmode=require", "sslmode=prefer"), "runtime", {}));
});

test("runtime client refuses unsafe connections before constructing Prisma, even for $connect and raw SQL", () => {
  let constructed = 0;
  const bad = { ...env, DATABASE_URL: runtime.replace("khothiep_prod", "tradon") };
  const client = guardProductionDatabaseClient(() => { constructed++; return { user: {}, $connect() {}, $queryRaw() {}, $transaction() {} }; }, () => bad);
  for (const key of ["user", "$connect", "$queryRaw", "$transaction"]) assert.throws(() => client[key]);
  assert.equal(constructed, 0);
  const good = guardProductionDatabaseClient(() => { constructed++; return { ping() { return this; } }; }, () => env);
  assert.equal(constructed, 0); const instance = good.ping(); assert.equal(good.ping(), instance); assert.equal(constructed, 1);
});

test("direct URL aliases cannot disagree or silently select another target", () => {
  assert.equal(directDatabaseUrl({ DIRECT_URL: migration }), migration);
  assert.equal(directDatabaseUrl({ DIRECT_URL: migration, DIRECT_DATABASE_URL: migration }), migration);
  assert.throws(() => directDatabaseUrl({ DIRECT_URL: runtime, DIRECT_DATABASE_URL: migration }));
});

test("database identity must match the actual server, session role, owner and least privileges", () => {
  assert.doesNotThrow(() => assertMigrationDatabaseIdentity(identity, env));
  for (const field of ["superuser", "createDatabase", "createRole", "replication", "bypassRls", "recovery", "readOnly"]) {
    assert.throws(() => assertMigrationDatabaseIdentity({ ...identity, [field]: true }, env));
  }
  for (const patch of [{ database: "tradon" }, { role: "postgres" }, { sessionRole: "tradon_app" }, { databaseOwner: "tradon_app" }, { tls: false }, { serverAddress: "203.0.113.8" }, { serverPort: 5433 }]) {
    assert.throws(() => assertMigrationDatabaseIdentity({ ...identity, ...patch }, env));
  }
});

test("migration check is offline; approval, URI and live identity gate every apply", async () => {
  let reads = 0, writes = 0;
  const deps = { readIdentity: async () => { reads++; return identity; }, apply: async () => { writes++; return true; } };
  assert.equal((await runProductionMigration({ mode: "--check", env, ...deps })).applied, false);
  assert.equal(reads, 0); assert.equal(writes, 0);
  assert.equal((await runProductionMigration({ mode: "--apply", env, ...deps })).error, "APPROVAL_REQUIRED");
  assert.equal(reads, 0);
  const approved = { ...env, PRODUCTION_MIGRATION_APPROVED: "true" };
  assert.equal((await runProductionMigration({ mode: "--apply", env: { ...approved, DIRECT_DATABASE_URL: migration.replace("khothiep_prod", "tradon") }, ...deps })).error, "DATABASE_POLICY");
  assert.equal(reads, 0);
  assert.equal((await runProductionMigration({ mode: "--apply", env: approved, ...deps, readIdentity: async () => ({ ...identity, database: "tradon" }) })).error, "DATABASE_IDENTITY");
  assert.equal(writes, 0);
  assert.equal((await runProductionMigration({ mode: "--apply", env: approved, ...deps })).applied, true);
  assert.equal(reads, 1); assert.equal(writes, 1);
  const failed = await runProductionMigration({ mode: "--apply", env: approved, ...deps, readIdentity: async () => { throw new Error("sensitive connection details"); } });
  assert.ok(!JSON.stringify(failed).includes("sensitive")); assert.equal(writes, 1);
});

test("real migration CLI --check emits no credentials and never connects", () => {
  const result = spawnSync(process.execPath, ["scripts/production-migrate.mjs", "--check"], { env: { ...process.env, ...env }, encoding: "utf8" });
  assert.equal(result.status, 0); assert.equal(JSON.parse(result.stdout).applied, false);
  // Node may emit a module-type diagnostic; neither stream may expose a URL/password.
  assert.ok(!`${result.stdout}${result.stderr}`.includes("synthetic-test-password"));
  assert.ok(!`${result.stdout}${result.stderr}`.includes(migration));
});

test("production maintenance rejects a Tradon URL before connecting or pruning", () => {
  const result = spawnSync(process.execPath, ["scripts/infrastructure-maintenance.mjs", "--apply-metadata"], {
    env: { ...process.env, ...env, DATABASE_URL: runtime.replace("khothiep_prod", "tradon"), RETENTION_POLICY_APPROVED: "true" }, encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /PRODUCTION_DATABASE_POLICY_REJECTED/);
  assert.ok(!`${result.stdout}${result.stderr}`.includes("synthetic-test-password"));
});

function request(ip, extra = {}) {
  return new Request("https://app.example.net/api", { headers: { "x-khothiep-client-ip": ip, "x-khothiep-proxy-token": proxySecret, ...extra } });
}
test("trusted Nginx ignores spoofed Internet headers and isolates client buckets", () => {
  const saved = { ...process.env };
  try {
    Object.assign(process.env, env);
    for (const spoofed of ["198.51.100.8", "2001:db8::8", "1.2.3.4, 5.6.7.8"]) {
      assert.equal(getClientAddress(request("203.0.113.9", { "x-forwarded-for": spoofed, "x-real-ip": spoofed, "cf-connecting-ip": spoofed, "x-vercel-forwarded-for": spoofed })), "203.0.113.9");
    }
    assert.notEqual(getClientAddress(request("203.0.113.9")), getClientAddress(request("203.0.113.10")));
    for (const token of ["", "wrong", proxySecret + "," + proxySecret, "é".repeat(proxySecret.length)]) {
      assert.throws(() => getClientAddress(request("203.0.113.9", { "x-khothiep-proxy-token": token })), error => error.status === 403);
    }
    for (const ip of ["", "invalid", "1.2.3.4, 5.6.7.8", "203.0.113.9:1234", "fe80::1%eth0"]) {
      assert.throws(() => getClientAddress(request(ip)), error => error.status === 403);
    }
    delete process.env.NGINX_PROXY_SECRET; assert.throws(() => getClientAddress(request("203.0.113.9")));
    process.env.NGINX_PROXY_SECRET = proxySecret; process.env.DEPLOYMENT_MODE = "managed";
    assert.throws(() => getClientAddress(request("203.0.113.9")));
  } finally { for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k]; Object.assign(process.env, saved); }
});

test("equivalent IPv6 and mapped IPv4 cannot bypass a rate bucket by changing notation", () => {
  const buckets = new Map();
  for (const address of ["2001:0DB8:0000:0000:0000:0000:0000:0001", "2001:db8::1", "2001:0db8::0001"]) {
    const key = normalizeClientAddress(address); buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  assert.equal(buckets.size, 1); assert.equal(buckets.get("2001:db8::1"), 3);
  for (const ip of ["192.0.2.1", "::ffff:192.0.2.1", "::ffff:c000:201"]) assert.equal(normalizeClientAddress(ip), "192.0.2.1");
});

test("readiness accepts self-hosted infrastructure but retains R2, Resend and auth gates", () => {
  const good = { ...env, AUTH_URL: "https://app.example.net", AUTH_SECRET: "a".repeat(48), AUTH_OTP_SECRET: "b".repeat(48), AUTH_GOOGLE_ID: "synthetic-id", AUTH_GOOGLE_SECRET: "synthetic-secret", MEDIA_STORAGE: "r2", R2_ACCOUNT_ID: "0".repeat(32), R2_BUCKET: "synthetic-bucket", R2_ACCESS_KEY_ID: "synthetic-id", R2_SECRET_ACCESS_KEY: "synthetic-key", EMAIL_PROVIDER: "resend", RESEND_API_KEY: "synthetic-key", EMAIL_FROM: "app@example.net", RESEND_DOMAIN_ID: "synthetic-id", RESEND_DOMAIN_VERIFIED: "true" };
  assert.deepEqual(productionConfigurationIssues(good), []);
  assert.ok(productionConfigurationIssues({ ...good, NGINX_PROXY_SECRET: good.AUTH_SECRET }).includes("TRUSTED_PROXY"));
  assert.ok(productionConfigurationIssues({ ...good, MEDIA_STORAGE: "local" }).includes("PRIVATE_R2"));
  assert.ok(productionConfigurationIssues({ ...good, EMAIL_PROVIDER: "mailpit" }).includes("VERIFIED_RESEND"));
});

test("health endpoint is uncached liveness only, without infrastructure or identity details", async () => {
  const response = GET(); assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { status: "ok" });
});
