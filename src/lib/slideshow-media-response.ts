export function slideshowMediaResponse(request: Request, buffer: Buffer, contentType: string) {
    const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff", "Content-Type": contentType, "Accept-Ranges": "bytes" };
    const raw = request.headers.get("range");
    if (!raw)
        return new Response(Uint8Array.from(buffer), { headers: { ...headers, "Content-Length": String(buffer.length) } });
    const m = /^bytes=(\d*)-(\d*)$/.exec(raw), size = buffer.length;
    const start = m?.[1] ? Number(m[1]) : Math.max(0, size - Number(m?.[2]));
    const end = m?.[1] && m[2] ? Number(m[2]) : size - 1;
    if (!m || !m[1] && !m[2] || !m[1] && Number(m[2]) === 0 || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= size)
        return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
    const body = buffer.subarray(start, Math.min(end, size - 1) + 1);
    return new Response(Uint8Array.from(body), { status: 206, headers: { ...headers, "Content-Length": String(body.length), "Content-Range": `bytes ${start}-${start + body.length - 1}/${size}` } });
}
