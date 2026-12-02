-- CreateEnum
CREATE TYPE "EmailOtpPurpose" AS ENUM ('SIGN_IN', 'LINK_EMAIL');

-- CreateEnum
CREATE TYPE "EmailOtpTarget" AS ENUM ('NEW_USER', 'EXISTING_LINKED', 'EXISTING_REQUIRES_LINK', 'LINK_SESSION');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "emailOtpEnabledAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "EmailOtpChallenge" (
    "id" TEXT NOT NULL,
    "emailHash" VARCHAR(64) NOT NULL,
    "purpose" "EmailOtpPurpose" NOT NULL,
    "target" "EmailOtpTarget" NOT NULL,
    "userId" TEXT,
    "codeHash" VARCHAR(64) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "requestedIpHash" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailOtpChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthRateLimit" (
    "id" TEXT NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "keyHash" VARCHAR(64) NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuthRateLimit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmailOtpChallenge_emailHash_createdAt_idx" ON "EmailOtpChallenge"("emailHash", "createdAt");

-- CreateIndex
CREATE INDEX "EmailOtpChallenge_userId_createdAt_idx" ON "EmailOtpChallenge"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "EmailOtpChallenge_expiresAt_idx" ON "EmailOtpChallenge"("expiresAt");

-- CreateIndex
CREATE INDEX "AuthRateLimit_expiresAt_idx" ON "AuthRateLimit"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "AuthRateLimit_action_keyHash_windowStart_key" ON "AuthRateLimit"("action", "keyHash", "windowStart");

-- AddForeignKey
ALTER TABLE "EmailOtpChallenge" ADD CONSTRAINT "EmailOtpChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
