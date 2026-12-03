import { randomBytes } from "node:crypto";
import type { WeddingProjectStatus } from "@prisma/client";

export const PUBLIC_SLUG_PATTERN = /^thiep-[a-f0-9]{20}$/;

export function isValidPublicSlug(value: string) {
  return value.length === 26 && PUBLIC_SLUG_PATTERN.test(value);
}

export function validWeddingDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function createPublicSlug() {
  return `thiep-${randomBytes(10).toString("hex")}`;
}

export function isInvitationExpired(expiresAt: Date | null, now = new Date()) {
  return expiresAt !== null && expiresAt.getTime() <= now.getTime();
}

export function effectiveProjectStatus(
  status: WeddingProjectStatus,
  expiresAt: Date | null,
  now = new Date(),
): WeddingProjectStatus {
  if (status === "PUBLISHED" && isInvitationExpired(expiresAt, now)) return "EXPIRED";
  return status;
}

export function isPubliclyAvailable(
  status: WeddingProjectStatus,
  expiresAt: Date | null,
  now = new Date(),
) {
  return effectiveProjectStatus(status, expiresAt, now) === "PUBLISHED";
}

export function validatePublishableContent(content: {
  bride: string;
  groom: string;
  ceremony: string;
  dateISO: string;
  dateLabel: string;
  invitationMessage: string;
  events: Array<{ name: string; date: string; time: string; venue: string; address: string }>;
}) {
  if (!content.bride.trim() || !content.groom.trim() || !content.ceremony.trim() || !content.dateLabel.trim() || !content.invitationMessage.trim()) {
    return "Hãy hoàn thiện tên cô dâu, chú rể và tên nghi lễ trước khi xuất bản.";
  }
  if (content.events.length === 0) return "Hãy thêm ít nhất một sự kiện cưới trước khi xuất bản.";
  const datePart = content.dateISO.slice(0, 10);
  if (!validWeddingDate(datePart) || !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:00\+07:00$/.test(content.dateISO) || !Number.isFinite(Date.parse(content.dateISO))) {
    return "Ngày giờ cưới phải hợp lệ và sử dụng múi giờ Việt Nam (+07:00).";
  }
  const invalidEvent = content.events.some(
    (event) => !event.name.trim() || !event.date.trim() || !event.time.trim() || !event.venue.trim() || !event.address.trim(),
  );
  if (invalidEvent) return "Hãy hoàn thiện ngày giờ và địa điểm của tất cả sự kiện.";
  return content.events.some((event) => !validWeddingDate(event.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(event.time))
    ? "Ngày hoặc giờ của sự kiện không tồn tại. Hãy kiểm tra lại." : null;
}
