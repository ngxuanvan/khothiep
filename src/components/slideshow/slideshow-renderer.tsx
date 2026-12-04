/* eslint-disable @next/next/no-img-element -- bounded decoded blob URLs; uploads are optimized WebP on the server. */
import type { CSSProperties, RefObject } from "react";
import type { Slide, SlideshowDocument, SlideshowTemplateKey } from "@/lib/slideshow-document";
import styles from "./slideshow.module.css";
export interface SlideshowMedia {
    id: string;
    kind: string;
    url: string;
    contentType: string;
    width?: number | null;
    height?: number | null;
    bytes?: number;
    originalFilename?: string;
}
export interface SlideshowScene {
    index: number;
    previous: number | null;
    incomingUrl: string;
    outgoingUrl?: string;
}
export function SlideScene({ slide, url, content, index }: {
    slide: Slide;
    url: string;
    content: SlideshowDocument;
    index: number;
}) { return <><div className={styles.photo}><img src={url} alt={slide.caption || `Ảnh cưới số ${index + 1}`} width={1920} height={1080} decoding="async" draggable={false} style={{ objectFit: slide.crop.fit, objectPosition: `${slide.crop.x}% ${slide.crop.y}%` }}/></div><p className={styles.identity}>{[content.groom, content.bride].filter(Boolean).join(" & ") || "Ngày chung đôi"}</p>{slide.caption && <p className={styles.caption}>{slide.caption}</p>}{content.message && <p className={styles.message}>{content.message}</p>}</>; }
export function TransitionLayer({ layerRef, children, incoming }: {
    layerRef: RefObject<HTMLDivElement | null>;
    children: React.ReactNode;
    incoming?: boolean;
}) { return <div ref={layerRef} data-slide-layer className={styles.scene} style={{ opacity: incoming ? 0 : 1 }}>{children}</div>; }
export function SlideshowRenderer({ templateKey, content, scene, incoming, outgoing, portrait, playing, reduced }: {
    templateKey: SlideshowTemplateKey;
    content: SlideshowDocument;
    scene: SlideshowScene | null;
    incoming: RefObject<HTMLDivElement | null>;
    outgoing: RefObject<HTMLDivElement | null>;
    portrait: boolean;
    playing: boolean;
    reduced: boolean;
}) {
    const current = scene ? content.slides[scene.index] : null, previous = scene?.previous !== null && scene?.previous !== undefined ? content.slides[scene.previous] : null;
    return <div data-slideshow-scene data-index={scene?.index ?? -1} data-reduced-motion={reduced} className={`${styles.canvas} ${styles[templateKey]} ${portrait ? styles.portrait : ""}`} style={{ "--slide-duration": `${(current?.durationMs ?? 5000) / 1000}s`, "--motion-state": playing && !reduced ? "running" : "paused", "--identity-scale": Math.min(1, 48 / Math.max(1, content.groom.length + content.bride.length + 3)) } as CSSProperties}>
  {(!current || !scene?.incomingUrl) && <div className={styles.fallback}><div><p>{[content.groom,content.bride].filter(Boolean).join(" & ")||"Ngày chung đôi"}</p><p className="mt-4 text-[.5em]">{content.slides.length ? "Ảnh đang được chuẩn bị. Bạn có thể thử tải lại khi mạng sẵn sàng." : "Thêm ảnh để bắt đầu câu chuyện của hai bạn"}</p></div></div>}
  {previous && scene?.outgoingUrl && <TransitionLayer key={previous.mediaAssetId} layerRef={outgoing}><SlideScene slide={previous} url={scene.outgoingUrl} content={content} index={scene.previous!}/></TransitionLayer>}
  {current && scene?.incomingUrl && <TransitionLayer key={current.mediaAssetId} layerRef={incoming} incoming><SlideScene slide={current} url={scene.incomingUrl} content={content} index={scene.index}/></TransitionLayer>}
 </div>;
}
