import { z } from "zod";

export const ledTemplates = [
  { key: "dai-ngan-ha-diu", name: "Dải Ngân Hà Dịu", description: "Dòng sao xanh tím chậm rãi, hai cái tên gặp nhau giữa một dải sáng.", palettes: [{ key: "iris", label: "Xanh tím", accent: "#aea5ff", background: "#101127" }, { key: "ocean", label: "Lam ngọc", accent: "#7ddbd7", background: "#081d28" }] },
  { key: "lua-hy-viet", name: "Lụa Hỷ Việt", description: "Nếp lụa mềm, sắc son ấm và bố cục trang trọng cho ngày hai họ chung vui.", palettes: [{ key: "vermilion", label: "Đỏ son", accent: "#f9ddb1", background: "#610f25" }, { key: "wine", label: "Đỏ rượu", accent: "#edc6b2", background: "#3b1027" }] },
  { key: "dem-sao-tinh-lang", name: "Đêm Sao Tĩnh Lặng", description: "Một bầu trời rộng, vài vệt sao băng và lời chào nhẹ nhàng dành cho khách.", palettes: [{ key: "silver", label: "Bạc đêm", accent: "#d8e5ef", background: "#0b1520" }, { key: "amber", label: "Hổ phách", accent: "#edce9e", background: "#20180e" }] },
] as const;

export type LedTemplateKey = (typeof ledTemplates)[number]["key"];
export const aspectRatios = ["16:9", "21:9", "4:3", "9:16", "3:4"] as const;
export type PresentationAspectRatio = (typeof aspectRatios)[number];
export const templateKeySchema = z.enum(["dai-ngan-ha-diu", "lua-hy-viet", "dem-sao-tinh-lang"]);
const text = (max: number) => z.string().max(max).refine(v => !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v), "Nội dung không được chứa mã HTML hoặc ký tự điều khiển.");
const family = z.object({ father: text(120), mother: text(120) }).strict();
export const presentationDocumentSchema = z.object({
  bride: text(100), groom: text(100), ceremony: text(100),
  weddingDate: z.string().refine(v => v === "" || validDate(v), "Ngày cưới không tồn tại."),
  lunarDate: text(120), brideFamily: family, groomFamily: family, message: text(400),
  palette: z.string().max(24), fontSize: z.number().int().min(70).max(140), speed: z.number().min(0.25).max(1.5),
}).strict();
export type PresentationDocument = z.infer<typeof presentationDocumentSchema>;

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value && Number(value.slice(0, 4)) >= 1900;
}
export function getLedTemplate(key: string) { return ledTemplates.find(t => t.key === key); }
export function defaultPresentation(key: LedTemplateKey): PresentationDocument {
  return { bride: "", groom: "", ceremony: "Lễ Thành Hôn", weddingDate: "", lunarDate: "", brideFamily: { father: "", mother: "" }, groomFamily: { father: "", mother: "" }, message: "Trân trọng chào đón bạn đến chung vui", palette: getLedTemplate(key)!.palettes[0].key, fontSize: 100, speed: 0.6 };
}
export function demoPresentation(key: LedTemplateKey): PresentationDocument {
  return { ...defaultPresentation(key), groom: "Minh An", bride: "Thảo Linh", weddingDate: "2027-02-14", lunarDate: "Mùng 9 tháng Giêng năm Đinh Mùi", groomFamily: { father: "Ông Nguyễn Minh", mother: "Bà Trần Hạnh" }, brideFamily: { father: "Ông Lê Thành", mother: "Bà Đỗ Lan" } };
}
export function paletteIsValid(key: LedTemplateKey, palette: string) { return getLedTemplate(key)!.palettes.some(p => p.key === palette); }
export function publishablePresentation(content: PresentationDocument) {
  return Boolean(content.bride.trim() && content.groom.trim() && content.ceremony.trim() && validDate(content.weddingDate));
}
export function snapshotWedding(source: { bride: string; groom: string; ceremony: string; dateISO: string; lunarDate: string; brideFamily: { father: string; mother: string }; groomFamily: { father: string; mother: string }; invitationMessage: string }, current: PresentationDocument) {
  return presentationDocumentSchema.parse({ ...current, bride: source.bride, groom: source.groom, ceremony: source.ceremony, weddingDate: source.dateISO.slice(0, 10), lunarDate: source.lunarDate, brideFamily: { father: source.brideFamily.father, mother: source.brideFamily.mother }, groomFamily: { father: source.groomFamily.father, mother: source.groomFamily.mother }, message: source.invitationMessage.slice(0, 400) });
}
export function displayWeddingDate(value: string) {
  return validDate(value) ? new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value + "T12:00:00+07:00")) : "Ngày cưới của hai bạn";
}
export const ledSlugPattern = /^led-[a-f0-9]{24}$/;
export function presentationAvailable(status: string, expiresAt: Date | null, now = new Date()) { return status === "PUBLISHED" && (!expiresAt || expiresAt.getTime() > now.getTime()); }

const fields = { title: text(160).refine(v => Boolean(v.trim()), "Hãy đặt tên thiết kế."), templateKey: templateKeySchema, aspectRatio: z.enum(aspectRatios), content: presentationDocumentSchema };
export const createPresentationSchema = z.object({ ...fields, sourceWeddingProjectId: z.string().min(1).max(100).nullable().optional() }).strict().refine(v => paletteIsValid(v.templateKey, v.content.palette), "Bảng màu không phù hợp với mẫu.");
export const updatePresentationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), baseRevision: z.number().int().positive(), ...fields }).strict().refine(v => paletteIsValid(v.templateKey, v.content.palette), "Bảng màu không phù hợp với mẫu."),
  z.object({ action: z.literal("import"), baseRevision: z.number().int().positive(), sourceWeddingProjectId: z.string().min(1).max(100) }).strict(),
  z.object({ action: z.literal("publish"), baseRevision: z.number().int().positive(), expiresAt: z.string().datetime({ offset: true }).nullable().optional() }).strict(),
  z.object({ action: z.literal("unpublish"), baseRevision: z.number().int().positive() }).strict(),
]);
export type CreatePresentationInput = z.infer<typeof createPresentationSchema>;
export type UpdatePresentationInput = z.infer<typeof updatePresentationSchema>;
