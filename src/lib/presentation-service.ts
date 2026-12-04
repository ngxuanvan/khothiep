import { randomBytes } from "node:crypto";
import type { Prisma, PresentationProject } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiRequestError } from "@/lib/request-security";
import { aspectRatios, createPresentationSchema, updatePresentationSchema, defaultPresentation, getLedTemplate, ledSlugPattern, paletteIsValid, presentationAvailable, presentationDocumentSchema, publishablePresentation, snapshotWedding, type CreatePresentationInput, type LedTemplateKey, type UpdatePresentationInput } from "@/lib/presentation-document";
import { invitationContentSchema } from "@/lib/wedding-project-schema";

export function safePresentation(row: PresentationProject) {
  return { id: row.id, sourceWeddingProjectId: row.sourceWeddingProjectId, title: row.title, templateKey: row.templateKey, templateVersion: row.templateVersion, aspectRatio: row.aspectRatio, status: row.status === "PUBLISHED" && !presentationAvailable(row.status, row.expiresAt) ? "EXPIRED" : row.status, content: row.content, contentVersion: row.contentVersion, revision: row.revision, publicSlug: row.publicSlug, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), publishedAt: row.publishedAt?.toISOString() ?? null, expiresAt: row.expiresAt?.toISOString() ?? null };
}
export async function ownedPresentation(ownerId: string, id: string) {
  const row = await prisma.presentationProject.findFirst({ where: { id, ownerId } });
  if (!row) throw new ApiRequestError(404, "Không tìm thấy thiết kế thuộc tài khoản này.");
  return row;
}
export async function ownedWeddingSnapshot(ownerId: string, id: string, current = defaultPresentation("dai-ngan-ha-diu")) {
  const source = await prisma.weddingProject.findFirst({ where: { id, ownerId }, select: { content: true } });
  if (!source) throw new ApiRequestError(404, "Không tìm thấy thiệp thuộc tài khoản này.");
  const parsed = invitationContentSchema.safeParse(source.content);
  if (!parsed.success) throw new ApiRequestError(400, "Thiệp chưa có nội dung hợp lệ để lấy thông tin.");
  return snapshotWedding(parsed.data, current);
}
export async function createPresentation(ownerId: string, raw: CreatePresentationInput) {
  const input = createPresentationSchema.parse(raw);
  if (input.sourceWeddingProjectId) await ownedWeddingSnapshot(ownerId, input.sourceWeddingProjectId);
  return prisma.presentationProject.create({ data: { ownerId, ...input, content: input.content as Prisma.InputJsonValue } });
}
export async function updatePresentation(ownerId: string, id: string, raw: UpdatePresentationInput) {
  const input = updatePresentationSchema.parse(raw);
  const current = await ownedPresentation(ownerId, id);
  if (current.revision !== input.baseRevision) throw new ApiRequestError(409, "Thiết kế đã thay đổi ở nơi khác. Hãy tải lại trang trước khi lưu.");
  const data: Prisma.PresentationProjectUpdateManyMutationInput = { revision: { increment: 1 } };
  if (input.action === "save") {
    if (current.status === "PUBLISHED" && !publishablePresentation(input.content)) throw new ApiRequestError(400, "Thiết kế đang trình chiếu cần đủ tên cặp đôi, nghi lễ và ngày cưới.");
    Object.assign(data, { title: input.title, templateKey: input.templateKey, aspectRatio: input.aspectRatio, content: input.content });
  } else if (input.action === "import") {
    const content = await ownedWeddingSnapshot(ownerId, input.sourceWeddingProjectId, presentationDocumentSchema.parse(current.content));
    if (current.status === "PUBLISHED" && !publishablePresentation(content)) throw new ApiRequestError(400, "Thiệp gốc chưa đủ thông tin để cập nhật thiết kế đang trình chiếu.");
    Object.assign(data, { content, sourceWeddingProjectId: input.sourceWeddingProjectId });
  } else if (input.action === "publish") {
    const content = presentationDocumentSchema.safeParse(current.content);
    if (!getLedTemplate(current.templateKey) || !content.success || !publishablePresentation(content.data)) throw new ApiRequestError(400, "Hãy điền đủ tên cô dâu, chú rể, nghi lễ và ngày cưới hợp lệ.");
    const expiresAt = input.expiresAt === undefined ? current.expiresAt : input.expiresAt ? new Date(input.expiresAt) : null;
    if (expiresAt && expiresAt.getTime() <= Date.now()) throw new ApiRequestError(400, "Thời hạn trình chiếu phải ở tương lai.");
    Object.assign(data, { status: "PUBLISHED", publishedAt: new Date(), expiresAt, publicSlug: current.publicSlug ?? `led-${randomBytes(12).toString("hex")}` });
  } else data.status = "UNPUBLISHED";

  for (let retry = 0; retry < 5; retry += 1) {
    try {
      // Keep the row lock until its exact acknowledged version has been read.
      // Otherwise another tab could update between updateMany and the response read.
      return await prisma.$transaction(async transaction => {
        const result = await transaction.presentationProject.updateMany({ where: { id, ownerId, revision: input.baseRevision }, data });
        if (result.count !== 1) throw new ApiRequestError(409, "Thiết kế đã thay đổi ở nơi khác. Hãy tải lại trang.");
        return transaction.presentationProject.findFirstOrThrow({ where: { id, ownerId } });
      });
    } catch (error) {
      if (input.action !== "publish" || !(typeof error === "object" && error !== null && "code" in error && error.code === "P2002")) throw error;
      data.publicSlug = `led-${randomBytes(12).toString("hex")}`;
    }
  }
  throw new ApiRequestError(503, "Chưa tạo được link trình chiếu. Vui lòng thử lại.");
}
export async function publicPresentation(slug: string) {
  if (!ledSlugPattern.test(slug)) return null;
  const row = await prisma.presentationProject.findUnique({ where: { publicSlug: slug }, select: { status: true, expiresAt: true, templateKey: true, templateVersion: true, aspectRatio: true, content: true, contentVersion: true } });
  if (!row || !presentationAvailable(row.status, row.expiresAt) || row.templateVersion !== 1 || row.contentVersion !== 1) return null;
  const template = getLedTemplate(row.templateKey);
  const parsed = presentationDocumentSchema.safeParse(row.content);
  if (!template || !parsed.success || !aspectRatios.some(r => r === row.aspectRatio) || !paletteIsValid(template.key, parsed.data.palette) || !publishablePresentation(parsed.data)) return null;
  return { templateKey: template.key as LedTemplateKey, templateVersion: 1, aspectRatio: row.aspectRatio, content: parsed.data };
}
