import { isIP } from "node:net";

export function getClientAddress(request: Request) {
  if (process.env.NODE_ENV === "production") {
    // This flag is an operator trust boundary, not proof supplied by a header.
    // The origin must be inaccessible except through the configured proxy.
    const value = process.env.TRUSTED_PROXY === "vercel"
      ? request.headers.get("x-vercel-forwarded-for")
      : process.env.TRUSTED_PROXY === "cloudflare" ? request.headers.get("cf-connecting-ip") : null;
    const address = value?.trim();
    return address && isIP(address) ? address : "unknown";
  }
  const forwarded = request.headers.get("x-forwarded-for");
  const address = forwarded?.split(",", 1)[0]?.trim() || request.headers.get("x-real-ip");
  return address && isIP(address) ? address : "unknown";
}
