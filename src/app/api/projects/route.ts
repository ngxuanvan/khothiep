import {
  apiErrorResponse,
  assertSameOrigin,
  readBoundedJson,
  requireApiUserId,
  toSafeProject,
} from "@/lib/api-security";
import { createOwnedProject, listOwnedProjects } from "@/lib/project-repository";
import { assertRateLimit } from "@/lib/rate-limit";
import { getTemplateBySlug } from "@/lib/templates";
import { createProjectSchema } from "@/lib/wedding-project-schema";

export async function GET() {
  try {
    const ownerId = await requireApiUserId();
    await assertRateLimit(`${ownerId}:projects:list`, 60);
    const projects = await listOwnedProjects(ownerId);
    return Response.json({ projects: projects.map(toSafeProject) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    await assertRateLimit(`${ownerId}:projects:create`, 10);
    const input = createProjectSchema.parse(await readBoundedJson(request));
    if (!getTemplateBySlug(input.templateSlug)) {
      return Response.json({ error: "Mẫu thiệp không tồn tại." }, { status: 400 });
    }
    const project = await createOwnedProject(ownerId, input);
    return Response.json({ project: toSafeProject(project) }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
