export class AudioController {
    private element: HTMLAudioElement;
    private source = "";
    private disposed = false;
    constructor(element: HTMLAudioElement) { this.element = element; }
    configure(source: string | null, volume: number, loop: boolean) { if (this.disposed)
        return; if (this.source !== (source ?? "")) {
        this.element.pause();
        this.element.removeAttribute("src");
        this.element.load();
        this.source = source ?? "";
        if (source)
            this.element.src = source;
    } this.element.volume = Math.max(0, Math.min(1, volume)); this.element.loop = loop; }
    async play() { if (!this.disposed && this.source)
        await this.element.play(); }
    pause() { this.element.pause(); }
    restart() { this.element.currentTime = 0; }
    destroy() { this.disposed = true; this.element.pause(); this.element.removeAttribute("src"); this.element.load(); this.source = ""; }
}
