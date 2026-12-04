CREATE TABLE "SlideshowProject" (
  "id" TEXT NOT NULL, "ownerId" TEXT NOT NULL, "title" VARCHAR(160) NOT NULL,
  "templateKey" VARCHAR(64) NOT NULL, "aspectRatio" VARCHAR(8) NOT NULL,
  "status" "PresentationStatus" NOT NULL DEFAULT 'DRAFT', "content" JSONB NOT NULL,
  "contentVersion" INTEGER NOT NULL DEFAULT 1, "revision" INTEGER NOT NULL DEFAULT 1,
  "publicSlug" VARCHAR(64), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, "publishedAt" TIMESTAMP(3), "expiresAt" TIMESTAMP(3),
  CONSTRAINT "SlideshowProject_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "SlideshowAsset" (
  "id" TEXT NOT NULL, "ownerId" TEXT NOT NULL, "slideshowId" TEXT NOT NULL,
  "kind" "MediaAssetKind" NOT NULL, "storageKey" VARCHAR(500) NOT NULL,
  "originalFilename" VARCHAR(255) NOT NULL, "contentType" VARCHAR(100) NOT NULL,
  "bytes" INTEGER NOT NULL, "width" INTEGER, "height" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SlideshowAsset_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SlideshowProject_publicSlug_key" ON "SlideshowProject"("publicSlug");
CREATE INDEX "SlideshowProject_ownerId_updatedAt_idx" ON "SlideshowProject"("ownerId", "updatedAt");
CREATE UNIQUE INDEX "SlideshowAsset_storageKey_key" ON "SlideshowAsset"("storageKey");
CREATE INDEX "SlideshowAsset_slideshowId_kind_idx" ON "SlideshowAsset"("slideshowId", "kind");
CREATE INDEX "SlideshowAsset_ownerId_createdAt_idx" ON "SlideshowAsset"("ownerId", "createdAt");
ALTER TABLE "SlideshowProject" ADD CONSTRAINT "SlideshowProject_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SlideshowAsset" ADD CONSTRAINT "SlideshowAsset_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SlideshowAsset" ADD CONSTRAINT "SlideshowAsset_slideshowId_fkey" FOREIGN KEY ("slideshowId") REFERENCES "SlideshowProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
