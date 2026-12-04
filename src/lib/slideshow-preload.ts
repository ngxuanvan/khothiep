interface Entry {
    controller: AbortController;
    promise: Promise<string>;
    url?: string;
    image?: HTMLImageElement;
}
export class PreloadQueue {
    private entries = new Map<string, Entry>();
    private destroyed = false;
    get size() { return this.entries.size; }
    retain(urls: string[]) { const keep = new Set(urls.slice(0, 3)); for (const [key, entry] of this.entries)
        if (!keep.has(key)) {
            entry.controller.abort();
            if (entry.url)
                URL.revokeObjectURL(entry.url);
            if (entry.image)
                entry.image.src = "";
            this.entries.delete(key);
        } }
    load(url: string): Promise<string> {
        const existing = this.entries.get(url);
        if (existing)
            return existing.promise;
        if (this.destroyed || this.entries.size >= 3)
            return Promise.reject(new Error("PRELOAD_LIMIT"));
        const controller = new AbortController();
        const entry: Entry = { controller, promise: Promise.resolve("") };
        entry.promise = (async () => { const response = await fetch(url, { signal: controller.signal, cache: "no-store" }); if (!response.ok)
            throw new Error("IMAGE_UNAVAILABLE"); const blob = await response.blob(); if (controller.signal.aborted || this.destroyed)
            throw new Error("ABORTED"); const objectUrl = URL.createObjectURL(blob); entry.url = objectUrl; const image = new Image(); entry.image = image; image.src = objectUrl; try {
            await image.decode();
            if (controller.signal.aborted || this.destroyed)
                throw new Error("ABORTED");
            return objectUrl;
        }
        catch (e) {
            URL.revokeObjectURL(objectUrl);
            entry.url = undefined;
            throw e;
        } })();
        this.entries.set(url, entry);
        entry.promise.catch(() => { if (this.entries.get(url) === entry)
            this.entries.delete(url); });
        return entry.promise;
    }
    destroy() { this.destroyed = true; this.retain([]); }
}
