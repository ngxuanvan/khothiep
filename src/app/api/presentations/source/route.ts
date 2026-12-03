import { z } from "zod";
import { apiErrorResponse, assertSameOrigin, readBoundedJson, requireApiUserId } from "@/lib/api-security";
import { defaultPresentation, templateKeySchema } from "@/lib/presentation-document";
import { ownedWeddingSnapshot } from "@/lib/presentation-service";
const inputSchema = z.object({ projectId: z.string().min(1).max(100), templateKey: templateKeySchema }).strict();
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    const input = inputSchema.parse(await readBoundedJson(request));
    const content = await ownedWeddingSnapshot(ownerId, input.projectId, defaultPresentation(input.templateKey));
    return Response.json({ content }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return apiErrorResponse(error); }
}
