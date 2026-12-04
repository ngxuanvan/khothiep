"use client";
/* eslint-disable @next/next/no-img-element -- private no-store optimized media; blob player queue handles decoding. */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { aspectRatios, type PresentationAspectRatio } from "@/lib/presentation-document";
import { defaultSlideshow, slideshowDocumentSchema, slideshowFieldsSchema, slideshowTemplates, transitions, transitionLabels, type Slide, type SlideshowDocument, type SlideshowTemplateKey } from "@/lib/slideshow-document";
import { SlideshowPlayer } from "./slideshow-player";
import type { SlideshowMedia } from "./slideshow-renderer";
export interface SlideshowRecord {
    id: string;
    title: string;
    templateKey: string;
    aspectRatio: string;
    content: unknown;
    revision: number;
    status: string;
    publicSlug: string | null;
    expiresAt: string | null;
    assets: SlideshowMedia[];
}
const input = "mt-2 min-h-12 w-full rounded-xl border border-black/15 bg-white px-3 py-3 text-sm focus-visible:outline-2 focus-visible:outline-[#c83e54] disabled:opacity-50";
const button = "inline-flex min-h-11 items-center justify-center rounded-full border border-black/15 px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#c83e54] disabled:cursor-not-allowed disabled:opacity-50";
export function SlideshowEditor({ initialTemplate, initialRecord }: {
    initialTemplate: SlideshowTemplateKey;
    initialRecord?: SlideshowRecord;
}) {
    const [record, setRecord] = useState(initialRecord), [content, setContent] = useState<SlideshowDocument>(() => initialRecord ? slideshowDocumentSchema.parse(initialRecord.content) : defaultSlideshow()), [title, setTitle] = useState(initialRecord?.title ?? "Câu chuyện ngày cưới"), [template, setTemplate] = useState(initialTemplate), [ratio, setRatio] = useState<PresentationAspectRatio>((initialRecord?.aspectRatio as PresentationAspectRatio) ?? "16:9"), [dirty, setDirty] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState(""), [conflict, setConflict] = useState(false), [expiry, setExpiry] = useState("");
    const lock = useRef(false), active = useRef(true), controllers = useRef(new Set<AbortController>()), drag = useRef<number | null>(null);
    useEffect(() => { active.current = true; const pending = controllers.current; return () => { active.current = false; pending.forEach(c => c.abort()); }; }, []);
    useEffect(() => { if (!dirty)
        return; const unload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; }; const click = (e: MouseEvent) => { const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null; if (!a || a.target === "_blank" || e.ctrlKey || e.metaKey)
        return; const u = new URL(a.href); if (u.origin === location.origin && u.href !== location.href && !confirm("Có thay đổi chưa lưu. Bạn có muốn rời trang?")) {
        e.preventDefault();
        e.stopPropagation();
    } }; addEventListener("beforeunload", unload); document.addEventListener("click", click, true); return () => { removeEventListener("beforeunload", unload); document.removeEventListener("click", click, true); }; }, [dirty]);
    const change = (value: SlideshowDocument) => { setContent(value); setDirty(true); setMessage(""); };
    async function api(path: string, method: string, body: object | FormData) { const controller = new AbortController(); controllers.current.add(controller); const timer = setTimeout(() => controller.abort(), 30000); try {
        const response = await fetch(path, { method, headers: body instanceof FormData ? {} : { "Content-Type": "application/json" }, body: body instanceof FormData ? body : JSON.stringify(body), signal: controller.signal });
        const payload = await response.json();
        if (!active.current)
            throw new Error("Đã rời trình chỉnh sửa.");
        if (!response.ok) {
            if (response.status === 409)
                setConflict(true);
            throw new Error(payload.error || "Chưa lưu được. Nội dung vẫn được giữ tại đây.");
        }
        return payload.slideshow as SlideshowRecord;
    }
    catch (e) {
        if (e instanceof Error && e.name === "AbortError")
            throw new Error("Chưa nhận được xác nhận lưu. Giữ trang mở, kiểm tra dashboard trước khi tạo lại.");
        throw e;
    }
    finally {
        clearTimeout(timer);
        controllers.current.delete(controller);
    } }
    function accept(row: SlideshowRecord) { if (!active.current)
        return; setRecord(row); setContent(slideshowDocumentSchema.parse(row.content)); setTitle(row.title); setTemplate(row.templateKey as SlideshowTemplateKey); setRatio(row.aspectRatio as PresentationAspectRatio); setDirty(false); window.history.replaceState(null, "", `/tao-slide-anh-cuoi/${row.templateKey}?project=${row.id}`); }
    async function run(work: () => Promise<void>) { if (lock.current || conflict)
        return; lock.current = true; setBusy(true); setError(""); setMessage(""); try {
        await work();
    }
    catch (e) {
        if (active.current)
            setError(e instanceof Error ? e.message : "Chưa xử lý được. Hãy thử lại.");
    }
    finally {
        lock.current = false;
        if (active.current)
            setBusy(false);
    } }
    async function persist() { const parsed = slideshowFieldsSchema.safeParse({ title, templateKey: template, aspectRatio: ratio, content }); if (!parsed.success)
        throw new Error("Thiết kế chưa hợp lệ. Điền tên thiết kế; mỗi ảnh cần 2–60 giây và nội dung không chứa mã HTML."); const fields = parsed.data; const row = record ? await api(`/api/slideshows/${record.id}`, "PATCH", { action: "save", baseRevision: record.revision, ...fields }) : await api("/api/slideshows", "POST", fields); accept(row); return row; }
    const save = () => run(async () => { await persist(); setMessage("Đã lưu slide ảnh vào tài khoản."); });
    async function upload(files: FileList | null, type: "image" | "audio", replace?: string) { if (!files?.length || !record)
        return; const selected = Array.from(files); await run(async () => { let row = dirty ? await persist() : record; for (const file of selected) {
        const form = new FormData();
        form.set("file", file);
        form.set("mediaType", type);
        form.set("baseRevision", String(row.revision));
        if (replace)
            form.set("replaceAssetId", replace);
        row = await api(`/api/slideshows/${row.id}/media`, "POST", form);
        accept(row);
    } setMessage(`Đã tải ${selected.length} tệp. Ảnh và nhạc vẫn riêng tư cho đến khi xuất bản.`); }); }
    const updateSlide = (index: number, patch: Partial<Slide>) => change({ ...content, slides: content.slides.map((s, i) => i === index ? { ...s, ...patch } : s) });
    function reorder(from: number, to: number) { if (to < 0 || to >= content.slides.length || busy || conflict)
        return; const slides = [...content.slides]; const [item] = slides.splice(from, 1); slides.splice(to, 0, item); change({ ...content, slides: slides.map((s, i) => ({ ...s, sortOrder: i })) }); }
    function download() { const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, projectId: record?.id ?? null, baseRevision: record?.revision ?? null, title, templateKey: template, aspectRatio: ratio, content }, null, 2)], { type: "application/json" })); const a = document.createElement("a"); a.href = url; a.download = "slide-anh-du-phong.json"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    const blocked = busy || conflict;
    return <main id="noi-dung-chinh" className="bg-[#f7f3f4] px-4 pb-16 pt-32 sm:px-6"><div className="mx-auto max-w-7xl"><div className="mb-6 flex flex-wrap items-center justify-between gap-4"><div><Link className="text-sm font-semibold text-[#746970]" href="/dashboard/slide-anh-cuoi">← Slide ảnh của tôi</Link><h1 className="mt-3 font-heading text-3xl">Câu chuyện qua từng khung hình</h1></div><button type="button" disabled={blocked} className={`${button} bg-brand-contrast text-white`} onClick={save}>{busy ? "Đang xử lý…" : record ? "Lưu thay đổi" : "Lưu và bắt đầu tải ảnh"}</button></div>
 <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(340px,1fr)]"><aside className="min-w-0 lg:sticky lg:top-28"><SlideshowPlayer templateKey={template} aspectRatio={ratio} content={content} assets={record?.assets ?? []} preview/><p className="mt-3 text-xs leading-5 text-[#6b6066]">Nhạc chỉ phát khi bạn bấm Phát nhạc. F: toàn màn hình · Space: tạm dừng · ←/→: đổi ảnh · R: chạy lại.</p><p role="status" aria-live="polite" className="mt-4 text-sm text-emerald-800">{busy ? "Đang xử lý, vui lòng chờ…" : dirty ? "Có thay đổi chưa lưu. Bấm Lưu thay đổi trước khi rời trang." : message || "Thiết kế được lưu riêng trong tài khoản, không cần tạo thiệp cưới."}</p>{error && <p role="alert" className="mt-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}{conflict && <p className="mt-3 text-sm text-red-800">Tab khác đã sửa thiết kế. Hãy tải bản dự phòng trước khi tải lại; hệ thống không ghi đè thay đổi của bạn.</p>}{(dirty || conflict) && <button type="button" className={`${button} mt-3`} onClick={download}>Tải bản dự phòng</button>}</aside>
 <div className="min-w-0 space-y-5"><section className="rounded-[28px] border border-black/10 bg-white p-5"><h2 className="font-heading text-2xl">Thiết kế của hai bạn</h2><fieldset disabled={blocked} className="mt-4 space-y-4"><label className="block text-sm font-semibold">Tên thiết kế<input autoComplete="off" name="title" maxLength={160} className={input} value={title} onChange={e => { setTitle(e.target.value); setDirty(true); }}/></label><div className="grid gap-4 sm:grid-cols-2">{([['groom', 'Tên chú rể'], ['bride', 'Tên cô dâu']] as const).map(([field, label]) => <label key={field} className="text-sm font-semibold">{label}<input autoComplete="off" name={field} className={input} maxLength={100} value={content[field]} onChange={e => change({ ...content, [field]: e.target.value })}/></label>)}</div><label className="block text-sm font-semibold">Lời nhắn<input autoComplete="off" name="message" maxLength={240} className={input} value={content.message} onChange={e => change({ ...content, message: e.target.value })}/></label><label className="block text-sm font-semibold">Mẫu slide<select name="template" className={input} value={template} onChange={e => { setTemplate(e.target.value as SlideshowTemplateKey); setDirty(true); }}>{slideshowTemplates.map(t => <option key={t.key} value={t.key}>{t.name}</option>)}</select></label><label className="block text-sm font-semibold">Tỉ lệ màn hình<select name="aspectRatio" className={input} value={ratio} onChange={e => { setRatio(e.target.value as PresentationAspectRatio); setDirty(true); }}>{aspectRatios.map(r => <option key={r}>{r}</option>)}</select></label><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={content.loop} onChange={e => change({ ...content, loop: e.target.checked })}/>Lặp lại slide ảnh</label></fieldset></section>
 <section className="rounded-[28px] border border-black/10 bg-white p-5"><h2 className="font-heading text-2xl">Album & thứ tự trình chiếu</h2><p className="mt-2 text-xs leading-5 text-[#746970]">Tối đa 40 ảnh, mỗi ảnh 8 MB; tổng ảnh và nhạc 200 MB trong bản thử nghiệm. Kéo thả hoặc dùng nút lên/xuống. Ảnh bìa dùng để mở đầu khi chạy lại.</p><label className={`${button} mt-4 cursor-pointer ${!record || blocked ? "opacity-50" : ""}`}>Thêm nhiều ảnh<input aria-label="Thêm nhiều ảnh" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={!record || blocked} className="sr-only" onChange={e => { void upload(e.target.files, "image"); e.target.value = ""; }}/></label>{!record && <p className="mt-3 text-sm text-[#8c3043]">Bấm Lưu và bắt đầu tải ảnh để tạo thiết kế riêng.</p>}
 <ol className="mt-5 space-y-4">{content.slides.map((slide, index) => {
            const asset = record?.assets.find(a => a.id === slide.mediaAssetId);
            return <li key={slide.mediaAssetId} data-slide-editor-item onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (drag.current !== null)
                reorder(drag.current, index); drag.current = null; }} className="rounded-2xl border border-black/10 p-4"><div className="flex items-start gap-3">{asset && <img src={asset.url} alt={`Ảnh ${index + 1}`} width={88} height={88} loading="lazy" className="size-20 shrink-0 rounded-xl object-cover"/>}<div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">Ảnh {index + 1}{content.coverAssetId === slide.mediaAssetId ? " · Ảnh bìa" : ""}</h3><div className="mt-2 flex flex-wrap gap-1"><button type="button" disabled={blocked} draggable={!blocked} onDragStart={e => { drag.current = index; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(index)); }} onDragEnd={() => { drag.current = null; }} aria-label={`Kéo sắp xếp ảnh ${index + 1}`} className={`${button} cursor-grab`}>⋮⋮</button><button type="button" disabled={blocked || index === 0} aria-label={`Đưa ảnh ${index + 1} lên`} className={button} onClick={() => reorder(index, index - 1)}>↑</button><button type="button" disabled={blocked || index === content.slides.length - 1} aria-label={`Đưa ảnh ${index + 1} xuống`} className={button} onClick={() => reorder(index, index + 1)}>↓</button><button type="button" disabled={blocked} className={button} onClick={() => change({ ...content, coverAssetId: slide.mediaAssetId })}>Chọn bìa</button></div></div></div>
 <fieldset disabled={blocked} className="mt-3 space-y-3"><label className="block text-xs font-semibold">Chú thích ảnh {index + 1}<input autoComplete="off" name={`caption-${index}`} className={input} value={slide.caption} maxLength={160} onChange={e => updateSlide(index, { caption: e.target.value })}/></label><div className="grid grid-cols-2 gap-3"><label className="text-xs font-semibold">Thời lượng ảnh {index + 1} (giây)<input name={`duration-${index}`} type="number" min={2} max={60} step={1} className={input} value={slide.durationMs / 1000} onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n))
                updateSlide(index, { durationMs: n * 1000 }); }}/></label><label className="text-xs font-semibold">Chuyển cảnh ảnh {index + 1}<select name={`transition-${index}`} className={input} value={slide.transition} onChange={e => updateSlide(index, { transition: e.target.value as Slide["transition"] })}>{transitions.map(t => <option key={t} value={t}>{transitionLabels[t]}</option>)}</select></label></div><label className="block text-xs font-semibold">Hiển thị ảnh {index + 1}<select name={`crop-${index}`} className={input} value={slide.crop.fit} onChange={e => updateSlide(index, { crop: { ...slide.crop, fit: e.target.value as "cover" | "contain" } })}><option value="cover">Lấp đầy khung</option><option value="contain">Giữ trọn ảnh</option></select></label>{([['x', 'Điểm nhìn ngang'], ['y', 'Điểm nhìn dọc']] as const).map(([axis, label]) => <label className="block text-xs" key={axis}>{label} ảnh {index + 1}: {slide.crop[axis]}%<input type="range" name={`${axis}-${index}`} min={0} max={100} value={slide.crop[axis]} className="mt-1 min-h-11 w-full accent-[#c83e54]" onChange={e => updateSlide(index, { crop: { ...slide.crop, [axis]: Number(e.target.value) } })}/></label>)}</fieldset>
 <div className="mt-3 flex flex-wrap gap-2"><label className={`${button} cursor-pointer`}>Thay ảnh<input aria-label={`Thay ảnh ${index + 1}`} disabled={blocked} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => { void upload(e.target.files, "image", slide.mediaAssetId); e.target.value = ""; }}/></label><button type="button" disabled={blocked} className={`${button} text-red-700`} onClick={() => { if (confirm("Xóa ảnh này khỏi thiết kế?"))
                void run(async () => { const row = dirty ? await persist() : record!; accept(await api(`/api/slideshows/${row.id}/media/${slide.mediaAssetId}`, "DELETE", { baseRevision: row.revision })); setMessage("Đã xóa ảnh khỏi thiết kế."); }); }}>Xóa ảnh</button></div></li>;
        })}</ol></section>
 <section className="rounded-[28px] border border-black/10 bg-white p-5"><h2 className="font-heading text-2xl">Nhạc nền</h2><p className="mt-2 text-xs text-[#746970]">MP3, WAV hoặc Ogg, tối đa 20 MB. Chỉ sử dụng bản nhạc bạn có quyền sử dụng.</p><label className={`${button} mt-4 cursor-pointer`}>{content.audio.mediaAssetId ? "Thay nhạc" : "Tải nhạc nền"}<input aria-label="Tải nhạc nền" type="file" accept="audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg" className="sr-only" disabled={!record || blocked} onChange={e => { void upload(e.target.files, "audio"); e.target.value = ""; }}/></label>{content.audio.mediaAssetId && <><p className="mt-3 break-words text-sm">{record?.assets.find(a => a.id === content.audio.mediaAssetId)?.originalFilename}</p><fieldset disabled={blocked} className="mt-3 space-y-2"><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={content.audio.enabled} onChange={e => change({ ...content, audio: { ...content.audio, enabled: e.target.checked } })}/>Bật nhạc nền</label><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={content.audio.loop} onChange={e => change({ ...content, audio: { ...content.audio, loop: e.target.checked } })}/>Lặp lại nhạc</label><label className="block text-sm">Âm lượng mặc định: {Math.round(content.audio.volume * 100)}%<input aria-label="Âm lượng mặc định" type="range" min={0} max={1} step={.05} value={content.audio.volume} className="min-h-11 w-full accent-[#c83e54]" onChange={e => change({ ...content, audio: { ...content.audio, volume: Number(e.target.value) } })}/></label></fieldset><button type="button" disabled={blocked} className={`${button} mt-3 text-red-700`} onClick={() => { if (confirm("Xóa nhạc nền của thiết kế?"))
        void run(async () => { const row = dirty ? await persist() : record!; accept(await api(`/api/slideshows/${row.id}/media/${content.audio.mediaAssetId}`, "DELETE", { baseRevision: row.revision })); }); }}>Xóa nhạc</button></>}</section>
 <section className="rounded-[28px] border border-black/10 bg-white p-5"><button type="button" disabled={blocked} onClick={save} className={`${button} w-full bg-brand-contrast text-white`}>{busy ? "Đang xử lý…" : "Lưu thay đổi"}</button>{record && <><h2 className="mt-6 font-heading text-2xl">Xuất bản & chia sẻ</h2><p className="mt-2 text-sm">{record.status === "PUBLISHED" ? "Đang công khai" : record.status === "EXPIRED" ? "Đã hết hạn" : "Bản nháp hoặc đã tạm ẩn"}</p><label className="mt-4 block text-xs font-semibold">Thời hạn mới (giờ Việt Nam, để trống: không giới hạn)<input name="expiresAt" disabled={blocked} type="datetime-local" value={expiry} className={input} onChange={e => setExpiry(e.target.value)}/></label><button type="button" disabled={blocked || dirty} className={`${button} mt-4 bg-[#241e21] text-white`} onClick={() => void run(async () => { accept(await api(`/api/slideshows/${record.id}`, "PATCH", { action: record.status === "PUBLISHED" ? "unpublish" : "publish", baseRevision: record.revision, ...(record.status !== "PUBLISHED" ? { expiresAt: expiry ? new Date(expiry + ":00+07:00").toISOString() : null } : {}) })); setMessage(record.status === "PUBLISHED" ? "Đã tạm ẩn slide ảnh." : "Đã xuất bản slide ảnh."); })}>{record.status === "PUBLISHED" ? "Tạm ẩn slide" : "Xuất bản slide"}</button>{dirty && <p className="mt-2 text-xs text-[#746970]">Lưu thay đổi trước khi xuất bản.</p>}{record.publicSlug && record.status === "PUBLISHED" && <div className="mt-3 flex flex-wrap gap-2"><Link target="_blank" href={`/trinh-chieu/slide/${record.publicSlug}`} className={button}>Mở trình chiếu</Link><button type="button" className={button} onClick={() => void navigator.clipboard.writeText(`${location.origin}/trinh-chieu/slide/${record.publicSlug}`).then(() => setMessage("Đã sao chép link.")).catch(() => setError("Hãy mở trình chiếu và sao chép địa chỉ trình duyệt."))}>Sao chép link</button></div>}</>}</section>
 </div></div></div></main>;
}
