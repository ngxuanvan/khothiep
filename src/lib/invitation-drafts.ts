import type { InvitationData, InvitationEvent } from "@/lib/templates";

export const DRAFT_SCHEMA_VERSION = 1;
export const DRAFT_STORAGE_KEY = "khothiep.invitation-drafts.v1";

const MAX_DRAFTS = 50;
const UNSAFE_MARKUP = /[<>]/;

export interface InvitationDraft {
  id: string;
  templateSlug: string;
  data: InvitationData;
  createdAt: string;
  updatedAt: string;
  schemaVersion: typeof DRAFT_SCHEMA_VERSION;
}

interface DraftEnvelope {
  schemaVersion: typeof DRAFT_SCHEMA_VERSION;
  drafts: unknown[];
}

interface DraftInspection extends DraftLoadResult {
  invalidEntries: unknown[];
  recoverable: boolean;
}

export interface DraftLoadResult {
  drafts: InvitationDraft[];
  corrupted: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ValidationIssue {
  path: string;
  message: string;
}

export class DraftStorageIntegrityError extends Error {
  constructor() {
    super("Không thể lưu mà không ghi đè dữ liệu nháp không hợp lệ.");
    this.name = "DraftStorageIntegrityError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown, maxLength: number) {
  return typeof value === "string" && value.length <= maxLength && !UNSAFE_MARKUP.test(value);
}

function isFamily(value: unknown) {
  return (
    isRecord(value) &&
    isText(value.label, 40) &&
    isText(value.father, 120) &&
    isText(value.mother, 120) &&
    isText(value.location, 160)
  );
}

function isEvent(value: unknown) {
  return (
    isRecord(value) &&
    isText(value.name, 100) &&
    isText(value.date, 40) &&
    isText(value.time, 10) &&
    isText(value.venue, 160) &&
    isText(value.address, 220)
  );
}

function isInvitationData(value: unknown): value is InvitationData {
  if (!isRecord(value)) return false;

  const gallery = value.gallery;
  const wishes = value.wishes;
  const events = value.events;

  return (
    isText(value.bride, 100) &&
    isText(value.groom, 100) &&
    isText(value.ceremony, 100) &&
    isText(value.dateISO, 40) &&
    isText(value.dateLabel, 40) &&
    isText(value.lunarDate, 120) &&
    isText(value.invitationMessage, 600) &&
    isFamily(value.brideFamily) &&
    isFamily(value.groomFamily) &&
    Array.isArray(events) &&
    events.length <= 12 &&
    events.every(isEvent) &&
    Array.isArray(gallery) &&
    gallery.length <= 12 &&
    gallery.every(
      (item) =>
        isRecord(item) &&
        isText(item.src, 220) &&
        isText(item.alt, 220) &&
        (item.caption === undefined || isText(item.caption, 180)),
    ) &&
    Array.isArray(wishes) &&
    wishes.length <= 20 &&
    wishes.every(
      (wish) => isRecord(wish) && isText(wish.name, 100) && isText(wish.message, 400),
    )
  );
}

function isDraft(value: unknown): value is InvitationDraft {
  return (
    isRecord(value) &&
    value.schemaVersion === DRAFT_SCHEMA_VERSION &&
    isText(value.id, 100) &&
    isText(value.templateSlug, 100) &&
    isText(value.createdAt, 40) &&
    isText(value.updatedAt, 40) &&
    isInvitationData(value.data)
  );
}

function inspectDraftEnvelope(raw: string | null): DraftInspection {
  if (!raw) {
    return { drafts: [], invalidEntries: [], corrupted: false, recoverable: true };
  }

  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || value.schemaVersion !== DRAFT_SCHEMA_VERSION) {
      return { drafts: [], invalidEntries: [], corrupted: true, recoverable: false };
    }

    if (!Array.isArray(value.drafts)) {
      return { drafts: [], invalidEntries: [], corrupted: true, recoverable: false };
    }

    const drafts = value.drafts.filter(isDraft).slice(0, MAX_DRAFTS);
    const invalidEntries = value.drafts.filter((draft) => !isDraft(draft));
    return {
      drafts,
      invalidEntries,
      corrupted: drafts.length !== value.drafts.length,
      recoverable: true,
    };
  } catch {
    return { drafts: [], invalidEntries: [], corrupted: true, recoverable: false };
  }
}

export function parseDraftEnvelope(raw: string | null): DraftLoadResult {
  const { drafts, corrupted } = inspectDraftEnvelope(raw);
  return { drafts, corrupted };
}

export function loadDrafts(storage: StorageLike): DraftLoadResult {
  try {
    return parseDraftEnvelope(storage.getItem(DRAFT_STORAGE_KEY));
  } catch {
    return { drafts: [], corrupted: true };
  }
}

export function toPersistableInvitationData(data: InvitationData): InvitationData {
  return {
    ...data,
    brideFamily: { ...data.brideFamily },
    groomFamily: { ...data.groomFamily },
    events: data.events.map((event) => ({ ...event })),
    gallery: data.gallery.map((item) => ({ ...item })),
    wishes: [],
    bank: undefined,
  };
}

export function upsertDraft(storage: StorageLike, draft: InvitationDraft) {
  const inspection = inspectDraftEnvelope(storage.getItem(DRAFT_STORAGE_KEY));
  if (!inspection.recoverable) throw new DraftStorageIntegrityError();

  const safeDraft: InvitationDraft = {
    ...draft,
    data: toPersistableInvitationData(draft.data),
    schemaVersion: DRAFT_SCHEMA_VERSION,
  };
  const nextDrafts = [safeDraft, ...inspection.drafts.filter((item) => item.id !== draft.id)]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, MAX_DRAFTS);
  const envelope: DraftEnvelope = {
    schemaVersion: DRAFT_SCHEMA_VERSION,
    drafts: [...nextDrafts, ...inspection.invalidEntries],
  };
  storage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(envelope));
  return safeDraft;
}

export function createDraftId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDraft(
  templateSlug: string,
  data: InvitationData,
  now = new Date().toISOString(),
): InvitationDraft {
  return {
    id: createDraftId(),
    templateSlug,
    data,
    createdAt: now,
    updatedAt: now,
    schemaVersion: DRAFT_SCHEMA_VERSION,
  };
}

export function validateInvitationData(data: InvitationData, complete = false) {
  const issues: ValidationIssue[] = [];
  const check = (path: string, value: string, label: string, maxLength: number, required = false) => {
    if (required && !value.trim()) issues.push({ path, message: `${label} không được để trống.` });
    if (value.length > maxLength) issues.push({ path, message: `${label} vượt quá ${maxLength} ký tự.` });
    if (UNSAFE_MARKUP.test(value)) {
      issues.push({ path, message: `${label} không được chứa mã HTML hoặc ký tự < >.` });
    }
  };

  check("groom", data.groom, "Tên chú rể", 100, complete);
  check("bride", data.bride, "Tên cô dâu", 100, complete);
  check("ceremony", data.ceremony, "Tên nghi lễ", 100, complete);
  check("lunarDate", data.lunarDate, "Ngày âm lịch", 120);
  check("invitationMessage", data.invitationMessage, "Lời mời", 600);

  if (complete && data.events.length === 0) {
    issues.push({ path: "events", message: "Cần có ít nhất một sự kiện cưới." });
  }

  data.events.forEach((event, index) => {
    check(`events.${index}.name`, event.name, "Tên sự kiện", 100, complete);
    check(`events.${index}.venue`, event.venue, "Địa điểm", 160);
    check(`events.${index}.address`, event.address, "Địa chỉ", 220);
    if (complete && !isValidCalendarDate(event.date)) {
      issues.push({ path: `events.${index}.date`, message: "Ngày tổ chức chưa hợp lệ." });
    }
    if (complete && !/^([01]\d|2[0-3]):[0-5]\d$/.test(event.time)) {
      issues.push({ path: `events.${index}.time`, message: "Giờ tổ chức chưa hợp lệ." });
    }
  });

  data.gallery.forEach((item, index) => {
    check(`gallery.${index}.caption`, item.caption ?? "", "Chú thích ảnh", 180);
  });

  return issues;
}

export function formatDateLabel(date: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return match ? `${match[3]} · ${match[2]} · ${match[1]}` : "Ngày cưới sẽ cập nhật";
}

export function isValidCalendarDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    year >= 1900 &&
    year <= 2200 &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function applyPrimaryEventDate(data: InvitationData, events: InvitationEvent[]) {
  const primary = events.at(-1);
  if (!primary || !isValidCalendarDate(primary.date)) {
    return { ...data, events };
  }

  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(primary.time) ? primary.time : "00:00";
  return {
    ...data,
    events,
    dateISO: `${primary.date}T${time}:00+07:00`,
    dateLabel: formatDateLabel(primary.date),
  };
}
