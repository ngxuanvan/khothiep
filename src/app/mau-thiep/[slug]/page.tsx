import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TemplateCard } from "@/components/templates/template-card";
import { UseTemplateButton } from "@/components/templates/use-template-button";
import {
  categoryLabels,
  getRelatedTemplates,
  getTemplateBySlug,
  sectionLabels,
  tierDetails,
  weddingTemplates,
} from "@/lib/templates";

interface TemplateDetailPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return weddingTemplates.map((template) => ({ slug: template.slug }));
}

export async function generateMetadata({ params }: TemplateDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const template = getTemplateBySlug(slug);

  if (!template) {
    return { title: "Không tìm thấy mẫu thiệp" };
  }

  return {
    title: template.name,
    description: template.description,
    openGraph: {
      title: `${template.name} — Mẫu thiệp cưới KhoThiệp`,
      description: template.description,
      images: [{ url: template.thumbnail, alt: template.thumbnailAlt }],
    },
  };
}

export default async function TemplateDetailPage({ params }: TemplateDetailPageProps) {
  const { slug } = await params;
  const template = getTemplateBySlug(slug);

  if (!template) notFound();

  const relatedTemplates = getRelatedTemplates(template);

  return (
    <>
      <SiteHeader />
      <main id="noi-dung-chinh" className="bg-[#fff9f7] pt-28 sm:pt-32">
        <section className="px-4 pb-16 pt-8 sm:px-6 sm:pb-20 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Link
              href="/mau-thiep"
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-[#5f585c] transition-colors hover:bg-white hover:text-brand"
            >
              <span aria-hidden="true">←</span>
              Trở lại thư viện mẫu
            </Link>

            <div className="mt-5 grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)] lg:gap-12">
              <div className="lg:sticky lg:top-28">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[32px] bg-[#eee8e9] sm:aspect-[16/12] lg:aspect-[4/5]">
                  <Image
                    src={template.thumbnail}
                    alt={template.thumbnailAlt}
                    fill
                    loading="eager"
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    className="object-cover"
                  />
                  <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/95 p-4 sm:inset-x-6 sm:bottom-6">
                    <p className="text-sm font-semibold text-[#1c171a]">Bản xem trước trực tiếp</p>
                    <Link
                      href={`/xem-truoc/${template.slug}`}
                      className="inline-flex min-h-11 items-center rounded-full bg-[#1c171a] px-5 text-sm font-semibold text-white transition-colors hover:bg-black"
                    >
                      Mở live preview
                    </Link>
                  </div>
                </div>
              </div>

              <div className="lg:py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#fff1f2] px-3 py-1.5 text-sm font-semibold text-brand">
                    {categoryLabels[template.category]}
                  </span>
                  <span className="rounded-full bg-[#1c171a] px-3 py-1.5 text-sm font-bold text-white">
                    {template.tier}
                  </span>
                </div>

                <h1 className="mt-5 font-heading text-4xl leading-tight tracking-[-0.03em] text-[#1c171a] sm:text-5xl">
                  {template.name}
                </h1>
                <p className="mt-5 text-base leading-relaxed text-[#5f585c] sm:text-lg">
                  {template.description}
                </p>

                <div className="mt-8 rounded-[28px] bg-white p-6 ring-1 ring-black/[0.06] sm:p-7">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="text-sm text-[#7a7276]">Gói yêu cầu</p>
                      <p className="mt-1 text-xl font-bold text-[#1c171a]">
                        {tierDetails[template.tier].label}
                      </p>
                    </div>
                    <p className="font-heading text-3xl text-brand">
                      {tierDetails[template.tier].price}
                    </p>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#5f585c]">
                    {tierDetails[template.tier].description} Chưa triển khai thanh toán trong Sprint này.
                  </p>
                </div>

                <div className="mt-8">
                  <h2 className="font-heading text-2xl text-[#1c171a]">Điểm nổi bật</h2>
                  <ul className="mt-4 space-y-3">
                    {template.highlights.map((highlight) => (
                      <li key={highlight} className="flex items-start gap-3 text-sm text-[#5f585c]">
                        <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#fff1f2] text-brand">
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                            <path d="m2.5 6.2 2.1 2.1 4.9-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <span className="leading-relaxed">{highlight}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <h2 className="font-heading text-2xl text-[#1c171a]">Các phần có trong mẫu</h2>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {template.availableSections.map((section) => (
                      <span
                        key={section}
                        className="rounded-full bg-white px-3 py-2 text-sm font-medium text-[#5f585c] ring-1 ring-black/[0.06]"
                      >
                        {sectionLabels[section]}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-9 grid gap-3 sm:grid-cols-2">
                  <Link
                    href={`/xem-truoc/${template.slug}`}
                    className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#1c171a] px-6 text-sm font-semibold text-white transition-colors hover:bg-black"
                  >
                    Xem bản demo
                  </Link>
                  <UseTemplateButton template={template} className="min-h-12 w-full" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-white px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div>
                <h2 className="font-heading text-3xl text-[#1c171a] sm:text-4xl">Mẫu thiệp liên quan</h2>
                <p className="mt-3 text-base text-[#5f585c]">Thêm lựa chọn cho phong cách ngày cưới của bạn.</p>
              </div>
              <Link href="/mau-thiep" className="text-sm font-semibold text-brand hover:text-brand-deep">
                Xem toàn bộ thư viện →
              </Link>
            </div>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {relatedTemplates.map((item) => (
                <TemplateCard key={item.id} template={item} />
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
