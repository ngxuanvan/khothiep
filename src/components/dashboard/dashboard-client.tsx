"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { loadDrafts, type InvitationDraft } from "@/lib/invitation-drafts";
import { getTemplateBySlug } from "@/lib/templates";

const DRAFT_PROJECT_MAP_KEY = "khothiep.draft-project-map.v1";

interface DashboardProject {
  id: string;
  clientDraftId: string | null;
  title: string;
  templateSlug: string;
  status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "EXPIRED";
  publicSlug: string | null;
  revision: number;
  updatedAt: string;
}

interface DashboardClientProps {
  initialProjects: DashboardProject[];
}

function readDraftProjectMap() {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(DRAFT_PROJECT_MAP_KEY) ?? "{}");
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
  } catch {
    return {};
  }
}

function writeDraftProjectMap(value: Record<string, string>) {
  window.localStorage.setItem(DRAFT_PROJECT_MAP_KEY, JSON.stringify(value));
}

function draftTitle(draft: InvitationDraft) {
  const couple = [draft.data.groom.trim(), draft.data.bride.trim()].filter(Boolean).join(" & ");
  return couple ? `Thiệp ${couple}` : `Thiệp ${getTemplateBySlug(draft.templateSlug)?.name ?? "chưa đặt tên"}`;
}

export function DashboardClient({ initialProjects }: DashboardClientProps) {
  const [projects, setProjects] = useState(initialProjects);
  const [drafts, setDrafts] = useState<InvitationDraft[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const result = loadDrafts(window.localStorage);
      setDrafts(result.drafts);
      const mapping = readDraftProjectMap();
      setSelected(new Set(result.drafts.filter((draft) => !mapping[draft.id]).map((draft) => draft.id)));
      if (result.corrupted) {
        setMessage("Một phần dữ liệu localStorage không hợp lệ đã được bỏ qua; dữ liệu gốc không bị xóa.");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const mappedIds = useMemo(
    () => new Set(projects.map((project) => project.clientDraftId).filter(Boolean)),
    [projects],
  );

  async function syncSelectedDrafts() {
    const chosen = drafts.filter((draft) => selected.has(draft.id));
    if (chosen.length === 0) {
      setMessage("Hãy chọn ít nhất một bản nháp để đồng bộ.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/projects/import-local", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          drafts: chosen.map((draft) => ({
            clientDraftId: draft.id,
            title: draftTitle(draft),
            templateSlug: draft.templateSlug,
            templateVersion: 1,
            contentVersion: 1,
            content: draft.data,
          })),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Không thể đồng bộ bản nháp.");

      const mapping = readDraftProjectMap();
      for (const result of payload.results) mapping[result.clientDraftId] = result.project.id;
      writeDraftProjectMap(mapping);
      setProjects((current) => {
        const byId = new Map(current.map((project) => [project.id, project]));
        for (const result of payload.results) byId.set(result.project.id, result.project);
        return [...byId.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      });
      setSelected(new Set());
      setMessage("Đã đồng bộ. Bản nháp trên trình duyệt vẫn được giữ nguyên.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể đồng bộ bản nháp.");
    } finally {
      setBusy(false);
    }
  }

  async function renameProject(project: DashboardProject) {
    const title = renameValue.trim();
    if (!title) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseRevision: project.revision, title }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Không thể đổi tên thiệp.");
      setProjects((current) => current.map((item) => item.id === project.id ? payload.project : item));
      setRenaming(null);
      setMessage("Đã đổi tên thiệp.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể đổi tên thiệp.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteProject(project: DashboardProject) {
    setBusy(true);
    try {
      const response = await fetch(`/api/projects/${project.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationId: project.id, baseRevision: project.revision }),
      });
      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error || "Không thể xóa thiệp.");
      }
      setProjects((current) => current.filter((item) => item.id !== project.id));
      setDeleteTarget(null);
      setMessage("Đã xóa thiệp khỏi tài khoản. Bản nháp trên trình duyệt không bị xóa.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể xóa thiệp.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="noi-dung-chinh" className="min-h-[75vh] bg-[#f7f3f4] px-4 pb-16 pt-32 sm:px-6 sm:pt-36">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Tài khoản của bạn</p><h1 className="mt-2 font-heading text-4xl text-[#1c171a]">Quản lý thiệp cưới</h1><p className="mt-2 text-sm text-[#6c6367]">Lưu thiệp vào tài khoản và tiếp tục chỉnh sửa an toàn.</p></div>
          <div className="flex flex-wrap gap-2"><Link href="/mau-thiep" className="inline-flex min-h-11 items-center rounded-full bg-brand-contrast px-5 text-sm font-semibold text-white">+ Tạo thiệp mới</Link><Link href="/tai-khoan" className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-[#1c171a] ring-1 ring-black/10">Tài khoản</Link></div>
        </div>

        {message && <div role="status" className="mt-6 rounded-2xl border border-brand/20 bg-white px-4 py-3 text-sm text-[#5f585c]">{message}</div>}

        <section className="mt-8 rounded-[30px] border border-black/[0.07] bg-white p-5 sm:p-7" aria-labelledby="local-drafts-title">
          <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 id="local-drafts-title" className="font-heading text-2xl text-[#1c171a]">Bản nháp trên trình duyệt</h2><p className="mt-1 text-sm text-[#6c6367]">Chọn bản nháp muốn đưa lên tài khoản. KhoThiệp không tự xóa dữ liệu local.</p></div><button type="button" disabled={busy || selected.size === 0} onClick={syncSelectedDrafts} className="inline-flex min-h-11 items-center rounded-full bg-[#1c171a] px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Đang xử lý…" : `Đồng bộ ${selected.size || ""}`}</button></div>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {drafts.length === 0 && <p className="rounded-2xl bg-[#f8f5f6] p-4 text-sm text-[#6c6367]">Chưa có bản nháp local trên trình duyệt này.</p>}
            {drafts.map((draft) => {
              const synced = mappedIds.has(draft.id);
              return <label key={draft.id} className="flex cursor-pointer gap-3 rounded-2xl border border-black/[0.08] p-4"><input type="checkbox" className="mt-1 size-4 accent-[#e65c70]" checked={selected.has(draft.id)} onChange={(event) => setSelected((current) => { const next = new Set(current); if (event.target.checked) next.add(draft.id); else next.delete(draft.id); return next; })} /><span className="min-w-0"><strong className="block truncate text-sm text-[#1c171a]">{draftTitle(draft)}</strong><span className="mt-1 block text-xs text-[#746b6f]">{synced ? "Đã có trên tài khoản" : "Chưa đồng bộ"} · {new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(new Date(draft.updatedAt))}</span></span></label>;
            })}
          </div>
        </section>

        <section className="mt-6" aria-labelledby="projects-title">
          <h2 id="projects-title" className="font-heading text-2xl text-[#1c171a]">Thiệp trong tài khoản</h2>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {projects.length === 0 && <div className="rounded-[28px] border border-dashed border-black/15 bg-white p-7 text-sm text-[#6c6367]">Chưa có thiệp nào. Bạn có thể đồng bộ bản nháp local hoặc chọn một mẫu mới.</div>}
            {projects.map((project) => (
              <article key={project.id} className="rounded-[28px] border border-black/[0.07] bg-white p-5">
                <div className="flex items-start justify-between gap-4"><div className="min-w-0"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${project.status === "PUBLISHED" ? "bg-emerald-50 text-emerald-800" : project.status === "DRAFT" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-700"}`}>{project.status === "PUBLISHED" ? "Đang công khai" : project.status === "DRAFT" ? "Bản nháp" : project.status === "EXPIRED" ? "Đã hết hạn" : "Đã tạm ẩn"}</span>{renaming === project.id ? <div className="mt-3 flex gap-2"><input autoFocus value={renameValue} maxLength={160} onChange={(event) => setRenameValue(event.target.value)} className="min-h-10 min-w-0 flex-1 rounded-xl border border-black/10 px-3 text-sm" /><button type="button" disabled={busy} onClick={() => renameProject(project)} className="rounded-xl bg-[#1c171a] px-3 text-xs font-semibold text-white">Lưu</button></div> : <h3 className="mt-3 truncate font-heading text-xl text-[#1c171a]">{project.title}</h3>}<p className="mt-1 text-xs text-[#746b6f]">Cập nhật {new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(new Date(project.updatedAt))}</p></div></div>
                <div className="mt-5 flex flex-wrap gap-2"><Link href={`/tao-thiep/${project.templateSlug}?project=${project.id}`} className="inline-flex min-h-10 items-center rounded-full bg-brand-contrast px-4 text-xs font-semibold text-white">Mở trình chỉnh sửa</Link><Link href={`/dashboard/${project.id}`} className="inline-flex min-h-10 items-center rounded-full bg-[#1c171a] px-4 text-xs font-semibold text-white">Xuất bản & khách mời</Link><button type="button" onClick={() => { setRenaming(project.id); setRenameValue(project.title); }} className="inline-flex min-h-10 items-center rounded-full bg-[#f5f1f2] px-4 text-xs font-semibold text-[#1c171a]">Đổi tên</button>{deleteTarget === project.id ? <><span className="basis-full text-xs leading-relaxed text-red-700">Xóa thiệp khỏi tài khoản? Bản nháp local vẫn được giữ.</span><button type="button" disabled={busy} onClick={() => deleteProject(project)} className="inline-flex min-h-10 items-center rounded-full bg-red-700 px-4 text-xs font-semibold text-white">Xác nhận xóa</button><button type="button" onClick={() => setDeleteTarget(null)} className="inline-flex min-h-10 items-center rounded-full px-4 text-xs font-semibold">Hủy</button></> : <button type="button" onClick={() => setDeleteTarget(project.id)} className="inline-flex min-h-10 items-center rounded-full px-4 text-xs font-semibold text-red-700 hover:bg-red-50">Xóa</button>}</div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
