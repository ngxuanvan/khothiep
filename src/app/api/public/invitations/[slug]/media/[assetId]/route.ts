import { apiErrorResponse } from "@/lib/api-security";
import { prisma } from "@/lib/prisma";
import { isPubliclyAvailable, isValidPublicSlug } from "@/lib/public-invitation";
import { readMediaObject } from "@/lib/media-storage";

type RouteContext = { params: Promise<{ slug: string; assetId: string }> };

function requestedRange(request: Request, size: number) {
  const header = request.headers.get("range");
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2]) || (!match[1] && Number(match[2]) === 0)) return { invalid: true as const };
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Number(match[2]) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= size) return { invalid: true as const };
  return { start, end: Math.min(end, size - 1), invalid: false as const };
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { slug, assetId } = await context.params;
    if (!isValidPublicSlug(slug) || !/^[a-zA-Z0-9_-]{1,100}$/.test(assetId)) return Response.json({ error: "Không tìm thấy media." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
    const asset = await prisma.mediaAsset.findFirst({
      where: { id: assetId, enabled: true, project: { publicSlug: slug } },
      include: { project: { select: { status: true, expiresAt: true } } },
    });
    if (!asset || !isPubliclyAvailable(asset.project.status, asset.project.expiresAt)) {
      return Response.json({ error: "Không tìm thấy media." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
    }
    const buffer = await readMediaObject(asset.storageKey);
    const range = requestedRange(request, buffer.byteLength);
    const headers = {
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store, max-age=0",
      "Content-Type": asset.contentType,
      "X-Content-Type-Options": "nosniff",
    };
    if (range?.invalid) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${buffer.byteLength}` } });
    if (range) {
      const body = buffer.subarray(range.start, range.end + 1);
      return new Response(Uint8Array.from(body), { status: 206, headers: { ...headers, "Content-Length": String(body.byteLength), "Content-Range": `bytes ${range.start}-${range.end}/${buffer.byteLength}` } });
    }
    return new Response(Uint8Array.from(buffer), { headers: { ...headers, "Content-Length": String(buffer.byteLength) } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
