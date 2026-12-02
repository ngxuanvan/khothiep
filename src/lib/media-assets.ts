export type MediaAssetKind = "COVER" | "GALLERY" | "AUDIO";

export interface SafeMediaAsset {
  id: string;
  kind: MediaAssetKind;
  originalFilename: string;
  contentType: string;
  bytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  sortOrder: number;
  enabled: boolean;
  url: string;
  createdAt: string;
  updatedAt: string;
}

export function toSafeMediaAsset(asset: {
  id: string;
  kind: MediaAssetKind;
  originalFilename: string;
  contentType: string;
  bytes: number;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
  sortOrder: number;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}): SafeMediaAsset {
  return {
    id: asset.id,
    kind: asset.kind,
    originalFilename: asset.originalFilename,
    contentType: asset.contentType,
    bytes: asset.bytes,
    width: asset.width,
    height: asset.height,
    durationSeconds: asset.durationSeconds,
    sortOrder: asset.sortOrder,
    enabled: asset.enabled,
    url: `/api/media/${asset.id}/content`,
    createdAt: asset.createdAt.toISOString(),
    updatedAt: asset.updatedAt.toISOString(),
  };
}

export function formatMediaBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
