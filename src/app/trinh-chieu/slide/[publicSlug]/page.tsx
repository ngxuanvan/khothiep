import { notFound } from "next/navigation";
import { publicSlideshow } from "@/lib/slideshow-service";
import { SlideshowPlayer } from "@/components/slideshow/slideshow-player";
import type { SlideshowTemplateKey } from "@/lib/slideshow-document";
import type { PresentationAspectRatio } from "@/lib/presentation-document";
export const dynamic = "force-dynamic";
export const metadata = { title: "Câu chuyện ngày cưới", robots: { index: false, follow: false } };
export default async function PublicSlideshowPage({ params }: {
    params: Promise<{
        publicSlug: string;
    }>;
}) { const data = await publicSlideshow((await params).publicSlug); if (!data)
    notFound(); return <main id="noi-dung-chinh"><SlideshowPlayer templateKey={data.templateKey as SlideshowTemplateKey} content={data.content} assets={data.assets} aspectRatio={data.aspectRatio as PresentationAspectRatio}/></main>; }
