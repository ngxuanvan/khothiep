import { z } from "zod";

const safePublicText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} không được để trống.`).max(max).refine((value) => !/[<>]/.test(value), {
    message: `${label} không được chứa ký tự < hoặc >.`,
  });

const clientToken = z.string().uuid("Mã phiên gửi không hợp lệ.");

export const publicRsvpSchema = z.object({
  clientToken,
  guestName: safePublicText("Tên khách mời", 120),
  attendance: z.enum(["ATTENDING", "DECLINED"]),
  guestCount: z.number().int().min(0).max(5),
  message: z.string().trim().max(500).refine((value) => !/[<>]/.test(value), {
    message: "Lời nhắn không được chứa ký tự < hoặc >.",
  }).optional().default(""),
}).strict().refine((value) => value.attendance !== "ATTENDING" || value.guestCount >= 1, "Số người tham dự phải từ 1 đến 5.").transform((value) => ({
  ...value,
  guestCount: value.attendance === "DECLINED" ? 0 : Math.max(1, value.guestCount),
}));

export const publicWishSchema = z.object({
  clientToken,
  guestName: safePublicText("Tên người gửi", 120),
  message: safePublicText("Lời chúc", 400),
}).strict();

export const publishingActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("publish"),
    baseRevision: z.number().int().positive(),
    expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
  }).strict(),
  z.object({
    action: z.literal("unpublish"),
    baseRevision: z.number().int().positive(),
  }).strict(),
  z.object({
    action: z.literal("settings"),
    baseRevision: z.number().int().positive(),
    seoIndexEnabled: z.boolean().optional(),
    wishesEnabled: z.boolean().optional(),
    rsvpEnabled: z.boolean().optional(),
    expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
  }).strict().refine(
    (value) => value.seoIndexEnabled !== undefined || value.wishesEnabled !== undefined || value.rsvpEnabled !== undefined || value.expiresAt !== undefined,
    "Cần có ít nhất một thiết lập để cập nhật.",
  ),
]);

export const ownerInteractionActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("delete-rsvp"), id: z.string().min(1).max(100) }).strict(),
  z.object({ action: z.literal("moderate-wish"), id: z.string().min(1).max(100), status: z.enum(["APPROVED", "HIDDEN"]) }).strict(),
  z.object({ action: z.literal("delete-wish"), id: z.string().min(1).max(100) }).strict(),
]);
