"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { aspectRatios, createPresentationSchema, defaultPresentation, getLedTemplate, ledTemplates, presentationDocumentSchema, type LedTemplateKey, type PresentationAspectRatio, type PresentationDocument } from "@/lib/presentation-document";
import { PresentationSaveGate, readPresentationRecovery, type PresentationRecovery } from "@/lib/presentation-recovery";
import { PresentationPlayer } from "./presentation-player";

export interface PresentationRecord {
  id: string; title: string; templateKey: string; aspectRatio: string; content: unknown; revision: number;
  sourceWeddingProjectId: string | null; publicSlug: string | null; status: string; expiresAt: string | null;
}
const inputClass = "mt-2 min-h-12 w-full rounded-2xl border border-black/15 bg-white px-4 py-3 text-sm text-[#30262c] focus-visible:outline-2 focus-visible:outline-[#c83e54] disabled:opacity-50";
const buttonClass = "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c83e54]";

export function PresentationEditor({ ownerId, initialTemplate, initialProject, weddings }: { ownerId: string; initialTemplate: LedTemplateKey; initialProject?: PresentationRecord; weddings: Array<{ id: string; title: string }> }) {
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
  const [autoSaving, setAutoSaving] = useState(false);
  const [autoBlocked, setAutoBlocked] = useState(false);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [recovery, setRecovery] = useState<{ raw: string; value?: PresentationRecovery } | null>(null);
  const [storageWarning, setStorageWarning] = useState("");
  const gate = useRef(new PresentationSaveGate());
  const active = useRef(true);
  const requests = useRef(new Set<AbortController>());
  const initialRecoveryKey = `khothiep:led-recovery:v1:${ownerId}:${initialProject?.id ?? `new:${initialTemplate}`}`;
  const recoveryKey = `khothiep:led-recovery:v1:${ownerId}:${record?.id ?? `new:${initialTemplate}`}`;
  const editingLocked = busy || conflict || Boolean(recovery) || !recoveryReady;
  const template = getLedTemplate(templateKey)!;
  useEffect(() => {
    active.current = true;
    const pending = requests.current;
    return () => { active.current = false; pending.forEach(controller => controller.abort()); pending.clear(); };
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = sessionStorage.getItem(initialRecoveryKey);
        if (raw) { const parsed = readPresentationRecovery(raw); setRecovery({ raw, value: parsed.success ? parsed.data : undefined }); }
      } catch { setStorageWarning("Trình duyệt không lưu được bản dự phòng. Giữ trang này mở hoặc tải bản dự phòng trước khi rời trang."); }
      setRecoveryReady(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [initialRecoveryKey]);
  useEffect(() => {
    if (!recoveryReady || recovery || !dirty) return;
    try {
      sessionStorage.setItem(recoveryKey, JSON.stringify({ version: 1, projectId: record?.id ?? null, baseRevision: record?.revision ?? null, savedAt: new Date().toISOString(), fields: { title, templateKey, aspectRatio: ratio, content, sourceWeddingProjectId: importedSource } }));
    } catch {
      const timer = setTimeout(() => setStorageWarning("Bản dự phòng chưa ghi được vì bộ nhớ trình duyệt đầy hoặc bị chặn. Hãy tải bản dự phòng và giữ trang mở cho đến khi lưu thành công."), 0);
      return () => clearTimeout(timer);
    }
  }, [recoveryReady, recovery, dirty, recoveryKey, record, title, templateKey, ratio, content, importedSource]);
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

  const markDirty = () => { gate.current.changed(); setDirty(true); setMessage(""); };
  const edit = <K extends keyof PresentationDocument>(field: K, value: PresentationDocument[K]) => { setContent(current => ({ ...current, [field]: value })); markDirty(); };
  const api = useCallback(async (path: string, method: string, body: object) => {
    const controller = new AbortController();
    requests.current.add(controller);
    const timer = setTimeout(() => controller.abort(), 15000);
    let response: Response;
    let payload;
    try {
      response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: controller.signal });
      payload = await response.json();
    }
    catch { throw new Error("Chưa nhận được xác nhận lưu. Nội dung vẫn được giữ tại đây. Kiểm tra kết nối rồi thử lưu lại; nếu vừa tạo mới, kiểm tra danh sách thiết kế trước khi tạo lại."); }
    finally { clearTimeout(timer); requests.current.delete(controller); }
    if (!active.current) throw new Error("Đã rời trình chỉnh sửa; bản dự phòng được giữ để kiểm tra lại.");
    if (!response.ok) { if (response.status === 409) setConflict(true); throw new Error(payload.error || "Chưa lưu được thiết kế. Hãy thử lại."); }
    return payload;
  }, []);
  const save = useCallback(async (automatic = false, asCopy = false) => {
    if (conflict && !asCopy) return;
    const parsed = createPresentationSchema.safeParse({ title, templateKey, aspectRatio: ratio, content, sourceWeddingProjectId: importedSource });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || "Nội dung chưa hợp lệ."); setAutoBlocked(true); return; }
    const version = gate.current.begin();
    if (version === null) return;
    if (automatic) setAutoSaving(true); else setBusy(true);
    setMessage(""); setError("");
    try {
      const { sourceWeddingProjectId, ...fields } = parsed.data;
      const payload = record && !asCopy
        ? await api(`/api/presentations/${record.id}`, "PATCH", { action: "save", baseRevision: record.revision, ...fields })
        : await api("/api/presentations", "POST", { ...fields, sourceWeddingProjectId });
      const clean = gate.current.finish(version);
      setRecord(payload.presentation); setAutoBlocked(false); setConflict(false);
      if (clean) {
        setDirty(false); setMessage("Đã lưu thiết kế vào tài khoản.");
        try { sessionStorage.removeItem(recoveryKey); } catch { /* The acknowledged server version is safe. */ }
      }
      window.history.replaceState(null, "", `/tao-man-hinh-led/${templateKey}?project=${payload.presentation.id}`);
    } catch (e) { gate.current.finish(version); setAutoBlocked(true); setError(e instanceof Error ? e.message : "Chưa lưu được thiết kế."); }
    finally { setBusy(false); setAutoSaving(false); }
  }, [api, conflict, title, templateKey, ratio, content, importedSource, record, recoveryKey]);
  useEffect(() => {
    // The first creation is explicit; retrying an ambiguous POST must not create duplicates.
    if (!record || !dirty || busy || autoSaving || conflict || autoBlocked || !recoveryReady || recovery) return;
    const timer = setTimeout(() => { void save(true); }, 2000);
    return () => clearTimeout(timer);
  }, [record, dirty, busy, autoSaving, conflict, autoBlocked, recoveryReady, recovery, save]);
  function downloadRecovery() {
    const raw = recovery?.raw ?? JSON.stringify({ version: 1, projectId: record?.id ?? null, baseRevision: record?.revision ?? null, savedAt: new Date().toISOString(), fields: { title, templateKey, aspectRatio: ratio, content, sourceWeddingProjectId: importedSource } }, null, 2);
    const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "thiet-ke-led-du-phong.json"; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function restoreRecovery() {
    const value = recovery?.value;
    if (!value || value.projectId !== (record?.id ?? null)) return;
    setTitle(value.fields.title); setTemplateKey(value.fields.templateKey); setRatio(value.fields.aspectRatio); setContent(value.fields.content); setImportedSource(value.fields.sourceWeddingProjectId ?? null); setSourceId(value.fields.sourceWeddingProjectId ?? "");
    if (value.baseRevision !== (record?.revision ?? null)) { setConflict(true); setAutoBlocked(true); }
    setRecovery(null); markDirty();
  }
  async function importSource() {
    if (!sourceId || busy || autoSaving || conflict) return;
    const version = gate.current.begin(); if (version === null) return;
    setBusy(true); setError(""); setMessage("");
    try {
      if (record) {
        const payload = await api(`/api/presentations/${record.id}`, "PATCH", { action: "import", baseRevision: record.revision, sourceWeddingProjectId: sourceId });
        setRecord(payload.presentation); setContent(presentationDocumentSchema.parse(payload.presentation.content)); setDirty(false);
        try { sessionStorage.removeItem(recoveryKey); } catch { /* Keep an unavailable local backup untouched. */ }
      } else {
        const payload = await api("/api/presentations/source", "POST", { projectId: sourceId, templateKey });
        const snapshot = presentationDocumentSchema.parse(payload.content);
        setContent(current => ({ ...snapshot, palette: current.palette, fontSize: current.fontSize, speed: current.speed })); markDirty();
      }
      setImportedSource(sourceId); setMessage("Đã sao chép thông tin. Thay đổi ở thiệp gốc không tự sửa màn hình LED.");
    } catch (e) { setError(e instanceof Error ? e.message : "Chưa lấy được thông tin từ thiệp."); }
    finally { gate.current.finish(version); setBusy(false); }
  }
  async function publish(action: "publish" | "unpublish") {
    if (!record || busy || autoSaving || conflict) return;
    const version = gate.current.begin(); if (version === null) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const payload = await api(`/api/presentations/${record.id}`, "PATCH", { action, baseRevision: record.revision, ...(action === "publish" ? { expiresAt: expiry ? new Date(expiry + ":00+07:00").toISOString() : null } : {}) });
      setRecord(payload.presentation); setMessage(action === "publish" ? "Đã xuất bản màn hình LED." : "Đã tạm ẩn màn hình LED.");
    } catch (e) { setError(e instanceof Error ? e.message : "Chưa cập nhật được trạng thái."); }
    finally { gate.current.finish(version); setBusy(false); }
  }
  const publicPath = record?.publicSlug ? `/trinh-chieu/led/${record.publicSlug}` : null;
  return (
    <main id="noi-dung-chinh" className="bg-[#f7f3f4] px-4 pb-16 pt-32 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div><Link href="/dashboard/man-hinh-led" className="text-sm font-semibold text-[#746970]">← Màn hình LED của tôi</Link><h1 className="mt-3 font-heading text-3xl">Thiết kế màn hình ngày cưới</h1></div>
          <button type="button" disabled={editingLocked || autoSaving} onClick={() => void save()} className={`${buttonClass} bg-brand-contrast text-white hover:bg-[#ad3145]`}>{busy || autoSaving ? "Đang lưu…" : record ? "Lưu thay đổi" : "Lưu vào tài khoản"}</button>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(340px,.8fr)]">
          <aside className="min-w-0 lg:sticky lg:top-28" aria-label="Xem trước LED trực tiếp">
            <PresentationPlayer templateKey={templateKey} content={content} aspectRatio={ratio} preview />
            <p className="mt-3 text-xs leading-5 text-[#6b6066]">Xem trước chạy thật · Tỉ lệ {ratio} · Nhấn vào khung để dùng phím F, Space và R. Nội dung chừa tối thiểu 8% vùng an toàn; nội dung dài sẽ tự thu nhỏ. Nên dùng tên gọi ngắn để khách dễ đọc từ xa.</p>
            <div role="status" aria-live="polite" className="mt-4 text-sm font-medium text-emerald-800">{autoSaving ? "Đang tự lưu… Bạn có thể tiếp tục nhập." : busy ? "Đang xử lý…" : dirty ? autoBlocked || conflict ? "Tự lưu đã tạm dừng. Thay đổi của bạn chưa được xác nhận lưu." : record ? "Có thay đổi. Sẽ tự lưu sau 2 giây ngừng nhập." : "Có thay đổi chưa lưu. Bấm Lưu vào tài khoản để bật tự lưu." : message || (record ? "Thiết kế đã được lưu." : "Bản xem trước chưa được lưu vào tài khoản.")}</div>
            {error && <p role="alert" className="mt-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
            {storageWarning && <p role="alert" className="mt-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">{storageWarning}</p>}
            {recovery && <section className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" aria-label="Khôi phục thay đổi LED"><p>{recovery.value ? "Tab này có thay đổi chưa được xác nhận lưu. Khôi phục để xem lại; hệ thống sẽ kiểm tra phiên bản trước khi ghi lên tài khoản." : "Bản dự phòng có định dạng chưa hợp lệ. Dữ liệu được giữ nguyên để bạn tải về kiểm tra."}</p><div className="mt-3 flex flex-wrap gap-2">{recovery.value && recovery.value.projectId === (record?.id ?? null) && <button type="button" className={`${buttonClass} border border-amber-700`} onClick={restoreRecovery}>Khôi phục thay đổi</button>}<button type="button" className={`${buttonClass} border border-amber-700`} onClick={downloadRecovery}>Tải bản dự phòng</button><button type="button" className={`${buttonClass} underline`} onClick={() => { if (window.confirm("Bỏ bản dự phòng trong tab này và giữ nội dung trên tài khoản?")) { try { sessionStorage.removeItem(initialRecoveryKey); setRecovery(null); } catch { setStorageWarning("Chưa bỏ được bản dự phòng. Bạn vẫn có thể tải dữ liệu về."); } } }}>Giữ bản trên tài khoản</button></div></section>}
            {conflict && <div className="mt-3 text-sm text-red-800">Một phiên khác đã sửa thiết kế. Nội dung đang nhập vẫn được giữ; hệ thống không ghi đè bản mới trên tài khoản.<div className="mt-2 flex flex-wrap gap-2"><button type="button" disabled={busy || autoSaving} onClick={() => void save(false, true)} className={`${buttonClass} border border-red-300`}>Lưu thành thiết kế mới</button><button type="button" onClick={() => window.location.reload()} className={`${buttonClass} underline`}>Tải lại trang</button></div></div>}
            {dirty && !recovery && <div className="mt-3 flex flex-wrap gap-2">{autoBlocked && !conflict && <button type="button" disabled={busy || autoSaving} onClick={() => void save()} className={`${buttonClass} border border-black/15`}>Thử lưu lại</button>}<button type="button" onClick={downloadRecovery} className={`${buttonClass} border border-black/15`}>Tải bản dự phòng</button></div>}
            <p className="mt-3 text-xs leading-5 text-[#6b6066]">Bản dự phòng chỉ nằm trong tab này, có thể chứa tên và thông tin gia đình. Không đóng tab khi lưu lỗi. Thiết kế đã xuất bản sẽ cập nhật nội dung ở lần mở link tiếp theo sau khi lưu.</p>
          </aside>
          <div className="min-w-0 space-y-5">
            <section className="rounded-[28px] border border-black/10 bg-white p-5 sm:p-6" aria-labelledby="led-content-title">
              <h2 id="led-content-title" className="font-heading text-2xl">Nội dung của hai bạn</h2>
              <label className="mt-5 block text-sm font-semibold">Tên thiết kế<input disabled={editingLocked} name="title" autoComplete="off" className={inputClass} value={title} maxLength={160} onChange={e => { setTitle(e.target.value); markDirty(); }} /></label>
              {weddings.length > 0 && <div className="mt-5 rounded-2xl bg-[#fff5f6] p-4"><label className="block text-sm font-semibold">Lấy thông tin từ thiệp<select disabled={editingLocked} name="sourceWedding" className={inputClass} value={sourceId} onChange={e => setSourceId(e.target.value)}><option value="">Chọn thiệp trong tài khoản</option>{weddings.map(w => <option key={w.id} value={w.id}>{w.title}</option>)}</select></label><button type="button" disabled={!sourceId || editingLocked || autoSaving || (Boolean(record) && dirty)} onClick={importSource} className={`${buttonClass} mt-3 border border-[#d8a7b0] text-[#8c3043]`}>{record?.sourceWeddingProjectId ? "Cập nhật từ thiệp" : "Sao chép từ thiệp"}</button><p className="mt-2 text-xs leading-5 text-[#746970]">Thông tin được sao chép một lần. {record && dirty ? "Hãy lưu thay đổi trước khi cập nhật từ thiệp." : "Bạn có thể chỉnh riêng thiết kế LED."}</p></div>}
              <div className="mt-5 grid gap-4 sm:grid-cols-2">{([['groom', 'Tên chú rể'], ['bride', 'Tên cô dâu']] as const).map(([key, label]) => <label key={key} className="text-sm font-semibold">{label}<input disabled={editingLocked} name={key} autoComplete="off" value={content[key]} maxLength={100} className={inputClass} onChange={e => edit(key, e.target.value)} /></label>)}</div>
              <label className="mt-4 block text-sm font-semibold">Nghi lễ<input disabled={editingLocked} name="ceremony" autoComplete="off" value={content.ceremony} maxLength={100} className={inputClass} onChange={e => edit('ceremony', e.target.value)} /></label>
              <label className="mt-4 block text-sm font-semibold">Ngày cưới<input disabled={editingLocked} name="weddingDate" type="date" value={content.weddingDate} className={inputClass} onChange={e => edit('weddingDate', e.target.value)} /></label>
              <label className="mt-4 block text-sm font-semibold">Ngày âm (không bắt buộc)<input disabled={editingLocked} name="lunarDate" autoComplete="off" value={content.lunarDate} maxLength={120} className={inputClass} onChange={e => edit('lunarDate', e.target.value)} /></label>
              {(['groomFamily', 'brideFamily'] as const).map((key) => <fieldset className="mt-5" key={key}><legend className="text-sm font-semibold">{key === 'groomFamily' ? 'Gia đình nhà trai' : 'Gia đình nhà gái'}</legend><div className="mt-2 grid gap-3 sm:grid-cols-2">{(['father', 'mother'] as const).map((field) => <label key={field} className="text-xs text-[#746970]">{field === 'father' ? 'Tên bố' : 'Tên mẹ'}<input disabled={editingLocked} name={`${key}-${field}`} autoComplete="off" value={content[key][field]} maxLength={120} className={inputClass} onChange={e => edit(key, { ...content[key], [field]: e.target.value })} /></label>)}</div></fieldset>)}
              <label className="mt-5 block text-sm font-semibold">Lời nhắn<textarea disabled={editingLocked} name="message" autoComplete="off" value={content.message} rows={3} maxLength={400} className={inputClass} onChange={e => edit('message', e.target.value)} /></label>
            </section>
            <section className="rounded-[28px] border border-black/10 bg-white p-5 sm:p-6" aria-labelledby="led-design-title">
              <h2 id="led-design-title" className="font-heading text-2xl">Mẫu & khung màn hình</h2>
              <label className="mt-5 block text-sm font-semibold">Mẫu phông nền<select disabled={editingLocked} name="template" value={templateKey} className={inputClass} onChange={e => { const key = e.target.value as LedTemplateKey; setTemplateKey(key); edit('palette', getLedTemplate(key)!.palettes[0].key); }}>{ledTemplates.map(t => <option key={t.key} value={t.key}>{t.name}</option>)}</select></label>
              <label className="mt-4 block text-sm font-semibold">Tỉ lệ màn hình<select disabled={editingLocked} name="aspectRatio" value={ratio} className={inputClass} onChange={e => { setRatio(e.target.value as PresentationAspectRatio); markDirty(); }}>{aspectRatios.map(r => <option key={r} value={r}>{r}</option>)}</select></label>
              <label className="mt-4 block text-sm font-semibold">Bảng màu<select disabled={editingLocked} name="palette" value={content.palette} className={inputClass} onChange={e => edit('palette', e.target.value)}>{template.palettes.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}</select></label>
              <label className="mt-5 block text-sm font-semibold">Cỡ chữ: {content.fontSize}%<input disabled={editingLocked} name="fontSize" type="range" min={70} max={140} value={content.fontSize} className="mt-3 min-h-11 w-full accent-[#c83e54]" onChange={e => edit('fontSize', Number(e.target.value))} /></label>
              <label className="mt-4 block text-sm font-semibold">Tốc độ chuyển động: {content.speed.toFixed(2)}×<input disabled={editingLocked} name="speed" type="range" min={0.25} max={1.5} step={0.05} value={content.speed} className="mt-3 min-h-11 w-full accent-[#c83e54]" onChange={e => edit('speed', Number(e.target.value))} /></label>
              <button type="button" onClick={() => void save()} disabled={editingLocked || autoSaving} className={`${buttonClass} mt-5 w-full bg-brand-contrast text-white`}>{autoSaving ? "Đang tự lưu…" : record ? "Lưu thay đổi" : "Lưu vào tài khoản"}</button>
            </section>
            {record && <section className="rounded-[28px] border border-black/10 bg-white p-5 sm:p-6" aria-labelledby="led-publication-title">
              <h2 id="led-publication-title" className="font-heading text-2xl">Link trình chiếu</h2>
              <p className="mt-2 text-sm text-[#746970]">{record.status === 'PUBLISHED' ? 'Đang công khai' : record.status === 'EXPIRED' ? 'Đã hết hạn' : record.status === 'UNPUBLISHED' ? 'Đã tạm ẩn' : 'Bản nháp, chỉ bạn xem được'}</p>
              <label className="mt-5 block text-sm font-semibold">Thời hạn (giờ Việt Nam, không bắt buộc)<input disabled={editingLocked} name="expiresAt" type="datetime-local" className={inputClass} value={expiry} onChange={e => setExpiry(e.target.value)} /></label>
              <p className="mt-2 text-xs text-[#746970]">Thời hạn được áp dụng khi bấm Xuất bản LED, không thuộc nội dung tự lưu.</p>
              <div className="mt-5 flex flex-wrap gap-2"><button type="button" disabled={editingLocked || autoSaving || dirty} className={`${buttonClass} bg-[#241e21] text-white`} onClick={() => publish(record.status === 'PUBLISHED' ? 'unpublish' : 'publish')}>{record.status === 'PUBLISHED' ? 'Tạm ẩn LED' : 'Xuất bản LED'}</button>{publicPath && record.status === 'PUBLISHED' && <Link href={publicPath} target="_blank" className={`${buttonClass} border border-black/15`}>Mở trình chiếu</Link>}</div>
              {dirty && <p className="mt-2 text-xs text-[#746970]">Lưu thay đổi trước khi xuất bản hoặc tạm ẩn.</p>}
              {publicPath && <><p className="mt-4 break-all rounded-xl bg-[#f7f3f4] p-3 text-xs">{publicPath}</p><button type="button" className={`${buttonClass} mt-2 border border-black/15`} onClick={async () => { try { await navigator.clipboard.writeText(window.location.origin + publicPath); setMessage('Đã sao chép link trình chiếu.'); } catch { setError('Hãy mở trình chiếu rồi sao chép địa chỉ trên trình duyệt.'); } }}>Sao chép link</button></>}
            </section>}
          </div>
        </div>
      </div>
    </main>
  );
}
