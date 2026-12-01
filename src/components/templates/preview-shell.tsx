"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { WeddingTemplate } from "@/lib/templates";

type PreviewViewport = "mobile" | "desktop";

interface PreviewShellProps {
  template: Pick<WeddingTemplate, "name" | "slug">;
}

export function PreviewShell({ template }: PreviewShellProps) {
  const [viewport, setViewport] = useState<PreviewViewport>("mobile");
  const [fullscreenError, setFullscreenError] = useState("");
  const previewRef = useRef<HTMLDivElement>(null);

  const enterFullscreen = async () => {
    setFullscreenError("");
    try {
      await previewRef.current?.requestFullscreen();
    } catch {
      setFullscreenError("Trình duyệt không hỗ trợ toàn màn hình. Hãy dùng nút “Mở trang thiệp”.");
    }
  };

  return (
    <main id="noi-dung-chinh" className="min-h-[100svh] bg-[#eee9ea]">
      <div className="sticky top-0 z-50 bg-white/95 px-3 py-3 backdrop-blur-md sm:px-5">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <Link
              href={`/mau-thiep/${template.slug}`}
              className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-sm font-semibold text-[#5f585c] transition-colors hover:bg-[#f7f3f4] hover:text-brand"
            >
              ← Chi tiết
            </Link>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#1c171a]">{template.name}</p>
              <p className="hidden text-xs text-[#7a7276] sm:block">Bản xem trước · dữ liệu minh họa</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="flex rounded-full bg-[#f3eff0] p-1" aria-label="Chọn kích thước xem trước">
              <button
                type="button"
                aria-pressed={viewport === "mobile"}
                onClick={() => setViewport("mobile")}
                className={`min-h-10 rounded-full px-3 text-xs font-semibold transition-colors sm:px-4 ${
                  viewport === "mobile" ? "bg-white text-brand" : "text-[#5f585c]"
                }`}
              >
                Điện thoại
              </button>
              <button
                type="button"
                aria-pressed={viewport === "desktop"}
                onClick={() => setViewport("desktop")}
                className={`min-h-10 rounded-full px-3 text-xs font-semibold transition-colors sm:px-4 ${
                  viewport === "desktop" ? "bg-white text-brand" : "text-[#5f585c]"
                }`}
              >
                Máy tính
              </button>
            </div>

            <button
              type="button"
              onClick={enterFullscreen}
              className="hidden min-h-11 rounded-full bg-[#1c171a] px-4 text-xs font-semibold text-white transition-colors hover:bg-black sm:inline-flex sm:items-center"
            >
              Toàn màn hình
            </button>
            <Link
              href={`/thiep-mau/${template.slug}`}
              target="_blank"
              className="inline-flex min-h-11 items-center rounded-full bg-brand-contrast px-4 text-xs font-semibold text-white transition-colors hover:bg-brand-contrast-hover"
            >
              Mở trang thiệp
            </Link>
            <Link
              href={`/tao-thiep/${template.slug}`}
              className="inline-flex min-h-11 items-center rounded-full bg-[#1c171a] px-4 text-xs font-semibold text-white transition-colors hover:bg-black"
            >
              Sử dụng mẫu
            </Link>
          </div>
        </div>
        {fullscreenError && (
          <p className="mx-auto mt-2 max-w-[1500px] text-right text-xs text-brand" role="status">
            {fullscreenError}
          </p>
        )}
      </div>

      <div className="px-3 py-5 sm:px-6 sm:py-7">
        <div
          ref={previewRef}
          className="mx-auto flex min-h-[calc(100vh-124px)] items-start justify-center overflow-auto rounded-[24px] bg-[#d9d3d5] p-2 sm:p-5"
        >
          <div
            className={`overflow-hidden bg-white transition-[width,border-radius] duration-300 ${
              viewport === "mobile"
                ? "w-[390px] max-w-full rounded-[28px] ring-[7px] ring-[#1c171a]"
                : "w-full max-w-[1380px] rounded-xl ring-1 ring-black/10"
            }`}
          >
            <iframe
              key={`${template.slug}-${viewport}`}
              src={`/thiep-mau/${template.slug}`}
              title={`Bản xem trước mẫu ${template.name}`}
              className="block h-[780px] w-full bg-white sm:h-[calc(100vh-160px)] sm:min-h-[720px]"
              allowFullScreen
            />
          </div>
        </div>
      </div>
    </main>
  );
}
