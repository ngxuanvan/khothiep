export function productionOrigin(env: NodeJS.ProcessEnv = process.env): string {
  try {
    const url = new URL(env.AUTH_URL ?? "");
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || /\.(example|invalid|test|local)$/.test(url.hostname)) throw new Error();
    return url.origin;
  } catch {
    throw new Error("PRODUCTION_ORIGIN_NOT_CONFIGURED");
  }
}

export function safeAuthRedirect(url: string, baseUrl: string, canonicalBaseUrl = baseUrl) {
  try {
    const canonical = new URL(canonicalBaseUrl), detected = new URL(baseUrl), target = new URL(url, canonical);
    if (!["http:", "https:"].includes(canonical.protocol) || target.username || target.password ||
        ![canonical.origin, detected.origin].includes(target.origin)) return canonical.origin;
    return new URL(`${target.pathname}${target.search}${target.hash}`, canonical).toString();
  } catch { return canonicalBaseUrl; }
}

export function productionConfigurationIssues(env: NodeJS.ProcessEnv = process.env) {
  const issues: string[] = [];
  try { productionOrigin(env); } catch { issues.push("AUTH_URL_HTTPS"); }
  if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32 || /replace|not-for-runtime/i.test(env.AUTH_SECRET)) issues.push("AUTH_SECRET");
  if (!env.AUTH_OTP_SECRET || env.AUTH_OTP_SECRET.length < 32 || env.AUTH_OTP_SECRET === env.AUTH_SECRET) issues.push("AUTH_OTP_SECRET");
  if (!env.AUTH_GOOGLE_ID || !env.AUTH_GOOGLE_SECRET) issues.push("GOOGLE_OAUTH");
  try {
    const url = new URL(env.DATABASE_URL ?? "");
    if (!["postgresql:", "postgres:"].includes(url.protocol) || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
        !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") ?? "")) throw new Error();
  } catch { issues.push("DATABASE_URL_TLS"); }
  if (env.MEDIA_STORAGE !== "r2" || !/^[a-f0-9]{32}$/.test(env.R2_ACCOUNT_ID ?? "") ||
      !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(env.R2_BUCKET ?? "") || !env.R2_ACCESS_KEY_ID?.trim() || !env.R2_SECRET_ACCESS_KEY?.trim()) issues.push("PRIVATE_R2");
  if (env.EMAIL_PROVIDER !== "resend" || !env.RESEND_API_KEY || !env.EMAIL_FROM || !env.RESEND_DOMAIN_ID || env.RESEND_DOMAIN_VERIFIED !== "true") issues.push("VERIFIED_RESEND");
  if (env.TRUSTED_PROXY !== "vercel" && env.TRUSTED_PROXY !== "cloudflare") issues.push("TRUSTED_PROXY");
  return issues;
}
