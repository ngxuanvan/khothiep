import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvitationEditor } from "@/components/editor/invitation-editor";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  getDemoInvitationData,
  getTemplateBySlug,
  weddingTemplates,
} from "@/lib/templates";

interface EditorPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return weddingTemplates.map((template) => ({ slug: template.slug }));
}

export async function generateMetadata({ params }: EditorPageProps): Promise<Metadata> {
  const { slug } = await params;
  const template = getTemplateBySlug(slug);

  return {
    title: template ? `Tạo thiệp với ${template.name}` : "Không tìm thấy mẫu thiệp",
    description: template
      ? `Chỉnh sửa nội dung và xem trước trực tiếp mẫu thiệp ${template.name}.`
      : undefined,
    robots: { index: false, follow: false },
  };
}

export default async function EditorPage({ params }: EditorPageProps) {
  const { slug } = await params;
  const template = getTemplateBySlug(slug);
  const initialData = getDemoInvitationData(slug);

  if (!template || !initialData) notFound();

  return (
    <>
      <SiteHeader />
      <InvitationEditor template={template} initialData={initialData} />
      <SiteFooter />
    </>
  );
}
