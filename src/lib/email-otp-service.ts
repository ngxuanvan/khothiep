import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  createOtpCode,
  hashOtp,
  normalizeEmail,
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
  otpMatches,
  secureHash,
} from "@/lib/email-otp-crypto";
import {
  assessOtpChallenge,
  isRateLimitExceeded,
  OtpPolicyError,
  resolveOtpTarget,
  type OtpPurpose,
} from "@/lib/email-otp-policy";
import { sendOtpEmail } from "@/lib/email-provider";
import {
  AUTH_SESSION_MAX_AGE_SECONDS,
  createSessionToken,
} from "@/lib/auth-session";

export type EmailOtpErrorCode =
  | "INVALID"
  | "EXPIRED"
  | "USED"
  | "LOCKED"
  | "RATE_LIMITED"
  | "LINK_REQUIRED"
  | "UNAUTHORIZED"
  | "NOT_CONFIGURED"
  | "DELIVERY_FAILED";

export class EmailOtpError extends Error {
  readonly code: EmailOtpErrorCode;
  readonly status: number;

  constructor(code: EmailOtpErrorCode, message: string, status = 400) {
    super(message);
    this.name = "EmailOtpError";
    this.code = code;
    this.status = status;
  }
}

function opaqueKey(scope: string, value: string) {
  return secureHash(`${scope}:${value}`);
}

function fixedWindow(now: Date, windowMs: number) {
  return new Date(Math.floor(now.getTime() / windowMs) * windowMs);
}

async function assertPersistentRateLimit(input: {
  action: string;
  rawKey: string;
  limit: number;
  windowMs: number;
  now: Date;
}) {
  const windowStart = fixedWindow(input.now, input.windowMs);
  const expiresAt = new Date(windowStart.getTime() + input.windowMs * 2);
  const keyHash = opaqueKey(`rate:${input.action}`, input.rawKey);
  const bucket = await prisma.authRateLimit.upsert({
    where: {
      action_keyHash_windowStart: {
        action: input.action,
        keyHash,
        windowStart,
      },
    },
    create: {
      action: input.action,
      keyHash,
      windowStart,
      expiresAt,
    },
    update: { count: { increment: 1 } },
    select: { count: true },
  });

  if (isRateLimitExceeded(bucket.count, input.limit)) {
    throw new EmailOtpError(
      "RATE_LIMITED",
      "Bạn thao tác quá nhanh. Vui lòng chờ rồi thử lại.",
      429,
    );
  }
}

function emailHash(email: string) {
  return opaqueKey("email", email);
}

function ipHash(ip: string) {
  return opaqueKey("ip", ip);
}

function configurationError(error: unknown): never {
  if (error instanceof Error && error.message === "EMAIL_OTP_NOT_CONFIGURED") {
    throw new EmailOtpError(
      "NOT_CONFIGURED",
      "Đăng nhập Email chưa được cấu hình trên môi trường này.",
      503,
    );
  }
  throw error;
}

export async function requestEmailOtp(input: {
  email: string;
  ip: string;
  purpose: OtpPurpose;
  sessionUserId?: string;
  now?: Date;
  deliver?: typeof sendOtpEmail;
}) {
  const now = input.now ?? new Date();
  const email = normalizeEmail(input.email);

  try {
    await assertPersistentRateLimit({
      action: "otp-request-email",
      rawKey: email,
      limit: 3,
      windowMs: 15 * 60 * 1000,
      now,
    });
    await assertPersistentRateLimit({
      action: "otp-request-ip",
      rawKey: input.ip,
      limit: 10,
      windowMs: 15 * 60 * 1000,
      now,
    });
    await assertPersistentRateLimit({
      action: "otp-resend-email",
      rawKey: email,
      limit: 1,
      windowMs: 60 * 1000,
      now,
    });
  } catch (error) {
    configurationError(error);
  }

  const [foundUser, sessionUser] = await Promise.all([
    prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true, email: true, emailOtpEnabledAt: true },
    }),
    input.sessionUserId
      ? prisma.user.findUnique({
          where: { id: input.sessionUserId },
          select: { id: true, email: true, emailOtpEnabledAt: true },
        })
      : null,
  ]);

  let resolution;
  try {
    resolution = resolveOtpTarget({
      purpose: input.purpose,
      email,
      foundUser,
      sessionUser,
    });
  } catch (error) {
    if (error instanceof OtpPolicyError) {
      throw new EmailOtpError(
        "UNAUTHORIZED",
        "Bạn cần đăng nhập đúng tài khoản để liên kết Email.",
        401,
      );
    }
    throw error;
  }

  const challengeId = crypto.randomUUID();
  const code = createOtpCode();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  try {
    await prisma.emailOtpChallenge.create({
      data: {
        id: challengeId,
        emailHash: emailHash(email),
        purpose: input.purpose,
        target: resolution.target,
        userId: resolution.userId,
        codeHash: hashOtp(challengeId, code),
        maxAttempts: OTP_MAX_ATTEMPTS,
        expiresAt,
        requestedIpHash: ipHash(input.ip),
      },
    });
  } catch (error) {
    configurationError(error);
  }

  try {
    await (input.deliver ?? sendOtpEmail)({
      to: email,
      code,
      expiresInMinutes: 5,
    });
  } catch {
    await prisma.emailOtpChallenge.updateMany({
      where: { id: challengeId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    throw new EmailOtpError(
      "DELIVERY_FAILED",
      "Chưa thể gửi mã xác minh. Vui lòng thử lại sau.",
      503,
    );
  }

  return { challengeId, expiresInSeconds: OTP_TTL_MS / 1000, resendAfterSeconds: 60 };
}

type VerificationOutcome =
  | { kind: "SIGNED_IN"; sessionToken: string; expires: Date; userId: string }
  | { kind: "LINKED"; userId: string }
  | { kind: "ERROR"; code: EmailOtpErrorCode };

export async function verifyEmailOtp(input: {
  challengeId: string;
  email: string;
  code: string;
  ip: string;
  sessionUserId?: string;
  now?: Date;
}): Promise<VerificationOutcome> {
  const now = input.now ?? new Date();
  const email = normalizeEmail(input.email);

  try {
    await assertPersistentRateLimit({
      action: "otp-verify-ip",
      rawKey: input.ip,
      limit: 30,
      windowMs: 15 * 60 * 1000,
      now,
    });
  } catch (error) {
    configurationError(error);
  }

  try {
    const outcome = await prisma.$transaction(
      async (tx) => {
        const challenge = await tx.emailOtpChallenge.findUnique({
          where: { id: input.challengeId },
        });
        if (!challenge) return { kind: "ERROR", code: "INVALID" } as const;

        const state = assessOtpChallenge({
          now,
          expiresAt: challenge.expiresAt,
          consumedAt: challenge.consumedAt,
          attempts: challenge.attempts,
          maxAttempts: challenge.maxAttempts,
          emailMatches: challenge.emailHash === emailHash(email),
          codeMatches: otpMatches(challenge.codeHash, challenge.id, input.code),
        });

        if (state !== "VALID") {
          if (state === "INVALID") {
            await tx.emailOtpChallenge.updateMany({
              where: {
                id: challenge.id,
                consumedAt: null,
                attempts: { lt: challenge.maxAttempts },
              },
              data: { attempts: { increment: 1 } },
            });
          }
          return { kind: "ERROR", code: state } as const;
        }

        const consumed = await tx.emailOtpChallenge.updateMany({
          where: {
            id: challenge.id,
            consumedAt: null,
            expiresAt: { gt: now },
            attempts: { lt: challenge.maxAttempts },
          },
          data: { consumedAt: now },
        });
        if (consumed.count !== 1) return { kind: "ERROR", code: "USED" } as const;

        if (challenge.target === "EXISTING_REQUIRES_LINK") {
          return { kind: "ERROR", code: "LINK_REQUIRED" } as const;
        }

        if (challenge.target === "LINK_SESSION") {
          if (!input.sessionUserId || input.sessionUserId !== challenge.userId) {
            return { kind: "ERROR", code: "UNAUTHORIZED" } as const;
          }
          const updated = await tx.user.updateMany({
            where: { id: input.sessionUserId, email },
            data: { emailVerified: now, emailOtpEnabledAt: now },
          });
          if (updated.count !== 1) return { kind: "ERROR", code: "UNAUTHORIZED" } as const;
          return { kind: "LINKED", userId: input.sessionUserId } as const;
        }

        let userId: string;
        if (challenge.target === "NEW_USER") {
          const existing = await tx.user.findFirst({
            where: { email: { equals: email, mode: "insensitive" } },
          });
          if (existing) return { kind: "ERROR", code: "LINK_REQUIRED" } as const;
          const user = await tx.user.create({
            data: { email, emailVerified: now, emailOtpEnabledAt: now },
            select: { id: true },
          });
          userId = user.id;
        } else {
          if (!challenge.userId) return { kind: "ERROR", code: "INVALID" } as const;
          const user = await tx.user.findFirst({
            where: {
              id: challenge.userId,
              email: { equals: email, mode: "insensitive" },
              emailOtpEnabledAt: { not: null },
            },
            select: { id: true },
          });
          if (!user) return { kind: "ERROR", code: "LINK_REQUIRED" } as const;
          userId = user.id;
          await tx.user.update({ where: { id: userId }, data: { emailVerified: now } });
        }

        const sessionToken = createSessionToken();
        const expires = new Date(now.getTime() + AUTH_SESSION_MAX_AGE_SECONDS * 1000);
        await tx.session.create({ data: { sessionToken, userId, expires } });
        return { kind: "SIGNED_IN", sessionToken, expires, userId } as const;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return outcome;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") return { kind: "ERROR", code: "LINK_REQUIRED" };
      if (error.code === "P2034") {
        const challenge = await prisma.emailOtpChallenge.findUnique({
          where: { id: input.challengeId },
          select: { consumedAt: true },
        });
        if (challenge?.consumedAt) return { kind: "ERROR", code: "USED" };
      }
    }
    configurationError(error);
  }
}

export function throwForVerificationError(code: EmailOtpErrorCode): never {
  if (code === "EXPIRED") {
    throw new EmailOtpError("EXPIRED", "Mã đã hết hạn. Vui lòng gửi mã mới.");
  }
  if (code === "USED") {
    throw new EmailOtpError("USED", "Mã đã được sử dụng. Vui lòng gửi mã mới.");
  }
  if (code === "LOCKED") {
    throw new EmailOtpError("LOCKED", "Bạn đã nhập sai quá số lần cho phép. Vui lòng gửi mã mới.", 429);
  }
  if (code === "LINK_REQUIRED") {
    throw new EmailOtpError(
      "LINK_REQUIRED",
      "Không thể hoàn tất bằng Email. Nếu bạn đã dùng Google, hãy đăng nhập Google rồi bật Email trong trang Tài khoản.",
      409,
    );
  }
  if (code === "UNAUTHORIZED") {
    throw new EmailOtpError("UNAUTHORIZED", "Phiên liên kết không còn hợp lệ.", 401);
  }
  throw new EmailOtpError("INVALID", "Email hoặc mã xác minh chưa đúng.");
}
