import {
  apiErrorResponse,
  assertSameOrigin,
  readBoundedJson,
  requireApiUserId,
  toSafeProject,
} from "@/lib/api-security";
import { prismaProjectRepository } from "@/lib/project-repository";
import { assertRateLimit } from "@/lib/rate-limit";
import { deleteProjectSchema, updateProjectSchema } from "@/lib/wedding-project-schema";
import { deleteOwnedProject, updateOwnedProject } from "@/lib/wedding-project-service";

interface ProjectRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: ProjectRouteContext) {
  try {
    const ownerId = await requireApiUserId();
    await assertRateLimit(`${ownerId}:projects:read`, 90);
    const { id } = await params;
    const project = await prismaProjectRepository.findOwned(ownerId, id);
    if (!project) return Response.json({ error: "Không tìm thấy thiệp." }, { status: 404 });
    return Response.json({ project: toSafeProject(project) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: ProjectRouteContext) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    await assertRateLimit(`${ownerId}:projects:update`, 60);
    const { id } = await params;
    const input = updateProjectSchema.parse(await readBoundedJson(request));
    const project = await updateOwnedProject(ownerId, id, input, prismaProjectRepository);
    return Response.json({ project: toSafeProject(project) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: ProjectRouteContext) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    await assertRateLimit(`${ownerId}:projects:delete`, 10);
    const { id } = await params;
    const input = deleteProjectSchema.parse(await readBoundedJson(request));
    await deleteOwnedProject(
      ownerId,
      id,
      input.confirmationId,
      input.baseRevision,
      prismaProjectRepository,
    );
    return new Response(null, { status: 204 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
