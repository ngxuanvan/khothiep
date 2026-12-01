import type { Metadata } from "next";
import Image from "next/image";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TemplateLibrary } from "@/components/templates/template-library";

export const metadata: Metadata = {
  title: "Mẫu thiệp cưới online",
  description:
    "Khám phá mẫu thiệp cưới online tiếng Việt theo phong cách tối giản, hoa lá và truyền thống. Xem trước trực tiếp trên điện thoại và máy tính.",
};

const planFacts = [
  { value: "0đ", label: "Mẫu Free" },
  { value: "99.000đ", label: "Gói Basic" },
  { value: "199.000đ", label: "Gói Premium" },
];

export default function TemplateGalleryPage() {
  return (
    <>
      <SiteHeader />
      <main id="noi-dung-chinh" className="bg-[#fff9f7] pt-28 sm:pt-32">
        <section className="px-4 pb-14 pt-10 sm:px-6 sm:pb-16 sm:pt-14 lg:px-8 lg:pb-20">
          <div className="mx-auto max-w-7xl">
            <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
              <div>
                <h1 data-rise className="max-w-4xl font-heading text-4xl leading-[1.05] tracking-[-0.035em] text-[#1c171a] sm:text-5xl lg:text-7xl">
                  Chọn thiệp cho ngày vui
                </h1>
              </div>
              <div data-rise className="relative min-h-[310px] overflow-hidden rounded-[28px] bg-[#eee7e8]">
                <Image
                  src="/images/co-dau-ao-dai.webp"
                  alt="Cô dâu Việt Nam trong áo dài trắng thanh lịch"
                  fill
                  loading="eager"
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="object-cover"
                />
                <p className="absolute inset-x-4 bottom-4 max-w-md rounded-2xl bg-white/95 p-5 text-base leading-relaxed text-[#403a3d] sm:inset-x-5 sm:bottom-5 sm:text-lg">
                  Tìm theo tên, phong cách hoặc gói dịch vụ. Mỗi mẫu đều có bản xem trước trực tiếp
                  với nội dung cưới hỏi Việt Nam.
                </p>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-3 sm:max-w-xl sm:gap-6">
              {planFacts.map((fact) => (
                <div key={fact.label} data-rise>
                  <p className="font-heading text-xl text-[#1c171a] sm:text-2xl">{fact.value}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#7a7276] sm:text-sm">{fact.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-white px-4 py-14 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <TemplateLibrary />
          </div>
        </section>

        <section className="bg-[#1c171a] px-4 py-16 text-white sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[1fr_0.7fr]">
            <h2 data-rise className="max-w-3xl font-heading text-3xl leading-tight sm:text-4xl lg:text-5xl">
              Chưa cần đăng nhập để xem toàn bộ thiệp mẫu
            </h2>
            <p data-rise className="max-w-xl text-base leading-relaxed text-white/75 lg:justify-self-end">
              Hãy mở bản xem trước trên cả điện thoại và máy tính. Trình chỉnh sửa và lưu thiệp sẽ
              được triển khai ở Sprint 3.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
