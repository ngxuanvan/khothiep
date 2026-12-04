import { apiErrorResponse, assertSameOrigin, readBoundedJson, requireApiUserId } from "@/lib/api-security";
import { prisma } from "@/lib/prisma";
import { createSlideshow, safeSlideshow } from "@/lib/slideshow-service";
import { assertPublicRateLimit } from "@/lib/public-rate-limit";
export async function GET() { try {
    const ownerId = await requireApiUserId();
    return Response.json({ slideshows: (await prisma.slideshowProject.findMany({ where: { ownerId }, include: { assets: true }, orderBy: { updatedAt: "desc" } })).map(safeSlideshow) }, { headers: { "Cache-Control": "private, no-store" } });
}
catch (e) {
    return apiErrorResponse(e);
} }
export async function POST(request: Request) { try {
    assertSameOrigin(request);
    const owner = await requireApiUserId();
    await assertPublicRateLimit({ action: "slide:create", key: owner, limit: 10, windowMs: 60000 });
    return Response.json({ slideshow: safeSlideshow(await createSlideshow(owner, await readBoundedJson(request))) }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
}
catch (e) {
    return apiErrorResponse(e);
} }
