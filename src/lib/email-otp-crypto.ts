import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function otpSecret() {
  const secret = process.env.AUTH_OTP_SECRET;
  if (secret && secret.length >= 32) return secret;

  if (process.env.NODE_ENV !== "production") {
    const fallback = process.env.AUTH_SECRET;
    if (fallback && fallback.length >= 32) return fallback;
  }

  throw new Error("EMAIL_OTP_NOT_CONFIGURED");
}

export function createOtpCode() {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function secureHash(value: string) {
  return createHmac("sha256", otpSecret()).update(value).digest("hex");
}

export function hashOtp(challengeId: string, code: string) {
  return secureHash(`otp:${challengeId}:${code}`);
}

export function otpMatches(actualHash: string, challengeId: string, code: string) {
  const expected = Buffer.from(actualHash, "hex");
  const candidate = Buffer.from(hashOtp(challengeId, code), "hex");
  return expected.length === candidate.length && timingSafeEqual(expected, candidate);
}
