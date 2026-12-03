import { apiErrorResponse, requireApiUserId } from "@/lib/api-security";
import { readOwnedMedia } from "@/lib/media-service";

type MediaContentRouteContext = { params: Promise<{ assetId: string }> };

function contentRange(request: Request, size: number) {
  const header = request.headers.get("range");
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match) return { invalid: true as const };
  const start = match[1] ? Number(match[1]) : 0;
  const end = match[2] ? Number(match[2]) : size - 1;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || start >= size) {
    return { invalid: true as const };
  }
  return { start, end: Math.min(end, size - 1), invalid: false as const };
}

function responseBody(buffer: Buffer) {
  return Uint8Array.from(buffer);
}

export async function GET(request: Request, context: MediaContentRouteContext) {
  try {
    const ownerId = await requireApiUserId();
    const { assetId } = await context.params;
    const { asset, buffer } = await readOwnedMedia(ownerId, assetId);
    const range = contentRange(request, buffer.byteLength);
    const commonHeaders = {
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "Content-Type": asset.contentType,
      "X-Content-Type-Options": "nosniff",
    };
    if (range?.invalid) {
      return new Response(null, {
        status: 416,
        headers: { ...commonHeaders, "Content-Range": `bytes */${buffer.byteLength}` },
      });
    }
    if (range) {
      const body = buffer.subarray(range.start, range.end + 1);
      return new Response(responseBody(body), {
        status: 206,
        headers: {
          ...commonHeaders,
          "Content-Length": String(body.byteLength),
          "Content-Range": `bytes ${range.start}-${range.end}/${buffer.byteLength}`,
        },
      });
    }
    return new Response(responseBody(buffer), {
      headers: { ...commonHeaders, "Content-Length": String(buffer.byteLength) },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
