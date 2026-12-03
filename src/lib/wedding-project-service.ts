import type {
  InvitationContent,
  LocalDraftImport,
  ProjectUpdateInput,
} from "./wedding-project-schema.ts";
import type { WeddingProjectStatus } from "@prisma/client";
import { validatePublishableContent } from "./public-invitation.ts";

export interface ProjectRecord {
  id: string;
  ownerId: string;
  clientDraftId: string | null;
  title: string;
  templateSlug: string;
  templateVersion: number;
  status: WeddingProjectStatus;
  publicSlug: string | null;
  seoIndexEnabled: boolean;
  wishesEnabled: boolean;
  rsvpEnabled: boolean;
  content: InvitationContent;
  contentVersion: number;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  expiresAt: Date | null;
}

export interface ProjectRepository {
  findOwned(ownerId: string, projectId: string): Promise<ProjectRecord | null>;
  findByClientDraftId(ownerId: string, clientDraftId: string): Promise<ProjectRecord | null>;
  create(ownerId: string, input: LocalDraftImport): Promise<ProjectRecord>;
  updateIfRevision(
    ownerId: string,
    projectId: string,
    baseRevision: number,
    input: Pick<ProjectUpdateInput, "title" | "content">,
  ): Promise<ProjectRecord | null>;
  deleteIfRevision(ownerId: string, projectId: string, baseRevision: number): Promise<boolean>;
}

export class ProjectServiceError extends Error {
  readonly code: "UNAUTHORIZED" | "NOT_FOUND" | "CONFLICT" | "BAD_CONFIRMATION" | "INVALID_CONTENT";
  readonly project?: ProjectRecord;

  constructor(
    code: "UNAUTHORIZED" | "NOT_FOUND" | "CONFLICT" | "BAD_CONFIRMATION" | "INVALID_CONTENT",
    message: string,
    project?: ProjectRecord,
  ) {
    super(message);
    this.name = "ProjectServiceError";
    this.code = code;
    this.project = project;
  }
}

export function requireSessionUserId(session: unknown) {
  if (
    typeof session !== "object" ||
    session === null ||
    !("user" in session) ||
    typeof session.user !== "object" ||
    session.user === null ||
    !("id" in session.user) ||
    typeof session.user.id !== "string" ||
    session.user.id.length === 0
  ) {
    throw new ProjectServiceError("UNAUTHORIZED", "Phiên đăng nhập không hợp lệ.");
  }
  return session.user.id;
}

export async function importLocalDrafts(
  ownerId: string,
  drafts: LocalDraftImport[],
  repository: ProjectRepository,
) {
  const results = [];
  for (const draft of drafts) {
    const existing = await repository.findByClientDraftId(ownerId, draft.clientDraftId);
    if (existing) {
      results.push({ clientDraftId: draft.clientDraftId, status: "EXISTS" as const, project: existing });
      continue;
    }

    const project = await repository.create(ownerId, draft);
    results.push({ clientDraftId: draft.clientDraftId, status: "CREATED" as const, project });
  }
  return results;
}

export async function updateOwnedProject(
  ownerId: string,
  projectId: string,
  input: ProjectUpdateInput,
  repository: ProjectRepository,
) {
  if (input.content) {
    const current = await repository.findOwned(ownerId, projectId);
    if (!current) throw new ProjectServiceError("NOT_FOUND", "Không tìm thấy thiệp thuộc tài khoản này.");
    if (current.status === "PUBLISHED") {
      const message = validatePublishableContent(input.content);
      if (message) throw new ProjectServiceError("INVALID_CONTENT", message);
    }
  }
  const updated = await repository.updateIfRevision(
    ownerId,
    projectId,
    input.baseRevision,
    input,
  );
  if (updated) return updated;

  const current = await repository.findOwned(ownerId, projectId);
  if (!current) {
    throw new ProjectServiceError("NOT_FOUND", "Không tìm thấy thiệp thuộc tài khoản này.");
  }
  throw new ProjectServiceError(
    "CONFLICT",
    "Thiệp đã được cập nhật ở nơi khác.",
    current,
  );
}

export async function deleteOwnedProject(
  ownerId: string,
  projectId: string,
  confirmationId: string,
  baseRevision: number,
  repository: ProjectRepository,
) {
  if (confirmationId !== projectId) {
    throw new ProjectServiceError("BAD_CONFIRMATION", "Xác nhận xóa không hợp lệ.");
  }
  const deleted = await repository.deleteIfRevision(ownerId, projectId, baseRevision);
  if (deleted) return;

  const current = await repository.findOwned(ownerId, projectId);
  if (!current) {
    throw new ProjectServiceError("NOT_FOUND", "Không tìm thấy thiệp thuộc tài khoản này.");
  }
  throw new ProjectServiceError(
    "CONFLICT",
    "Thiệp đã thay đổi. Hãy tải lại trước khi xóa.",
    current,
  );
}
