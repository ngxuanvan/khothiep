"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { PresentationStage } from "@/components/presentation/presentation-stage";
import type { PresentationAspectRatio } from "@/lib/presentation-document";
import type { SlideshowDocument, SlideshowTemplateKey } from "@/lib/slideshow-document";
import { TimelineEngine, transitionStyles } from "@/lib/slideshow-timeline";
import { PreloadQueue } from "@/lib/slideshow-preload";
import { AudioController } from "@/lib/slideshow-audio";
import { SlideshowRenderer, type SlideshowMedia, type SlideshowScene } from "./slideshow-renderer";
import styles from "./slideshow.module.css";
const timeText = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`; };
export function SlideshowPlayer({ templateKey, content, assets, aspectRatio, preview = false }: {
    templateKey: SlideshowTemplateKey;
    content: SlideshowDocument;
    assets: SlideshowMedia[];
    aspectRatio: PresentationAspectRatio;
    preview?: boolean;
}) {
    const root = useRef<HTMLDivElement>(null), incoming = useRef<HTMLDivElement>(null), outgoing = useRef<HTMLDivElement>(null), remaining = useRef<HTMLSpanElement>(null), audio = useRef<HTMLAudioElement>(null);
    const engine = useRef<TimelineEngine | null>(null), audioController = useRef<AudioController | null>(null), playingIntent = useRef(true), armed = useRef(false), loading = useRef(true), retryAction = useRef<() => void>(() => { });
    const [playing, setPlaying] = useState(true), [scene, setScene] = useState<SlideshowScene | null>(null), [reduced, setReduced] = useState(true), [visible, setVisible] = useState(true), [hidden, setHidden] = useState(false), [fullscreen, setFullscreen] = useState(false), [notice, setNotice] = useState(""), [buffering, setBuffering] = useState(false), [sound, setSound] = useState(false), [volume, setVolume] = useState(content.audio.volume), [loop, setLoop] = useState(content.loop);
    const idle = useRef<ReturnType<typeof setTimeout> | null>(null), reducedRef = useRef(true);
    const show = useCallback(() => { setHidden(false); if (idle.current)
        clearTimeout(idle.current); idle.current = setTimeout(() => { const a = document.activeElement; if (!(a?.closest("[data-slide-controls]") && a.matches(":focus-visible")))
        setHidden(true); }, 3500); }, []);
    const full = useCallback(async () => { try {
        if (document.fullscreenElement)
            await document.exitFullscreen();
        else if (root.current?.requestFullscreen)
            await root.current.requestFullscreen();
        else
            setNotice("Trình duyệt chưa hỗ trợ toàn màn hình. Hãy dùng chế độ toàn màn hình của thiết bị.");
    }
    catch {
        setNotice("Chưa mở được toàn màn hình. Hãy thử lại trên máy tính.");
    } }, []);
    useEffect(() => { const timer = setTimeout(show, 0); const media = matchMedia("(prefers-reduced-motion: reduce)"); const motion = () => { reducedRef.current = media.matches; setReduced(media.matches); }; const visibility = () => setVisible(!document.hidden); const fs = () => setFullscreen(document.fullscreenElement === root.current); motion(); visibility(); media.addEventListener("change", motion); document.addEventListener("visibilitychange", visibility); document.addEventListener("fullscreenchange", fs); return () => { clearTimeout(timer); if (idle.current)
        clearTimeout(idle.current); media.removeEventListener("change", motion); document.removeEventListener("visibilitychange", visibility); document.removeEventListener("fullscreenchange", fs); }; }, [show]);
    useEffect(() => {
        const e = new TimelineEngine(content.slides, content.loop), queue = new PreloadQueue();
        e.seek(Math.max(0, content.slides.findIndex(s => s.mediaAssetId === content.coverAssetId)));
        engine.current = e;
        let active = true, raf = 0, lastIndex = -1, rendered: number | null = null, lastSecond = -1, transitionDone = false, epoch = 0;
        let lastScene: SlideshowScene | null = null;
        const url = (index: number) => assets.find(a => a.id === content.slides[index]?.mediaAssetId)?.url;
        const requestScene = (index: number) => {
            const serial = ++epoch, prev = rendered;
            e.pause();
            e.seek(index);
            loading.current = true;
            setBuffering(true);
            transitionDone = false;
            const ids = [...(prev !== null && prev !== index ? [prev] : []), index, (index + 1) % Math.max(1, content.slides.length)];
            const urls = [...new Set(ids.map(url).filter((v): v is string => Boolean(v)))];
            queue.retain(urls);
            const current = url(index);
            if (!current) {
                setNotice("Ảnh không còn khả dụng. Hãy tải lại hoặc kiểm tra quyền truy cập.");
                return;
            }
            for (const u of urls)
                if (u !== current)
                    void queue.load(u).catch(() => { });
            void queue.load(current).then(incomingUrl => {
                if (!active || epoch !== serial)
                    return;
                const prevUrl = prev !== null ? url(prev) : undefined;
                const finish = (outgoingUrl?: string) => { if (!active || epoch !== serial)
                    return; lastScene = { index, previous: prev !== index ? prev : null, incomingUrl, outgoingUrl }; rendered = index; setScene(lastScene); loading.current = false; setBuffering(false); setNotice(""); e.seek(index); if (playingIntent.current && !document.hidden)
                    e.play(); };
                if (prevUrl && prev !== index)
                    void queue.load(prevUrl).then(finish).catch(() => finish());
                else
                    finish();
            }).catch(() => { if (active && serial === epoch) {
                loading.current = true;
                setBuffering(false);
                setNotice("Chưa tải được ảnh. Ảnh trước vẫn được giữ. Kiểm tra mạng rồi bấm Thử tải lại.");
            } });
        };
        retryAction.current = () => requestScene(e.snapshot().index);
        const tick = () => {
            if (!active)
                return;
            const s = e.snapshot();
            if (s.index !== lastIndex && content.slides.length) {
                lastIndex = s.index;
                requestScene(s.index);
            }
            if (!loading.current) {
                const kind = content.slides[s.index]?.transition ?? "fade", p = lastScene?.previous === null ? 1 : s.progress, style = transitionStyles(kind, p, reducedRef.current);
                if (incoming.current)
                    Object.assign(incoming.current.style, style.incoming);
                if (outgoing.current)
                    Object.assign(outgoing.current.style, style.outgoing);
                if (p >= 1 && !transitionDone && lastScene) {
                    transitionDone = true;
                    lastScene = { ...lastScene, previous: null, outgoingUrl: undefined };
                    setScene(lastScene);
                    const next = [s.index, (s.index + 1) % content.slides.length, (s.index + 2) % content.slides.length].map(url).filter((u): u is string => Boolean(u));
                    queue.retain(next);
                    for (const u of next)
                        void queue.load(u).catch(() => { });
                }
            }
            const second = Math.ceil(s.remainingMs / 1000);
            if (second !== lastSecond && remaining.current) {
                remaining.current.textContent = `Còn ${timeText(s.remainingMs)}`;
                lastSecond = second;
            }
            if (root.current) {
                root.current.dataset.positionMs = String(Math.round(s.positionMs));
                root.current.dataset.preloaded = String(queue.size);
            }
            if (s.ended && playingIntent.current) {
                playingIntent.current = false;
                setPlaying(false);
                audioController.current?.pause();
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => { active = false; epoch++; cancelAnimationFrame(raf); e.pause(); queue.destroy(); if (engine.current === e)
            engine.current = null; retryAction.current = () => { }; };
    }, [content.slides, content.loop, content.coverAssetId, assets]);
    useEffect(() => { playingIntent.current = playing; if (playing && visible && !loading.current)
        engine.current?.play();
    else
        engine.current?.pause(); if (playing && visible && !buffering && armed.current)
        void audioController.current?.play().catch(() => setNotice("Trình duyệt chưa phát được nhạc. Hãy bấm Phát nhạc để thử lại."));
    else
        audioController.current?.pause(); }, [playing, visible, buffering]);
    useEffect(() => { const element = audio.current; if (!element)
        return; const controller = new AudioController(element); audioController.current = controller; return () => { controller.destroy(); audioController.current = null; }; }, []);
    const track = content.audio.enabled ? assets.find(a => a.id === content.audio.mediaAssetId)?.url : null;
    useEffect(() => { audioController.current?.configure(track ?? null, volume, content.audio.loop); }, [track, content.audio.loop, volume]);
    useEffect(() => { armed.current = false; const timer = setTimeout(() => setSound(false), 0); return () => clearTimeout(timer); }, [track]);
    // Timeline recreation restores the document's loop setting. Keep its label
    // in sync when album edits or refreshed asset URLs create a new engine.
    useEffect(() => { const timer = setTimeout(() => setLoop(content.loop), 0); return () => clearTimeout(timer); }, [content.loop, content.slides, content.coverAssetId, assets]);
    useEffect(() => { const timer = setTimeout(() => setVolume(content.audio.volume), 0); return () => clearTimeout(timer); }, [content.audio.volume]);
    const restart = useCallback(() => { engine.current?.restart(); engine.current?.seek(Math.max(0, content.slides.findIndex(s => s.mediaAssetId === content.coverAssetId))); audioController.current?.restart(); retryAction.current(); show(); }, [show, content.slides, content.coverAssetId]);
    const move = useCallback((delta: number) => { const e = engine.current; if (!e || !content.slides.length)
        return; const index = (e.snapshot().index + delta + content.slides.length) % content.slides.length; e.seek(index); retryAction.current(); show(); }, [content.slides.length, show]);
    useEffect(() => { const element = root.current; if (!element)
        return; const key = (event: KeyboardEvent) => { if (event.key === "Escape" && document.fullscreenElement === element) {
        event.preventDefault();
        void document.exitFullscreen();
        return;
    } if (event.ctrlKey || event.altKey || event.metaKey || event.target instanceof HTMLElement && (event.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)))
        return; if (event.key === " " && event.target instanceof HTMLElement && /BUTTON|A/.test(event.target.tagName))
        return; if (!["f", "F", "r", "R", " ", "ArrowLeft", "ArrowRight"].includes(event.key))
        return; event.preventDefault(); show(); if (event.key.toLowerCase() === "f")
        void full();
    else if (event.key.toLowerCase() === "r")
        restart();
    else if (event.key === "ArrowLeft")
        move(-1);
    else if (event.key === "ArrowRight")
        move(1);
    else
        setPlaying(v => !v); }; const target = preview ? element : window; target.addEventListener("keydown", key as EventListener); return () => target.removeEventListener("keydown", key as EventListener); }, [preview, full, move, restart, show]);
    return <div ref={root} className={`${styles.player} ${preview ? styles.preview : styles.public}`} style={preview ? { aspectRatio: aspectRatio.replace(":", " / ") } : undefined} aria-label="Trình chiếu slide ảnh cưới" tabIndex={0} data-playing={playing} data-slide-player onPointerMove={show} onPointerDown={show} onFocusCapture={() => setHidden(false)}>
  <PresentationStage aspectRatio={aspectRatio}><SlideshowRenderer templateKey={templateKey} content={content} scene={scene} incoming={incoming} outgoing={outgoing} portrait={aspectRatio === "9:16" || aspectRatio === "3:4"} playing={playing && visible && !buffering} reduced={reduced}/></PresentationStage>
  <audio ref={audio} preload="none" onError={() => setNotice("Tệp nhạc chưa phát được trên trình duyệt này. Bạn có thể thay bằng MP3 hoặc WAV.")}/>
  <div className={styles.controls} data-slide-controls data-hidden={hidden && playing && !buffering} onFocusCapture={() => setHidden(false)}>
   <button type="button" onClick={() => move(-1)} aria-label="Ảnh trước">←</button><button type="button" onClick={() => setPlaying(v => !v)}>{playing ? "Tạm dừng" : "Tiếp tục"}</button><button type="button" onClick={() => move(1)} aria-label="Ảnh tiếp">→</button><button type="button" onClick={restart}>Chạy lại</button>
   {track && <><button type="button" onClick={() => { if (armed.current) {
        armed.current = false;
        audioController.current?.pause();
        setSound(false);
    }
    else {
        armed.current = true;
        void audioController.current?.play().then(() => setSound(true)).catch(() => { armed.current = false; setNotice("Hãy bấm Phát nhạc để cho phép âm thanh hoặc thay tệp nhạc."); });
    } }}>{sound ? "Tắt nhạc" : "Phát nhạc"}</button><label className="sr-only" htmlFor={preview ? "slide-volume-preview" : "slide-volume"}>Âm lượng</label><input id={preview ? "slide-volume-preview" : "slide-volume"} aria-label="Âm lượng" type="range" min={0} max={1} step={.05} value={volume} onChange={e => setVolume(Number(e.target.value))}/></>}
   <button type="button" onClick={() => { const e = engine.current; if (e) {
        const was = playingIntent.current;
        e.setLoop(!loop);
        if (was && !loading.current)
            e.play();
    } setLoop(!loop); }}>Lặp: {loop ? "bật" : "tắt"}</button>
   <button type="button" onClick={full}>{fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}</button><span ref={remaining} className={styles.time}>Còn {timeText(content.slides.reduce((n, s) => n + s.durationMs, 0))}</span>
  </div>
  {(notice || buffering || reduced) && <div role="status" className={styles.notice}>{notice || (buffering ? "Đang chuẩn bị ảnh…" : "Đang dùng chuyển cảnh tĩnh theo cài đặt giảm chuyển động.")}{notice.includes("Thử tải lại") && <button type="button" className="ml-3 min-h-11 underline" onClick={() => retryAction.current()}>Thử tải lại</button>}</div>}
 </div>;
}
