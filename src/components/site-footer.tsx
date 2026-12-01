import Link from "next/link";
import { BrandLogo } from "@/components/site-header";

export function SiteFooter() {
  return (
    <footer
      className="border-t border-black/[0.07] bg-white pb-8 pt-12 text-[#1c171a] md:pb-10 md:pt-14"
      role="contentinfo"
      aria-label="Thông tin về KhoThiệp"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4 md:gap-8">
          <div className="md:col-span-1">
            <Link href="/" className="inline-block">
              <BrandLogo />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#5f585c]">
              Nền tảng tạo thiệp cưới online bằng tiếng Việt, tinh tế và tối ưu cho màn hình điện thoại.
            </p>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-[#fff1f2] px-3 py-1 text-xs font-medium text-brand">
              <span className="size-1.5 rounded-full bg-brand" />
              Bản thử nghiệm local
            </span>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#1c171a]">Sản phẩm</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#5f585c]">
              <li>
                <Link href="/#mau-noi-bat" className="transition-colors hover:text-brand">
                  Kho mẫu thiệp cưới
                </Link>
              </li>
              <li>
                <Link href="/#cach-tao" className="transition-colors hover:text-brand">
                  Tạo thiệp trong 10 phút
                </Link>
              </li>
              <li>
                <Link href="/#tinh-nang" className="transition-colors hover:text-brand">
                  Tính năng ngày cưới
                </Link>
              </li>
              <li>
                <Link href="/bang-gia" className="transition-colors hover:text-brand">
                  Bảng giá dịch vụ
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#1c171a]">Trải nghiệm thiệp</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#5f585c]">
              <li>Nghi lễ Vu Quy &amp; Thành Hôn</li>
              <li>Xác nhận tham dự (RSVP)</li>
              <li>Sổ lời chúc &amp; Album ảnh</li>
              <li>Hộp mừng QR Ngân hàng</li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#1c171a]">Thông tin</h3>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#5f585c]">
              <li>
                <Link href="/#faq" className="transition-colors hover:text-brand">
                  Câu hỏi thường gặp
                </Link>
              </li>
              <li>
                <Link href="/bang-gia#so-sanh" className="transition-colors hover:text-brand">
                  So sánh gói Free, Basic, Premium
                </Link>
              </li>
              <li>
                <Link href="#noi-dung-chinh" className="transition-colors hover:text-brand">
                  Lên đầu trang ↑
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-black/[0.06] pt-6 text-xs text-[#5f585c] sm:flex-row sm:items-center">
          <span>© 2026 KhoThiệp. Thiết kế dành cho lễ cưới Việt Nam.</span>
          <span>Mỗi gói áp dụng cho một thiệp · Xem tốt trên mọi thiết bị</span>
        </div>
      </div>
    </footer>
  );
}
