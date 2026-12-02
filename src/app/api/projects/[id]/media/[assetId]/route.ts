import {
  apiErrorResponse,
  assertSameOrigin,
  requireApiUserId,
} from "@/lib/api-security";
import { deleteOwnedMedia } from "@/lib/media-service";

type MediaItemRouteContext = { params: Promise<{ id: string; assetId: string }> };

export async function DELETE(request: Request, context: MediaItemRouteContext) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    const { id, assetId } = await context.params;
    await deleteOwnedMedia(ownerId, id, assetId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
