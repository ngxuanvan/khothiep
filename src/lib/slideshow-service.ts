import { randomBytes, randomUUID } from "node:crypto";
import type { Prisma, SlideshowProject, SlideshowAsset } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiRequestError } from "@/lib/request-security";
import { presentationAvailable } from "@/lib/presentation-document";
import { createSlide, getSlideshowTemplate, MAX_SLIDES, MAX_SLIDESHOW_BYTES, slideshowDocumentSchema, slideshowFieldsSchema, slideshowMutationSchema, slideshowSlugPattern, type SlideshowDocument } from "@/lib/slideshow-document";
import { prepareAudio, prepareImage } from "@/lib/media-validation";
import { writeMediaObject, readMediaObject, deleteMediaObject } from "@/lib/media-storage";
type Row = SlideshowProject & {
    assets: SlideshowAsset[];
};
export function safeSlideshow(row: Row) { return { id: row.id, title: row.title, templateKey: row.templateKey, aspectRatio: row.aspectRatio, content: row.content, revision: row.revision, status: row.status === "PUBLISHED" && !presentationAvailable(row.status, row.expiresAt) ? "EXPIRED" : row.status, publicSlug: row.publicSlug, expiresAt: row.expiresAt?.toISOString() ?? null, assets: row.assets.map(a => ({ id: a.id, kind: a.kind, bytes: a.bytes, width: a.width, height: a.height, contentType: a.contentType, originalFilename: a.originalFilename, url: `/api/slideshows/${row.id}/media/${a.id}/content` })) }; }
export async function ownedSlideshow(ownerId: string, id: string) { const row = await prisma.slideshowProject.findFirst({ where: { id, ownerId }, include: { assets: { orderBy: { createdAt: "asc" } } } }); if (!row)
    throw new ApiRequestError(404, "Không tìm thấy slide ảnh thuộc tài khoản này."); return row; }
async function lockedMutation(ownerId: string, id: string, revision: number, change: (tx: Prisma.TransactionClient, row: Row) => Promise<void>) {
    return prisma.$transaction(async (tx) => {
        const updated = await tx.slideshowProject.updateMany({ where: { id, ownerId, revision }, data: { revision: { increment: 1 } } });
        if (!updated.count) {
            const exists = await tx.slideshowProject.findFirst({ where: { id, ownerId }, select: { id: true } });
            throw new ApiRequestError(exists ? 409 : 404, exists ? "Thiết kế đã đổi ở tab khác. Giữ nội dung đang nhập và tải lại sau khi sao lưu." : "Không tìm thấy thiết kế.");
        }
        const row = await tx.slideshowProject.findUniqueOrThrow({ where: { id }, include: { assets: true } });
        await change(tx, row);
        return tx.slideshowProject.findUniqueOrThrow({ where: { id }, include: { assets: { orderBy: { createdAt: "asc" } } } });
    });
}
function assertDocumentAssets(doc: SlideshowDocument, row: Row, publish = false) {
    const images = new Set(row.assets.filter(a => a.kind !== "AUDIO" && a.ownerId === row.ownerId).map(a => a.id));
    if (doc.slides.some(s => !images.has(s.mediaAssetId)) || doc.audio.mediaAssetId && !row.assets.some(a => a.id === doc.audio.mediaAssetId && a.kind === "AUDIO" && a.ownerId === row.ownerId))
        throw new ApiRequestError(400, "Ảnh hoặc nhạc không thuộc thiết kế này.");
    if (publish && !doc.slides.length)
        throw new ApiRequestError(400, "Hãy thêm ít nhất một ảnh trước khi xuất bản.");
}
export async function createSlideshow(ownerId: string, raw: unknown) { const input = slideshowFieldsSchema.parse(raw); if (input.content.slides.length || input.content.audio.mediaAssetId)
    throw new ApiRequestError(400, "Hãy lưu thiết kế mới trước khi tải media."); return prisma.slideshowProject.create({ data: { ownerId, ...input, content: input.content as Prisma.InputJsonValue }, include: { assets: true } }); }
export async function updateSlideshow(ownerId: string, id: string, raw: unknown) {
    const input = slideshowMutationSchema.parse(raw);
    for (let attempt = 0; attempt < 5; attempt++)
        try {
            return await lockedMutation(ownerId, id, input.baseRevision, async (tx, row) => {
                if (input.action === "save") {
                    assertDocumentAssets(input.content, row, row.status === "PUBLISHED");
                    const { action: _, baseRevision: __, ...fields } = input;
                    void _;
                    void __;
                    await tx.slideshowProject.update({ where: { id }, data: { ...fields, content: fields.content as Prisma.InputJsonValue } });
                }
                else if (input.action === "unpublish")
                    await tx.slideshowProject.update({ where: { id }, data: { status: "UNPUBLISHED" } });
                else {
                    const doc = slideshowDocumentSchema.parse(row.content);
                    assertDocumentAssets(doc, row, true);
                    const expiresAt = input.expiresAt === undefined ? row.expiresAt : input.expiresAt ? new Date(input.expiresAt) : null;
                    if (expiresAt && expiresAt.getTime() <= Date.now())
                        throw new ApiRequestError(400, "Thời hạn phải ở tương lai.");
                    await tx.slideshowProject.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: new Date(), expiresAt, publicSlug: row.publicSlug ?? `slide-${randomBytes(12).toString("hex")}` } });
                }
            });
        }
        catch (e) {
            if (!(input.action === "publish" && typeof e === "object" && e !== null && "code" in e && e.code === "P2002"))
                throw e;
        }
    throw new ApiRequestError(503, "Chưa tạo được link trình chiếu.");
}
export async function uploadSlideshowAsset(ownerId: string, id: string, revision: number, file: File, type: "image" | "audio", replaceId?: string) {
    const initial = await ownedSlideshow(ownerId, id);
    if (presentationAvailable(initial.status, initial.expiresAt))
        throw new ApiRequestError(400, "Tạm ẩn slide trước khi tải hoặc thay ảnh/nhạc, rồi xuất bản lại khi sẵn sàng.");
    const prepared = type === "image" ? await prepareImage(file) : await prepareAudio(file);
    const key = `${ownerId}/${id}/${randomUUID()}.${prepared.extension}`;
    await writeMediaObject(key, prepared.buffer);
    let remove: string | undefined;
    let result: Row;
    try {
        result = await lockedMutation(ownerId, id, revision, async (tx, row) => {
            const doc = slideshowDocumentSchema.parse(row.content);
            if (presentationAvailable(row.status, row.expiresAt))
                throw new ApiRequestError(400, "Tạm ẩn slide trước khi tải hoặc thay ảnh/nhạc, rồi xuất bản lại khi sẵn sàng.");
            const replacement = replaceId ? row.assets.find(a => a.id === replaceId) : type === "audio" ? row.assets.find(a => a.kind === "AUDIO") : undefined;
            if (replaceId && !replacement)
                throw new ApiRequestError(404, "Không tìm thấy media cần thay.");
            if (replacement && (replacement.kind === "AUDIO") !== (type === "audio"))
                throw new ApiRequestError(400, "Loại media thay thế chưa đúng.");
            if (type === "image" && !replacement && row.assets.filter(a => a.kind !== "AUDIO").length >= MAX_SLIDES)
                throw new ApiRequestError(400, `Tối đa ${MAX_SLIDES} ảnh trong bản thử nghiệm.`);
            if (row.assets.reduce((n, a) => n + a.bytes, 0) - (replacement?.bytes ?? 0) + prepared.bytes > MAX_SLIDESHOW_BYTES)
                throw new ApiRequestError(400, "Thiết kế vượt giới hạn thử nghiệm 200 MB.");
            const asset = await tx.slideshowAsset.create({ data: { ownerId, slideshowId: id, kind: type === "audio" ? "AUDIO" : "GALLERY", storageKey: key, originalFilename: prepared.originalFilename, contentType: prepared.contentType, bytes: prepared.bytes, width: prepared.width, height: prepared.height } });
            if (type === "audio")
                doc.audio.mediaAssetId = asset.id;
            else if (replacement) {
                doc.slides = doc.slides.map(s => s.mediaAssetId === replacement.id ? { ...s, mediaAssetId: asset.id } : s);
                if (doc.coverAssetId === replacement.id)
                    doc.coverAssetId = asset.id;
            }
            else {
                doc.slides.push(createSlide(asset.id, doc.slides.length, getSlideshowTemplate(row.templateKey)!.transition));
                doc.coverAssetId ??= asset.id;
            }
            if (replacement) {
                await tx.slideshowAsset.delete({ where: { id: replacement.id } });
                remove = replacement.storageKey;
            }
            await tx.slideshowProject.update({ where: { id }, data: { content: doc as Prisma.InputJsonValue } });
        });
    }
    catch (e) {
        await deleteMediaObject(key).catch(() => { });
        throw e;
    }
    // An object cleanup failure must never delete the newly committed asset.
    if (remove)
        await deleteMediaObject(remove).catch(() => { });
    return result;
}
export async function deleteSlideshowAsset(ownerId: string, id: string, revision: number, assetId: string) {
    let key: string | undefined;
    const result = await lockedMutation(ownerId, id, revision, async (tx, row) => {
        const asset = row.assets.find(a => a.id === assetId);
        if (!asset)
            throw new ApiRequestError(404, "Không tìm thấy media.");
        const doc = slideshowDocumentSchema.parse(row.content);
        doc.slides = doc.slides.filter(s => s.mediaAssetId !== assetId).map((s, i) => ({ ...s, sortOrder: i }));
        if (doc.coverAssetId === assetId)
            doc.coverAssetId = doc.slides[0]?.mediaAssetId ?? null;
        if (doc.audio.mediaAssetId === assetId)
            doc.audio.mediaAssetId = null;
        if (row.status === "PUBLISHED" && !doc.slides.length)
            throw new ApiRequestError(400, "Tạm ẩn thiết kế trước khi xóa ảnh cuối cùng.");
        await tx.slideshowAsset.delete({ where: { id: assetId } });
        await tx.slideshowProject.update({ where: { id }, data: { content: doc as Prisma.InputJsonValue } });
        key = asset.storageKey;
    });
    if (key)
        await deleteMediaObject(key).catch(() => { });
    return result;
}
export async function publicSlideshow(slug: string) {
    if (!slideshowSlugPattern.test(slug))
        return null;
    const row = await prisma.slideshowProject.findUnique({ where: { publicSlug: slug }, include: { assets: true } });
    if (!row || !presentationAvailable(row.status, row.expiresAt) || row.contentVersion !== 1 || !getSlideshowTemplate(row.templateKey))
        return null;
    const fields = slideshowFieldsSchema.safeParse({ title: row.title, templateKey: row.templateKey, aspectRatio: row.aspectRatio, content: row.content });
    if (!fields.success)
        return null;
    const parsed = { data: fields.data.content };
    try {
        assertDocumentAssets(parsed.data, row, true);
    }
    catch {
        return null;
    }
    const publicContent = { ...parsed.data, audio: { ...parsed.data.audio, mediaAssetId: parsed.data.audio.enabled ? parsed.data.audio.mediaAssetId : null } };
    const ids = new Set([...publicContent.slides.map(s => s.mediaAssetId), ...(publicContent.audio.mediaAssetId ? [publicContent.audio.mediaAssetId] : [])]);
    return { templateKey: row.templateKey, aspectRatio: row.aspectRatio, content: publicContent, assets: row.assets.filter(a => ids.has(a.id)).map(a => ({ id: a.id, kind: a.kind, width: a.width, height: a.height, contentType: a.contentType, url: `/api/public/slideshows/${slug}/media/${a.id}` })) };
}
export async function slideshowMedia(ownerId: string | null, idOrSlug: string, assetId: string) {
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(assetId) || !ownerId && !slideshowSlugPattern.test(idOrSlug))
        throw new ApiRequestError(404, "Media không còn khả dụng.");
    const asset = await prisma.slideshowAsset.findFirst({ where: { id: assetId, ...(ownerId ? { ownerId, slideshowId: idOrSlug } : { slideshow: { publicSlug: idOrSlug } }) }, include: { slideshow: true } });
    if (!asset || asset.ownerId !== asset.slideshow.ownerId || ownerId && asset.slideshow.ownerId !== ownerId || !ownerId && (!slideshowSlugPattern.test(idOrSlug) || !presentationAvailable(asset.slideshow.status, asset.slideshow.expiresAt) || asset.slideshow.contentVersion !== 1 || !getSlideshowTemplate(asset.slideshow.templateKey)))
        throw new ApiRequestError(404, "Media không còn khả dụng.");
    const parsed = slideshowDocumentSchema.safeParse(asset.slideshow.content);
    if (!parsed.success || !parsed.data.slides.some(s => s.mediaAssetId === asset.id) && parsed.data.audio.mediaAssetId !== asset.id)
        throw new ApiRequestError(404, "Media không thuộc nội dung trình chiếu.");
    if (!ownerId && asset.kind === "AUDIO" && !parsed.data.audio.enabled)
        throw new ApiRequestError(404, "Nhạc nền không được chia sẻ.");
    return { asset, buffer: await readMediaObject(asset.storageKey) };
}
