"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadDrafts, type InvitationDraft } from "@/lib/invitation-drafts";
import { getTemplateBySlug } from "@/lib/templates";

function formatUpdatedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Không rõ thời gian";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

export function DraftLibrary() {
  const [drafts, setDrafts] = useState<InvitationDraft[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [corrupted, setCorrupted] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const result = loadDrafts(window.localStorage);
      setDrafts(result.drafts);
      setCorrupted(result.corrupted);
      setLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (!loaded) {
    return <div className="rounded-3xl bg-white p-8 text-sm text-[#6c6367]">Đang đọc bản nháp trên thiết bị…</div>;
  }

  return (
    <div>
      {corrupted && (
        <p role="status" className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
          Một phần dữ liệu cũ không hợp lệ đã được bỏ qua. KhoThiệp không thay đổi các bản nháp còn dùng được.
        </p>
      )}

      {drafts.length === 0 ? (
        <div className="rounded-[30px] border border-dashed border-brand/30 bg-white p-8 text-center sm:p-12">
          <p className="font-heading text-2xl text-[#1c171a]">Bạn chưa có bản nháp nào</p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#6c6367]">Chọn một mẫu thiệp để bắt đầu. Nội dung sẽ được lưu trong trình duyệt trên thiết bị này.</p>
          <Link href="/mau-thiep" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-brand-contrast px-6 text-sm font-semibold text-white hover:bg-brand-contrast-hover">Chọn mẫu thiệp</Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {drafts.map((draft) => {
            const template = getTemplateBySlug(draft.templateSlug);
            if (!template) return null;
            return (
              <article key={draft.id} className="flex min-h-64 flex-col rounded-[28px] border border-black/[0.06] bg-white p-6 shadow-[0_18px_48px_-38px_rgba(28,23,26,0.5)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-full bg-[#fff1f2] px-3 py-1 text-xs font-bold text-brand">{template.tier}</span>
                  <span className="text-xs text-[#8a8185]">{formatUpdatedAt(draft.updatedAt)}</span>
                </div>
                <h2 className="mt-5 font-heading text-2xl text-[#1c171a]">{draft.data.groom || "Chú rể"} &amp; {draft.data.bride || "Cô dâu"}</h2>
                <p className="mt-2 text-sm font-semibold text-brand-deep">{template.name}</p>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-[#6c6367]">{draft.data.ceremony} · {draft.data.dateLabel}</p>
                <Link href={`/tao-thiep/${template.slug}?draft=${encodeURIComponent(draft.id)}`} className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[#1c171a] px-5 text-sm font-semibold text-white hover:bg-black">Tiếp tục chỉnh sửa</Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
