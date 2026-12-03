"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { PresentationAspectRatio } from "@/lib/presentation-document";
import styles from "./presentation.module.css";

export function PresentationStage({ aspectRatio, children }: { aspectRatio: PresentationAspectRatio; children: ReactNode }) {
  const holder = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = holder.current, inner = stage.current;
    if (!element || !inner) return;
    const [w, h] = aspectRatio.split(":").map(Number);
    const resize = () => {
      const rect = element.getBoundingClientRect();
      const width = Math.min(rect.width, rect.height * w / h);
      inner.style.width = `${width}px`; inner.style.height = `${width * h / w}px`;
    };
    resize();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize); observer?.observe(element);
    if (!observer) window.addEventListener("resize", resize);
    return () => { observer?.disconnect(); window.removeEventListener("resize", resize); };
  }, [aspectRatio]);
  return <div ref={holder} className={styles.stageHolder}><div ref={stage} className={styles.stage} data-aspect-ratio={aspectRatio}>{children}</div></div>;
}
