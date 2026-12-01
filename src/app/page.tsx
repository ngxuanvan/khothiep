import Image from "next/image";
import Link from "next/link";
import { CreationSteps } from "@/components/creation-steps";
import { FaqAccordion } from "@/components/faq-accordion";
import { InvitationShowcase } from "@/components/invitation-showcase";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const painPoints = [
  {
    title: "Mất nhiều thời gian gửi tận tay",
    description:
      "Danh sách hơn trăm khách mời ở nhiều nơi khiến việc hẹn gặp và trao từng thiệp giấy tốn nhiều công sức.",
  },
  {
    title: "Thiếu chỉn chu khi nhắn tin",
    description:
      "Gửi ảnh chụp thiệp hoặc tin nhắn chữ rời rạc dễ trôi mất thông tin địa điểm, giờ đón khách và nghi lễ.",
  },
  {
    title: "Khó chốt số khách tham dự",
    description:
      "Không tổng hợp kịp số lượng khách đi cùng để hai bên gia đình sắp xếp bàn tiệc và đón tiếp chu đáo.",
  },
];

const featureHighlights = [
  {
    title: "Nghi lễ Việt đầy đủ",
    description:
      "Hỗ trợ Lễ Vu Quy, Lễ Tân Hôn, Lễ Thành Hôn, Tiệc Cưới và ngày âm lịch tùy chọn cho hai bên gia đình.",
  },
  {
    title: "Quản lý RSVP & Lời chúc",
    description:
      "Khách mời xác nhận tham dự, điền số người đi cùng và gửi lời chúc trực tiếp trên điện thoại.",
  },
  {
    title: "Album ảnh & Nhạc nền",
    description:
      "Trình bày bộ ảnh cưới mượt mà kèm nhạc nền, đồng hồ đếm ngược đến khoảnh khắc trọng đại.",
  },
  {
    title: "Chỉ đường & QR Ngân hàng",
    description:
      "Gắn bản đồ chỉ đường, mã QR chia sẻ thiệp và hộp mừng cưới chuyển khoản trực tiếp.",
  },
];

const coupleStories = [
  {
    couple: "Minh Khôi & Bảo Ngọc",
    date: "20/12/2026 · Lễ Vu Quy",
    style: "Mẫu Mộc",
    image: "/images/cuoi-nha-co.webp",
    alt: "Cặp đôi Việt Nam trong áo dài cưới trước ngôi nhà gỗ",
  },
  {
    couple: "Gia Huy & Thảo Vy",
    date: "08/01/2027 · Tiệc Tối",
    style: "Mẫu Nhịp",
    image: "/images/cuoi-hien-dai.webp",
    alt: "Cặp đôi trong trang phục cưới trắng tại không gian hiện đại",
  },
  {
    couple: "Đức Anh & Lan Phương",
    date: "14/02/2027 · Thành Hôn",
    style: "Mẫu Duyên",
    image: "/images/thiep-giay.webp",
    alt: "Bộ thiệp giấy kem cùng lụa xanh trên bàn sơn mài",
  },
  {
    couple: "Quốc Bảo & Thanh Hà",
    date: "28/02/2027 · Tân Hôn",
    style: "Mẫu An",
    image: "/images/co-dau-ao-dai.webp",
    alt: "Cô dâu Việt Nam trong áo dài trắng bên nền xanh trầm",
  },
];

const faqs = [
  {
    question: "Tôi có cần biết thiết kế hoặc lập trình không?",
    answer:
      "Không. KhoThiệp được thiết kế để bạn chọn mẫu, điền thông tin hai gia đình và xem trước từng thay đổi hoàn toàn bằng tiếng Việt.",
  },
  {
    question: "Tôi có thể sửa thiệp sau khi đã chia sẻ không?",
    answer:
      "Có. Trong sản phẩm hoàn chỉnh, nội dung đã cập nhật sẽ hiển thị ngay trên cùng đường dẫn mà bạn đã gửi cho khách mời.",
  },
  {
    question: "QR ngân hàng có phải là cổng thanh toán không?",
    answer:
      "Không. QR ngân hàng trên thiệp chỉ giúp khách gửi quà mừng trực tiếp đến tài khoản do cô dâu hoặc chú rể cung cấp.",
  },
  {
    question: "KhoThiệp đã mở đăng ký và thanh toán chưa?",
    answer:
      "Chưa. Sprint hiện tại giới thiệu giao diện và chính sách gói dự kiến. Hệ thống chưa nhận thanh toán và chưa tự cấp quyền trả phí.",
  },
  {
    question: "Thiệp có xem tốt trên điện thoại không?",
    answer:
      "Có. Toàn bộ trải nghiệm được ưu tiên cho màn hình điện thoại để khách mở trực tiếp từ Zalo hoặc Messenger.",
  },
  {
    question: "Mỗi gói áp dụng cho bao nhiêu thiệp?",
    answer:
      "Mỗi gói áp dụng cho một thiệp cưới. Một tài khoản có thể quản lý nhiều thiệp với gói riêng cho từng thiệp.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />

      <main id="noi-dung-chinh">
        {/* 1. Hero Section */}
        <section
          aria-labelledby="hero-title"
          className="relative overflow-hidden bg-gradient-to-b from-[#fff7f1]/80 via-white to-white pb-14 pt-28 md:pb-20 md:pt-32"
        >
          {/* Ambient soft blobs */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-rose-100/60 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 top-12 h-80 w-80 rounded-full bg-orange-100/50 blur-3xl"
          />

          <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div className="space-y-6 lg:col-span-6">
              <div
                data-rise
                style={{ "--i": 0 } as React.CSSProperties}
                className="inline-flex items-center gap-2 rounded-full border border-rose-200 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-brand shadow-xs"
              >
                <span className="size-2 rounded-full bg-brand" />
                Tạo thiệp cưới online miễn phí · Đẹp tinh tế trong vài phút
              </div>

              <h1
                id="hero-title"
                data-rise
                style={{ "--i": 1 } as React.CSSProperties}
                className="font-heading text-3xl leading-[1.15] text-[#1c171a] sm:text-5xl lg:text-[3.25rem]"
              >
                Đổi mới cách gửi{" "}
                <span className="font-signature italic text-brand">
                  lời mời cưới
                </span>{" "}
                cùng KhoThiệp.
              </h1>

              <p
                data-rise
                style={{ "--i": 2 } as React.CSSProperties}
                className="max-w-xl text-base leading-relaxed text-[#5f585c] sm:text-lg"
              >
                Tự tạo thiệp cưới online bằng tiếng Việt, gửi lời mời trang trọng qua một đường dẫn duy nhất, nhận xác nhận RSVP và lưu giữ lời chúc ngày vui.
              </p>

              <p
                data-rise
                style={{ "--i": 3 } as React.CSSProperties}
                className="text-sm font-medium text-[#1c171a]/80"
              >
                Bắt đầu từ 0đ · Hỗ trợ nghi lễ Việt · Tối ưu cho điện thoại
              </p>

              <div
                data-rise
                style={{ "--i": 4 } as React.CSSProperties}
                className="flex flex-wrap items-center gap-3 pt-1"
              >
                <Link
                  href="#mau-noi-bat"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-contrast px-7 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(230,92,112,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-contrast-hover hover:shadow-[0_14px_28px_rgba(230,92,112,0.36)] active:translate-y-0"
                >
                  <span>Xem mẫu thiệp</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M5 12h14m-6-6 6 6-6 6"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Link>

                <Link
                  href="#cach-tao"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-black/[0.1] bg-white px-6 text-sm font-semibold text-[#1c171a] transition-all duration-200 hover:border-brand/40 hover:text-brand"
                >
                  Cách tạo trong 10 phút
                </Link>
              </div>
            </div>

            {/* Hero layered visual */}
            <div
              data-rise
              style={{ "--i": 2 } as React.CSSProperties}
              className="relative mx-auto w-full max-w-lg lg:col-span-6 lg:max-w-none"
            >
              <div className="relative mx-auto aspect-[4/4.3] w-full max-w-[480px] overflow-hidden rounded-[32px] border border-rose-100 bg-[#fff7f1] p-3 shadow-[0_26px_65px_-22px_rgba(28,23,26,0.24)]">
                <div className="relative h-full w-full overflow-hidden rounded-[24px]">
                  <Image
                    src="/images/co-dau-ao-dai.webp"
                    alt="Cô dâu Việt Nam trong áo dài trắng bên nền xanh trầm"
                    fill
                    priority
                    sizes="(max-width: 1024px) 92vw, 480px"
                    className="object-cover object-[52%_center]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10" />
                  <div className="absolute bottom-5 left-5 right-5 text-white">
                    <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider backdrop-blur-md">
                      Lễ Thành Hôn · 20.12.2026
                    </span>
                    <p className="mt-2 font-signature text-2xl font-semibold sm:text-3xl">
                      Trang trọng với gia đình, gần gũi trên điện thoại.
                    </p>
                  </div>
                </div>
              </div>

              {/* Floating info badge top-right */}
              <div className="animate-float-slow absolute -right-2 top-6 hidden rounded-2xl border border-black/[0.06] bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md sm:block">
                <p className="text-[11px] font-medium text-[#5f585c]">
                  Xác nhận tham dự (RSVP)
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#1c171a]">
                  <span className="text-brand">128 khách</span> đã phản hồi
                </p>
              </div>

              {/* Floating mini preview card bottom-left */}
              <div className="absolute -bottom-4 -left-2 hidden items-center gap-3 rounded-2xl border border-black/[0.06] bg-white/95 p-3 shadow-lg backdrop-blur-md sm:flex">
                <div className="relative size-12 overflow-hidden rounded-xl">
                  <Image
                    src="/images/thiep-giay.webp"
                    alt="Bộ thiệp cưới giấy kem"
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#1c171a]">khothiep.vn/minh-lan</p>
                  <p className="text-[11px] text-[#5f585c]">Gửi 1 link qua Zalo &amp; QR</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Pain points section (ZenLove 100+ guests block) */}
        <section className="bg-white py-14 md:py-20" aria-labelledby="problems-heading">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div data-reveal className="text-center">
              <div className="inline-flex flex-wrap items-baseline justify-center gap-3">
                <span className="font-heading text-xl uppercase tracking-tight text-[#1c171a] sm:text-2xl">
                  Bạn đang có kế hoạch mời tiệc
                </span>
                <span className="font-signature text-6xl font-semibold italic leading-none text-brand sm:text-7xl">
                  100<span className="align-super text-4xl sm:text-5xl">+</span>
                </span>
                <span className="font-heading text-xl uppercase tracking-tight text-[#1c171a] sm:text-2xl">
                  khách?
                </span>
              </div>
              <h2
                id="problems-heading"
                className="mt-3 text-base font-semibold text-brand sm:text-lg"
              >
                Nhưng vẫn còn nhiều điều phải bận tâm
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
              {painPoints.map((item, idx) => (
                <article
                  key={item.title}
                  data-reveal
                  className="rounded-2xl border border-black/[0.07] bg-[#fbfbfb] p-6 transition-all duration-200 hover:border-rose-200 hover:bg-white hover:shadow-[0_14px_34px_-18px_rgba(230,92,112,0.22)]"
                >
                  <span className="inline-flex size-9 items-center justify-center rounded-xl bg-[#fff1f2] text-sm font-bold text-brand">
                    0{idx + 1}
                  </span>
                  <h3 className="mt-4 text-lg font-bold text-[#1c171a]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5f585c]">
                    {item.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Solution & Features Grid */}
        <section
          id="tinh-nang"
          className="bg-white pb-16 pt-6 md:pb-20"
          aria-labelledby="solution-heading"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div data-reveal className="mx-auto max-w-3xl text-center">
              <h2
                id="solution-heading"
                className="font-heading text-2xl uppercase tracking-tight text-[#1c171a] sm:text-4xl"
              >
                Tự tạo thiệp online với{" "}
                <span className="text-gradient-rose">đầy đủ tính năng ngày cưới</span>
              </h2>
              <p className="mt-3 text-base text-[#5f585c] sm:text-lg">
                KhoThiệp mang đến trải nghiệm thiệp cưới chuẩn Việt, từ{" "}
                <span className="font-signature text-xl font-semibold italic text-brand">
                  Miễn Phí
                </span>{" "}
                đến nâng cao, gói gọn trong một đường dẫn liền mạch.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featureHighlights.map((feature, index) => (
                <article
                  key={feature.title}
                  data-reveal
                  className="group relative overflow-hidden rounded-2xl border border-black/[0.07] bg-white p-6 shadow-[0_10px_28px_-20px_rgba(16,24,40,0.22)] transition-all duration-300 hover:-translate-y-1 hover:border-rose-200 hover:shadow-[0_18px_36px_-18px_rgba(230,92,112,0.24)]"
                >
                  <div className="mb-4 inline-flex size-10 items-center justify-center rounded-xl bg-[#fff1f2] text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                    {index === 0 && (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M12 21s-7-4.35-9.33-8.5C.8 9.2 2.4 5 6.2 5c2.1 0 3.7 1.1 4.8 2.6C12.1 6.1 13.7 5 15.8 5c3.8 0 5.4 4.2 3.53 7.5C19 16.65 12 21 12 21Z"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                    {index === 1 && (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                    {index === 2 && (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Zm4.5 3.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm-2.5 6 4-4 3 3 2.5-2.5 3.5 3.5"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                    {index === 3 && (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm10 2h2m4-2v6m-6 0h3"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-[#1c171a]">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5f585c]">
                    {feature.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Template Showcase Section */}
        <section
          id="mau-noi-bat"
          className="border-y border-black/[0.05] bg-[#fbfbfb] py-14 md:py-20"
          aria-labelledby="showcase-title"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div data-reveal className="mb-8 max-w-2xl">
              <span className="inline-block rounded-full bg-[#fff1f2] px-3 py-1 text-xs font-semibold text-brand">
                Bộ sưu tập mẫu
              </span>
              <h2
                id="showcase-title"
                className="mt-3 font-heading text-2xl uppercase tracking-tight text-[#1c171a] sm:text-4xl"
              >
                Chọn mẫu &amp; Tạo thiệp mời của bạn
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5f585c] sm:text-base">
                Các hướng mẫu nguyên bản dành cho lễ cưới Việt Nam — chọn mẫu, xem trước giao diện điện thoại và tùy chỉnh nội dung chỉ trong vài bước.
              </p>
            </div>

            <InvitationShowcase />
          </div>
        </section>

        {/* 5. 10-minute Creation Process */}
        <section
          id="cach-tao"
          className="bg-white py-14 md:py-20"
          aria-labelledby="process-title"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div data-reveal className="mb-10 text-center md:mb-12">
              <h2
                id="process-title"
                className="font-heading text-2xl text-[#1c171a] sm:text-4xl"
              >
                Tạo thiệp cưới online trong{" "}
                <span className="font-signature italic text-brand">10 phút</span>
              </h2>
              <p className="mt-2 text-sm text-[#5f585c] sm:text-base">
                Dễ dàng thao tác · Đầy đủ nghi lễ Việt · Chia sẻ tức thì qua Zalo, Messenger
              </p>
            </div>

            <CreationSteps />
          </div>
        </section>

        {/* 6. Couple Showcase / Visual Story */}
        <section
          className="border-y border-black/[0.05] bg-[#fbfbfb] py-14 md:py-20"
          aria-labelledby="stories-heading"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div data-reveal className="text-center">
              <div className="inline-flex flex-col items-center gap-2 sm:flex-row sm:gap-5">
                <span className="font-signature text-6xl font-semibold italic leading-none text-brand sm:text-7xl">
                  100<span className="align-super text-4xl">+</span>
                </span>
                <h2
                  id="stories-heading"
                  className="font-heading text-xl uppercase tracking-tight text-[#1c171a] sm:text-left sm:text-3xl"
                >
                  Cả ngày vui chung một
                  <br className="hidden sm:inline" /> ngôn ngữ thị giác
                </h2>
              </div>
              <p className="mx-auto mt-3 max-w-2xl text-sm text-[#5f585c] sm:text-base">
                Từ lời mời của hai gia đình đến bản đồ, RSVP và lời chúc — mọi phần đều hiển thị mượt mà trên mọi nền tảng trò chuyện.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
              {coupleStories.map((story) => (
                <article
                  key={story.couple}
                  data-reveal
                  className="group overflow-hidden rounded-2xl border border-black/[0.07] bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden">
                    <Image
                      src={story.image}
                      alt={story.alt}
                      fill
                      sizes="(max-width: 768px) 50vw, 25vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-3.5 sm:p-4">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-brand">
                      {story.style}
                    </span>
                    <h3 className="mt-1 text-sm font-bold text-[#1c171a] sm:text-base">
                      {story.couple}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#5f585c]">{story.date}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Pricing Teaser Banner */}
        <section className="bg-white py-12 md:py-16" aria-labelledby="pricing-title">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div
              data-reveal
              className="flex flex-col items-start justify-between gap-6 rounded-[28px] border border-rose-100 bg-gradient-to-r from-[#fff7f1] via-[#fff1f2]/80 to-white p-7 shadow-[0_16px_42px_-24px_rgba(230,92,112,0.28)] md:flex-row md:items-center md:p-10"
            >
              <div className="max-w-2xl">
                <span className="inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand shadow-xs">
                  Chính sách gói minh bạch
                </span>
                <h2
                  id="pricing-title"
                  className="mt-3 font-heading text-2xl text-[#1c171a] sm:text-4xl"
                >
                  Bắt đầu từ{" "}
                  <span className="font-signature italic text-brand">0đ</span>
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5f585c] sm:text-base">
                  Gói Free để thử trọn luồng tạo thiệp. Gói Basic (99.000đ) và Premium (199.000đ) dành cho thiệp cần nhiều ảnh, lượt xem và thời gian lưu trữ lâu hơn.
                </p>
              </div>

              <Link
                href="/bang-gia"
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#1c171a] px-7 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-contrast"
              >
                <span>So sánh ba gói</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 8. FAQ Accordion */}
        <section
          id="faq"
          className="bg-white py-12 md:py-16"
          aria-labelledby="faq-title"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div data-reveal className="mb-8 text-center md:mb-10">
              <h2
                id="faq-title"
                className="font-heading text-2xl uppercase tracking-tight text-[#1c171a] sm:text-3xl"
              >
                Câu hỏi thường gặp
              </h2>
              <p className="mx-auto mt-2.5 max-w-2xl text-sm text-[#5f585c] sm:text-base">
                Mọi thắc mắc về cách tạo thiệp, chia sẻ đường dẫn, nhận lời chúc và chính sách gói trên KhoThiệp đều được giải đáp tại đây.
              </p>
            </div>

            <div data-reveal>
              <FaqAccordion items={faqs} />
            </div>
          </div>
        </section>

        {/* 9. Bottom CTA Card (ZenLove signature rose glow card) */}
        <section className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 md:py-14">
          <div
            data-reveal
            className="relative overflow-hidden rounded-[28px] border border-rose-100 bg-white px-6 py-10 text-center shadow-[0_20px_50px_-24px_rgba(230,92,112,0.25)] sm:px-10 sm:py-12"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
            >
              <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-rose-50/90 to-transparent" />
              <div className="absolute -left-10 top-8 h-32 w-32 rounded-full bg-rose-100/60 blur-2xl" />
              <div className="absolute -right-10 bottom-8 h-32 w-32 rounded-full bg-pink-100/60 blur-2xl" />
            </div>

            <div className="relative mx-auto max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-rose-100 bg-white px-3.5 py-1.5 text-xs font-semibold text-brand shadow-xs">
                Tạo thiệp cưới chỉ trong vài phút
              </span>
              <h2 className="mt-4 font-heading text-2xl text-[#1c171a] sm:text-4xl">
                Tạo thiệp cưới online dễ dàng hơn
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#5f585c] sm:text-base">
                Chọn mẫu thiệp đẹp, chỉnh sửa thông tin hai gia đình, gửi lời mời bằng link và lưu giữ lời chúc từ khách mời.
              </p>
              <div className="mt-7">
                <Link
                  href="#mau-noi-bat"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-contrast px-7 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(230,92,112,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-contrast-hover"
                >
                  <span>Khám phá kho mẫu</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
