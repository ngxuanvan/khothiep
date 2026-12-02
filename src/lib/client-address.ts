export function getClientAddress(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const address = forwarded?.split(",", 1)[0]?.trim() || request.headers.get("x-real-ip");
  return address || "unknown";
}
