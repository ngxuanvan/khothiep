import { apiErrorResponse, assertSameOrigin, readBoundedJson, requireApiUserId } from "@/lib/api-security";
import { prisma } from "@/lib/prisma";
import { createPresentation, safePresentation } from "@/lib/presentation-service";
import { createPresentationSchema } from "@/lib/presentation-document";
import { assertPublicRateLimit } from "@/lib/public-rate-limit";

export async function GET() {
  try {
    const ownerId = await requireApiUserId();
    const rows = await prisma.presentationProject.findMany({ where: { ownerId }, orderBy: { updatedAt: "desc" } });
    return Response.json({ presentations: rows.map(safePresentation) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return apiErrorResponse(error); }
}
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    await assertPublicRateLimit({ action: "led:create", key: ownerId, limit: 10, windowMs: 60_000 });
    const input = createPresentationSchema.parse(await readBoundedJson(request));
    const row = await createPresentation(ownerId, input);
    return Response.json({ presentation: safePresentation(row) }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return apiErrorResponse(error); }
}
