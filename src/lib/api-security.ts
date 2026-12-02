import { auth } from "@/auth";
import { requireSessionUserId } from "@/lib/wedding-project-service";
import { ProjectServiceError } from "@/lib/wedding-project-service";
import { ZodError } from "zod";

const MAX_JSON_BYTES = 512 * 1024;

export class ApiRequestError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export async function requireApiUserId() {
  const session = await auth();
  try {
    return requireSessionUserId(session);
  } catch {
    throw new ApiRequestError(401, "Bạn cần đăng nhập để tiếp tục.");
  }
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) throw new ApiRequestError(403, "Yêu cầu không hợp lệ.");

  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiRequestError(403, "Yêu cầu không hợp lệ.");
  }
  if (originHost !== host) throw new ApiRequestError(403, "Yêu cầu khác nguồn đã bị từ chối.");
}

export async function readBoundedJson(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BYTES) {
    throw new ApiRequestError(413, "Dữ liệu gửi lên quá lớn.");
  }
  const body = await request.text();
  if (new TextEncoder().encode(body).byteLength > MAX_JSON_BYTES) {
    throw new ApiRequestError(413, "Dữ liệu gửi lên quá lớn.");
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new ApiRequestError(400, "Dữ liệu JSON không hợp lệ.");
  }
}

export function apiErrorResponse(error: unknown) {
  if (error instanceof ApiRequestError) {
    return Response.json({ error: error.message }, { status: error.status });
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
  if (error instanceof Error && error.name === "RateLimitError") {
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
}) {
  return {
    id: project.id,
    clientDraftId: project.clientDraftId,
    title: project.title,
    templateSlug: project.templateSlug,
    templateVersion: project.templateVersion,
    status: project.status,
    content: project.content,
    contentVersion: project.contentVersion,
    revision: project.revision,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    publishedAt: project.publishedAt,
    expiresAt: project.expiresAt,
  };
}
