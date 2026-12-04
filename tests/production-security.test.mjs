import assert from "node:assert/strict";
import test from "node:test";
import { safeAuthRedirect, productionOrigin, productionConfigurationIssues } from "../src/lib/deployment-policy.ts";
import { assertSameOrigin } from "../src/lib/request-security.ts";
import { getClientAddress } from "../src/lib/client-address.ts";
import { securityHeaders } from "../src/lib/security-headers.ts";
import { sendOtpEmail, isEmailDeliveryConfigured } from "../src/lib/email-provider.ts";

test("auth redirect rejects protocol-relative, backslash, external and non-HTTP destinations", () => {
  const base = "http://127.0.0.1:3000";
  for (const input of ["//evil.invalid", "/\\evil.invalid", "https://evil.invalid/x", "javascript:alert(1)", "https://user:pass@evil.invalid/"]) assert.equal(safeAuthRedirect(input, base), base);
  assert.equal(safeAuthRedirect("/dashboard?tab=slide", base), base + "/dashboard?tab=slide");
  assert.equal(safeAuthRedirect("http://localhost:3000/dashboard", "http://localhost:3000", base), base + "/dashboard");
});

test("production origin and CSRF pin HTTPS canonical origin despite spoofed host and forwarded headers", () => {
  const saved = { ...process.env };
  try {
    process.env.NODE_ENV = "production"; process.env.AUTH_URL = "https://wedding-host.vn";
    const request = (origin, host) => new Request("http://internal:3000/api/projects", { headers: { origin, host, "x-forwarded-host": "evil.invalid", "x-forwarded-proto": "https" } });
    assert.doesNotThrow(() => assertSameOrigin(request("https://wedding-host.vn", "wedding-host.vn")));
    assert.throws(() => assertSameOrigin(request("https://evil.invalid", "evil.invalid")));
    delete process.env.AUTH_URL; assert.throws(() => assertSameOrigin(request("https://evil.invalid", "evil.invalid")));
    assert.throws(() => productionOrigin({ AUTH_URL: "http://wedding-host.vn" }));
    assert.throws(() => productionOrigin({ AUTH_URL: "https://wedding-host.vn/path" }));
    assert.throws(() => productionOrigin({ AUTH_URL: "https://user:secret@wedding-host.vn" }));
  } finally { for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]; Object.assign(process.env, saved); }
});

test("production ignores arbitrary X-Forwarded-For and only accepts an explicitly trusted proxy's single IP", () => {
  const saved = { ...process.env };
  try {
    process.env.NODE_ENV = "production"; delete process.env.TRUSTED_PROXY;
    const req = new Request("https://wedding-host.vn", { headers: { "x-forwarded-for": "1.2.3.4", "x-vercel-forwarded-for": "203.0.113.10", "cf-connecting-ip": "2001:db8::1" } });
    assert.equal(getClientAddress(req), "unknown"); process.env.TRUSTED_PROXY = "vercel"; assert.equal(getClientAddress(req), "203.0.113.10");
    process.env.TRUSTED_PROXY = "cloudflare"; assert.equal(getClientAddress(req), "2001:db8::1");
    assert.equal(getClientAddress(new Request("https://wedding-host.vn", { headers: { "cf-connecting-ip": "1.2.3.4, 5.6.7.8" } })), "unknown");
  } finally { for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]; Object.assign(process.env, saved); }
});

test("configuration readiness reports names only and never claims verified production readiness", () => {
  const issues = productionConfigurationIssues({ DATABASE_URL: "invalid-sensitive-url", AUTH_SECRET: "short-sensitive" });
  assert.ok(issues.includes("DATABASE_URL_TLS")); assert.ok(issues.includes("VERIFIED_RESEND"));
  assert.ok(!JSON.stringify(issues).includes("sensitive"));
  const headers = Object.fromEntries(securityHeaders(true).map(h => [h.key, h.value]));
  assert.equal(headers["X-Frame-Options"], "DENY"); assert.match(headers["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.ok(headers["Strict-Transport-Security"]); assert.ok(!securityHeaders(false).some(h => h.key === "Strict-Transport-Security"));
});

test("Resend production fails closed before sending OTP unless the exact sender domain is verified live", async () => {
  const saved = { ...process.env }, fetch = globalThis.fetch, warn = console.warn;
  const calls = [], logs = [], input = { to: "recipient@example.test", code: "123456", expiresInMinutes: 5 };
  let domain = { name: "mail.wedding-host.vn", status: "pending", capabilities: { sending: "enabled" } };
  try {
    console.warn = line => logs.push(line);
    process.env.NODE_ENV = "production"; process.env.EMAIL_PROVIDER = "resend"; process.env.RESEND_API_KEY = "synthetic-key"; process.env.EMAIL_FROM = "KhoThiệp <login@mail.wedding-host.vn>";
    delete process.env.RESEND_DOMAIN_VERIFIED; delete process.env.RESEND_DOMAIN_ID;
    globalThis.fetch = async (url, options) => { calls.push({ url, method: options?.method ?? "GET" }); return new Response(JSON.stringify(url.includes("/domains/") ? domain : { id: "synthetic-message" }), { status: 200 }); };
    assert.equal(isEmailDeliveryConfigured(), false); await assert.rejects(sendOtpEmail(input)); assert.equal(calls.length, 0);
    process.env.RESEND_DOMAIN_VERIFIED = "true"; process.env.RESEND_DOMAIN_ID = "00000000-0000-0000-0000-000000000000";
    await assert.rejects(sendOtpEmail(input)); assert.ok(calls.every(c => c.method === "GET"));
    domain = { ...domain, status: "verified", name: "other.wedding-host.vn" }; await assert.rejects(sendOtpEmail(input)); assert.ok(calls.every(c => c.method === "GET"));
    domain = { ...domain, name: "mail.wedding-host.vn" }; await sendOtpEmail(input); assert.equal(calls.filter(c => c.method === "POST").length, 1);
    process.env.EMAIL_PROVIDER = "mailpit"; assert.equal(isEmailDeliveryConfigured(), false); await assert.rejects(sendOtpEmail(input));
    assert.ok(logs.every(s => !s.includes(input.code) && !s.includes(input.to) && !s.includes("synthetic-key")));
  } finally {
    globalThis.fetch = fetch; console.warn = warn;
    for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key]; Object.assign(process.env, saved);
  }
});
