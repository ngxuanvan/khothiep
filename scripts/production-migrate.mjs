import { spawnSync } from "node:child_process";

// Never put a database password in argv or print Prisma's raw failure output.
function directConnectionConfigured() {
  try {
    const url = new URL(process.env.DIRECT_DATABASE_URL);
    return ["postgres:", "postgresql:"].includes(url.protocol) &&
      !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) &&
      ["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode")) &&
      url.searchParams.get("pgbouncer") !== "true";
  } catch { return false; }
}

if (process.argv[2] === "--check") {
  console.log(JSON.stringify({ directConnectionConfigured: directConnectionConfigured(), applied: false }));
  process.exitCode = directConnectionConfigured() ? 0 : 1;
} else if (process.argv[2] !== "--apply" || process.env.PRODUCTION_MIGRATION_APPROVED !== "true" || !directConnectionConfigured()) {
  console.error("Production migration refused. A direct TLS connection and explicit approval are required.");
  process.exitCode = 1;
} else {
  const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: process.env.DIRECT_DATABASE_URL }, encoding: "utf8", stdio: "pipe",
  });
  console.log(JSON.stringify({ applied: result.status === 0, rawOutputSuppressed: true }));
  process.exitCode = result.status === 0 ? 0 : 1;
}
