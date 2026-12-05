import { isIP } from "node:net";
import { hasNginxProxyToken } from "./proxy-policy.ts";
import { ApiRequestError } from "./request-security.ts";

export function normalizeClientAddress(value: string | null): string | undefined {
  const ip = value?.trim();
  if (!ip || ip.includes("%") || !isIP(ip)) return undefined;
  if (isIP(ip) === 4) return ip;
  const canonical = new URL(`http://[${ip}]/`).hostname.slice(1, -1);
  // Collapse both dotted and hex IPv4-mapped IPv6 to the same IPv4 bucket.
  const mapped = /^::ffff:([a-f0-9]{1,4}):([a-f0-9]{1,4})$/.exec(canonical);
  if (mapped) {
    const hi = parseInt(mapped[1], 16), lo = parseInt(mapped[2], 16);
    return [hi >> 8, hi & 255, lo >> 8, lo & 255].join(".");
  }
  return canonical;
}

export function getClientAddress(request: Request) {
  if (process.env.NODE_ENV === "production") {
    if (process.env.TRUSTED_PROXY === "nginx" || process.env.DEPLOYMENT_MODE === "self-hosted") {
      const address = normalizeClientAddress(request.headers.get("x-khothiep-client-ip"));
      if (!hasNginxProxyToken(request.headers, process.env) || !address) {
        // Fail before writing a rate-limit bucket, instead of grouping everyone
        // into "unknown" or trusting a client-supplied X-Forwarded-For chain.
        throw new ApiRequestError(403, "Yêu cầu không hợp lệ.");
      }
      return address;
    }
    // This flag is an operator trust boundary, not proof supplied by a header.
    // The origin must be inaccessible except through the configured proxy.
    const value = process.env.TRUSTED_PROXY === "vercel"
      ? request.headers.get("x-vercel-forwarded-for")
      : process.env.TRUSTED_PROXY === "cloudflare" ? request.headers.get("cf-connecting-ip") : null;
    return normalizeClientAddress(value ?? null) ?? "unknown";
  }
  const forwarded = request.headers.get("x-forwarded-for");
  const address = forwarded?.split(",", 1)[0]?.trim() || request.headers.get("x-real-ip");
  return normalizeClientAddress(address) ?? "unknown";
}
