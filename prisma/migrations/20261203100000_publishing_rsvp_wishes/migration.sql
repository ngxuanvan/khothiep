-- Extend the invitation lifecycle without changing existing DRAFT records.
ALTER TYPE "WeddingProjectStatus" ADD VALUE 'PUBLISHED';
ALTER TYPE "WeddingProjectStatus" ADD VALUE 'UNPUBLISHED';
ALTER TYPE "WeddingProjectStatus" ADD VALUE 'EXPIRED';

CREATE TYPE "RsvpAttendance" AS ENUM ('ATTENDING', 'DECLINED');
CREATE TYPE "WishStatus" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN');

ALTER TABLE "WeddingProject"
ADD COLUMN "publicSlug" VARCHAR(64),
ADD COLUMN "seoIndexEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "wishesEnabled" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "RsvpResponse" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "submissionKeyHash" VARCHAR(64) NOT NULL,
    "guestName" VARCHAR(120) NOT NULL,
    "attendance" "RsvpAttendance" NOT NULL,
    "guestCount" INTEGER NOT NULL DEFAULT 1,
    "message" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RsvpResponse_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WeddingWish" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "submissionKeyHash" VARCHAR(64) NOT NULL,
    "guestName" VARCHAR(120) NOT NULL,
    "message" VARCHAR(400) NOT NULL,
    "status" "WishStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WeddingWish_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PublicRateLimit" (
    "id" TEXT NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "keyHash" VARCHAR(64) NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PublicRateLimit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RsvpResponse_projectId_createdAt_idx" ON "RsvpResponse"("projectId", "createdAt");
CREATE UNIQUE INDEX "RsvpResponse_projectId_submissionKeyHash_key" ON "RsvpResponse"("projectId", "submissionKeyHash");
CREATE INDEX "WeddingWish_projectId_status_createdAt_idx" ON "WeddingWish"("projectId", "status", "createdAt");
CREATE UNIQUE INDEX "WeddingWish_projectId_submissionKeyHash_key" ON "WeddingWish"("projectId", "submissionKeyHash");
CREATE INDEX "PublicRateLimit_expiresAt_idx" ON "PublicRateLimit"("expiresAt");
CREATE UNIQUE INDEX "PublicRateLimit_action_keyHash_windowStart_key" ON "PublicRateLimit"("action", "keyHash", "windowStart");
CREATE UNIQUE INDEX "WeddingProject_publicSlug_key" ON "WeddingProject"("publicSlug");
CREATE INDEX "WeddingProject_status_expiresAt_idx" ON "WeddingProject"("status", "expiresAt");

ALTER TABLE "RsvpResponse" ADD CONSTRAINT "RsvpResponse_projectId_fkey"
FOREIGN KEY ("projectId") REFERENCES "WeddingProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "WeddingWish" ADD CONSTRAINT "WeddingWish_projectId_fkey"
FOREIGN KEY ("projectId") REFERENCES "WeddingProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
