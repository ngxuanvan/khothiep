import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { createPublicSlug, isValidPublicSlug, isPubliclyAvailable, validatePublishableContent } from "../src/lib/public-invitation.ts";
import { publicRsvpSchema, publicWishSchema, publishingActionSchema } from "../src/lib/public-interaction-schema.ts";
import { rsvpStatistics } from "../src/lib/rsvp-statistics.ts";
import { getDemoInvitationData } from "../src/lib/templates.ts";

test("public lifecycle denies draft, unpublished and expired at the expiry boundary", () => {
  const now = new Date("2026-12-03T00:00:00Z");
  for (const status of ["DRAFT", "UNPUBLISHED", "EXPIRED"]) assert.equal(isPubliclyAvailable(status, null, now), false);
  assert.equal(isPubliclyAvailable("PUBLISHED", null, now), true);
  assert.equal(isPubliclyAvailable("PUBLISHED", now, now), false);
  assert.equal(isPubliclyAvailable("PUBLISHED", new Date(now.getTime() + 1), now), true);
});

test("public slug is random, fixed length, bounded and does not accept traversal", () => {
  const slugs = Array.from({ length: 500 }, createPublicSlug);
  assert.equal(new Set(slugs).size, 500);
  assert.ok(slugs.every(isValidPublicSlug));
  for (const slug of ["", "project-1", "../secret", "thiep-" + "a".repeat(21), "thiep-" + "G".repeat(20)]) assert.equal(isValidPublicSlug(slug), false);
});

test("publishing validates real calendar dates, time and required content", () => {
  const content = getDemoInvitationData("hoa-hong-ngot-ngao");
  assert.equal(validatePublishableContent(content), null);
  for (const date of ["2027-02-29", "2026-04-31", "2026-13-01"]) {
    assert.ok(validatePublishableContent({ ...content, events: [{ ...content.events[0], date }] }));
  }
  for (const time of ["24:00", "09:60", "9:30", "-1:00"]) assert.ok(validatePublishableContent({ ...content, events: [{ ...content.events[0], time }] }));
  for (const field of ["bride", "groom", "ceremony", "dateLabel", "invitationMessage", "dateISO"]) assert.ok(validatePublishableContent({ ...content, [field]: "" }));
  assert.ok(validatePublishableContent({ ...content, events: [] }));
  assert.ok(validatePublishableContent({ ...content, dateISO: "2027-02-30T10:00:00+07:00" }));
});

test("RSVP schema rejects XSS, invalid counts and unknown fields", () => {
  const body = { clientToken: randomUUID(), guestName: "Nguyễn Ánh & Đỗ", attendance: "ATTENDING", guestCount: 2 };
  assert.equal(publicRsvpSchema.parse(body).guestCount, 2);
  assert.equal(publicRsvpSchema.parse({ ...body, attendance: "DECLINED" }).guestCount, 0);
  for (const change of [{ guestName: "<script>" }, { guestName: " " }, { guestCount: 0 }, { guestCount: 6 }, { guestCount: 1.5 }, { guestCount: "2" }, { clientToken: "x" }, { ownerId: "fake" }]) assert.equal(publicRsvpSchema.safeParse({ ...body, ...change }).success, false);
});

test("wish schema rejects markup, empty and overlong messages", () => {
  const body = { clientToken: randomUUID(), guestName: "Lê Mỹ", message: "Chúc hai bạn hạnh phúc!" };
  assert.equal(publicWishSchema.safeParse(body).success, true);
  for (const message of ["", " ", "<img src=x onerror=alert(1)>", "a".repeat(401)]) assert.equal(publicWishSchema.safeParse({ ...body, message }).success, false);
  assert.equal(publicWishSchema.safeParse({ ...body, status: "APPROVED" }).success, false);
});

test("publishing requires revision and only accepts explicit settings", () => {
  assert.equal(publishingActionSchema.safeParse({ action: "settings", baseRevision: 1, rsvpEnabled: false }).success, true);
  assert.equal(publishingActionSchema.safeParse({ action: "settings", baseRevision: 1 }).success, false);
  assert.equal(publishingActionSchema.safeParse({ action: "publish", baseRevision: 0 }).success, false);
  assert.equal(publishingActionSchema.safeParse({ action: "publish", baseRevision: 1, publicSlug: "chosen" }).success, false);
});

test("RSVP statistics distinguish responses, companions and named guests declining", () => {
  assert.deepEqual(rsvpStatistics([{ attendance: "ATTENDING", guestCount: 3 }, { attendance: "DECLINED", guestCount: 0 }]), { responses: 2, attendingGuests: 3, declinedGuests: 1 });
  assert.deepEqual(rsvpStatistics([{ attendance: "DECLINED", guestCount: 0 }]), { responses: 1, attendingGuests: 0, declinedGuests: 1 });
});
