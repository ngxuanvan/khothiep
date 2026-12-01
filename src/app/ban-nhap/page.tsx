import type { Metadata } from "next";
import Link from "next/link";
import { DraftLibrary } from "@/components/editor/draft-library";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Bản nháp thiệp cưới",
  description: "Mở lại các bản nháp thiệp cưới được lưu trên thiết bị này.",
  robots: { index: false, follow: false },
};

export default function DraftsPage() {
  return (
    <>
      <SiteHeader />
      <main id="noi-dung-chinh" className="min-h-[70vh] bg-[#f7f3f4] px-4 pb-20 pt-32 sm:px-6 sm:pt-36 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Lưu trên thiết bị</p>
              <h1 className="mt-3 font-heading text-4xl tracking-[-0.03em] text-[#1c171a] sm:text-5xl">Bản nháp của bạn</h1>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#6c6367] sm:text-base">Bản nháp chỉ nằm trong trình duyệt hiện tại, chưa được đồng bộ tài khoản hay xuất bản lên Internet.</p>
            </div>
            <Link href="/mau-thiep" className="inline-flex min-h-11 items-center rounded-full bg-brand-contrast px-5 text-sm font-semibold text-white hover:bg-brand-contrast-hover">+ Tạo thiệp mới</Link>
          </div>
          <DraftLibrary />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
