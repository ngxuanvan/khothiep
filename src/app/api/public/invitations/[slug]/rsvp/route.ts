import { apiErrorResponse, assertSameOrigin, readBoundedJson } from "@/lib/api-security";
import { getClientAddress } from "@/lib/client-address";
import { secureHash } from "@/lib/email-otp-crypto";
import { withPublicInteraction } from "@/lib/public-interaction-service";
import { publicRsvpSchema } from "@/lib/public-interaction-schema";
import { requirePublicProject } from "@/lib/public-invitation-repository";
import { assertPublicRateLimit } from "@/lib/public-rate-limit";

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const { slug } = await context.params;
    const project = await requirePublicProject(slug);
    if (!project || !project.rsvpEnabled) return Response.json({ error: "Thiệp hiện không nhận xác nhận tham dự." }, { status: 404 });
    const address = getClientAddress(request);
    await Promise.all([
      assertPublicRateLimit({ action: `rsvp:${project.id}`, key: address, limit: 8, windowMs: 15 * 60_000 }),
      assertPublicRateLimit({ action: `rsvp:${project.id}`, key: "project-budget", limit: 200, windowMs: 60_000 }),
    ]);
    const input = publicRsvpSchema.parse(await readBoundedJson(request));
    const submissionKeyHash = secureHash(`rsvp:${project.id}:${input.clientToken}`);
    await withPublicInteraction(project.id, "rsvp", (tx) => tx.rsvpResponse.upsert({
      where: { projectId_submissionKeyHash: { projectId: project.id, submissionKeyHash } },
      create: { projectId: project.id, submissionKeyHash, guestName: input.guestName, attendance: input.attendance, guestCount: input.guestCount, message: input.message || null },
      update: { guestName: input.guestName, attendance: input.attendance, guestCount: input.guestCount, message: input.message || null },
    }));
    return Response.json({ message: "Cảm ơn bạn đã gửi xác nhận tham dự." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
