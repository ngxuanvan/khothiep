import { apiErrorResponse } from "@/lib/api-security";
import { slideshowMedia } from "@/lib/slideshow-service";
import { slideshowMediaResponse } from "@/lib/slideshow-media-response";
export async function GET(request: Request, { params }: {
    params: Promise<{
        slug: string;
        assetId: string;
    }>;
}) { try {
    const { slug, assetId } = await params;
    const { asset, buffer } = await slideshowMedia(null, slug, assetId);
    return slideshowMediaResponse(request, buffer, asset.contentType);
}
catch (e) {
    return apiErrorResponse(e);
} }
