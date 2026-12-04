import { apiErrorResponse, assertSameOrigin, readBoundedJson, requireApiUserId } from "@/lib/api-security";
import { prisma } from "@/lib/prisma";
import { ownerInteractionActionSchema } from "@/lib/public-interaction-schema";
import { assertRateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

async function owned(ownerId: string, id: string) {
  return prisma.weddingProject.findFirst({ where: { id, ownerId }, select: { id: true } });
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const ownerId = await requireApiUserId();
    const { id } = await context.params;
    if (!await owned(ownerId, id)) return Response.json({ error: "Không tìm thấy thiệp." }, { status: 404 });
    const [rsvps, wishes] = await Promise.all([
      prisma.rsvpResponse.findMany({ where: { projectId: id }, orderBy: { updatedAt: "desc" }, select: { id: true, guestName: true, attendance: true, guestCount: true, message: true, createdAt: true, updatedAt: true } }),
      prisma.weddingWish.findMany({ where: { projectId: id }, orderBy: { updatedAt: "desc" }, select: { id: true, guestName: true, status: true, message: true, createdAt: true, updatedAt: true } }),
    ]);
    return Response.json({ rsvps, wishes }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    await assertRateLimit(`${ownerId}:interactions:update`, 60);
    const { id } = await context.params;
    if (!await owned(ownerId, id)) return Response.json({ error: "Không tìm thấy thiệp." }, { status: 404 });
    const input = ownerInteractionActionSchema.parse(await readBoundedJson(request));
    if (input.action === "delete-rsvp") {
      await prisma.rsvpResponse.deleteMany({ where: { id: input.id, projectId: id } });
    } else if (input.action === "delete-wish") {
      await prisma.weddingWish.deleteMany({ where: { id: input.id, projectId: id } });
    } else {
      await prisma.weddingWish.updateMany({ where: { id: input.id, projectId: id }, data: { status: input.status } });
    }
    return Response.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
