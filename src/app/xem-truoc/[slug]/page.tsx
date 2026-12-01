import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PreviewShell } from "@/components/templates/preview-shell";
import { getTemplateBySlug, weddingTemplates } from "@/lib/templates";

interface PreviewPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return weddingTemplates.map((template) => ({ slug: template.slug }));
}

export async function generateMetadata({ params }: PreviewPageProps): Promise<Metadata> {
  const { slug } = await params;
  const template = getTemplateBySlug(slug);

  return {
    title: template ? `Xem trước ${template.name}` : "Không tìm thấy bản xem trước",
    description: template
      ? `Xem trực tiếp mẫu thiệp cưới ${template.name} trên khung điện thoại và máy tính.`
      : undefined,
    robots: { index: false, follow: false },
  };
}

export default async function PreviewPage({ params }: PreviewPageProps) {
  const { slug } = await params;
  const template = getTemplateBySlug(slug);

  if (!template) notFound();

  return <PreviewShell template={template} />;
}
