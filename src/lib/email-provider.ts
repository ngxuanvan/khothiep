import { reportOperationalFailure } from "./operational-events.ts";

interface OtpEmail {
  to: string;
  code: string;
  expiresInMinutes: number;
}

type EmailProvider = "resend" | "mailpit";

const LOCAL_MAILPIT_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

export class EmailDeliveryError extends Error {
  constructor(message = "Không thể gửi email xác minh lúc này.") {
    super(message);
    this.name = "EmailDeliveryError";
  }
}

function configuredProvider(): EmailProvider | undefined {
  if (process.env.EMAIL_PROVIDER === "resend") return "resend";
  if (process.env.EMAIL_PROVIDER === "mailpit") return "mailpit";
  return undefined;
}

export function getLocalMailpitUrl() {
  if (process.env.NODE_ENV === "production") return undefined;

  try {
    const url = new URL(process.env.MAILPIT_URL || "http://127.0.0.1:8025");
    if (
      url.protocol !== "http:" ||
      !LOCAL_MAILPIT_HOSTS.has(url.hostname) ||
      url.username ||
      url.password ||
      (url.pathname !== "/" && url.pathname !== "") ||
      url.search ||
      url.hash
    ) {
      return undefined;
    }
    return url;
  } catch {
    return undefined;
  }
}

export function isEmailDeliveryConfigured() {
  const provider = configuredProvider();
  if (provider === "resend") {
    const configured = Boolean(
      process.env.RESEND_API_KEY &&
        process.env.EMAIL_FROM,
    );
    return configured && (process.env.NODE_ENV !== "production" || Boolean(
      process.env.RESEND_DOMAIN_VERIFIED === "true" &&
      /^[a-f0-9-]{36}$/i.test(process.env.RESEND_DOMAIN_ID ?? "") && senderDomain(),
    ));
  }
  if (provider === "mailpit") return Boolean(getLocalMailpitUrl());
  return false;
}

function senderDomain() {
  const from = process.env.EMAIL_FROM ?? "";
  if (/[\r\n]/.test(from)) return undefined;
  const domain = /(?:^|<)[^\s<>@]+@([a-z0-9.-]+)>?$/i.exec(from.trim())?.[1]?.toLowerCase();
  if (!domain || domain === "resend.dev" || /\.(example|invalid|test|local)$/.test(domain)) return undefined;
  return domain;
}

async function assertVerifiedProductionDomain() {
  if (process.env.NODE_ENV !== "production") return;
  if (!isEmailDeliveryConfigured()) throw new EmailDeliveryError();
  const response = await fetch(`https://api.resend.com/domains/${process.env.RESEND_DOMAIN_ID}`, {
    headers: { Authorization: `Bearer ${process.env.RESEND_DOMAIN_VERIFY_API_KEY || process.env.RESEND_API_KEY}` },
    cache: "no-store", signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new EmailDeliveryError();
  const domain = await response.json();
  if (domain.status !== "verified" || domain.name?.toLowerCase() !== senderDomain() || domain.capabilities?.sending !== "enabled") {
    throw new EmailDeliveryError();
  }
}

function otpEmailContent(code: string, expiresInMinutes: number) {
  return {
    subject: "Mã xác minh KhoThiệp",
    text: `Mã xác minh KhoThiệp của bạn là ${code}. Mã có hiệu lực trong ${expiresInMinutes} phút. Nếu bạn không yêu cầu mã này, hãy bỏ qua email.`,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#241f22"><h1 style="font-size:22px">Mã xác minh KhoThiệp</h1><p>Dùng mã sau để tiếp tục:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px">${code}</p><p>Mã có hiệu lực trong ${expiresInMinutes} phút và chỉ dùng được một lần.</p><p>Nếu bạn không yêu cầu mã này, hãy bỏ qua email.</p></div>`,
  };
}

async function sendWithResend({ to, code, expiresInMinutes }: OtpEmail) {
  await assertVerifiedProductionDomain();
  const content = otpEmailContent(code, expiresInMinutes);

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [to],
      subject: content.subject,
      text: content.text,
      html: content.html,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) throw new EmailDeliveryError();
}

async function sendWithLocalMailpit({ to, code, expiresInMinutes }: OtpEmail) {
  const baseUrl = getLocalMailpitUrl();
  if (!baseUrl) throw new EmailDeliveryError();
  const content = otpEmailContent(code, expiresInMinutes);

  const response = await fetch(new URL("/api/v1/send", baseUrl), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      From: { Email: "no-reply@khothiep.local", Name: "KhoThiệp" },
      To: [{ Email: to }],
      Subject: content.subject,
      Text: content.text,
      HTML: content.html,
      Tags: ["khothiep", "otp", "local-only"],
    }),
    signal: AbortSignal.timeout(5_000),
  });

  if (!response.ok) throw new EmailDeliveryError();
}

export async function sendOtpEmail(input: OtpEmail) {
  try {
    if (!isEmailDeliveryConfigured() || !/^\d{6}$/.test(input.code) || input.expiresInMinutes !== 5) throw new EmailDeliveryError();
    const provider = configuredProvider();
    if (provider === "resend") return await sendWithResend(input);
    if (provider === "mailpit") return await sendWithLocalMailpit(input);
    throw new EmailDeliveryError();
  } catch {
    reportOperationalFailure("email_delivery_failed");
    throw new EmailDeliveryError();
  }
}
