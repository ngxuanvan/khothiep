import type { Slide } from "./slideshow-document.ts";
export interface TimelineSnapshot {
    index: number;
    previous: number | null;
    elapsedMs: number;
    positionMs: number;
    remainingMs: number;
    progress: number;
    playing: boolean;
    ended: boolean;
}
export function transitionStyles(kind: Slide["transition"], progress: number, reduced = false) {
    const p = reduced ? 1 : Math.max(0, Math.min(1, progress));
    return kind === "slide" ? { outgoing: { opacity: 1, transform: `translate3d(${-100 * p}%,0,0)` }, incoming: { opacity: 1, transform: `translate3d(${100 * (1 - p)}%,0,0)` } }
        : { outgoing: { opacity: 1 - p, transform: kind === "zoom" ? `scale(${1 + .025 * p})` : "none" }, incoming: { opacity: p, transform: kind === "zoom" ? `scale(${1.06 - .06 * p})` : "none" } };
}
// Clock injection makes pause, backgrounding and delayed frames deterministic.
export class TimelineEngine {
    private slides: Slide[];
    private loop: boolean;
    private clock: () => number;
    private anchor = 0;
    private offset = 0;
    private running = false;
    private prior: number | null = null;
    constructor(slides: Slide[], loop: boolean, clock = () => performance.now()) { this.slides = slides; this.loop = loop; this.clock = clock; }
    get duration() { return this.slides.reduce((n, s) => n + s.durationMs, 0); }
    play() { if (this.running || !this.slides.length)
        return; if (this.offset >= this.duration)
        this.offset = 0; this.anchor = this.clock(); this.running = true; }
    pause() { if (!this.running)
        return; this.offset = this.position(); this.running = false; }
    setLoop(value: boolean) { this.pause(); this.loop = value; }
    private position() { const p = this.offset + (this.running ? Math.max(0, this.clock() - this.anchor) : 0); return this.loop && this.duration ? p % this.duration : Math.min(p, this.duration); }
    seek(index: number) { this.prior = this.snapshot().index; this.offset = this.slides.slice(0, Math.max(0, Math.min(this.slides.length - 1, index))).reduce((n, s) => n + s.durationMs, 0); this.anchor = this.clock(); }
    restart() { this.offset = 0; this.anchor = this.clock(); this.prior = null; }
    snapshot(): TimelineSnapshot {
        const position = this.position(), ended = !this.loop && this.duration > 0 && position >= this.duration;
        let start = 0, index = 0;
        for (let i = 0; i < this.slides.length; i++) {
            index = i;
            if (position < start + this.slides[i].durationMs || i === this.slides.length - 1)
                break;
            start += this.slides[i].durationMs;
        }
        const elapsed = Math.max(0, position - start), duration = this.slides[index]?.durationMs || 1;
        return { index, previous: this.prior, elapsedMs: elapsed, positionMs: position, remainingMs: Math.max(0, this.duration - position), progress: Math.min(1, elapsed / Math.min(700, duration / 3)), playing: this.running && !ended, ended };
    }
}
