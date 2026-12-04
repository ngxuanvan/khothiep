import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getSlideshowTemplate, slideshowTemplates } from "@/lib/slideshow-document";
import { demoSlideshow, slideshowDemoAssets } from "@/lib/slideshow-demo";
import { SlideshowPlayer } from "@/components/slideshow/slideshow-player";
export function generateStaticParams() { return slideshowTemplates.map(t => ({ templateSlug: t.key })); }
export default async function TemplatePage({ params }: {
    params: Promise<{
        templateSlug: string;
    }>;
}) { const template = getSlideshowTemplate((await params).templateSlug); if (!template)
    notFound(); return <><SiteHeader /><main id="noi-dung-chinh" className="bg-[#f7f3f4] px-4 pb-16 pt-32"><div className="mx-auto max-w-6xl"><Link className="text-sm text-[#746970]" href="/slide-anh-cuoi">← Thư viện slide ảnh</Link><div className="my-6 flex flex-wrap items-center justify-between gap-4"><div><h1 className="font-heading text-3xl">{template.name}</h1><p className="mt-2 text-sm text-[#746970]">{template.description}</p></div><Link href={`/tao-slide-anh-cuoi/${template.key}`} className="inline-flex min-h-12 items-center rounded-full bg-brand-contrast px-6 text-sm font-semibold text-white">Dùng mẫu này</Link></div><SlideshowPlayer templateKey={template.key} content={demoSlideshow(template.key)} assets={slideshowDemoAssets} aspectRatio="16:9" preview/><p className="mt-4 text-sm text-[#746970]">Ảnh minh họa nguyên bản. Thiết kế mới bắt đầu với album trống; hãy thêm ảnh của bạn.</p></div></main><SiteFooter /></>; }
