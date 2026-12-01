"use client";

import Image from "next/image";
import { useState } from "react";

type TemplateCategory = "all" | "traditional" | "modern" | "elegant";

interface SampleTemplate {
  id: string;
  name: string;
  category: Exclude<TemplateCategory, "all">;
  categoryLabel: string;
  badge: string;
  image: string;
  alt: string;
  couple: string;
  ceremony: string;
  dateSolar: string;
  dateLunar: string;
  venue: string;
  description: string;
  accentBg: string;
  accentText: string;
}

const categories: { id: TemplateCategory; label: string }[] = [
  { id: "all", label: "Tất cả mẫu" },
  { id: "traditional", label: "Truyền thống" },
  { id: "modern", label: "Hiện đại" },
  { id: "elegant", label: "Thanh lịch" },
];

const samples: SampleTemplate[] = [
  {
    id: "moc",
    name: "Mộc",
    category: "traditional",
    categoryLabel: "Truyền thống đương đại",
    badge: "FREE",
    image: "/images/cuoi-nha-co.webp",
    alt: "Cặp đôi Việt Nam trong áo dài cưới trước ngôi nhà gỗ",
    couple: "Minh Khôi & Bảo Ngọc",
    ceremony: "Lễ Vu Quy & Thành Hôn",
    dateSolar: "20 · 12 · 2026",
    dateLunar: "12 tháng 11 năm Bính Ngọ",
    venue: "Tư gia Nhà Gái · Quận 3, TP.HCM",
    description:
      "Tĩnh, trang trọng và giàu chất liệu Việt. Phù hợp lễ gia tiên, vu quy và thành hôn.",
    accentBg: "bg-amber-50",
    accentText: "text-amber-900",
  },
  {
    id: "nhip",
    name: "Nhịp",
    category: "modern",
    categoryLabel: "Tối giản hiện đại",
    badge: "FREE",
    image: "/images/cuoi-hien-dai.webp",
    alt: "Cặp đôi trong trang phục cưới tối giản tại công trình hiện đại",
    couple: "Gia Huy & Thảo Vy",
    ceremony: "Tiệc Cưới Thành Thị",
    dateSolar: "08 · 01 · 2027",
    dateLunar: "01 tháng 12 năm Bính Ngọ",
    venue: "Gem Center · Quận 1, TP.HCM",
    description:
      "Khoảng trắng rộng, chữ rõ và nhịp cuộn gọn. Dành cho tiệc cưới thành thị hiện đại.",
    accentBg: "bg-slate-50",
    accentText: "text-slate-900",
  },
  {
    id: "duyen",
    name: "Duyên",
    category: "elegant",
    categoryLabel: "Thanh lịch ấm áp",
    badge: "FREE",
    image: "/images/thiep-giay.webp",
    alt: "Bộ thiệp cưới giấy màu kem trên bàn gỗ sơn mài",
    couple: "Đức Anh & Lan Phương",
    ceremony: "Lễ Thành Hôn",
    dateSolar: "14 · 02 · 2027",
    dateLunar: "07 tháng Giêng năm Đinh Mùi",
    venue: "Melia Hanoi · Hoàn Kiếm, Hà Nội",
    description:
      "Chất giấy kem, dải lụa và sắc đỏ điểm xuyết. Một lựa chọn mềm mại nhưng không cầu kỳ.",
    accentBg: "bg-rose-50",
    accentText: "text-rose-950",
  },
  {
    id: "an",
    name: "An",
    category: "traditional",
    categoryLabel: "Áo dài tinh khôi",
    badge: "MỚI",
    image: "/images/co-dau-ao-dai.webp",
    alt: "Cô dâu Việt Nam trong áo dài trắng bên nền xanh trầm",
    couple: "Quốc Bảo & Thanh Hà",
    ceremony: "Lễ Tân Hôn",
    dateSolar: "28 · 02 · 2027",
    dateLunar: "21 tháng Giêng năm Đinh Mùi",
    venue: "Trung tâm Tiệc cưới Hải Đăng · Hải Phòng",
    description:
      "Nhấn vào chân dung áo dài trắng thanh thoát, tôn vinh nét đẹp dịu dàng của lễ cưới Việt.",
    accentBg: "bg-emerald-50/70",
    accentText: "text-emerald-950",
  },
];

export function InvitationShowcase() {
  const [activeCategory, setActiveCategory] = useState<TemplateCategory>("all");
  const [selectedId, setSelectedId] = useState<string>(samples[0].id);
  const [previewTab, setPreviewTab] = useState<"invite" | "rsvp" | "gift">("invite");
  const [rsvpState, setRsvpState] = useState<"yes" | "no" | null>(null);

  const filteredSamples =
    activeCategory === "all"
      ? samples
      : samples.filter((item) => item.category === activeCategory);

  const selected =
    samples.find((item) => item.id === selectedId) ?? filteredSamples[0] ?? samples[0];

  return (
    <div className="space-y-10">
      {/* Category filter pills */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Lọc mẫu thiệp theo phong cách"
        >
          {categories.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveCategory(cat.id);
                  const firstMatch =
                    cat.id === "all"
                      ? samples[0]
                      : samples.find((s) => s.category === cat.id);
                  if (firstMatch && firstMatch.id !== selectedId) {
                    setSelectedId(firstMatch.id);
                    setRsvpState(null);
                  }
                }}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-brand-contrast text-white shadow-[0_6px_16px_rgba(230,92,112,0.24)]"
                    : "border border-black/[0.08] bg-white text-[#5f585c] hover:border-brand/30 hover:text-brand"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <span className="text-xs font-medium text-[#5f585c]">
          Bấm vào mẫu để xem trước giao diện điện thoại
        </span>
      </div>

      {/* Template cards grid */}
      <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {filteredSamples.map((sample) => {
          const isSelected = sample.id === selected.id;
          return (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setSelectedId(sample.id);
                setPreviewTab("invite");
                setRsvpState(null);
              }}
              aria-pressed={isSelected}
              className={`group flex flex-col overflow-hidden rounded-2xl border bg-white text-left transition-all duration-300 ${
                isSelected
                  ? "border-brand ring-2 ring-brand/20 shadow-[0_18px_36px_-14px_rgba(230,92,112,0.28)]"
                  : "border-black/[0.07] shadow-[0_10px_28px_-16px_rgba(16,24,40,0.2)] hover:-translate-y-1 hover:border-rose-200 hover:shadow-[0_18px_36px_-16px_rgba(230,92,112,0.2)]"
              }`}
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-neutral-100">
                <Image
                  src={sample.image}
                  alt={sample.alt}
                  fill
                  sizes="(max-width: 768px) 50vw, 25vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-black/15" />
                <span
                  className={`absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase shadow-sm ${
                    sample.badge === "FREE"
                      ? "bg-white/95 text-brand"
                      : "bg-brand-contrast text-white"
                  }`}
                >
                  {sample.badge}
                </span>
                {isSelected && (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#1c171a]/85 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                    Đang xem
                  </span>
                )}
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <p className="text-[11px] font-medium text-white/85">
                    {sample.categoryLabel}
                  </p>
                  <p className="font-signature text-xl font-semibold leading-tight">
                    {sample.name}
                  </p>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
                <p className="line-clamp-2 text-xs leading-relaxed text-[#5f585c] sm:text-sm">
                  {sample.description}
                </p>
                <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-2.5 text-xs font-semibold">
                  <span className={isSelected ? "text-brand" : "text-[#1c171a]"}>
                    {isSelected ? "Đang xem trước" : "Xem mẫu này"}
                  </span>
                  <span
                    className={`transition-transform duration-200 group-hover:translate-x-0.5 ${
                      isSelected ? "text-brand" : "text-[#5f585c]"
                    }`}
                  >
                    →
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Live interactive preview panel */}
      <div className="grid grid-cols-1 items-center gap-8 rounded-[28px] border border-rose-100 bg-white p-5 shadow-[0_18px_50px_-24px_rgba(230,92,112,0.18)] sm:p-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#fff1f2] px-3 py-1 text-xs font-semibold text-brand">
            <span>Mẫu đang chọn: {selected.name}</span>
            <span>·</span>
            <span>{selected.categoryLabel}</span>
          </div>

          <h3 className="font-heading text-2xl text-[#1c171a] sm:text-3xl">
            Trải nghiệm thiệp{" "}
            <span className="font-signature italic text-brand">
              {selected.name}
            </span>{" "}
            trên màn hình điện thoại
          </h3>

          <p className="max-w-xl text-sm leading-relaxed text-[#5f585c] sm:text-base">
            {selected.description} Khách mời mở trực tiếp qua trình duyệt Zalo hoặc Safari mà không cần cài ứng dụng.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-black/[0.06] bg-[#fbfbfb] p-3.5">
              <div className="text-xs font-medium text-[#5f585c]">Nghi lễ hỗ trợ</div>
              <div className="mt-1 text-sm font-semibold text-[#1c171a]">
                {selected.ceremony}
              </div>
            </div>
            <div className="rounded-2xl border border-black/[0.06] bg-[#fbfbfb] p-3.5">
              <div className="text-xs font-medium text-[#5f585c]">Ngày âm tự động</div>
              <div className="mt-1 text-sm font-semibold text-[#1c171a]">
                {selected.dateLunar}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled
              title="Trình chỉnh sửa thiệp sẽ mở ở Sprint 2"
              className="inline-flex cursor-not-allowed items-center gap-2 rounded-full bg-brand-contrast px-5 py-2.5 text-sm font-semibold text-white"
            >
              <span>Tùy chỉnh mẫu ở Sprint 2</span>
            </button>
            <span className="text-xs text-[#5f585c]">
              Hiện tại bạn có thể thử chuyển các tab ngay trên khung điện thoại bên cạnh.
            </span>
          </div>
        </div>

        {/* Phone mockup interactive preview */}
        <div className="flex justify-center lg:col-span-5">
          <div className="w-full max-w-[310px] rounded-[34px] border-[6px] border-[#1c171a] bg-white p-2.5 shadow-[0_24px_60px_-20px_rgba(28,23,26,0.35)]">
            {/* Notch */}
            <div className="mx-auto mb-2 h-4 w-24 rounded-full bg-[#1c171a]" />

            <div className={`overflow-hidden rounded-[24px] ${selected.accentBg} p-3`}>
              {/* Mini tabs inside phone */}
              <div className="mb-3 grid grid-cols-3 gap-1 rounded-full bg-white/90 p-1 text-[11px] font-semibold shadow-xs">
                <button
                  type="button"
                  onClick={() => setPreviewTab("invite")}
                  className={`rounded-full py-1 transition-colors ${
                    previewTab === "invite"
                      ? "bg-brand-contrast text-white"
                      : "text-[#5f585c] hover:text-[#1c171a]"
                  }`}
                >
                  Lời mời
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab("rsvp")}
                  className={`rounded-full py-1 transition-colors ${
                    previewTab === "rsvp"
                      ? "bg-brand-contrast text-white"
                      : "text-[#5f585c] hover:text-[#1c171a]"
                  }`}
                >
                  RSVP
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab("gift")}
                  className={`rounded-full py-1 transition-colors ${
                    previewTab === "gift"
                      ? "bg-brand-contrast text-white"
                      : "text-[#5f585c] hover:text-[#1c171a]"
                  }`}
                >
                  Hộp mừng
                </button>
              </div>

              {previewTab === "invite" && (
                <div className="space-y-3 text-center">
                  <div className="relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-2xl">
                    <Image
                      src={selected.image}
                      alt={selected.alt}
                      fill
                      sizes="280px"
                      className="object-cover"
                    />
                  </div>
                  <div className="px-1 pb-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand">
                      {selected.ceremony}
                    </p>
                    <h4 className={`mt-1 font-signature text-xl font-semibold ${selected.accentText}`}>
                      {selected.couple}
                    </h4>
                    <p className="mt-1 text-xs font-semibold text-[#1c171a]">
                      {selected.dateSolar}
                    </p>
                    <p className="text-[11px] text-[#5f585c]">{selected.dateLunar}</p>
                    <p className="mt-2 rounded-xl bg-white/80 px-2.5 py-1.5 text-[11px] text-[#5f585c]">
                      {selected.venue}
                    </p>
                  </div>
                </div>
              )}

              {previewTab === "rsvp" && (
                <div className="space-y-3 rounded-2xl bg-white p-3.5 text-left">
                  <p className="text-xs font-bold text-[#1c171a]">
                    Xác nhận tham dự cùng {selected.couple}
                  </p>
                  <p className="text-[11px] text-[#5f585c]">
                    Chọn phản hồi mẫu để xem cách khách mời tương tác:
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRsvpState("yes")}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all ${
                        rsvpState === "yes"
                          ? "border-brand bg-[#fff1f2] text-brand"
                          : "border-black/10 text-[#1c171a] hover:border-brand/40"
                      }`}
                    >
                      Sẽ tham dự
                    </button>
                    <button
                      type="button"
                      onClick={() => setRsvpState("no")}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all ${
                        rsvpState === "no"
                          ? "border-[#1c171a] bg-neutral-100 text-[#1c171a]"
                          : "border-black/10 text-[#5f585c] hover:border-black/25"
                      }`}
                    >
                      Bận việc riêng
                    </button>
                  </div>
                  <div className="rounded-xl bg-[#fbfbfb] p-2.5 text-[11px] text-[#5f585c]">
                    {rsvpState === "yes" && (
                      <span className="font-medium text-emerald-700">
                        Đã ghi nhận tham dự (demo) · Hẹn gặp bạn trong ngày vui.
                      </span>
                    )}
                    {rsvpState === "no" && (
                      <span className="font-medium text-[#1c171a]">
                        Đã gửi lời chúc từ xa (demo) · Cảm ơn tấm lòng của bạn.
                      </span>
                    )}
                    {rsvpState === null && (
                      <span>Chưa có phản hồi mẫu nào được chọn.</span>
                    )}
                  </div>
                </div>
              )}

              {previewTab === "gift" && (
                <div className="space-y-2.5 rounded-2xl bg-white p-3.5 text-center">
                  <p className="text-xs font-bold text-[#1c171a]">Hộp mừng cưới trực tiếp</p>
                  <div className="mx-auto flex size-24 items-center justify-center rounded-2xl border border-dashed border-rose-300 bg-[#fff1f2]/60 text-[11px] font-semibold text-brand">
                    QR Ngân Hàng
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#5f585c]">
                    Chuyển khoản trực tiếp đến tài khoản của cô dâu hoặc chú rể, không qua trung gian.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
