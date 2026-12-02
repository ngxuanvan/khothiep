"use client";

import Image from "next/image";
import { useId, useState, type ChangeEvent, type Dispatch, type SetStateAction } from "react";
import { formatMediaBytes, type SafeMediaAsset } from "@/lib/media-assets";

interface MediaManagerProps {
  projectId?: string;
  assets: SafeMediaAsset[];
  setAssets: Dispatch<SetStateAction<SafeMediaAsset[]>>;
}

function orderedImages(assets: SafeMediaAsset[]) {
  return assets
    .filter((asset) => asset.kind !== "AUDIO")
    .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
}

export function MediaManager({ projectId, assets, setAssets }: MediaManagerProps) {
  const inputId = useId();
  const audioInputId = useId();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const images = orderedImages(assets);
  const audio = assets.find((asset) => asset.kind === "AUDIO");

  const refresh = async () => {
    if (!projectId) return;
    const response = await fetch(`/api/projects/${projectId}/media`, { cache: "no-store" });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Không thể tải danh sách media.");
    setAssets(payload.assets);
  };

  const upload = async (file: File, mediaType: "image" | "audio", replaceAssetId?: string) => {
    if (!projectId) return;
    const form = new FormData();
    form.set("file", file);
    form.set("mediaType", mediaType);
    if (replaceAssetId) form.set("replaceAssetId", replaceAssetId);
    const response = await fetch(`/api/projects/${projectId}/media`, { method: "POST", body: form });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Không thể tải tệp lên.");
  };

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>, mediaType: "image" | "audio", replaceAssetId?: string) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length || !projectId) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      for (const file of files) await upload(file, mediaType, replaceAssetId);
      await refresh();
      setMessage(mediaType === "image" ? "Ảnh đã được tối ưu và cập nhật vào thiệp." : "Nhạc nền đã được tải lên. Trình phát không tự động phát.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Không thể tải tệp lên.");
      await refresh().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const patch = async (body: object) => {
    if (!projectId) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${projectId}/media`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Không thể cập nhật media.");
      setAssets(payload.assets);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Không thể cập nhật media.");
    } finally {
      setBusy(false);
    }
  };

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    await patch({ action: "reorder", assetIds: next.map((asset) => asset.id) });
  };

  const remove = async (assetId: string) => {
    if (!projectId) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${projectId}/media/${assetId}`, { method: "DELETE" });
      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error || "Không thể xóa media.");
      }
      setConfirmDeleteId(null);
      await refresh();
      setMessage("Media đã được xóa khỏi thiệp.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Không thể xóa media.");
    } finally {
      setBusy(false);
    }
  };

  if (!projectId) {
    return (
      <div className="rounded-3xl border border-brand/20 bg-[#fff8f8] p-5 text-sm leading-relaxed text-[#6c3b43]">
        <strong className="block text-[#2a2427]">Lưu thiệp vào tài khoản để tải media</strong>
        <p className="mt-2">Ảnh và nhạc cần gắn với một bản nháp trong tài khoản để KhoThiệp kiểm tra quyền sở hữu. Các ảnh mẫu hiện tại vẫn được giữ nguyên.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="album-upload-title" className="rounded-3xl border border-black/[0.08] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 id="album-upload-title" className="font-heading text-xl text-[#1c171a]">Ảnh cưới</h3>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-[#746b6f]">JPEG, PNG hoặc WebP · tối đa 8 MB/ảnh · tối đa 12 ảnh. KhoThiệp tự xoay, loại metadata và tối ưu thành WebP.</p>
          </div>
          <label htmlFor={inputId} className={`inline-flex min-h-11 cursor-pointer items-center rounded-full bg-brand-contrast px-5 text-sm font-semibold text-white ${busy ? "pointer-events-none opacity-50" : "hover:bg-brand-contrast-hover"}`}>
            {busy ? "Đang xử lý…" : "+ Tải ảnh cưới"}
          </label>
          <input id={inputId} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy || images.length >= 12} onChange={(event) => handleFiles(event, "image")} />
        </div>

        {images.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-black/15 bg-[#fffafb] px-5 py-10 text-center text-sm text-[#746b6f]">Chưa có ảnh riêng. Bản xem trước đang dùng ảnh mẫu của KhoThiệp.</div>
        ) : (
          <ol className="mt-5 grid gap-4 sm:grid-cols-2">
            {images.map((asset, index) => {
              const replaceId = `${inputId}-replace-${asset.id}`;
              return (
                <li key={asset.id} className="overflow-hidden rounded-2xl border border-black/[0.08] bg-[#fffafb]">
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#eee8ea]">
                    <Image src={asset.url} alt={`Ảnh cưới ${index + 1}`} fill unoptimized sizes="(max-width: 640px) 100vw, 320px" className="object-cover" />
                    {asset.kind === "COVER" && <span className="absolute left-3 top-3 rounded-full bg-[#1c171a]/90 px-3 py-1.5 text-xs font-semibold text-white">Ảnh bìa</span>}
                  </div>
                  <div className="p-4">
                    <p className="truncate text-sm font-semibold text-[#1c171a]" title={asset.originalFilename}>{asset.originalFilename}</p>
                    <p className="mt-1 text-xs text-[#7a7276]">{asset.width} × {asset.height}px · {formatMediaBytes(asset.bytes)}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {asset.kind !== "COVER" && <button type="button" disabled={busy} onClick={() => patch({ action: "set-cover", assetId: asset.id })} className="min-h-10 rounded-full bg-[#1c171a] px-3 text-xs font-semibold text-white disabled:opacity-50">Đặt làm bìa</button>}
                      <button type="button" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label={`Đưa ảnh ${index + 1} lên trước`} className="min-h-10 rounded-full bg-white px-3 text-xs font-semibold text-[#4d4649] ring-1 ring-black/10 disabled:opacity-35">← Trước</button>
                      <button type="button" disabled={busy || index === images.length - 1} onClick={() => move(index, 1)} aria-label={`Đưa ảnh ${index + 1} ra sau`} className="min-h-10 rounded-full bg-white px-3 text-xs font-semibold text-[#4d4649] ring-1 ring-black/10 disabled:opacity-35">Sau →</button>
                      <label htmlFor={replaceId} className="inline-flex min-h-10 cursor-pointer items-center rounded-full bg-white px-3 text-xs font-semibold text-[#4d4649] ring-1 ring-black/10">Thay ảnh</label>
                      <input id={replaceId} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => handleFiles(event, "image", asset.id)} />
                    </div>
                    {confirmDeleteId === asset.id ? (
                      <div className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 p-2 text-xs text-red-800">
                        <span className="mr-auto">Xóa ảnh này?</span>
                        <button type="button" disabled={busy} onClick={() => remove(asset.id)} className="min-h-9 rounded-full bg-red-700 px-3 font-semibold text-white">Xác nhận</button>
                        <button type="button" onClick={() => setConfirmDeleteId(null)} className="min-h-9 rounded-full px-3 font-semibold">Hủy</button>
                      </div>
                    ) : (
                      <button type="button" disabled={busy} onClick={() => setConfirmDeleteId(asset.id)} className="mt-3 min-h-10 text-xs font-semibold text-red-700 disabled:opacity-50">Xóa ảnh</button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section aria-labelledby="music-upload-title" className="rounded-3xl border border-black/[0.08] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 id="music-upload-title" className="font-heading text-xl text-[#1c171a]">Nhạc nền</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#746b6f]">MP3, WAV hoặc Ogg · tối đa 20 MB. Nhạc chỉ phát sau khi khách chủ động nhấn nút.</p>
          </div>
          <label htmlFor={audioInputId} className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border border-black/10 bg-white px-5 text-sm font-semibold text-[#1c171a] ${busy ? "pointer-events-none opacity-50" : "hover:bg-[#f6f3f4]"}`}>
            {audio ? "Thay nhạc" : "+ Tải nhạc"}
          </label>
          <input id={audioInputId} className="sr-only" type="file" accept="audio/mpeg,audio/wav,audio/ogg" disabled={busy} onChange={(event) => handleFiles(event, "audio", audio?.id)} />
        </div>
        {audio ? (
          <div className="mt-5 rounded-2xl bg-[#fffafb] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-[#1c171a]">{audio.originalFilename}</p><p className="mt-1 text-xs text-[#7a7276]">{formatMediaBytes(audio.bytes)}</p></div>
              <button type="button" disabled={busy} onClick={() => patch({ action: "toggle-audio", assetId: audio.id, enabled: !audio.enabled })} className={`min-h-10 rounded-full px-4 text-xs font-semibold ${audio.enabled ? "bg-emerald-100 text-emerald-800" : "bg-[#eee8ea] text-[#5f585c]"}`}>{audio.enabled ? "Đang bật trên thiệp" : "Đang tắt trên thiệp"}</button>
            </div>
            <audio className="mt-4 w-full" controls preload="metadata" src={audio.url}>Trình duyệt của bạn không hỗ trợ phát nhạc.</audio>
            {confirmDeleteId === audio.id ? (
              <div className="mt-3 flex items-center gap-2 text-xs text-red-800"><span className="mr-auto">Xóa nhạc nền?</span><button type="button" disabled={busy} onClick={() => remove(audio.id)} className="min-h-9 rounded-full bg-red-700 px-3 font-semibold text-white">Xác nhận</button><button type="button" onClick={() => setConfirmDeleteId(null)} className="min-h-9 rounded-full px-3 font-semibold">Hủy</button></div>
            ) : <button type="button" disabled={busy} onClick={() => setConfirmDeleteId(audio.id)} className="mt-3 min-h-10 text-xs font-semibold text-red-700">Xóa nhạc nền</button>}
          </div>
        ) : <p className="mt-5 rounded-2xl border border-dashed border-black/15 bg-[#fffafb] px-5 py-6 text-center text-sm text-[#746b6f]">Chưa có nhạc nền.</p>}
      </section>

      {message && <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}
      {error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
    </div>
  );
}
