import { publicPresentation } from "@/lib/presentation-service";
import { apiErrorResponse } from "@/lib/api-security";
type Context = { params: Promise<{ slug: string }> };
export async function GET(_request: Request, { params }: Context) {
  try {
  const { slug } = await params;
  const presentation = await publicPresentation(slug);
  return Response.json(presentation ? { presentation } : { error: "Màn hình này không còn khả dụng." }, { status: presentation ? 200 : 404, headers: { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow" } });
  } catch (error) { return apiErrorResponse(error); }
}
