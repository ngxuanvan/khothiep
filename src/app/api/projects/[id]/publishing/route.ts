import { apiErrorResponse, assertSameOrigin, readBoundedJson, requireApiUserId, toSafeProject } from "@/lib/api-security";
import { prisma } from "@/lib/prisma";
import { publishingActionSchema } from "@/lib/public-interaction-schema";
import { updatePublishing } from "@/lib/publishing-service";
import { assertRateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const ownerId = await requireApiUserId();
    const { id } = await context.params;
    const project = await prisma.weddingProject.findFirst({ where: { id, ownerId } });
    if (!project) return Response.json({ error: "Không tìm thấy thiệp." }, { status: 404 });
    return Response.json({ project: toSafeProject(project) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    await assertRateLimit(`${ownerId}:publishing:update`, 30);
    const { id } = await context.params;
    const input = publishingActionSchema.parse(await readBoundedJson(request));
    const project = await updatePublishing({ ownerId, projectId: id, ...input });
    return Response.json({ project: toSafeProject(project) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
