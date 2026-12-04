import { z } from "zod";
import { apiErrorResponse, assertSameOrigin, readBoundedJson, requireApiUserId } from "@/lib/api-security";
import { deleteSlideshowAsset, safeSlideshow } from "@/lib/slideshow-service";
export async function DELETE(request: Request, { params }: {
    params: Promise<{
        id: string;
        assetId: string;
    }>;
}) { try {
    assertSameOrigin(request);
    const owner = await requireApiUserId(), { id, assetId } = await params;
    const input = z.object({ baseRevision: z.number().int().positive() }).strict().parse(await readBoundedJson(request));
    return Response.json({ slideshow: safeSlideshow(await deleteSlideshowAsset(owner, id, input.baseRevision, assetId)) }, { headers: { "Cache-Control": "private, no-store" } });
}
catch (e) {
    return apiErrorResponse(e);
} }
