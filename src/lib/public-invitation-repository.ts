import { prisma } from "@/lib/prisma";
import { isPubliclyAvailable, isValidPublicSlug } from "@/lib/public-invitation";

export async function findPublicInvitation(slug: string) {
  if (!isValidPublicSlug(slug)) return null;
  const project = await prisma.weddingProject.findUnique({
    where: { publicSlug: slug },
    include: {
      mediaAssets: { orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }] },
      weddingWishes: {
        where: { status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, guestName: true, message: true, createdAt: true },
      },
    },
  });
  if (!project || !isPubliclyAvailable(project.status, project.expiresAt)) return null;
  return { ...project, weddingWishes: project.wishesEnabled ? project.weddingWishes : [] };
}

export async function requirePublicProject(slug: string) {
  if (!isValidPublicSlug(slug)) return null;
  const project = await prisma.weddingProject.findUnique({
    where: { publicSlug: slug },
    select: { id: true, status: true, expiresAt: true, wishesEnabled: true, rsvpEnabled: true },
  });
  if (!project || !isPubliclyAvailable(project.status, project.expiresAt)) return null;
  return project;
}
