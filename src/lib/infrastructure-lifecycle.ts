import { assertSafeStorageKey, type MediaStorageProvider } from "./media-storage-core.ts";

// Only expired operational metadata is eligible. User/session/project/media
// deletion is deliberately outside this retention policy.
export const METADATA_GRACE_MS = 24 * 60 * 60 * 1000;
export interface LifecycleRepository {
  counts(cutoff: Date): Promise<{ otp: number; authRate: number; publicRate: number }>;
  prune(cutoff: Date): Promise<{ otp: number; authRate: number; publicRate: number }>;
}

export async function maintainExpiredMetadata(repository: LifecycleRepository, options: {
  now?: Date; apply?: boolean; retentionApproved?: boolean;
} = {}) {
  const cutoff = new Date((options.now ?? new Date()).getTime() - METADATA_GRACE_MS);
  if (options.apply && !options.retentionApproved) throw new Error("RETENTION_POLICY_APPROVAL_REQUIRED");
  return { applied: Boolean(options.apply), ...(options.apply ? await repository.prune(cutoff) : await repository.counts(cutoff)) };
}

export async function inspectOrphanMedia(provider: MediaStorageProvider, isReferenced: (key: string) => Promise<boolean>, options: {
  now?: Date; minimumAgeMs?: number; maximumObjects?: number;
} = {}) {
  if (!provider.list) throw new Error("STORAGE_INVENTORY_NOT_SUPPORTED");
  const minimumAge = options.minimumAgeMs ?? 7 * 24 * 60 * 60 * 1000;
  if (minimumAge < 24 * 60 * 60 * 1000) throw new Error("ORPHAN_GRACE_TOO_SHORT");
  const now = (options.now ?? new Date()).getTime(), maximum = options.maximumObjects ?? 1000;
  if (!Number.isFinite(now) || !Number.isFinite(minimumAge) || !Number.isInteger(maximum) || maximum < 1 || maximum > 10000) throw new Error("INVALID_INVENTORY_OPTIONS");
  let cursor: string | undefined, examined = 0, referenced = 0, young = 0, unmanaged = 0, candidates = 0;
  const seen = new Set<string>();
  do {
    const page = await provider.list(cursor);
    for (const object of page.objects) {
      if (examined >= maximum) return { examined, referenced, young, unmanaged, candidates, truncated: true, applied: false };
      examined++;
      try { assertSafeStorageKey(object.key); } catch { unmanaged++; continue; }
      if (await isReferenced(object.key)) { referenced++; continue; }
      const modifiedAt = object.modifiedAt.getTime();
      if (!Number.isFinite(modifiedAt) || now - modifiedAt < minimumAge) { young++; continue; }
      candidates++;
    }
    cursor = page.cursor;
    if (cursor && seen.has(cursor)) throw new Error("INVALID_INVENTORY_CURSOR");
    if (cursor) seen.add(cursor);
  } while (cursor);
  // Detection only. No storage deletion primitive is reachable from this job.
  return { examined, referenced, young, unmanaged, candidates, truncated: false, applied: false };
}
