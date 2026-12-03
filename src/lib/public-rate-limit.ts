import { prisma } from "@/lib/prisma";
import { secureHash } from "@/lib/email-otp-crypto";

export class PublicRateLimitError extends Error {
  constructor() {
    super("Bạn gửi thông tin quá nhanh. Vui lòng thử lại sau.");
    this.name = "PublicRateLimitError";
  }
}

export async function assertPublicRateLimit(input: {
  action: string;
  key: string;
  limit: number;
  windowMs: number;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const windowStartMs = Math.floor(now.getTime() / input.windowMs) * input.windowMs;
  const windowStart = new Date(windowStartMs);
  const expiresAt = new Date(windowStartMs + input.windowMs * 2);
  const keyHash = secureHash(`public-rate:${input.action}:${input.key}`);

  const bucket = await prisma.publicRateLimit.upsert({
    where: { action_keyHash_windowStart: { action: input.action, keyHash, windowStart } },
    create: { action: input.action, keyHash, windowStart, expiresAt, count: 1 },
    update: { count: { increment: 1 }, expiresAt },
    select: { count: true },
  });
  if (bucket.count > input.limit) throw new PublicRateLimitError();
}
