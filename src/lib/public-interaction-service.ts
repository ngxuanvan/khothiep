import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiRequestError } from "@/lib/request-security";
import { isPubliclyAvailable } from "@/lib/public-invitation";

// Serialize submissions with publish/settings updates on the same row. A request
// cannot pass the policy check and then write after an unpublish has committed.
export async function withPublicInteraction<T>(projectId: string, kind: "rsvp" | "wish", write: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "WeddingProject" WHERE "id" = ${projectId} FOR UPDATE`;
    const project = await tx.weddingProject.findUnique({ where: { id: projectId } });
    if (!project || !isPubliclyAvailable(project.status, project.expiresAt) || !(kind === "wish" ? project.wishesEnabled : project.rsvpEnabled)) {
      throw new ApiRequestError(404, "Thiệp hiện không nhận phản hồi này.");
    }
    return write(tx);
  });
}
