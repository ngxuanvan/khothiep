export interface BackgroundEngine {
  start(): void;
  pause(): void;
  restart(): void;
  resize(width: number, height: number, dpr?: number): void;
  update(options: { accent: string; speed: number }): void;
  destroy(): void;
}
export interface AnimationScheduler { request(callback: FrameRequestCallback): number; cancel(id: number): void; now(): number }
const browserScheduler: AnimationScheduler = { request: cb => requestAnimationFrame(cb), cancel: id => cancelAnimationFrame(id), now: () => performance.now() };

// Imperative engine: no React state updates or per-frame object/particle growth.
export class StarBackgroundEngine implements BackgroundEngine {
  private context: CanvasRenderingContext2D;
  private frameId: number | null = null;
  private destroyed = false;
  private previous = 0;
  private elapsed = 0;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private frames = 0;
  private measuredTime = 0;
  private drawTime = 0;
  private lastMetrics = 0;
  private options = { accent: "#aea5ff", speed: 0.6 };
  private stars: Array<{ x: number; y: number; radius: number; phase: number }>;
  private canvas: HTMLCanvasElement;
  private variant: "galaxy" | "quiet";
  private scheduler: AnimationScheduler;

  constructor(canvas: HTMLCanvasElement, variant: "galaxy" | "quiet", scheduler = browserScheduler) {
    this.canvas = canvas; this.variant = variant; this.scheduler = scheduler;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) throw new Error("CANVAS_UNAVAILABLE");
    this.context = context;
    // Seeded positions keep resize/restart stable and avoid a flash of new stars.
    this.stars = Array.from({ length: variant === "galaxy" ? 130 : 42 }, (_, i) => ({ x: ((i * 0.61803398875) % 1), y: ((i * 0.41421356237 + 0.17) % 1), radius: 0.5 + (i % 4) * 0.3, phase: i * 1.7 }));
  }
  update(options: { accent: string; speed: number }) { this.options = options; if (this.frameId === null) this.draw(); }
  resize(width: number, height: number, dpr = 1) {
    if (this.destroyed || width <= 0 || height <= 0) return;
    this.width = width; this.height = height; this.dpr = Math.min(1.5, Math.max(1, dpr));
    const w = Math.round(width * this.dpr), h = Math.round(height * this.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.draw();
  }
  start() {
    if (this.destroyed || this.frameId !== null) return;
    this.previous = 0;
    this.canvas.dataset.running = "true";
    this.frameId = this.scheduler.request(this.tick);
  }
  pause() {
    if (this.frameId !== null) this.scheduler.cancel(this.frameId);
    this.frameId = null; this.previous = 0;
    this.canvas.dataset.running = "false";
  }
  restart() { this.elapsed = 0; this.previous = 0; this.draw(); }
  destroy() { this.pause(); this.destroyed = true; this.stars = []; this.context.clearRect(0, 0, this.canvas.width, this.canvas.height); }
  private tick = (time: number) => {
    if (this.destroyed) return;
    const delta = this.previous ? Math.min(50, Math.max(0, time - this.previous)) : 0;
    this.previous = time; this.elapsed += delta * this.options.speed;
    const before = this.scheduler.now();
    this.draw();
    this.drawTime += Math.max(0, this.scheduler.now() - before);
    this.measuredTime += delta; this.frames += 1;
    this.canvas.dataset.frames = String(this.frames);
    if (time - this.lastMetrics > 1000) {
      this.canvas.dataset.fps = String(Math.round(1000 * this.frames / Math.max(1, this.measuredTime)));
      this.canvas.dataset.frameMs = (this.measuredTime / Math.max(1, this.frames)).toFixed(2);
      this.canvas.dataset.drawMs = (this.drawTime / Math.max(1, this.frames)).toFixed(2);
      this.lastMetrics = time;
    }
    this.frameId = this.scheduler.request(this.tick);
  };
  private draw() {
    const c = this.context, w = this.width, h = this.height, t = this.elapsed / 1000;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    if (this.variant === "galaxy") {
      c.save();
      c.translate(w * 0.5, h * 0.5); c.rotate(-0.3 + Math.sin(t * 0.04) * 0.04); c.scale(1, 0.38);
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.64);
      glow.addColorStop(0, this.options.accent + "44"); glow.addColorStop(0.45, this.options.accent + "18"); glow.addColorStop(1, this.options.accent + "00");
      c.fillStyle = glow; c.fillRect(-w, -h * 2, w * 2, h * 4); c.restore();
    }
    c.fillStyle = this.options.accent;
    for (const star of this.stars) {
      const x = ((star.x + t * (this.variant === "galaxy" ? 0.002 : 0.0004)) % 1) * w;
      c.globalAlpha = 0.3 + 0.24 * Math.sin(t * 0.4 + star.phase);
      c.beginPath(); c.arc(x, star.y * h, star.radius, 0, Math.PI * 2); c.fill();
    }
    // A single, sparse meteor; no flashing, rain or high-frequency blinking.
    const phase = (t % (this.variant === "quiet" ? 19 : 13)) / 2;
    if (phase < 1) {
      c.globalAlpha = Math.sin(phase * Math.PI) * 0.65;
      const x = (0.15 + phase * 0.5) * w, y = (0.08 + phase * 0.25) * h;
      const line = c.createLinearGradient(x - w * 0.1, y - h * 0.05, x, y);
      line.addColorStop(0, this.options.accent + "00"); line.addColorStop(1, this.options.accent);
      c.strokeStyle = line; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - w * 0.1, y - h * 0.05); c.lineTo(x, y); c.stroke();
    }
    c.globalAlpha = 1;
  }
}
