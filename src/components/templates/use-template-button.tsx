"use client";

import { useEffect, useId, useState } from "react";
import type { WeddingTemplate } from "@/lib/templates";

interface UseTemplateButtonProps {
  template: Pick<WeddingTemplate, "name" | "tier">;
  className?: string;
  label?: string;
}

export function UseTemplateButton({
  template,
  className = "",
  label = "Sử dụng mẫu",
}: UseTemplateButtonProps) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-11 items-center justify-center rounded-full bg-brand-contrast px-5 text-sm font-semibold text-white transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-brand-contrast-hover active:translate-y-0 active:scale-[0.98] ${className}`}
      >
        {label}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-[#1c171a]/55 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            className="w-full max-w-md rounded-[28px] bg-white p-6 text-left sm:p-8"
          >
            <div className="flex items-start justify-between gap-5">
              <div>
                <p className="text-sm font-semibold text-brand">{template.name}</p>
                <h2 id={titleId} className="mt-2 font-heading text-2xl text-[#1c171a]">
                  Trình chỉnh sửa sẽ mở ở Sprint 3
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng thông báo"
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#f7f3f4] text-xl text-[#1c171a] transition-colors hover:bg-[#eee7e9]"
              >
                ×
              </button>
            </div>

            <p id={descriptionId} className="mt-4 text-base leading-relaxed text-[#5f585c]">
              Sprint này chỉ cho phép xem thư viện và trải nghiệm bản demo. KhoThiệp chưa tạo dự án,
              chưa thu phí và chưa cấp quyền gói {template.tier}.
            </p>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#1c171a] px-5 text-sm font-semibold text-white transition-colors hover:bg-black"
            >
              Mình đã hiểu
            </button>
          </section>
        </div>
      )}
    </>
  );
}
