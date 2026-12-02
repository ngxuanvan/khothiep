import { z } from "zod";

const safeText = (max: number) =>
  z.string().max(max).refine((value) => !/[<>]/.test(value), {
    message: "Không được chứa ký tự < hoặc >.",
  });

const familySchema = z
  .object({
    label: safeText(40),
    father: safeText(120),
    mother: safeText(120),
    location: safeText(160),
  })
  .strict();

const eventSchema = z
  .object({
    name: safeText(100),
    date: safeText(40),
    time: safeText(10),
    venue: safeText(160),
    address: safeText(220),
  })
  .strict();

const galleryItemSchema = z
  .object({
    src: safeText(220),
    alt: safeText(220),
    caption: safeText(180).optional(),
  })
  .strict();

const wishSchema = z
  .object({
    name: safeText(100),
    message: safeText(400),
  })
  .strict();

export const invitationContentSchema = z
  .object({
    bride: safeText(100),
    groom: safeText(100),
    ceremony: safeText(100),
    dateISO: safeText(40),
    dateLabel: safeText(40),
    lunarDate: safeText(120),
    invitationMessage: safeText(600),
    brideFamily: familySchema,
    groomFamily: familySchema,
    events: z.array(eventSchema).max(12),
    gallery: z.array(galleryItemSchema).max(12),
    wishes: z.array(wishSchema).max(20).default([]),
  })
  .strict();

export const localDraftImportSchema = z
  .object({
    clientDraftId: safeText(100).min(1),
    title: safeText(160).min(1),
    templateSlug: safeText(100).min(1),
    templateVersion: z.number().int().positive().max(100).default(1),
    contentVersion: z.number().int().positive().max(100).default(1),
    content: invitationContentSchema,
  })
  .strict();

export const importDraftsSchema = z
  .object({
    drafts: z.array(localDraftImportSchema).min(1).max(20),
  })
  .strict();

export const createProjectSchema = z
  .object({
    title: safeText(160).min(1),
    templateSlug: safeText(100).min(1),
    content: invitationContentSchema,
  })
  .strict();

export const updateProjectSchema = z
  .object({
    baseRevision: z.number().int().positive(),
    title: safeText(160).min(1).optional(),
    content: invitationContentSchema.optional(),
  })
  .strict()
  .refine((value) => value.title !== undefined || value.content !== undefined, {
    message: "Cần có nội dung hoặc tên thiệp để cập nhật.",
  });

export const deleteProjectSchema = z
  .object({
    confirmationId: z.string().min(1),
    baseRevision: z.number().int().positive(),
  })
  .strict();

export type InvitationContent = z.infer<typeof invitationContentSchema>;
export type LocalDraftImport = z.infer<typeof localDraftImportSchema>;
export type ProjectUpdateInput = z.infer<typeof updateProjectSchema>;
