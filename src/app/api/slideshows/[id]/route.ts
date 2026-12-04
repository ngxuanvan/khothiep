import { apiErrorResponse, assertSameOrigin, readBoundedJson, requireApiUserId } from "@/lib/api-security";
import { ownedSlideshow, safeSlideshow, updateSlideshow } from "@/lib/slideshow-service";
import { assertPublicRateLimit } from "@/lib/public-rate-limit";
type Context = {
    params: Promise<{
        id: string;
    }>;
};
export async function GET(_request: Request, { params }: Context) { try {
    return Response.json({ slideshow: safeSlideshow(await ownedSlideshow(await requireApiUserId(), (await params).id)) }, { headers: { "Cache-Control": "private, no-store" } });
}
catch (e) {
    return apiErrorResponse(e);
} }
export async function PATCH(request: Request, { params }: Context) { try {
    assertSameOrigin(request);
    const owner = await requireApiUserId();
    await assertPublicRateLimit({ action: "slide:update", key: owner, limit: 60, windowMs: 60000 });
    return Response.json({ slideshow: safeSlideshow(await updateSlideshow(owner, (await params).id, await readBoundedJson(request))) }, { headers: { "Cache-Control": "private, no-store" } });
}
catch (e) {
    return apiErrorResponse(e);
} }
