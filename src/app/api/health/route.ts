// Liveness only: no DB query, provider request, credentials or infrastructure
// details. Production readiness is a separate, offline operator check.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
