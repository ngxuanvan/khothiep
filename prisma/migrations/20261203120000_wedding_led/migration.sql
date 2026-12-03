CREATE TYPE "PresentationStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'UNPUBLISHED', 'EXPIRED');
CREATE TABLE "PresentationProject" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "sourceWeddingProjectId" TEXT,
  "title" VARCHAR(160) NOT NULL,
  "templateKey" VARCHAR(64) NOT NULL,
  "templateVersion" INTEGER NOT NULL DEFAULT 1,
  "aspectRatio" VARCHAR(8) NOT NULL,
  "status" "PresentationStatus" NOT NULL DEFAULT 'DRAFT',
  "content" JSONB NOT NULL,
  "contentVersion" INTEGER NOT NULL DEFAULT 1,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "publicSlug" VARCHAR(64),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "publishedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3),
  CONSTRAINT "PresentationProject_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PresentationProject_publicSlug_key" ON "PresentationProject"("publicSlug");
CREATE INDEX "PresentationProject_ownerId_updatedAt_idx" ON "PresentationProject"("ownerId", "updatedAt");
CREATE INDEX "PresentationProject_sourceWeddingProjectId_idx" ON "PresentationProject"("sourceWeddingProjectId");
ALTER TABLE "PresentationProject" ADD CONSTRAINT "PresentationProject_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PresentationProject" ADD CONSTRAINT "PresentationProject_sourceWeddingProjectId_fkey" FOREIGN KEY ("sourceWeddingProjectId") REFERENCES "WeddingProject"("id") ON DELETE SET NULL ON UPDATE CASCADE;
