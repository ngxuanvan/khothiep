import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvitationRenderer } from "@/components/invitation/invitation-renderer";
import {
  getDemoInvitationData,
  getTemplateBySlug,
  weddingTemplates,
} from "@/lib/templates";

interface InvitationDemoPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return weddingTemplates.map((template) => ({ slug: template.slug }));
}

export async function generateMetadata({ params }: InvitationDemoPageProps): Promise<Metadata> {
  const { slug } = await params;
  const template = getTemplateBySlug(slug);

  return {
    title: template ? `Thiệp mẫu ${template.name}` : "Thiệp mẫu không tồn tại",
    description: template ? `Bản demo thiệp cưới ${template.name} của KhoThiệp.` : undefined,
    robots: { index: false, follow: false },
  };
}

export default async function InvitationDemoPage({ params }: InvitationDemoPageProps) {
  const { slug } = await params;
  const template = getTemplateBySlug(slug);
  const invitationData = getDemoInvitationData(slug);

  if (!template || !invitationData) notFound();

  return <InvitationRenderer template={template} invitationData={invitationData} />;
}
