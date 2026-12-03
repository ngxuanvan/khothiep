"use client";

import Link from "next/link";
import { useState } from "react";

import { rsvpStatistics } from "@/lib/rsvp-statistics";

type ProjectStatus = "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "EXPIRED";
type Project = { id: string; title: string; templateSlug: string; status: ProjectStatus; publicSlug: string | null; revision: number; publishedAt: string | null; expiresAt: string | null; seoIndexEnabled: boolean; wishesEnabled: boolean; rsvpEnabled: boolean };
type Rsvp = { id: string; guestName: string; attendance: "ATTENDING" | "DECLINED"; guestCount: number; message: string | null; createdAt: string; updatedAt: string };
type Wish = { id: string; guestName: string; message: string; status: "PENDING" | "APPROVED" | "HIDDEN"; createdAt: string; updatedAt: string };

const statusDetails: Record<ProjectStatus, { label: string; tone: string; description: string }> = {
  DRAFT: { label: "Bản nháp", tone: "bg-amber-50 text-amber-800", description: "Chỉ bạn nhìn thấy thiệp này." },
  PUBLISHED: { label: "Đang công khai", tone: "bg-emerald-50 text-emerald-800", description: "Khách mời có thể mở đường dẫn và gửi phản hồi." },
  UNPUBLISHED: { label: "Đã tạm ẩn", tone: "bg-slate-100 text-slate-700", description: "Đường dẫn đã bị khóa ngay lập tức." },
  EXPIRED: { label: "Đã hết hạn", tone: "bg-rose-50 text-rose-800", description: "Thiệp không còn hiển thị vì đã qua thời hạn." },
};

function localDateTime(value: string | null) {
  if (!value) return "";
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value)).replace(" ", "T");
}

function displayTime(value: string) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value));
}

export function PublishingManager({ initialProject, initialRsvps, initialWishes }: { initialProject: Project; initialRsvps: Rsvp[]; initialWishes: Wish[] }) {
  const [project, setProject] = useState(initialProject);
  const [rsvps, setRsvps] = useState(initialRsvps);
  const [wishes, setWishes] = useState(initialWishes);
  const [expiresAt, setExpiresAt] = useState(localDateTime(initialProject.expiresAt));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const publicPath = project.publicSlug ? `/thiep/${project.publicSlug}` : null;
  const stats = rsvpStatistics(rsvps);
  const pendingWishes = wishes.filter((wish) => wish.status === "PENDING").length;

  async function publishingAction(action: "publish" | "unpublish" | "settings", settings: Partial<Pick<Project, "seoIndexEnabled" | "wishesEnabled" | "rsvpEnabled">> = {}) {
    if (busy) return;
    const previous = project;
    setProject((current) => ({ ...current, ...settings }));
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/projects/${project.id}/publishing`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, baseRevision: project.revision, ...(action !== "unpublish" && Object.keys(settings).length === 0 ? { expiresAt: expiresAt ? new Date(expiresAt + ":00+07:00").toISOString() : null } : {}), ...settings }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Không thể cập nhật trạng thái thiệp.");
      setProject((current) => ({ ...current, ...payload.project, publishedAt: payload.project.publishedAt ?? null, expiresAt: payload.project.expiresAt ?? null }));
      setMessage(action === "publish" ? "Thiệp đã được xuất bản." : action === "unpublish" ? "Thiệp đã được tạm ẩn." : "Đã lưu thiết lập.");
    } catch (error) {
      setProject(previous);
      setMessage(error instanceof Error ? error.message : "Không thể cập nhật thiệp.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!publicPath) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${publicPath}`);
      setMessage("Đã sao chép đường dẫn thiệp.");
    } catch {
      setMessage("Trình duyệt chưa cho phép sao chép. Bạn có thể mở thiệp rồi sao chép từ thanh địa chỉ.");
    }
  }

  async function interactionAction(body: object) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/projects/${project.id}/interactions`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Không thể cập nhật phản hồi.");
      if ("id" in body && typeof body.id === "string") {
        if ("action" in body && body.action === "delete-rsvp") setRsvps((items) => items.filter((item) => item.id !== body.id));
        if ("action" in body && body.action === "delete-wish") setWishes((items) => items.filter((item) => item.id !== body.id));
        if ("action" in body && body.action === "moderate-wish" && "status" in body) setWishes((items) => items.map((item) => item.id === body.id ? { ...item, status: body.status as Wish["status"] } : item));
      }
      setMessage("Đã cập nhật phản hồi của khách mời.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể cập nhật phản hồi.");
    } finally {
      setBusy(false);
    }
  }

  const status = statusDetails[project.status];
  return (
    <main id="noi-dung-chinh" className="min-h-[75vh] bg-[#f7f3f4] px-4 pb-20 pt-32 sm:px-6 sm:pt-36">
      <div className="mx-auto max-w-6xl">
        <Link href="/dashboard" className="text-sm font-semibold text-[#6c6367] hover:text-[#1c171a]">← Quay lại quản lý thiệp</Link>
        <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0 break-words"><p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Xuất bản & khách mời</p><h1 className="mt-2 font-heading text-4xl text-[#1c171a]">{project.title}</h1></div>
          <Link href={`/tao-thiep/${project.templateSlug}?project=${project.id}`} className="inline-flex min-h-11 w-fit items-center rounded-full bg-white px-5 text-sm font-semibold text-[#1c171a] ring-1 ring-black/10">Mở trình chỉnh sửa</Link>
        </div>
        <div aria-live="polite" role="status" className="min-h-6 pt-4 text-sm font-medium text-[#8b3342]">{message}</div>

        <section className="mt-4 grid gap-5 lg:grid-cols-[1.05fr_.95fr]" aria-label="Trạng thái xuất bản">
          <div className="rounded-[30px] border border-black/[0.07] bg-white p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4"><div><span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${status.tone}`}>{status.label}</span><p className="mt-3 text-sm text-[#6c6367]">{status.description}</p></div>{project.status === "PUBLISHED" ? <button disabled={busy} onClick={() => publishingAction("unpublish")} className="min-h-11 rounded-full border border-rose-200 px-5 text-sm font-semibold text-rose-700 disabled:opacity-50">Tạm ẩn thiệp</button> : <button disabled={busy} onClick={() => publishingAction("publish")} className="min-h-11 rounded-full bg-brand-contrast px-5 text-sm font-semibold text-white disabled:opacity-50">Xuất bản thiệp</button>}</div>
            <label className="mt-7 block text-sm font-semibold text-[#1c171a]">Thời hạn hiển thị (giờ Việt Nam, không bắt buộc)<input type="datetime-local" name="expiresAt" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="mt-2 min-h-12 w-full rounded-2xl border border-black/10 px-4 font-normal" /></label>
            <div className="mt-5 grid gap-3"><label className="flex min-h-11 items-center gap-3 text-sm text-[#443e41]"><input type="checkbox" disabled={busy} checked={project.rsvpEnabled} onChange={(event) => void publishingAction("settings", { rsvpEnabled: event.target.checked })} className="size-4 accent-[#c83e54]" />Nhận xác nhận tham dự (RSVP)</label><label className="flex min-h-11 items-center gap-3 text-sm text-[#443e41]"><input type="checkbox" disabled={busy} checked={project.wishesEnabled} onChange={(event) => void publishingAction("settings", { wishesEnabled: event.target.checked })} className="size-4 accent-[#c83e54]" />Hiển thị sổ lời chúc và nhận lời chúc mới</label><label className="flex min-h-11 items-center gap-3 text-sm text-[#443e41]"><input type="checkbox" disabled={busy} checked={project.seoIndexEnabled} onChange={(event) => void publishingAction("settings", { seoIndexEnabled: event.target.checked })} className="size-4 accent-[#c83e54]" />Cho phép công cụ tìm kiếm lập chỉ mục</label></div>
            <button type="button" disabled={busy} onClick={() => publishingAction("settings")} className="mt-5 min-h-11 rounded-full bg-[#1c171a] px-5 text-sm font-semibold text-white disabled:opacity-50">Lưu thời hạn</button>
          </div>
          <div className="rounded-[30px] bg-[#241e21] p-6 text-white sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#f3a5b1]">Đường dẫn chia sẻ</p><h2 className="mt-3 font-heading text-3xl">Mời khách chỉ với một liên kết</h2>
            {publicPath ? <><p className="mt-5 break-all rounded-2xl bg-white/10 p-4 text-sm">{publicPath}</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={copyLink} className="min-h-11 rounded-full bg-white px-5 text-sm font-semibold text-[#1c171a]">Sao chép liên kết</button>{project.status === "PUBLISHED" && <Link href={publicPath} target="_blank" className="inline-flex min-h-11 items-center rounded-full border border-white/25 px-5 text-sm font-semibold">Mở thiệp công khai</Link>}</div></> : <p className="mt-5 text-sm leading-6 text-white/70">Đường dẫn riêng sẽ được tạo khi bạn xuất bản lần đầu. Mã định danh dự án không xuất hiện trong liên kết.</p>}
          </div>
        </section>

        <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Thống kê khách mời">
          <div className="rounded-3xl bg-white p-5"><strong className="font-heading text-3xl text-[#1c171a]">{stats.responses}</strong><span className="mt-1 block text-sm text-[#6c6367]">phản hồi RSVP</span></div><div className="rounded-3xl bg-white p-5"><strong className="font-heading text-3xl text-[#1c171a]">{stats.attendingGuests}</strong><span className="mt-1 block text-sm text-[#6c6367]">khách sẽ tham dự</span></div><div className="rounded-3xl bg-white p-5"><strong className="font-heading text-3xl text-[#1c171a]">{stats.declinedGuests}</strong><span className="mt-1 block text-sm text-[#6c6367]">khách từ chối (mỗi phản hồi 1 khách)</span></div><div className="rounded-3xl bg-white p-5"><strong className="font-heading text-3xl text-[#1c171a]">{pendingWishes}</strong><span className="mt-1 block text-sm text-[#6c6367]">lời chúc chờ duyệt</span></div>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-2">
          <div><h2 className="font-heading text-2xl text-[#1c171a]">Xác nhận tham dự</h2><div className="mt-4 grid gap-3">{rsvps.length === 0 && <p className="rounded-3xl bg-white p-5 text-sm text-[#6c6367]">Chưa có phản hồi RSVP.</p>}{rsvps.map((item) => <article key={item.id} className="rounded-3xl bg-white p-5"><div className="flex items-start justify-between gap-3"><div><strong className="text-sm text-[#1c171a]">{item.guestName}</strong><p className="mt-1 text-xs text-[#6c6367]">{item.attendance === "ATTENDING" ? `Tham dự · ${item.guestCount} người` : "Xin phép vắng mặt"} · {displayTime(item.updatedAt)}</p></div><button disabled={busy} onClick={() => { if (window.confirm("Xóa phản hồi RSVP này?")) void interactionAction({ action: "delete-rsvp", id: item.id }); }} className="min-h-10 px-2 text-xs font-semibold text-red-700">Xóa</button></div>{item.message && <p className="mt-3 break-words text-sm leading-6 text-[#514a4e]">{item.message}</p>}</article>)}</div></div>
          <div><h2 className="font-heading text-2xl text-[#1c171a]">Sổ lời chúc</h2><div className="mt-4 grid gap-3">{wishes.length === 0 && <p className="rounded-3xl bg-white p-5 text-sm text-[#6c6367]">Chưa có lời chúc nào.</p>}{wishes.map((wish) => <article key={wish.id} className="rounded-3xl bg-white p-5"><div className="flex items-start justify-between gap-3"><div><strong className="text-sm text-[#1c171a]">{wish.guestName}</strong><span className="ml-2 rounded-full bg-[#f5f1f2] px-2 py-1 text-[11px] font-semibold">{wish.status === "PENDING" ? "Chờ duyệt" : wish.status === "APPROVED" ? "Đang hiển thị" : "Đã ẩn"}</span></div><button disabled={busy} onClick={() => { if (window.confirm("Xóa lời chúc này?")) void interactionAction({ action: "delete-wish", id: wish.id }); }} className="min-h-10 px-2 text-xs font-semibold text-red-700">Xóa</button></div><p className="mt-3 break-words text-sm leading-6 text-[#514a4e]">“{wish.message}”</p><div className="mt-3 flex gap-2"><button disabled={busy || wish.status === "APPROVED"} onClick={() => interactionAction({ action: "moderate-wish", id: wish.id, status: "APPROVED" })} className="min-h-10 rounded-full bg-emerald-50 px-4 text-xs font-semibold text-emerald-800 disabled:opacity-50">Duyệt</button><button disabled={busy || wish.status === "HIDDEN"} onClick={() => interactionAction({ action: "moderate-wish", id: wish.id, status: "HIDDEN" })} className="min-h-10 rounded-full bg-slate-100 px-4 text-xs font-semibold text-slate-700 disabled:opacity-50">Ẩn</button></div></article>)}</div></div>
        </section>
      </div>
    </main>
  );
}
