import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { publicPresentation } from "@/lib/presentation-service";
import type { PresentationAspectRatio } from "@/lib/presentation-document";
import { PresentationPlayer } from "@/components/presentation/presentation-player";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Màn hình ngày cưới", robots: { index: false, follow: false } };
export default async function PublicLedPage({ params }: { params: Promise<{ publicSlug: string }> }) {
  const { publicSlug } = await params;
  const presentation = await publicPresentation(publicSlug);
  if (!presentation) notFound();
  return <main id="noi-dung-chinh"><PresentationPlayer templateKey={presentation.templateKey} content={presentation.content} aspectRatio={presentation.aspectRatio as PresentationAspectRatio} /></main>;
}
