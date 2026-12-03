import type { Prisma, WeddingProjectStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  InvitationContent,
  LocalDraftImport,
} from "@/lib/wedding-project-schema";
import type { ProjectRecord, ProjectRepository } from "@/lib/wedding-project-service";

function toProjectRecord(value: {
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
  content: Prisma.JsonValue;
  contentVersion: number;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  expiresAt: Date | null;
}) {
  return value as ProjectRecord;
}

export const prismaProjectRepository: ProjectRepository = {
  async findOwned(ownerId, projectId) {
    const project = await prisma.weddingProject.findFirst({
      where: { id: projectId, ownerId },
    });
    return project ? toProjectRecord(project) : null;
  },

  async findByClientDraftId(ownerId, clientDraftId) {
    const project = await prisma.weddingProject.findUnique({
      where: { ownerId_clientDraftId: { ownerId, clientDraftId } },
    });
    return project ? toProjectRecord(project) : null;
  },

  async create(ownerId, input: LocalDraftImport) {
    try {
      const project = await prisma.weddingProject.create({
        data: {
          ownerId,
          clientDraftId: input.clientDraftId,
          title: input.title,
          templateSlug: input.templateSlug,
          templateVersion: input.templateVersion,
          contentVersion: input.contentVersion,
          content: input.content as Prisma.InputJsonValue,
        },
      });
      return toProjectRecord(project);
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
        const existing = await prisma.weddingProject.findUnique({
          where: { ownerId_clientDraftId: { ownerId, clientDraftId: input.clientDraftId } },
        });
        if (existing) return toProjectRecord(existing);
      }
      throw error;
    }
  },

  async updateIfRevision(ownerId, projectId, baseRevision, input) {
    return prisma.$transaction(async (transaction) => {
      const data: Prisma.WeddingProjectUpdateManyMutationInput = {
        revision: { increment: 1 },
      };
      if (input.title !== undefined) data.title = input.title;
      if (input.content !== undefined) data.content = input.content as Prisma.InputJsonValue;

      const result = await transaction.weddingProject.updateMany({
        where: { id: projectId, ownerId, revision: baseRevision },
        data,
      });
      if (result.count !== 1) return null;
      const updated = await transaction.weddingProject.findUniqueOrThrow({ where: { id: projectId } });
      return toProjectRecord(updated);
    });
  },

  async deleteIfRevision(ownerId, projectId, baseRevision) {
    const result = await prisma.weddingProject.deleteMany({
      where: { id: projectId, ownerId, revision: baseRevision },
    });
    return result.count === 1;
  },
};

export async function listOwnedProjects(ownerId: string) {
  const projects = await prisma.weddingProject.findMany({
    where: { ownerId },
    orderBy: { updatedAt: "desc" },
  });
  return projects.map(toProjectRecord);
}

export async function createOwnedProject(
  ownerId: string,
  input: {
    title: string;
    templateSlug: string;
    content: InvitationContent;
  },
) {
  const project = await prisma.weddingProject.create({
    data: {
      ownerId,
      title: input.title,
      templateSlug: input.templateSlug,
      content: input.content as Prisma.InputJsonValue,
    },
  });
  return toProjectRecord(project);
}
