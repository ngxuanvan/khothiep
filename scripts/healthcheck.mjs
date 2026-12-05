// Liveness only. No DB/provider requests and no secrets in output.
const expected = { status: "ok" };
let healthy = false;
for (let attempt = 0; attempt < 20; attempt++) {
  try {
    const response = await fetch("http://127.0.0.1:3100/api/health", {
      signal: AbortSignal.timeout(2000), redirect: "error", cache: "no-store",
    });
    const body = await response.json();
    if (response.status === 200 && body.status === expected.status) { healthy = true; break; }
  } catch { /* Startup can take a few seconds; report no request/response data. */ }
  if (attempt < 19) await new Promise(resolve => setTimeout(resolve, 1000));
}
console.log(JSON.stringify({ alive: healthy }));
process.exitCode = healthy ? 0 : 1;
