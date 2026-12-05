import { timingSafeEqual } from "node:crypto";

export function nginxProxyConfigured(env: NodeJS.ProcessEnv) {
  const secret = env.NGINX_PROXY_SECRET;
  return env.DEPLOYMENT_MODE === "self-hosted" && env.TRUSTED_PROXY === "nginx" &&
    Boolean(secret && /^[A-Za-z0-9_-]{43,128}$/.test(secret) && !/replace|placeholder|example|set.proxy/i.test(secret) &&
      secret !== env.AUTH_SECRET && secret !== env.AUTH_OTP_SECRET);
}

export function hasNginxProxyToken(headers: Headers, env: NodeJS.ProcessEnv) {
  if (!nginxProxyConfigured(env)) return false;
  const provided = headers.get("x-khothiep-proxy-token") ?? "";
  const expected = env.NGINX_PROXY_SECRET!;
  // Fixed bounds before allocating buffers; duplicates/comma lists cannot match.
  return /^[A-Za-z0-9_-]{43,128}$/.test(provided) && provided.length === expected.length &&
    timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}
