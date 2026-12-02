import assert from "node:assert/strict";
import test from "node:test";
import {
  createOtpCode,
  hashOtp,
  normalizeEmail,
  otpMatches,
} from "../src/lib/email-otp-crypto.ts";
import {
  assessOtpChallenge,
  isRateLimitExceeded,
  OtpPolicyError,
  resolveOtpTarget,
} from "../src/lib/email-otp-policy.ts";
import {
  getLocalMailpitUrl,
  isEmailDeliveryConfigured,
} from "../src/lib/email-provider.ts";

process.env.AUTH_OTP_SECRET = "test-only-secret-with-at-least-32-characters";

const googleUser = {
  id: "user-google",
  email: "co-dau@example.com",
  emailOtpEnabledAt: null,
};
const linkedUser = {
  ...googleUser,
  emailOtpEnabledAt: new Date("2026-12-02T08:00:00.000Z"),
};

test("OTP dùng CSPRNG và luôn có đúng 6 chữ số", () => {
  for (let index = 0; index < 50; index += 1) {
    assert.match(createOtpCode(), /^\d{6}$/);
  }
});

test("OTP được HMAC theo challenge và không lưu mã rõ", () => {
  const hash = hashOtp("challenge-a", "123456");
  assert.notEqual(hash, "123456");
  assert.equal(hash.length, 64);
  assert.equal(otpMatches(hash, "challenge-a", "123456"), true);
  assert.equal(otpMatches(hash, "challenge-a", "654321"), false);
  assert.equal(otpMatches(hash, "challenge-b", "123456"), false);
});

test("email được chuẩn hóa trước khi tra cứu và băm", () => {
  assert.equal(normalizeEmail("  Co-Dau@Example.COM "), "co-dau@example.com");
});

test("email chưa tồn tại tạo mục tiêu User mới", () => {
  assert.deepEqual(
    resolveOtpTarget({
      purpose: "SIGN_IN",
      email: "moi@example.com",
      foundUser: null,
      sessionUser: null,
    }),
    { target: "NEW_USER", userId: null },
  );
});

test("email đã bật OTP đăng nhập vào đúng User hiện có", () => {
  assert.deepEqual(
    resolveOtpTarget({
      purpose: "SIGN_IN",
      email: linkedUser.email,
      foundUser: linkedUser,
      sessionUser: null,
    }),
    { target: "EXISTING_LINKED", userId: linkedUser.id },
  );
});

test("email trùng Google nhưng chưa liên kết không tự gộp và không tạo User mới", () => {
  assert.deepEqual(
    resolveOtpTarget({
      purpose: "SIGN_IN",
      email: googleUser.email,
      foundUser: googleUser,
      sessionUser: null,
    }),
    { target: "EXISTING_REQUIRES_LINK", userId: googleUser.id },
  );
});

test("Google user bật Email OTP giữ nguyên User ID và quyền sở hữu project", () => {
  const project = { id: "wedding-1", ownerId: googleUser.id };
  const result = resolveOtpTarget({
    purpose: "LINK_EMAIL",
    email: googleUser.email,
    foundUser: googleUser,
    sessionUser: googleUser,
  });
  assert.deepEqual(result, { target: "LINK_SESSION", userId: googleUser.id });
  assert.equal(project.ownerId, result.userId);
});

test("liên kết Email yêu cầu session kiểm soát đúng tài khoản", () => {
  assert.throws(
    () =>
      resolveOtpTarget({
        purpose: "LINK_EMAIL",
        email: googleUser.email,
        foundUser: googleUser,
        sessionUser: null,
      }),
    (error) => error instanceof OtpPolicyError && error.code === "UNAUTHORIZED",
  );
  assert.throws(
    () =>
      resolveOtpTarget({
        purpose: "LINK_EMAIL",
        email: "khac@example.com",
        foundUser: null,
        sessionUser: googleUser,
      }),
    (error) => error instanceof OtpPolicyError && error.code === "EMAIL_MISMATCH",
  );
});

test("OTP đúng, sai, hết hạn và quá số lần được phân loại rõ", () => {
  const now = new Date("2026-12-02T08:00:00.000Z");
  const base = {
    now,
    expiresAt: new Date(now.getTime() + 60_000),
    consumedAt: null,
    attempts: 0,
    maxAttempts: 5,
    emailMatches: true,
    codeMatches: true,
  };
  assert.equal(assessOtpChallenge(base), "VALID");
  assert.equal(assessOtpChallenge({ ...base, codeMatches: false }), "INVALID");
  assert.equal(assessOtpChallenge({ ...base, expiresAt: now }), "EXPIRED");
  assert.equal(assessOtpChallenge({ ...base, attempts: 5 }), "LOCKED");
});

test("OTP chỉ dùng một lần và chống replay", () => {
  const now = new Date("2026-12-02T08:00:00.000Z");
  assert.equal(
    assessOtpChallenge({
      now,
      expiresAt: new Date(now.getTime() + 60_000),
      consumedAt: new Date(now.getTime() - 1),
      attempts: 0,
      maxAttempts: 5,
      emailMatches: true,
      codeMatches: true,
    }),
    "USED",
  );
});

test("rate limit cho phép đến ngưỡng và từ chối lần kế tiếp", () => {
  assert.equal(isRateLimitExceeded(3, 3), false);
  assert.equal(isRateLimitExceeded(4, 3), true);
  assert.equal(isRateLimitExceeded(30, 30), false);
  assert.equal(isRateLimitExceeded(31, 30), true);
});

test("Mailpit chỉ được cấu hình trên loopback ngoài production", () => {
  const original = {
    nodeEnv: process.env.NODE_ENV,
    provider: process.env.EMAIL_PROVIDER,
    url: process.env.MAILPIT_URL,
  };

  try {
    process.env.NODE_ENV = "development";
    process.env.EMAIL_PROVIDER = "mailpit";
    process.env.MAILPIT_URL = "http://127.0.0.1:8025";
    assert.equal(getLocalMailpitUrl()?.origin, "http://127.0.0.1:8025");
    assert.equal(isEmailDeliveryConfigured(), true);

    process.env.MAILPIT_URL = "http://mailpit.example.com:8025";
    assert.equal(getLocalMailpitUrl(), undefined);
    assert.equal(isEmailDeliveryConfigured(), false);

    process.env.NODE_ENV = "production";
    process.env.MAILPIT_URL = "http://127.0.0.1:8025";
    assert.equal(getLocalMailpitUrl(), undefined);
    assert.equal(isEmailDeliveryConfigured(), false);
  } finally {
    if (original.nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = original.nodeEnv;
    if (original.provider === undefined) delete process.env.EMAIL_PROVIDER;
    else process.env.EMAIL_PROVIDER = original.provider;
    if (original.url === undefined) delete process.env.MAILPIT_URL;
    else process.env.MAILPIT_URL = original.url;
  }
});
