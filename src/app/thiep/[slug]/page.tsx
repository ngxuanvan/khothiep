import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvitationRenderer } from "@/components/invitation/invitation-renderer";
import { PublicRsvpForm, PublicWishForm } from "@/components/invitation/public-interactions";
import type { SafeMediaAsset } from "@/lib/media-assets";
import { findPublicInvitation } from "@/lib/public-invitation-repository";
import { getTemplateBySlug } from "@/lib/templates";
import { invitationContentSchema } from "@/lib/wedding-project-schema";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await findPublicInvitation(slug);
  if (!project) return { title: "Thiệp không khả dụng", robots: { index: false, follow: false } };
  const content = invitationContentSchema.safeParse(project.content);
  const title = content.success ? `Thiệp cưới ${content.data.groom} & ${content.data.bride}` : project.title;
  return {
    title,
    description: content.success ? `Trân trọng mời bạn đến chung vui cùng ${content.data.groom} và ${content.data.bride}.` : undefined,
    robots: project.seoIndexEnabled ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function PublicInvitationPage({ params }: PageProps) {
  const { slug } = await params;
  const project = await findPublicInvitation(slug);
  if (!project) notFound();
  const template = getTemplateBySlug(project.templateSlug);
  const content = invitationContentSchema.safeParse(project.content);
  if (!template || !content.success) notFound();

  const mediaAssets: SafeMediaAsset[] = project.mediaAssets.map((asset) => ({
    id: asset.id,
    kind: asset.kind,
    originalFilename: "",
    contentType: asset.contentType,
    bytes: asset.bytes,
    width: asset.width,
    height: asset.height,
    durationSeconds: asset.durationSeconds,
    sortOrder: asset.sortOrder,
    enabled: asset.enabled,
    url: `/api/public/invitations/${slug}/media/${asset.id}`,
    createdAt: asset.createdAt.toISOString(),
    updatedAt: asset.updatedAt.toISOString(),
  }));
  const invitationData = {
    ...content.data,
    wishes: project.weddingWishes.map((wish) => ({ name: wish.guestName, message: wish.message })),
  };

  return (
    <InvitationRenderer
      template={template}
      invitationData={invitationData}
      mode="published"
      mediaAssets={mediaAssets}
      rsvpForm={<PublicRsvpForm slug={slug} />}
      wishForm={<PublicWishForm slug={slug} />}
      wishesEnabled={project.wishesEnabled}
      rsvpEnabled={project.rsvpEnabled}
    />
  );
}
