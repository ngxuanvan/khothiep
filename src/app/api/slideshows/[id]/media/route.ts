import { z } from "zod";
import { apiErrorResponse, assertSameOrigin, requireApiUserId } from "@/lib/api-security";
import { safeSlideshow, uploadSlideshowAsset } from "@/lib/slideshow-service";
import { assertMultipartRequestSize } from "@/lib/media-validation";
import { ensureMediaStorageReady } from "@/lib/media-storage";
import { assertPublicRateLimit } from "@/lib/public-rate-limit";
export async function POST(request: Request, { params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    try {
        assertSameOrigin(request);
        const owner = await requireApiUserId();
        ensureMediaStorageReady();
        assertMultipartRequestSize(request);
        await assertPublicRateLimit({ action: "slide:upload", key: owner, limit: 60, windowMs: 60000 });
        const form = await request.formData(), file = form.get("file"), type = z.enum(["image", "audio"]).parse(form.get("mediaType")), revision = z.coerce.number().int().positive().parse(form.get("baseRevision"));
        if (!(file instanceof File))
            return Response.json({ error: "Hãy chọn tệp cần tải." }, { status: 400 });
        const replace = z.string().min(1).max(100).optional().parse(form.get("replaceAssetId") ?? undefined);
        return Response.json({ slideshow: safeSlideshow(await uploadSlideshowAsset(owner, (await params).id, revision, file, type, replace)) }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
    }
    catch (e) {
        return apiErrorResponse(e);
    }
}
