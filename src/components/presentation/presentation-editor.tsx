"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { aspectRatios, defaultPresentation, getLedTemplate, ledTemplates, presentationDocumentSchema, type LedTemplateKey, type PresentationAspectRatio, type PresentationDocument } from "@/lib/presentation-document";
import { PresentationPlayer } from "./presentation-player";

export interface PresentationRecord {
  id: string; title: string; templateKey: string; aspectRatio: string; content: unknown; revision: number;
  sourceWeddingProjectId: string | null; publicSlug: string | null; status: string; expiresAt: string | null;
}
const inputClass = "mt-2 min-h-12 w-full rounded-2xl border border-black/15 bg-white px-4 py-3 text-sm text-[#30262c] focus-visible:outline-2 focus-visible:outline-[#c83e54] disabled:opacity-50";
const buttonClass = "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c83e54]";

export function PresentationEditor({ initialTemplate, initialProject, weddings }: { initialTemplate: LedTemplateKey; initialProject?: PresentationRecord; weddings: Array<{ id: string; title: string }> }) {
  const [record, setRecord] = useState(initialProject);
  const [templateKey, setTemplateKey] = useState<LedTemplateKey>(initialTemplate);
  const [content, setContent] = useState<PresentationDocument>(() => initialProject ? presentationDocumentSchema.parse(initialProject.content) : defaultPresentation(initialTemplate));
  const [title, setTitle] = useState(initialProject?.title ?? "Màn hình ngày chung đôi");
  const [ratio, setRatio] = useState<PresentationAspectRatio>((initialProject?.aspectRatio as PresentationAspectRatio) ?? "16:9");
  const [sourceId, setSourceId] = useState(initialProject?.sourceWeddingProjectId ?? "");
  const [importedSource, setImportedSource] = useState(initialProject?.sourceWeddingProjectId ?? null);
  const [expiry, setExpiry] = useState(() => initialProject?.expiresAt ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(initialProject.expiresAt)).replace(" ", "T") : "");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const template = getLedTemplate(templateKey)!;
  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const guardLink = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const next = new URL(anchor.href, window.location.href);
      if (next.origin !== window.location.origin || (next.pathname === window.location.pathname && next.search === window.location.search)) return;
      if (!window.confirm("Thiết kế có thay đổi chưa lưu. Bạn có muốn rời trang?")) { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", guard);
    document.addEventListener("click", guardLink, true);
    return () => { window.removeEventListener("beforeunload", guard); document.removeEventListener("click", guardLink, true); };
  }, [dirty]);

  const edit = <K extends keyof PresentationDocument>(field: K, value: PresentationDocument[K]) => { setContent(current => ({ ...current, [field]: value })); setDirty(true); };
  async function api(path: string, method: string, body: object) {
    const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const payload = await response.json();
    if (!response.ok) { if (response.status === 409) setConflict(true); throw new Error(payload.error || "Chưa lưu được thiết kế. Hãy thử lại."); }
    return payload;
  }
  async function save() {
    const parsed = presentationDocumentSchema.safeParse(content);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || "Nội dung chưa hợp lệ."); return; }
    setBusy(true); setMessage(""); setError("");
    try {
      const fields = { title, templateKey, aspectRatio: ratio, content: parsed.data };
      const payload = record
        ? await api(`/api/presentations/${record.id}`, "PATCH", { action: "save", baseRevision: record.revision, ...fields })
        : await api("/api/presentations", "POST", { ...fields, sourceWeddingProjectId: importedSource });
      setRecord(payload.presentation); setDirty(false); setMessage("Đã lưu thiết kế vào tài khoản.");
      window.history.replaceState(null, "", `/tao-man-hinh-led/${templateKey}?project=${payload.presentation.id}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Chưa lưu được thiết kế."); }
    finally { setBusy(false); }
  }
  async function importSource() {
    if (!sourceId || busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      if (record) {
        const payload = await api(`/api/presentations/${record.id}`, "PATCH", { action: "import", baseRevision: record.revision, sourceWeddingProjectId: sourceId });
        setRecord(payload.presentation); setContent(presentationDocumentSchema.parse(payload.presentation.content)); setDirty(false);
      } else {
        const payload = await api("/api/presentations/source", "POST", { projectId: sourceId, templateKey });
        const snapshot = presentationDocumentSchema.parse(payload.content);
        setContent(current => ({ ...snapshot, palette: current.palette, fontSize: current.fontSize, speed: current.speed })); setDirty(true);
      }
      setImportedSource(sourceId); setMessage("Đã sao chép thông tin. Thay đổi ở thiệp gốc không tự sửa màn hình LED.");
    } catch (e) { setError(e instanceof Error ? e.message : "Chưa lấy được thông tin từ thiệp."); }
    finally { setBusy(false); }
  }
  async function publish(action: "publish" | "unpublish") {
    if (!record || busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const payload = await api(`/api/presentations/${record.id}`, "PATCH", { action, baseRevision: record.revision, ...(action === "publish" ? { expiresAt: expiry ? new Date(expiry + ":00+07:00").toISOString() : null } : {}) });
      setRecord(payload.presentation); setMessage(action === "publish" ? "Đã xuất bản màn hình LED." : "Đã tạm ẩn màn hình LED.");
    } catch (e) { setError(e instanceof Error ? e.message : "Chưa cập nhật được trạng thái."); }
    finally { setBusy(false); }
  }
  const publicPath = record?.publicSlug ? `/trinh-chieu/led/${record.publicSlug}` : null;
  return (
    <main id="noi-dung-chinh" className="bg-[#f7f3f4] px-4 pb-16 pt-32 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div><Link href="/dashboard/man-hinh-led" className="text-sm font-semibold text-[#746970]">← Màn hình LED của tôi</Link><h1 className="mt-3 font-heading text-3xl">Thiết kế màn hình ngày cưới</h1></div>
          <button type="button" disabled={busy || conflict} onClick={save} className={`${buttonClass} bg-brand-contrast text-white hover:bg-[#ad3145]`}>{busy ? "Đang lưu…" : record ? "Lưu thay đổi" : "Lưu vào tài khoản"}</button>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(340px,.8fr)]">
          <aside className="min-w-0 lg:sticky lg:top-28" aria-label="Xem trước LED trực tiếp">
            <PresentationPlayer templateKey={templateKey} content={content} aspectRatio={ratio} preview />
            <p className="mt-3 text-xs leading-5 text-[#6b6066]">Xem trước chạy thật · Tỉ lệ {ratio} · Nhấn vào khung để dùng phím F, Space và R.</p>
            <div role="status" aria-live="polite" className="mt-4 text-sm font-medium text-emerald-800">{message || (dirty ? "Có thay đổi chưa lưu." : record ? "Thiết kế đã được lưu." : "Bản xem trước chưa được lưu vào tài khoản.")}</div>
            {error && <p role="alert" className="mt-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
            {conflict && <div className="mt-3 text-sm text-red-800">Một phiên khác đã sửa thiết kế. Nội dung bạn đang nhập vẫn được giữ ở đây. Hãy sao chép nội dung trước khi <button type="button" onClick={() => window.location.reload()} className="min-h-11 underline">tải lại trang</button>.</div>}
          </aside>
          <div className="min-w-0 space-y-5">
            <section className="rounded-[28px] border border-black/10 bg-white p-5 sm:p-6" aria-labelledby="led-content-title">
              <h2 id="led-content-title" className="font-heading text-2xl">Nội dung của hai bạn</h2>
              <label className="mt-5 block text-sm font-semibold">Tên thiết kế<input disabled={busy || conflict} name="title" className={inputClass} value={title} maxLength={160} onChange={e => { setTitle(e.target.value); setDirty(true); }} /></label>
              {weddings.length > 0 && <div className="mt-5 rounded-2xl bg-[#fff5f6] p-4"><label className="block text-sm font-semibold">Lấy thông tin từ thiệp<select disabled={busy || conflict} name="sourceWedding" className={inputClass} value={sourceId} onChange={e => setSourceId(e.target.value)}><option value="">Chọn thiệp trong tài khoản</option>{weddings.map(w => <option key={w.id} value={w.id}>{w.title}</option>)}</select></label><button type="button" disabled={!sourceId || busy || (Boolean(record) && dirty) || conflict} onClick={importSource} className={`${buttonClass} mt-3 border border-[#d8a7b0] text-[#8c3043]`}>{record?.sourceWeddingProjectId ? "Cập nhật từ thiệp" : "Sao chép từ thiệp"}</button><p className="mt-2 text-xs leading-5 text-[#746970]">Thông tin được sao chép một lần. {record && dirty ? "Hãy lưu thay đổi trước khi cập nhật từ thiệp." : "Bạn có thể chỉnh riêng thiết kế LED."}</p></div>}
              <div className="mt-5 grid gap-4 sm:grid-cols-2">{([['groom', 'Tên chú rể'], ['bride', 'Tên cô dâu']] as const).map(([key, label]) => <label key={key} className="text-sm font-semibold">{label}<input disabled={busy || conflict} name={key} autoComplete="off" value={content[key]} maxLength={100} className={inputClass} onChange={e => edit(key, e.target.value)} /></label>)}</div>
              <label className="mt-4 block text-sm font-semibold">Nghi lễ<input disabled={busy || conflict} name="ceremony" value={content.ceremony} maxLength={100} className={inputClass} onChange={e => edit('ceremony', e.target.value)} /></label>
              <label className="mt-4 block text-sm font-semibold">Ngày cưới<input disabled={busy || conflict} name="weddingDate" type="date" value={content.weddingDate} className={inputClass} onChange={e => edit('weddingDate', e.target.value)} /></label>
              <label className="mt-4 block text-sm font-semibold">Ngày âm (không bắt buộc)<input disabled={busy || conflict} name="lunarDate" value={content.lunarDate} maxLength={120} className={inputClass} onChange={e => edit('lunarDate', e.target.value)} /></label>
              {(['groomFamily', 'brideFamily'] as const).map((key) => <fieldset className="mt-5" key={key}><legend className="text-sm font-semibold">{key === 'groomFamily' ? 'Gia đình nhà trai' : 'Gia đình nhà gái'}</legend><div className="mt-2 grid gap-3 sm:grid-cols-2">{(['father', 'mother'] as const).map((field) => <label key={field} className="text-xs text-[#746970]">{field === 'father' ? 'Tên bố' : 'Tên mẹ'}<input disabled={busy || conflict} name={`${key}-${field}`} autoComplete="off" value={content[key][field]} maxLength={120} className={inputClass} onChange={e => edit(key, { ...content[key], [field]: e.target.value })} /></label>)}</div></fieldset>)}
              <label className="mt-5 block text-sm font-semibold">Lời nhắn<textarea disabled={busy || conflict} name="message" value={content.message} rows={3} maxLength={400} className={inputClass} onChange={e => edit('message', e.target.value)} /></label>
            </section>
            <section className="rounded-[28px] border border-black/10 bg-white p-5 sm:p-6" aria-labelledby="led-design-title">
              <h2 id="led-design-title" className="font-heading text-2xl">Mẫu & khung màn hình</h2>
              <label className="mt-5 block text-sm font-semibold">Mẫu phông nền<select disabled={busy || conflict} name="template" value={templateKey} className={inputClass} onChange={e => { const key = e.target.value as LedTemplateKey; setTemplateKey(key); edit('palette', getLedTemplate(key)!.palettes[0].key); }}>{ledTemplates.map(t => <option key={t.key} value={t.key}>{t.name}</option>)}</select></label>
              <label className="mt-4 block text-sm font-semibold">Tỉ lệ màn hình<select disabled={busy || conflict} name="aspectRatio" value={ratio} className={inputClass} onChange={e => { setRatio(e.target.value as PresentationAspectRatio); setDirty(true); }}>{aspectRatios.map(r => <option key={r} value={r}>{r}</option>)}</select></label>
              <label className="mt-4 block text-sm font-semibold">Bảng màu<select disabled={busy || conflict} name="palette" value={content.palette} className={inputClass} onChange={e => edit('palette', e.target.value)}>{template.palettes.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}</select></label>
              <label className="mt-5 block text-sm font-semibold">Cỡ chữ: {content.fontSize}%<input disabled={busy || conflict} name="fontSize" type="range" min={70} max={140} value={content.fontSize} className="mt-3 min-h-11 w-full accent-[#c83e54]" onChange={e => edit('fontSize', Number(e.target.value))} /></label>
              <label className="mt-4 block text-sm font-semibold">Tốc độ chuyển động: {content.speed.toFixed(2)}×<input disabled={busy || conflict} name="speed" type="range" min={0.25} max={1.5} step={0.05} value={content.speed} className="mt-3 min-h-11 w-full accent-[#c83e54]" onChange={e => edit('speed', Number(e.target.value))} /></label>
              <button type="button" onClick={save} disabled={busy || conflict} className={`${buttonClass} mt-5 w-full bg-brand-contrast text-white`}>{record ? "Lưu thay đổi" : "Lưu vào tài khoản"}</button>
            </section>
            {record && <section className="rounded-[28px] border border-black/10 bg-white p-5 sm:p-6" aria-labelledby="led-publication-title"><h2 id="led-publication-title" className="font-heading text-2xl">Link trình chiếu</h2><p className="mt-2 text-sm text-[#746970]">{record.status === 'PUBLISHED' ? 'Đang công khai' : record.status === 'EXPIRED' ? 'Đã hết hạn' : record.status === 'UNPUBLISHED' ? 'Đã tạm ẩn' : 'Bản nháp, chỉ bạn xem được'}</p><label className="mt-5 block text-sm font-semibold">Thời hạn (giờ Việt Nam, không bắt buộc)<input disabled={busy || conflict} name="expiresAt" type="datetime-local" className={inputClass} value={expiry} onChange={e => setExpiry(e.target.value)} /></label><div className="mt-5 flex flex-wrap gap-2"><button type="button" disabled={busy || dirty || conflict} className={`${buttonClass} bg-[#241e21] text-white`} onClick={() => publish(record.status === 'PUBLISHED' ? 'unpublish' : 'publish')}>{record.status === 'PUBLISHED' ? 'Tạm ẩn LED' : 'Xuất bản LED'}</button>{publicPath && record.status === 'PUBLISHED' && <Link href={publicPath} target="_blank" className={`${buttonClass} border border-black/15`}>Mở trình chiếu</Link>}</div>{dirty && <p className="mt-2 text-xs text-[#746970]">Lưu thay đổi trước khi xuất bản hoặc tạm ẩn.</p>}{publicPath && <><p className="mt-4 break-all rounded-xl bg-[#f7f3f4] p-3 text-xs">{publicPath}</p><button type="button" className={`${buttonClass} mt-2 border border-black/15`} onClick={async () => { try { await navigator.clipboard.writeText(window.location.origin + publicPath); setMessage('Đã sao chép link trình chiếu.'); } catch { setError('Hãy mở trình chiếu rồi sao chép địa chỉ trên trình duyệt.'); } }}>Sao chép link</button></>}</section>}
          </div>
        </div>
      </div>
    </main>
  );
}
