import { z } from "zod";
import { aspectRatios } from "./presentation-document.ts";
export const slideshowTemplates = [
    { key: "ky-uc-trang", name: "Ký Ức Trắng", description: "Khung ảnh sáng, nét chữ thanh lịch và những lần chuyển cảnh nhẹ nhàng.", transition: "fade" },
    { key: "khung-phim-tinh-yeu", name: "Khung Phim Tình Yêu", description: "Khung hình điện ảnh tối, tên cặp đôi gọn và chuyển cảnh trượt.", transition: "slide" },
    { key: "vuon-hong-chung-doi", name: "Vườn Hồng Chung Đôi", description: "Sắc hồng ấm, ảnh chuyển động gần lại và lời nhắn dịu dàng.", transition: "zoom" },
] as const;
export type SlideshowTemplateKey = typeof slideshowTemplates[number]["key"];
export const getSlideshowTemplate = (key: string) => slideshowTemplates.find(t => t.key === key);
export const transitions = ["fade", "slide", "zoom"] as const;
export const transitionLabels = { fade: "Mờ dần", slide: "Trượt ngang", zoom: "Phóng nhẹ" };
export const MAX_SLIDES = 40;
export const MAX_SLIDESHOW_BYTES = 200 * 1024 * 1024;
const text = (max: number) => z.string().max(max).refine(v => !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v), "Nội dung không được chứa HTML hoặc ký tự điều khiển.");
const assetId = z.string().min(1).max(100).regex(/^[a-zA-Z0-9_-]+$/);
export const slideSchema = z.object({
    mediaAssetId: assetId, durationMs: z.number().int().min(2000).max(60000), transition: z.enum(transitions),
    crop: z.object({ fit: z.enum(["cover", "contain"]), x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).strict(),
    caption: text(160), sortOrder: z.number().int().min(0).max(MAX_SLIDES - 1),
}).strict();
export const slideshowDocumentSchema = z.object({
    groom: text(100), bride: text(100), message: text(240), coverAssetId: assetId.nullable(), loop: z.boolean(),
    slides: z.array(slideSchema).max(MAX_SLIDES),
    audio: z.object({ mediaAssetId: assetId.nullable(), enabled: z.boolean(), loop: z.boolean(), volume: z.number().min(0).max(1) }).strict(),
}).strict().superRefine((doc, ctx) => {
    if (new Set(doc.slides.map(s => s.mediaAssetId)).size !== doc.slides.length)
        ctx.addIssue({ code: "custom", message: "Không dùng cùng một ảnh hai lần trong danh sách.", path: ["slides"] });
    if (doc.slides.some((s, i) => s.sortOrder !== i))
        ctx.addIssue({ code: "custom", message: "Thứ tự ảnh chưa hợp lệ.", path: ["slides"] });
    if (doc.coverAssetId && !doc.slides.some(s => s.mediaAssetId === doc.coverAssetId))
        ctx.addIssue({ code: "custom", message: "Ảnh bìa phải nằm trong danh sách ảnh.", path: ["coverAssetId"] });
});
export type SlideshowDocument = z.infer<typeof slideshowDocumentSchema>;
export type Slide = z.infer<typeof slideSchema>;
export function defaultSlideshow(): SlideshowDocument { return { groom: "", bride: "", message: "Một hành trình, hai trái tim", coverAssetId: null, loop: true, slides: [], audio: { mediaAssetId: null, enabled: true, loop: true, volume: .6 } }; }
export function createSlide(id: string, index: number, transition: Slide["transition"] = "fade"): Slide { return { mediaAssetId: id, sortOrder: index, durationMs: 5000, transition, crop: { fit: "cover", x: 50, y: 50 }, caption: "" }; }
export const slideshowFieldsSchema = z.object({ title: text(160).refine(v => Boolean(v.trim()), "Hãy đặt tên thiết kế."), templateKey: z.enum(["ky-uc-trang", "khung-phim-tinh-yeu", "vuon-hong-chung-doi"]), aspectRatio: z.enum(aspectRatios), content: slideshowDocumentSchema }).strict();
export const slideshowMutationSchema = z.discriminatedUnion("action", [
    slideshowFieldsSchema.extend({ action: z.literal("save"), baseRevision: z.number().int().positive() }),
    z.object({ action: z.literal("publish"), baseRevision: z.number().int().positive(), expiresAt: z.string().datetime({ offset: true }).nullable().optional() }).strict(),
    z.object({ action: z.literal("unpublish"), baseRevision: z.number().int().positive() }).strict(),
]);
export const slideshowSlugPattern = /^slide-[a-f0-9]{24}$/;
