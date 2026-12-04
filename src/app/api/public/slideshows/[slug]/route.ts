import { publicSlideshow } from "@/lib/slideshow-service";
import { apiErrorResponse } from "@/lib/api-security";
export async function GET(_request: Request, { params }: {
    params: Promise<{
        slug: string;
    }>;
}) { try {
    const slideshow = await publicSlideshow((await params).slug);
    return Response.json(slideshow ? { slideshow } : { error: "Slide ảnh không còn khả dụng." }, { status: slideshow ? 200 : 404, headers: { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" } });
}
catch (e) {
    return apiErrorResponse(e);
} }
