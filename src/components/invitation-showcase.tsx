"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { getDemoInvitationData, weddingTemplates } from "@/lib/templates";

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

const samplePresentation: Record<
  string,
  Pick<SampleTemplate, "category" | "categoryLabel" | "accentBg" | "accentText">
> = {
  "tinh-yeu-toi-gian": {
    category: "modern",
    categoryLabel: "Tối giản hiện đại",
    accentBg: "bg-slate-50",
    accentText: "text-slate-900",
  },
  "hoa-hong-ngot-ngao": {
    category: "elegant",
    categoryLabel: "Hoa lá lãng mạn",
    accentBg: "bg-rose-50",
    accentText: "text-rose-950",
  },
  "do-son-truyen-thong": {
    category: "traditional",
    categoryLabel: "Truyền thống Việt Nam",
    accentBg: "bg-amber-50",
    accentText: "text-amber-950",
  },
};

const samples: SampleTemplate[] = weddingTemplates.map((template) => {
  const presentation = samplePresentation[template.slug];
  const demoData = getDemoInvitationData(template.slug);
  if (!demoData) {
    throw new Error(`Thiếu dữ liệu minh họa cho mẫu ${template.slug}`);
  }
  const venue = demoData.events.at(-1);

  return {
    id: template.slug,
    name: template.name,
    category: presentation.category,
    categoryLabel: presentation.categoryLabel,
    badge: template.tier,
    image: template.thumbnail,
    alt: template.thumbnailAlt,
    couple: `${demoData.groom} & ${demoData.bride}`,
    ceremony: demoData.ceremony,
    dateSolar: demoData.dateLabel,
    dateLunar: demoData.lunarDate,
    venue: venue ? `${venue.venue} · ${venue.address}` : "Địa điểm sẽ cập nhật",
    description: template.description,
    accentBg: presentation.accentBg,
    accentText: presentation.accentText,
  };
});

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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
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
                  sizes="(max-width: 640px) 100vw, 33vw"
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
            <Link
              href={`/mau-thiep/${selected.id}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-contrast px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-contrast-hover"
            >
              <span>Xem chi tiết mẫu</span>
            </Link>
            <span className="text-xs text-[#5f585c]">
              Trình chỉnh sửa thiệp sẽ được mở ở Sprint 3.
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
