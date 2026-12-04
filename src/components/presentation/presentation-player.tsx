"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PresentationStage } from "./presentation-stage";
import { LedPresentationRenderer } from "./led-presentation-renderer";
import type { LedTemplateKey, PresentationAspectRatio, PresentationDocument } from "@/lib/presentation-document";
import styles from "./presentation.module.css";

export function PresentationPlayer({ templateKey, content, aspectRatio, preview = false }: { templateKey: LedTemplateKey; content: PresentationDocument; aspectRatio: PresentationAspectRatio; preview?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [restart, setRestart] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [notice, setNotice] = useState("");
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showControls = useCallback(() => {
    setHidden(false);
    if (idle.current) clearTimeout(idle.current);
    // Never hide controls while a keyboard user is focusing one.
    idle.current = setTimeout(() => {
      const focused = document.activeElement;
      if (!(focused?.closest("[data-led-controls]") && focused.matches(":focus-visible"))) setHidden(true);
    }, 3500);
  }, []);
  useEffect(() => {
    // Also hide on a freshly opened public link with no pointer interaction.
    const timer = setTimeout(showControls, 0);
    return () => { clearTimeout(timer); if (idle.current) clearTimeout(idle.current); };
  }, [showControls]);
  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (root.current?.requestFullscreen) await root.current.requestFullscreen();
      else setNotice("Trình duyệt chưa hỗ trợ toàn màn hình. Hãy dùng chế độ toàn màn hình của thiết bị.");
    } catch { setNotice("Chưa mở được toàn màn hình. Hãy thử nút Toàn màn hình trên trình duyệt này."); }
  }, []);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReduced(media.matches);
    const syncVisibility = () => setVisible(!document.hidden);
    const syncFullscreen = () => setFullscreen(document.fullscreenElement === root.current);
    syncMotion(); syncVisibility();
    media.addEventListener("change", syncMotion); document.addEventListener("visibilitychange", syncVisibility); document.addEventListener("fullscreenchange", syncFullscreen);
    return () => { media.removeEventListener("change", syncMotion); document.removeEventListener("visibilitychange", syncVisibility); document.removeEventListener("fullscreenchange", syncFullscreen); if (idle.current) clearTimeout(idle.current); };
  }, []);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && document.fullscreenElement === element) {
        event.preventDefault(); showControls();
        void document.exitFullscreen().catch(() => setNotice("Hãy dùng nút Thoát toàn màn hình của trình duyệt."));
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || (event.target instanceof HTMLElement && (event.target.isContentEditable || /INPUT|TEXTAREA|SELECT|BUTTON|A/.test(event.target.tagName)))) return;
      if (!["f", "F", " ", "r", "R"].includes(event.key)) return;
      event.preventDefault(); showControls();
      if (event.key.toLowerCase() === "f") void toggleFullscreen();
      else if (event.key.toLowerCase() === "r") setRestart(v => v + 1);
      else setPlaying(v => !v);
    };
    // Preview listens only inside its own focusable player, never editor inputs.
    const target = preview ? element : window;
    target.addEventListener("keydown", keydown as EventListener);
    return () => target.removeEventListener("keydown", keydown as EventListener);
  }, [preview, toggleFullscreen, showControls]);
  return (
    <div ref={root} className={`${styles.player} ${preview ? styles.preview : styles.publicPlayer}`} data-playing={playing} data-restart={restart} tabIndex={0} aria-label="Trình chiếu màn hình LED" onPointerMove={showControls} onPointerDown={showControls} onFocusCapture={() => setHidden(false)} style={preview ? { aspectRatio: aspectRatio.replace(":", " / ") } : undefined}>
      <PresentationStage aspectRatio={aspectRatio}><LedPresentationRenderer templateKey={templateKey} content={content} playing={playing && visible} reduced={reduced} restart={restart} portrait={aspectRatio === "9:16" || aspectRatio === "3:4"} /></PresentationStage>
      <div className={styles.controls} data-led-controls data-hidden={hidden && playing} onFocusCapture={() => setHidden(false)}>
        <button type="button" onClick={() => setPlaying(v => !v)}>{playing ? "Tạm dừng" : "Tiếp tục"}</button>
        <button type="button" onClick={() => setRestart(v => v + 1)}>Chạy lại</button>
        <button type="button" onClick={toggleFullscreen}>{fullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}</button>
        <span className={styles.shortcut}>F · Space · R · Esc</span>
      </div>
      {reduced && <span className={styles.motionNotice}>Chế độ ít chuyển động: đang hiển thị nền tĩnh</span>}
      {notice && <p role="status" className={styles.playerNotice}>{notice}</p>}
    </div>
  );
}
