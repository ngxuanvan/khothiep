import { apiErrorResponse, requireApiUserId } from "@/lib/api-security";
import { slideshowMedia } from "@/lib/slideshow-service";
import { slideshowMediaResponse } from "@/lib/slideshow-media-response";
export async function GET(request: Request, { params }: {
    params: Promise<{
        id: string;
        assetId: string;
    }>;
}) { try {
    const owner = await requireApiUserId(), { id, assetId } = await params;
    const { asset, buffer } = await slideshowMedia(owner, id, assetId);
    return slideshowMediaResponse(request, buffer, asset.contentType);
}
catch (e) {
    return apiErrorResponse(e);
} }
