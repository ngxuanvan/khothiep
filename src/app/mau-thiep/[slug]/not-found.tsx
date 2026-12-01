import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function TemplateNotFound() {
  return (
    <>
      <SiteHeader />
      <main id="noi-dung-chinh" className="flex min-h-[75vh] items-center bg-[#fff9f7] px-4 pb-20 pt-32">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-heading text-7xl text-brand">404</p>
          <h1 className="mt-4 font-heading text-3xl text-[#1c171a] sm:text-4xl">
            Không tìm thấy mẫu thiệp
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-[#5f585c]">
            Mẫu bạn đang tìm có thể đã đổi đường dẫn hoặc chưa được phát hành trong thư viện KhoThiệp.
          </p>
          <Link
            href="/mau-thiep"
            className="mt-7 inline-flex min-h-12 items-center justify-center rounded-full bg-brand-contrast px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-contrast-hover"
          >
            Trở lại thư viện mẫu
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
