import { apiErrorResponse, assertSameOrigin, readBoundedJson, requireApiUserId } from "@/lib/api-security";
import { ownedPresentation, safePresentation, updatePresentation } from "@/lib/presentation-service";
import { updatePresentationSchema } from "@/lib/presentation-document";
import { assertPublicRateLimit } from "@/lib/public-rate-limit";
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
  try {
    const ownerId = await requireApiUserId();
    const { id } = await params;
    return Response.json({ presentation: safePresentation(await ownedPresentation(ownerId, id)) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return apiErrorResponse(error); }
}
export async function PATCH(request: Request, { params }: Context) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    await assertPublicRateLimit({ action: "led:update", key: ownerId, limit: 60, windowMs: 60_000 });
    const { id } = await params;
    const input = updatePresentationSchema.parse(await readBoundedJson(request));
    const row = await updatePresentation(ownerId, id, input);
    return Response.json({ presentation: safePresentation(row) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return apiErrorResponse(error); }
}
