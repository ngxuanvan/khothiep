import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Bảng giá",
  description: "So sánh các gói Free, Basic và Premium dự kiến của KhoThiệp.",
};

const plans = [
  {
    name: "Free",
    badge: "Bắt đầu miễn phí",
    price: "0đ",
    duration: "Lưu thiệp 6 tháng",
    summary: "Đủ để tạo và chia sẻ một thiệp cưới cơ bản.",
    popular: false,
    features: [
      "Tối đa 10 ảnh cưới",
      "300 lượt xem thiệp",
      "Sử dụng bộ mẫu miễn phí",
      "Hiển thị watermark KhoThiệp",
      "Nhạc nền có sẵn",
    ],
  },
  {
    name: "Basic",
    badge: "Phổ biến nhất",
    price: "99.000đ",
    duration: "Lưu thiệp 1 năm",
    summary: "Dành cho thiệp cần nhiều ảnh và không có watermark.",
    popular: true,
    features: [
      "Tối đa 50 ảnh cưới",
      "10.000 lượt xem thiệp",
      "Toàn bộ mẫu Free và Basic",
      "Xóa watermark KhoThiệp",
      "Nhạc nền có sẵn",
    ],
  },
  {
    name: "Premium",
    badge: "Trọn vẹn nhất",
    price: "199.000đ",
    duration: "Lưu thiệp 3 năm",
    summary: "Toàn bộ thư viện mẫu và khả năng dùng nhạc riêng.",
    popular: false,
    features: [
      "Tối đa 100 ảnh cưới",
      "50.000 lượt xem thiệp",
      "Mở khóa tất cả mẫu thiệp",
      "Xóa watermark KhoThiệp",
      "Upload nhạc nền riêng",
    ],
  },
];

const comparison = [
  ["Thời gian lưu", "6 tháng", "1 năm", "3 năm"],
  ["Số ảnh tối đa", "10", "50", "100"],
  ["Lượt xem tối đa", "300", "10.000", "50.000"],
  ["Mẫu thiệp", "Free", "Free + Basic", "Tất cả"],
  ["Watermark KhoThiệp", "Có", "Không", "Không"],
  ["RSVP và lời chúc", "Có", "Có", "Có"],
  ["QR ngân hàng", "Có", "Có", "Có"],
  ["Nhạc có sẵn", "Có", "Có", "Có"],
  ["Upload nhạc riêng", "Không", "Không", "Có"],
];

const galleryImages = [
  {
    src: "/images/cuoi-nha-co.webp",
    alt: "Cặp đôi Việt Nam trong áo dài cưới trước nhà gỗ",
  },
  {
    src: "/images/co-dau-ao-dai.webp",
    alt: "Cô dâu Việt Nam trong áo dài trắng",
  },
  {
    src: "/images/thiep-giay.webp",
    alt: "Bộ thiệp cưới giấy kem trên bàn sơn mài",
  },
  {
    src: "/images/cuoi-hien-dai.webp",
    alt: "Cặp đôi trong trang phục cưới hiện đại",
  },
];

export default function PricingPage() {
  return (
    <>
      <SiteHeader />

      <main id="noi-dung-chinh" className="bg-white">
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#fff7f1]/80 via-white to-white pb-12 pt-28 md:pb-16 md:pt-32">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <nav
              aria-label="Breadcrumb"
              className="mb-6 flex items-center gap-2 text-xs font-medium text-[#5f585c]"
            >
              <Link href="/" className="transition-colors hover:text-brand">
                Trang chủ
              </Link>
              <span aria-hidden="true">›</span>
              <span className="text-[#1c171a]">Bảng giá</span>
            </nav>

            <div className="mx-auto max-w-3xl text-center">
              <span
                data-rise
                style={{ "--i": 0 } as React.CSSProperties}
                className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-white px-3.5 py-1 text-xs font-semibold text-brand"
              >
                Chính sách dự kiến · Chưa mở thanh toán
              </span>

              <h1
                data-rise
                style={{ "--i": 1 } as React.CSSProperties}
                className="mt-4 font-heading text-3xl text-[#1c171a] sm:text-5xl"
              >
                Bảng giá{" "}
                <span className="font-signature italic text-brand">
                  gói dịch vụ
                </span>
              </h1>

              <p
                data-rise
                style={{ "--i": 2 } as React.CSSProperties}
                className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#5f585c] sm:text-base"
              >
                Một thiệp, một gói. Không tự động gia hạn, không trừ tiền định kỳ. Khi đủ điều kiện, bạn chỉ thanh toán phần chênh lệch để nâng gói.
              </p>
            </div>
          </div>
        </section>

        {/* 3 Plan Cards */}
        <section className="pb-16 pt-2" aria-label="Ba gói KhoThiệp">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
              {plans.map((plan) => (
                <article
                  key={plan.name}
                  data-reveal
                  className={`relative flex flex-col justify-between rounded-[26px] border p-7 transition-all duration-300 ${
                    plan.popular
                      ? "border-brand bg-gradient-to-b from-[#fff7f1] via-white to-white shadow-[0_22px_50px_-24px_rgba(230,92,112,0.38)]"
                      : "border-black/[0.08] bg-white shadow-[0_12px_36px_-22px_rgba(16,24,40,0.2)] hover:border-rose-200"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-heading text-2xl text-[#1c171a]">
                        {plan.name}
                      </h2>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          plan.popular
                            ? "bg-brand-contrast text-white"
                            : "bg-[#fff1f2] text-brand"
                        }`}
                      >
                        {plan.badge}
                      </span>
                    </div>

                    <div className="mt-5 flex items-baseline gap-2">
                      <strong className="font-heading text-4xl tabular-nums text-[#1c171a]">
                        {plan.price}
                      </strong>
                      <span className="text-sm font-medium text-[#5f585c]">
                        / 1 thiệp
                      </span>
                    </div>

                    <p className="mt-1 text-xs font-semibold text-brand">
                      {plan.duration}
                    </p>

                    <p className="mt-3 min-h-[3rem] text-sm leading-relaxed text-[#5f585c]">
                      {plan.summary}
                    </p>

                    <div className="my-5 h-px bg-black/[0.06]" />

                    <ul className="space-y-3">
                      {plan.features.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2.5 text-sm text-[#1c171a]"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-[#fff1f2] text-xs font-bold text-brand"
                          >
                            ✓
                          </span>
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8">
                    <button
                      type="button"
                      disabled
                      className={`w-full cursor-not-allowed rounded-full py-3 text-sm font-semibold transition-colors ${
                        plan.popular
                          ? "bg-brand-contrast text-white"
                          : "bg-neutral-100 text-[#5f585c]"
                      }`}
                    >
                      Chưa mở đăng ký
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Visual strip */}
        <section
          className="border-y border-black/[0.05] bg-[#fbfbfb] py-14 md:py-16"
          aria-labelledby="pricing-gallery-title"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div
              data-reveal
              className="flex flex-col justify-between gap-4 md:flex-row md:items-end"
            >
              <div>
                <h2
                  id="pricing-gallery-title"
                  className="font-heading text-2xl text-[#1c171a] sm:text-3xl"
                >
                  Mỗi gói áp dụng cho một thiệp
                </h2>
                <p className="mt-2 max-w-xl text-sm text-[#5f585c] sm:text-base">
                  Bạn có thể quản lý nhiều thiệp trong cùng tài khoản, nhưng quyền lợi và thời hạn được tính riêng cho từng thiệp.
                </p>
              </div>
              <Link
                href="/#mau-noi-bat"
                className="text-sm font-semibold text-brand transition-colors hover:text-brand-hover"
              >
                Xem các mẫu thiệp →
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
              {galleryImages.map((img) => (
                <div
                  key={img.src}
                  data-reveal
                  className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-black/[0.06] bg-neutral-100"
                >
                  <Image
                    src={img.src}
                    alt={img.alt}
                    fill
                    sizes="(max-width: 768px) 50vw, 25vw"
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Comparison Table */}
        <section
          id="so-sanh"
          className="bg-white py-14 md:py-20"
          aria-labelledby="comparison-title"
        >
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div data-reveal className="mb-8 text-center">
              <h2
                id="comparison-title"
                className="font-heading text-2xl text-[#1c171a] sm:text-3xl"
              >
                So sánh quyền lợi chi tiết
              </h2>
              <p className="mt-2 text-sm text-[#5f585c] sm:text-base">
                Mỗi gói áp dụng cho một thiệp riêng biệt, dễ nâng cấp khi cần thêm ảnh hoặc lượt xem.
              </p>
            </div>

            <div
              data-reveal
              className="overflow-hidden rounded-3xl border border-black/[0.08] bg-white shadow-[0_14px_40px_-24px_rgba(16,24,40,0.18)]"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-black/[0.07] bg-[#fff7f1]">
                      <th className="px-5 py-4 font-semibold text-[#1c171a]">
                        Quyền lợi
                      </th>
                      <th className="px-5 py-4 font-semibold text-[#1c171a]">
                        Free
                      </th>
                      <th className="px-5 py-4 font-bold text-brand">
                        Basic
                      </th>
                      <th className="px-5 py-4 font-semibold text-[#1c171a]">
                        Premium
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06] tabular-nums">
                    {comparison.map(([feature, free, basic, premium]) => (
                      <tr key={feature} className="transition-colors hover:bg-[#fbfbfb]">
                        <td className="px-5 py-3.5 font-medium text-[#1c171a]">
                          {feature}
                        </td>
                        <td className="px-5 py-3.5 text-[#5f585c]">{free}</td>
                        <td className="px-5 py-3.5 font-semibold text-[#1c171a]">
                          {basic}
                        </td>
                        <td className="px-5 py-3.5 text-[#5f585c]">{premium}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div
              data-reveal
              className="mt-8 rounded-2xl border border-rose-200 bg-[#fff7f1] p-6"
            >
              <h3 className="text-base font-bold text-[#1c171a]">
                Trạng thái hiện tại: Chưa mở checkout
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5f585c]">
                Sprint 1 chưa nhận thanh toán, chưa tạo đơn hàng và chưa cấp quyền trả phí. Các nút đăng ký được tạm vô hiệu hóa cho đến khi luồng thương mại được thiết kế và kiểm thử an toàn.
              </p>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
