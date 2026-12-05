import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ApiRequestError } from "@/lib/request-security";
import {
  MAX_PROJECT_IMAGES,
  MAX_PROJECT_MEDIA_BYTES,
  prepareAudio,
  prepareImage,
} from "@/lib/media-validation";
import {
  deleteMediaObject,
  readMediaObject,
  writeMediaObject,
} from "@/lib/media-storage";

async function requireOwnedProject(ownerId: string, projectId: string) {
  const project = await prisma.weddingProject.findFirst({
    where: { id: projectId, ownerId },
    select: { id: true },
  });
  if (!project) throw new ApiRequestError(404, "Không tìm thấy thiệp hoặc bạn không có quyền truy cập.");
}

export async function listOwnedMediaAssets(ownerId: string, projectId: string) {
  await requireOwnedProject(ownerId, projectId);
  return prisma.mediaAsset.findMany({
    where: { ownerId, projectId },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

export async function uploadOwnedMedia(input: {
  ownerId: string;
  projectId: string;
  mediaType: "image" | "audio";
  file: File;
  replaceAssetId?: string;
}) {
  const { ownerId, projectId, mediaType, file, replaceAssetId } = input;
  await requireOwnedProject(ownerId, projectId);
  const existing = await prisma.mediaAsset.findMany({
    where: { ownerId, projectId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  const requestedReplacement = replaceAssetId
    ? existing.find((asset) => asset.id === replaceAssetId)
    : undefined;
  if (replaceAssetId && !requestedReplacement) {
    throw new ApiRequestError(404, "Không tìm thấy media cần thay thế.");
  }

  const replacement = mediaType === "audio"
    ? requestedReplacement ?? existing.find((asset) => asset.kind === "AUDIO")
    : requestedReplacement;
  if (replacement && (mediaType === "audio") !== (replacement.kind === "AUDIO")) {
    throw new ApiRequestError(400, "Loại tệp thay thế không phù hợp.");
  }

  const images = existing.filter((asset) => asset.kind !== "AUDIO");
  if (mediaType === "image" && !replacement && images.length >= MAX_PROJECT_IMAGES) {
    throw new ApiRequestError(400, `Mỗi thiệp được tải tối đa ${MAX_PROJECT_IMAGES} ảnh.`);
  }

  const prepared = mediaType === "image" ? await prepareImage(file) : await prepareAudio(file);
  const usedBytes = existing.reduce((total, asset) => total + asset.bytes, 0) - (replacement?.bytes ?? 0);
  if (usedBytes + prepared.bytes > MAX_PROJECT_MEDIA_BYTES) {
    throw new ApiRequestError(400, "Thiệp đã vượt giới hạn 100 MB media của môi trường thử nghiệm.");
  }

  const kind = mediaType === "audio"
    ? "AUDIO" as const
    : replacement?.kind === "COVER" || (!replacement && !images.some((asset) => asset.kind === "COVER"))
      ? "COVER" as const
      : "GALLERY" as const;
  const imageOrder = images.reduce((maximum, asset) => Math.max(maximum, asset.sortOrder), -1) + 1;
  const sortOrder = replacement?.sortOrder ?? (mediaType === "image" ? imageOrder : 0);
  const storageKey = `${ownerId}/${projectId}/${randomUUID()}.${prepared.extension}`;

  await writeMediaObject(storageKey, prepared.buffer);
  let created;
  try {
    created = await prisma.$transaction(async (transaction) => {
      if (replacement) {
        await transaction.mediaAsset.deleteMany({
          where: { id: replacement.id, ownerId, projectId },
        });
      }
      return transaction.mediaAsset.create({
        data: {
          ownerId,
          projectId,
          kind,
          storageKey,
          originalFilename: prepared.originalFilename,
          contentType: prepared.contentType,
          bytes: prepared.bytes,
          width: prepared.width,
          height: prepared.height,
          sortOrder,
          enabled: replacement?.enabled ?? true,
        },
      });
    });
  } catch (error) {
    await deleteMediaObject(storageKey).catch(() => {});
    throw error;
  }
  // Cleanup of an old object must not roll back a committed upload. The storage
  // facade logs a sanitized failure; the orphan inventory can detect leftovers.
  if (replacement) await deleteMediaObject(replacement.storageKey).catch(() => {});
  return created;
}

export async function deleteOwnedMedia(ownerId: string, projectId: string, assetId: string) {
  await requireOwnedProject(ownerId, projectId);
  const asset = await prisma.mediaAsset.findFirst({ where: { id: assetId, ownerId, projectId } });
  if (!asset) throw new ApiRequestError(404, "Không tìm thấy media cần xóa.");

  await prisma.$transaction(async (transaction) => {
    await transaction.mediaAsset.delete({ where: { id: asset.id } });
    if (asset.kind === "COVER") {
      const next = await transaction.mediaAsset.findFirst({
        where: { ownerId, projectId, kind: "GALLERY" },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
      if (next) await transaction.mediaAsset.update({ where: { id: next.id }, data: { kind: "COVER" } });
    }
  });
  await deleteMediaObject(asset.storageKey).catch(() => {});
}

export async function setOwnedCover(ownerId: string, projectId: string, assetId: string) {
  await requireOwnedProject(ownerId, projectId);
  return prisma.$transaction(async (transaction) => {
    const target = await transaction.mediaAsset.findFirst({
      where: { id: assetId, ownerId, projectId, kind: { in: ["COVER", "GALLERY"] } },
    });
    if (!target) throw new ApiRequestError(404, "Không tìm thấy ảnh cần đặt làm ảnh bìa.");
    await transaction.mediaAsset.updateMany({
      where: { ownerId, projectId, kind: "COVER", id: { not: target.id } },
      data: { kind: "GALLERY" },
    });
    return transaction.mediaAsset.update({ where: { id: target.id }, data: { kind: "COVER" } });
  });
}

export async function reorderOwnedImages(ownerId: string, projectId: string, assetIds: string[]) {
  await requireOwnedProject(ownerId, projectId);
  const images = await prisma.mediaAsset.findMany({
    where: { ownerId, projectId, kind: { in: ["COVER", "GALLERY"] } },
    select: { id: true },
  });
  const expected = new Set(images.map((asset) => asset.id));
  if (assetIds.length !== expected.size || new Set(assetIds).size !== assetIds.length || assetIds.some((id) => !expected.has(id))) {
    throw new ApiRequestError(400, "Danh sách sắp xếp ảnh không hợp lệ.");
  }
  await prisma.$transaction(
    assetIds.map((id, index) => prisma.mediaAsset.update({ where: { id }, data: { sortOrder: index } })),
  );
}

export async function toggleOwnedAudio(ownerId: string, projectId: string, assetId: string, enabled: boolean) {
  await requireOwnedProject(ownerId, projectId);
  const result = await prisma.mediaAsset.updateMany({
    where: { id: assetId, ownerId, projectId, kind: "AUDIO" },
    data: { enabled },
  });
  if (result.count !== 1) throw new ApiRequestError(404, "Không tìm thấy nhạc nền.");
}

export async function readOwnedMedia(ownerId: string, assetId: string) {
  const asset = await prisma.mediaAsset.findFirst({ where: { id: assetId, ownerId } });
  if (!asset) throw new ApiRequestError(404, "Không tìm thấy media hoặc bạn không có quyền truy cập.");
  return { asset, buffer: await readMediaObject(asset.storageKey) };
}
