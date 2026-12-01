"use client";

import Image from "next/image";
import { useState } from "react";

const steps = [
  {
    id: "choose",
    stepNumber: "Bước 1",
    title: "Chọn mẫu phù hợp",
    shortDesc: "Chọn phong cách thiệp yêu thích",
    description:
      "Xem toàn bộ thiệp trước khi đăng nhập, rồi bắt đầu từ phong cách gần với ngày cưới của bạn nhất.",
  },
  {
    id: "info",
    stepNumber: "Bước 2",
    title: "Điền thông tin hai gia đình",
    shortDesc: "Tên cô dâu chú rể & ngày âm",
    description:
      "Thêm tên cô dâu, chú rể, cha mẹ hai bên, ngày âm tự chọn và các nghi lễ như Vu Quy, Tân Hôn hoặc Thành Hôn.",
  },
  {
    id: "media",
    stepNumber: "Bước 3",
    title: "Thêm ảnh và âm nhạc",
    shortDesc: "Sắp xếp album & chọn nhạc nền",
    description:
      "Sắp xếp album ảnh cưới, chọn nhạc nền có sẵn và xem mọi thay đổi ngay trên bản xem trước theo thời gian thực.",
  },
  {
    id: "publish",
    stepNumber: "Bước 4",
    title: "Xem trước rồi chia sẻ",
    shortDesc: "Gửi link gọn & mã QR qua Zalo",
    description:
      "Kiểm tra thiệp trên màn hình điện thoại, xuất bản và gửi một đường dẫn riêng kèm mã QR cho khách mời.",
  },
];

export function CreationSteps() {
  const [activeId, setActiveId] = useState<string>(steps[0].id);

  return (
    <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Left timeline steps */}
      <div className="relative space-y-3 lg:col-span-6">
        <div
          aria-hidden="true"
          className="absolute bottom-8 left-6 top-8 hidden w-0.5 bg-rose-100 sm:block"
        />

        {steps.map((step, index) => {
          const isActive = step.id === activeId;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setActiveId(step.id)}
              className={`relative flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition-all duration-200 sm:p-5 ${
                isActive
                  ? "border-rose-200 bg-[#fff7f1] shadow-[0_10px_28px_-16px_rgba(230,92,112,0.28)]"
                  : "border-transparent bg-white hover:border-black/[0.06] hover:bg-[#fbfbfb]"
              }`}
            >
              <span
                className={`relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors ${
                  isActive
                    ? "bg-brand-contrast text-white shadow-[0_6px_14px_rgba(230,92,112,0.3)]"
                    : "bg-rose-50 text-brand"
                }`}
              >
                {index + 1}
              </span>

              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-brand">
                    {step.stepNumber}
                  </span>
                  <span className="text-xs text-[#5f585c] sm:hidden">
                    {step.shortDesc}
                  </span>
                </div>
                <h3 className="mt-0.5 text-base font-bold text-[#1c171a] sm:text-lg">
                  {step.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#5f585c]">
                  {step.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Right interactive preview fragment */}
      <div className="lg:col-span-6">
        <div className="relative overflow-hidden rounded-[28px] border border-rose-100 bg-gradient-to-br from-[#fff7f1] via-white to-[#fff1f2] p-6 shadow-[0_20px_50px_-24px_rgba(28,23,26,0.18)] sm:p-8">
          <div className="mb-5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand shadow-xs">
              <span className="size-1.5 rounded-full bg-brand" />
              {steps.find((s) => s.id === activeId)?.stepNumber} · Minh họa giao diện
            </span>
            <span className="text-xs font-medium text-[#5f585c]">khothiep.vn</span>
          </div>

          {activeId === "choose" && (
            <div className="space-y-4 rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold text-[#1c171a]">
                Chọn phong cách thiệp cưới
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { name: "Tối giản", selected: true },
                  { name: "Truyền thống", selected: false },
                  { name: "Hoa lá", selected: false },
                ].map((opt) => (
                  <div
                    key={opt.name}
                    className={`rounded-xl px-3 py-3 text-center text-xs font-semibold transition-colors sm:text-sm ${
                      opt.selected
                        ? "bg-brand-contrast text-white shadow-sm"
                        : "bg-[#fbfbfb] text-[#5f585c] ring-1 ring-black/[0.06]"
                    }`}
                  >
                    {opt.name}
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#5f585c]">
                Chuyển đổi tức thì giữa các tông màu kem, đỏ son và tối giản.
              </p>
            </div>
          )}

          {activeId === "info" && (
            <div className="space-y-3 rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold text-[#1c171a]">
                Thông tin nghi lễ &amp; hai gia đình
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#fbfbfb] p-3 ring-1 ring-black/[0.05]">
                  <span className="block text-[11px] text-[#5f585c]">Loại nghi lễ</span>
                  <strong className="text-sm font-semibold text-[#1c171a]">
                    Lễ Thành Hôn
                  </strong>
                </div>
                <div className="rounded-xl bg-[#fbfbfb] p-3 ring-1 ring-black/[0.05]">
                  <span className="block text-[11px] text-[#5f585c]">Ngày tổ chức</span>
                  <strong className="text-sm font-semibold text-[#1c171a]">
                    20/12/2026
                  </strong>
                </div>
                <div className="rounded-xl bg-[#fbfbfb] p-3 ring-1 ring-black/[0.05]">
                  <span className="block text-[11px] text-[#5f585c]">Nhà trai · Nhà gái</span>
                  <strong className="text-sm font-semibold text-[#1c171a]">
                    Đầy đủ song thân hai họ
                  </strong>
                </div>
                <div className="rounded-xl bg-[#fbfbfb] p-3 ring-1 ring-black/[0.05]">
                  <span className="block text-[11px] text-[#5f585c]">Lịch âm</span>
                  <strong className="text-sm font-semibold text-brand">
                    12/11 Bính Ngọ
                  </strong>
                </div>
              </div>
            </div>
          )}

          {activeId === "media" && (
            <div className="space-y-3 rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-[#1c171a]">
                  Album ảnh cưới &amp; nhạc nền
                </p>
                <span className="rounded-full bg-[#fff1f2] px-2.5 py-0.5 text-xs font-semibold text-brand">
                  12 ảnh đã chọn
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="relative h-32 overflow-hidden rounded-xl">
                  <Image
                    src="/images/cuoi-hien-dai.webp"
                    alt="Ảnh cưới hiện đại"
                    fill
                    sizes="220px"
                    className="object-cover"
                  />
                </div>
                <div className="relative h-32 overflow-hidden rounded-xl">
                  <Image
                    src="/images/cuoi-nha-co.webp"
                    alt="Ảnh cưới truyền thống"
                    fill
                    sizes="220px"
                    className="object-cover"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-[#fbfbfb] px-3.5 py-2.5 text-xs text-[#5f585c]">
                <span>Nhạc nền: Một Nhà (Acoustic)</span>
                <span className="font-semibold text-brand">Đang bật</span>
              </div>
            </div>
          )}

          {activeId === "publish" && (
            <div className="space-y-4 rounded-2xl border border-black/[0.06] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-emerald-700">
                    ● Thiệp đã sẵn sàng
                  </span>
                  <p className="mt-0.5 text-base font-bold text-[#1c171a]">
                    khothiep.vn/minh-lan
                  </p>
                </div>
                <span className="rounded-xl bg-[#fff1f2] px-3 py-2 text-xs font-semibold text-brand">
                  Mã QR sẵn sàng
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-[#fbfbfb] py-2.5 font-medium text-[#1c171a]">
                  Gửi Zalo
                </div>
                <div className="rounded-xl bg-[#fbfbfb] py-2.5 font-medium text-[#1c171a]">
                  Messenger
                </div>
                <div className="rounded-xl bg-[#fbfbfb] py-2.5 font-medium text-[#1c171a]">
                  In QR thiệp giấy
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
