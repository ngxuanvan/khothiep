import { z } from "zod";
import { aspectRatios, paletteIsValid, presentationDocumentSchema, templateKeySchema } from "./presentation-document.ts";

const family = z.object({ father: z.string().max(120), mother: z.string().max(120) }).strict();
// Recovery must retain unfinished/invalid form text so the user can correct it.
// This is never a server write schema; React renders these bounded strings as text.
const recoverableFields = z.object({
  title: z.string().max(160), templateKey: templateKeySchema, aspectRatio: z.enum(aspectRatios),
  content: presentationDocumentSchema.extend({
    bride: z.string().max(100), groom: z.string().max(100), ceremony: z.string().max(100),
    weddingDate: z.string().max(10), lunarDate: z.string().max(120),
    brideFamily: family, groomFamily: family, message: z.string().max(400),
  }),
  sourceWeddingProjectId: z.string().min(1).max(100).nullable().optional(),
}).strict().refine(value => paletteIsValid(value.templateKey, value.content.palette));

export const presentationRecoverySchema = z.object({
  version: z.literal(1), projectId: z.string().max(100).nullable(),
  baseRevision: z.number().int().positive().nullable(),
  savedAt: z.string().datetime(), fields: recoverableFields,
}).strict();
export type PresentationRecovery = z.infer<typeof presentationRecoverySchema>;

export function readPresentationRecovery(raw: string) {
  try { return presentationRecoverySchema.safeParse(JSON.parse(raw)); }
  catch { return presentationRecoverySchema.safeParse(null); }
}

// One mutation at a time. Acknowledging a request never marks later keystrokes as saved.
export class PresentationSaveGate {
  private version = 0;
  private pending: number | null = null;
  changed() { this.version += 1; }
  begin() {
    if (this.pending !== null) return null;
    this.pending = this.version;
    return this.pending;
  }
  finish(version: number) {
    if (this.pending !== version) return false;
    this.pending = null;
    return version === this.version;
  }
}
