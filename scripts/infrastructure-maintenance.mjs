import { PrismaClient } from "@prisma/client";
import { maintainExpiredMetadata, inspectOrphanMedia } from "../src/lib/infrastructure-lifecycle.ts";
import { getMediaStorageProvider } from "../src/lib/media-storage.ts";
import { validateProductionDatabaseUrl } from "../src/lib/production-database-policy.ts";

const mode = process.argv[2] ?? "--dry-run";
if (!["--dry-run", "--apply-metadata", "--inventory-media"].includes(mode)) throw new Error("Unsupported maintenance mode");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_NOT_CONFIGURED");
// Maintenance must not bypass the runtime target policy by constructing Prisma directly.
if (process.env.NODE_ENV === "production") validateProductionDatabaseUrl(process.env.DATABASE_URL, "runtime", process.env);
const prisma = new PrismaClient({ log: [] });
const predicate = cutoff => ({ expiresAt: { lte: cutoff } });
const repository = {
  async counts(cutoff) {
    const [otp, authRate, publicRate] = await Promise.all([
      prisma.emailOtpChallenge.count({ where: predicate(cutoff) }),
      prisma.authRateLimit.count({ where: predicate(cutoff) }),
      prisma.publicRateLimit.count({ where: predicate(cutoff) }),
    ]);
    return { otp, authRate, publicRate };
  },
  async prune(cutoff) {
    return prisma.$transaction(async transaction => {
      const counts = {};
      for (const [name, model] of [["otp", "emailOtpChallenge"], ["authRate", "authRateLimit"], ["publicRate", "publicRateLimit"]]) {
        const batch = await transaction[model].findMany({ where: predicate(cutoff), select: { id: true }, take: 500, orderBy: { expiresAt: "asc" } });
        const result = await transaction[model].deleteMany({ where: { ...predicate(cutoff), id: { in: batch.map(row => row.id) } } });
        counts[name] = result.count;
      }
      return counts;
    });
  },
};
try {
  const result = mode === "--inventory-media" ? await inspectOrphanMedia(getMediaStorageProvider(), async key => {
    const counts = await Promise.all([prisma.mediaAsset.count({ where: { storageKey: key } }), prisma.slideshowAsset.count({ where: { storageKey: key } })]);
    return counts.some(n => n > 0);
  }) : await maintainExpiredMetadata(repository, { apply: mode === "--apply-metadata", retentionApproved: process.env.RETENTION_POLICY_APPROVED === "true" });
  console.log(JSON.stringify(result));
} catch {
  // Deliberately do not serialize SDK/Prisma errors or connection strings.
  console.error("Maintenance failed closed; no raw error details logged.");
  process.exitCode = 1;
} finally { await prisma.$disconnect(); }
