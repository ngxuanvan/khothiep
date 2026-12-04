import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { PresentationPlayer } from "@/components/presentation/presentation-player";
import { demoPresentation, getLedTemplate, ledTemplates } from "@/lib/presentation-document";
export function generateStaticParams() { return ledTemplates.map(t => ({ templateSlug: t.key })); }
export default async function LedTemplatePage({ params }: { params: Promise<{ templateSlug: string }> }) {
  const { templateSlug } = await params; const template = getLedTemplate(templateSlug);
  if (!template) notFound();
  return <><SiteHeader /><main id="noi-dung-chinh" className="bg-[#f7f3f4] px-4 pb-16 pt-32 sm:px-6"><div className="mx-auto max-w-6xl"><Link href="/man-hinh-led" className="text-sm text-[#746970]">← Thư viện màn hình LED</Link><div className="my-6 flex flex-wrap items-center justify-between gap-4"><div><h1 className="font-heading text-3xl">{template.name}</h1><p className="mt-2 text-sm text-[#746970]">{template.description}</p></div><Link href={`/tao-man-hinh-led/${template.key}`} className="inline-flex min-h-12 items-center rounded-full bg-brand-contrast px-6 text-sm font-semibold text-white">Dùng mẫu này</Link></div><PresentationPlayer templateKey={template.key} content={demoPresentation(template.key)} aspectRatio="16:9" preview /><p className="mt-4 text-sm text-[#746970]">Dữ liệu minh họa. Animation đang chạy thật, có thể tạm dừng hoặc mở toàn màn hình.</p></div></main><SiteFooter /></>;
}
