"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { displayWeddingDate, getLedTemplate, type LedTemplateKey, type PresentationDocument } from "@/lib/presentation-document";
import { StarBackgroundEngine } from "@/lib/led-background-engine";
import styles from "./presentation.module.css";

export function StaticFallback({ templateKey }: { templateKey: LedTemplateKey }) {
  return <div className={`${styles.poster} ${styles[templateKey]}`} aria-hidden="true"><i /><i /><i /></div>;
}

function AnimatedBackground({ templateKey, accent, speed, playing, reduced, restart }: { templateKey: LedTemplateKey; accent: string; speed: number; playing: boolean; reduced: boolean; restart: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<StarBackgroundEngine | null>(null);
  const options = useRef({ accent, speed });
  const [unavailable, setUnavailable] = useState(false);
  const silk = templateKey === "lua-hy-viet";
  useEffect(() => { options.current = { accent, speed }; engine.current?.update(options.current); }, [accent, speed]);
  useEffect(() => {
    const element = canvas.current;
    if (!element || silk || reduced) return;
    let instance: StarBackgroundEngine;
    try { instance = new StarBackgroundEngine(element, templateKey === "dai-ngan-ha-diu" ? "galaxy" : "quiet"); }
    catch { const timer = window.setTimeout(() => setUnavailable(true), 0); return () => clearTimeout(timer); }
    engine.current = instance;
    instance.update(options.current);
    const resize = () => { const rect = element.getBoundingClientRect(); instance.resize(rect.width, rect.height, window.devicePixelRatio); };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize); observer?.observe(element); resize();
    if (!observer) window.addEventListener("resize", resize);
    return () => { observer?.disconnect(); window.removeEventListener("resize", resize); instance.destroy(); engine.current = null; };
  }, [templateKey, reduced, silk]);
  useEffect(() => {
    const sync = () => { if (playing && !reduced && !document.hidden) engine.current?.start(); else engine.current?.pause(); };
    sync(); document.addEventListener("visibilitychange", sync);
    return () => { document.removeEventListener("visibilitychange", sync); engine.current?.pause(); };
  }, [playing, reduced, templateKey]);
  useEffect(() => { engine.current?.restart(); }, [restart]);
  if (reduced || unavailable) return <StaticFallback templateKey={templateKey} />;
  if (silk) return <div key={restart} className={styles.silk} data-playing={playing} aria-hidden="true" style={{ "--silk-duration": `${26 / speed}s` } as CSSProperties}><i /><i /><i /><i /></div>;
  return <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />;
}

export function LedPresentationRenderer({ templateKey, content, playing = true, reduced = false, restart = 0, portrait = false, staticOnly = false }: { templateKey: LedTemplateKey; content: PresentationDocument; playing?: boolean; reduced?: boolean; restart?: number; portrait?: boolean; staticOnly?: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  const composition = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const outer = frame.current, inner = composition.current;
    if (!outer || !inner) return;
    // Measure only when content, fonts or viewport changes, never on animation frames.
    const fit = () => {
      const scale = Math.min(1, outer.clientHeight / Math.max(1, inner.scrollHeight), outer.clientWidth / Math.max(1, inner.scrollWidth));
      inner.style.transform = `scale(${scale})`;
      inner.dataset.fitScale = scale.toFixed(3);
    };
    fit();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(outer); observer?.observe(inner);
    if (!observer) window.addEventListener("resize", fit);
    document.fonts?.addEventListener("loadingdone", fit);
    return () => { observer?.disconnect(); window.removeEventListener("resize", fit); document.fonts?.removeEventListener("loadingdone", fit); };
  }, [content, templateKey, portrait]);
  const template = getLedTemplate(templateKey)!;
  const palette = template.palettes.find(p => p.key === content.palette) ?? template.palettes[0];
  const nameScale = Math.min(1, 24 / Math.max(content.groom.length, content.bride.length, 1));
  const family = (label: string, value: { father: string; mother: string }) => (value.father || value.mother) ? <div className={styles.family}><span>{label}</span><p>{value.father}</p><p>{value.mother}</p></div> : null;
  return (
    <div className={`${styles.scene} ${styles[templateKey]} ${portrait ? styles.portrait : ""}`} data-template={templateKey} data-reduced-motion={reduced} style={{ "--accent": palette.accent, "--scene-bg": palette.background, "--name-scale": nameScale * content.fontSize / 100 } as CSSProperties}>
      <StaticFallback templateKey={templateKey} />
      {!staticOnly && <AnimatedBackground templateKey={templateKey} accent={palette.accent} speed={content.speed} playing={playing} reduced={reduced} restart={restart} />}
      <div ref={frame} className={styles.safeFrame} data-led-safe-frame><div ref={composition} className={styles.composition} data-led-composition>
        <p className={styles.ceremony}>{content.ceremony || "Ngày chung đôi"}</p>
        {templateKey === "lua-hy-viet" && <div className={styles.doubleHappiness} aria-hidden="true">囍</div>}
        <div className={styles.names}><span>{content.groom || "Tên chú rể"}</span><i>&amp;</i><span>{content.bride || "Tên cô dâu"}</span></div>
        <div className={styles.date}><strong>{displayWeddingDate(content.weddingDate)}</strong>{content.lunarDate && <p>{content.lunarDate}</p>}</div>
        <div className={styles.families}>{family("Nhà trai", content.groomFamily)}{family("Nhà gái", content.brideFamily)}</div>
        {content.message && <p className={styles.message}>{content.message}</p>}
      </div></div>
    </div>
  );
}
