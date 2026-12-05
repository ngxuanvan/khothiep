import {
  apiErrorResponse,
  assertSameOrigin,
  readBoundedJson,
  requireApiUserId,
  toSafeProject,
} from "@/lib/api-security";
import { prismaProjectRepository } from "@/lib/project-repository";
import { assertRateLimit } from "@/lib/rate-limit";
import { getTemplateBySlug } from "@/lib/templates";
import { importDraftsSchema } from "@/lib/wedding-project-schema";
import { importLocalDrafts } from "@/lib/wedding-project-service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    await assertRateLimit(`${ownerId}:projects:import`, 6);
    const input = importDraftsSchema.parse(await readBoundedJson(request));

    if (input.drafts.some((draft) => !getTemplateBySlug(draft.templateSlug))) {
      return Response.json({ error: "Có bản nháp dùng mẫu thiệp không tồn tại." }, { status: 400 });
    }

    const results = await importLocalDrafts(ownerId, input.drafts, prismaProjectRepository);
    return Response.json({
      results: results.map((result) => ({
        clientDraftId: result.clientDraftId,
        status: result.status,
        project: toSafeProject(result.project),
      })),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
