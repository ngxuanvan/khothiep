import { z } from "zod";
import {
  apiErrorResponse,
  assertSameOrigin,
  readBoundedJson,
  requireApiUserId,
} from "@/lib/api-security";
import { toSafeMediaAsset } from "@/lib/media-assets";
import {
  listOwnedMediaAssets,
  reorderOwnedImages,
  setOwnedCover,
  toggleOwnedAudio,
  uploadOwnedMedia,
} from "@/lib/media-service";
import { ensureMediaStorageReady } from "@/lib/media-storage";
import { assertMultipartRequestSize } from "@/lib/media-validation";

const mediaActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("set-cover"), assetId: z.string().min(1).max(100) }).strict(),
  z.object({ action: z.literal("reorder"), assetIds: z.array(z.string().min(1).max(100)).max(12) }).strict(),
  z.object({ action: z.literal("toggle-audio"), assetId: z.string().min(1).max(100), enabled: z.boolean() }).strict(),
]);

type MediaRouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: MediaRouteContext) {
  try {
    const ownerId = await requireApiUserId();
    const { id } = await context.params;
    const assets = await listOwnedMediaAssets(ownerId, id);
    return Response.json({ assets: assets.map(toSafeMediaAsset) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request, context: MediaRouteContext) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    ensureMediaStorageReady();
    assertMultipartRequestSize(request);
    const { id } = await context.params;
    const form = await request.formData();
    const file = form.get("file");
    const mediaType = form.get("mediaType");
    const replacement = form.get("replaceAssetId");
    if (!(file instanceof File) || (mediaType !== "image" && mediaType !== "audio")) {
      return Response.json({ error: "Dữ liệu tải lên chưa hợp lệ." }, { status: 400 });
    }
    const asset = await uploadOwnedMedia({
      ownerId,
      projectId: id,
      mediaType,
      file,
      replaceAssetId: typeof replacement === "string" && replacement ? replacement : undefined,
    });
    return Response.json({ asset: toSafeMediaAsset(asset) }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: MediaRouteContext) {
  try {
    assertSameOrigin(request);
    const ownerId = await requireApiUserId();
    const { id } = await context.params;
    const input = mediaActionSchema.parse(await readBoundedJson(request));
    if (input.action === "set-cover") await setOwnedCover(ownerId, id, input.assetId);
    if (input.action === "reorder") await reorderOwnedImages(ownerId, id, input.assetIds);
    if (input.action === "toggle-audio") await toggleOwnedAudio(ownerId, id, input.assetId, input.enabled);
    const assets = await listOwnedMediaAssets(ownerId, id);
    return Response.json({ assets: assets.map(toSafeMediaAsset) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
