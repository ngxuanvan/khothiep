import { auth } from "@/auth";
import {
  ApiRequestError,
  assertSameOrigin,
  readBoundedJson,
} from "@/lib/request-security";
import { requireSessionUserId } from "@/lib/wedding-project-service";
import { ProjectServiceError } from "@/lib/wedding-project-service";
import { ZodError } from "zod";
import { MediaStorageConfigurationError, MediaStorageOperationError } from "@/lib/media-storage";
import { MediaValidationError } from "@/lib/media-validation";
import { effectiveProjectStatus } from "@/lib/public-invitation";
import type { WeddingProjectStatus } from "@prisma/client";

export { ApiRequestError, assertSameOrigin, readBoundedJson };

export async function requireApiUserId() {
  const session = await auth();
  try {
    return requireSessionUserId(session);
  } catch {
    throw new ApiRequestError(401, "Bạn cần đăng nhập để tiếp tục.");
  }
}

export function apiErrorResponse(error: unknown) {
  if (error instanceof MediaStorageOperationError) {
    return Response.json({ error: error.message }, { status: error.code === "NOT_FOUND" ? 404 : error.code === "REFERENCED" ? 409 : 503, headers: { "Cache-Control": "private, no-store" } });
  }
  if (error instanceof ApiRequestError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof MediaValidationError) {
    return Response.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof MediaStorageConfigurationError) {
    return Response.json({ error: error.message }, { status: 503 });
  }
  if (error instanceof ProjectServiceError) {
    const status = error.code === "UNAUTHORIZED"
      ? 401
      : error.code === "NOT_FOUND"
        ? 404
        : error.code === "CONFLICT"
          ? 409
          : 400;
    return Response.json(
      {
        error: error.message,
        ...(error.code === "CONFLICT" && error.project
          ? { project: toSafeProject(error.project) }
          : {}),
      },
      { status },
    );
  }
  if (error instanceof ZodError) {
    return Response.json(
      { error: "Dữ liệu gửi lên chưa hợp lệ.", issues: error.issues },
      { status: 400 },
    );
  }
  if (error instanceof Error && (error.name === "RateLimitError" || error.name === "PublicRateLimitError")) {
    return Response.json({ error: error.message }, { status: 429 });
  }
  return Response.json({ error: "Không thể xử lý yêu cầu lúc này." }, { status: 500 });
}

export function toSafeProject(project: {
  id: string;
  clientDraftId: string | null;
  title: string;
  templateSlug: string;
  templateVersion: number;
  status: string;
  content: unknown;
  contentVersion: number;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  expiresAt: Date | null;
  publicSlug?: string | null;
  seoIndexEnabled?: boolean;
  wishesEnabled?: boolean;
  rsvpEnabled?: boolean;
}) {
  return {
    id: project.id,
    clientDraftId: project.clientDraftId,
    title: project.title,
    templateSlug: project.templateSlug,
    templateVersion: project.templateVersion,
    status: effectiveProjectStatus(project.status as WeddingProjectStatus, project.expiresAt),
    content: project.content,
    contentVersion: project.contentVersion,
    revision: project.revision,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    publishedAt: project.publishedAt,
    expiresAt: project.expiresAt,
    publicSlug: project.publicSlug ?? null,
    seoIndexEnabled: project.seoIndexEnabled ?? false,
    wishesEnabled: project.wishesEnabled ?? true,
    rsvpEnabled: project.rsvpEnabled ?? true,
  };
}
