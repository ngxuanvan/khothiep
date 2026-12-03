import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiRequestError } from "@/lib/request-security";
import { createPublicSlug, isValidPublicSlug, validatePublishableContent } from "@/lib/public-invitation";
import { invitationContentSchema } from "@/lib/wedding-project-schema";

async function availableSlug() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = createPublicSlug();
    const exists = await prisma.weddingProject.findUnique({ where: { publicSlug: slug }, select: { id: true } });
    if (!exists) return slug;
  }
  throw new ApiRequestError(503, "Chưa thể tạo đường dẫn công khai. Vui lòng thử lại.");
}

function parsedExpiry(value: string | null | undefined) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) throw new ApiRequestError(400, "Thời hạn hiển thị phải ở tương lai.");
  return date;
}

export async function updatePublishing(input: {
  ownerId: string;
  projectId: string;
  action: "publish" | "unpublish" | "settings";
  baseRevision: number;
  expiresAt?: string | null;
  seoIndexEnabled?: boolean;
  wishesEnabled?: boolean;
  rsvpEnabled?: boolean;
}) {
  const current = await prisma.weddingProject.findFirst({ where: { id: input.projectId, ownerId: input.ownerId } });
  if (!current) throw new ApiRequestError(404, "Không tìm thấy thiệp hoặc bạn không có quyền truy cập.");
  if (current.revision !== input.baseRevision) throw new ApiRequestError(409, "Thiệp đã thay đổi ở nơi khác. Hãy tải lại trang.");

  const data: Prisma.WeddingProjectUpdateManyMutationInput = { revision: { increment: 1 } };
  const expiry = parsedExpiry(input.expiresAt);
  if (expiry !== undefined) data.expiresAt = expiry;

  if (input.action === "publish") {
    const content = invitationContentSchema.safeParse(current.content);
    if (!content.success) throw new ApiRequestError(400, "Nội dung thiệp chưa hợp lệ để xuất bản.");
    const validationMessage = validatePublishableContent(content.data);
    if (validationMessage) throw new ApiRequestError(400, validationMessage);
    data.status = "PUBLISHED";
    parsedExpiry(expiry === undefined ? current.expiresAt?.toISOString() : input.expiresAt);
    data.publishedAt = new Date();
    data.publicSlug = current.publicSlug && isValidPublicSlug(current.publicSlug) ? current.publicSlug : await availableSlug();
  } else if (input.action === "unpublish") {
    data.status = "UNPUBLISHED";
  } else {
    if (input.seoIndexEnabled !== undefined) data.seoIndexEnabled = input.seoIndexEnabled;
    if (input.wishesEnabled !== undefined) data.wishesEnabled = input.wishesEnabled;
    if (input.rsvpEnabled !== undefined) data.rsvpEnabled = input.rsvpEnabled;
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const result = await prisma.weddingProject.updateMany({
        where: { id: input.projectId, ownerId: input.ownerId, revision: input.baseRevision },
        data,
      });
      if (result.count !== 1) throw new ApiRequestError(409, "Thiệp đã thay đổi ở nơi khác. Hãy tải lại trang.");
      return prisma.weddingProject.findUniqueOrThrow({ where: { id: input.projectId } });
    } catch (error) {
      if (input.action !== "publish" || !(typeof error === "object" && error !== null && "code" in error && error.code === "P2002")) throw error;
      data.publicSlug = await availableSlug();
    }
  }
  throw new ApiRequestError(503, "Chưa thể tạo đường dẫn duy nhất. Vui lòng thử lại.");
}
