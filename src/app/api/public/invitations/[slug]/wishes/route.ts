import { apiErrorResponse, assertSameOrigin, readBoundedJson } from "@/lib/api-security";
import { getClientAddress } from "@/lib/client-address";
import { secureHash } from "@/lib/email-otp-crypto";
import { withPublicInteraction } from "@/lib/public-interaction-service";
import { publicWishSchema } from "@/lib/public-interaction-schema";
import { requirePublicProject } from "@/lib/public-invitation-repository";
import { assertPublicRateLimit } from "@/lib/public-rate-limit";

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const { slug } = await context.params;
    const project = await requirePublicProject(slug);
    if (!project || !project.wishesEnabled) return Response.json({ error: "Sổ lời chúc hiện không nhận nội dung mới." }, { status: 404 });
    const address = getClientAddress(request);
    await Promise.all([
      assertPublicRateLimit({ action: `wish:${project.id}`, key: address, limit: 5, windowMs: 15 * 60_000 }),
      assertPublicRateLimit({ action: `wish:${project.id}`, key: "project-budget", limit: 100, windowMs: 60_000 }),
    ]);
    const input = publicWishSchema.parse(await readBoundedJson(request));
    const submissionKeyHash = secureHash(`wish:${project.id}:${input.clientToken}`);
    await withPublicInteraction(project.id, "wish", (tx) => tx.weddingWish.upsert({
      where: { projectId_submissionKeyHash: { projectId: project.id, submissionKeyHash } },
      create: { projectId: project.id, submissionKeyHash, guestName: input.guestName, message: input.message },
      update: { guestName: input.guestName, message: input.message, status: "PENDING" },
    }));
    return Response.json({ message: "Cảm ơn lời chúc của bạn. Nội dung sẽ hiển thị sau khi chủ thiệp duyệt." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
