import assert from "node:assert/strict";
import test from "node:test";
import { aspectRatios, createPresentationSchema, defaultPresentation, demoPresentation, displayWeddingDate, ledSlugPattern, ledTemplates, presentationAvailable, presentationDocumentSchema, publishablePresentation, snapshotWedding, updatePresentationSchema } from "../src/lib/presentation-document.ts";
import { StarBackgroundEngine } from "../src/lib/led-background-engine.ts";
import { getDemoInvitationData } from "../src/lib/templates.ts";

test("LED supports three distinct templates and five ratios with no demo names in new drafts", () => {
  assert.equal(ledTemplates.length, 3);
  assert.equal(aspectRatios.length, 5);
  for (const template of ledTemplates) {
    const draft = defaultPresentation(template.key);
    assert.equal(draft.bride, ""); assert.equal(draft.groom, "");
    for (const aspectRatio of aspectRatios) assert.equal(createPresentationSchema.safeParse({ title: "LED", templateKey: template.key, aspectRatio, content: draft }).success, true);
  }
});
test("LED validates dates, bounds, unknown data, HTML, palettes and revision", () => {
  const content = demoPresentation("dai-ngan-ha-diu");
  assert.equal(publishablePresentation(content), true);
  assert.equal(publishablePresentation({ ...content, groom: " " }), false);
  assert.equal(presentationDocumentSchema.safeParse({ ...content, weddingDate: "2027-02-29" }).success, false);
  assert.equal(presentationDocumentSchema.safeParse({ ...content, weddingDate: "2028-02-29" }).success, true);
  for (const change of [{ bride: "<script>" }, { speed: 9 }, { fontSize: 900 }, { script: "alert(1)" }]) assert.equal(presentationDocumentSchema.safeParse({ ...content, ...change }).success, false);
  assert.equal(createPresentationSchema.safeParse({ title: "LED", templateKey: "lua-hy-viet", aspectRatio: "16:9", content }).success, false);
  assert.equal(updatePresentationSchema.safeParse({ action: "unpublish", baseRevision: 0 }).success, false);
  assert.equal(updatePresentationSchema.safeParse({ action: "publish", baseRevision: 1, ownerId: "other" }).success, false);
  assert.equal(displayWeddingDate("2027-02-14"), "14/02/2027");
});
test("WeddingProject import is an independent snapshot and preserves LED presentation settings", () => {
  const source = structuredClone(getDemoInvitationData("hoa-hong-ngot-ngao"));
  const content = { ...defaultPresentation("lua-hy-viet"), fontSize: 120, speed: 0.8 };
  const snapshot = snapshotWedding(source, content);
  source.groom = "Tên mới"; source.groomFamily.father = "Bố mới";
  assert.notEqual(snapshot.groom, source.groom);
  assert.notEqual(snapshot.groomFamily.father, source.groomFamily.father);
  assert.equal(snapshot.palette, "vermilion"); assert.equal(snapshot.fontSize, 120);
  assert.equal("bank" in snapshot, false); assert.equal("wishes" in snapshot, false);
});
test("LED public policy denies draft, revoked and expired links", () => {
  const now = new Date();
  for (const status of ["DRAFT", "UNPUBLISHED", "EXPIRED"]) assert.equal(presentationAvailable(status, null, now), false);
  assert.equal(presentationAvailable("PUBLISHED", null, now), true);
  assert.equal(presentationAvailable("PUBLISHED", now, now), false);
  assert.equal(ledSlugPattern.test("led-" + "a".repeat(24)), true);
  assert.equal(ledSlugPattern.test("../secret"), false);
});
function fakeRuntime() {
  let nextId = 0;
  const callbacks = new Map();
  const context = new Proxy({}, { get: (target, key) => key in target ? target[key] : key === "createLinearGradient" || key === "createRadialGradient" ? () => ({ addColorStop() {} }) : () => {} });
  const canvas = { dataset: {}, width: 1, height: 1, getContext: () => context };
  const scheduler = { request: cb => { const id = ++nextId; callbacks.set(id, cb); return id; }, cancel: id => callbacks.delete(id), now: () => 1 };
  const tick = time => { const pending = [...callbacks.values()]; callbacks.clear(); for (const cb of pending) cb(time); };
  return { callbacks, canvas, scheduler, tick };
}
test("background engine uses one RAF, pauses/resumes, restarts and destroys cleanly", () => {
  for (const variant of ["galaxy", "quiet"]) {
    const runtime = fakeRuntime();
    const engine = new StarBackgroundEngine(runtime.canvas, variant, runtime.scheduler);
    engine.resize(1920, 1080, 3); assert.equal(runtime.canvas.width, 2880);
    engine.start(); engine.start(); assert.equal(runtime.callbacks.size, 1);
    for (let i = 0; i < 120; i++) { runtime.tick(i * 16.67); assert.equal(runtime.callbacks.size, 1); }
    const frames = runtime.canvas.dataset.frames;
    engine.pause(); assert.equal(runtime.callbacks.size, 0); runtime.tick(9000); assert.equal(runtime.canvas.dataset.frames, frames);
    engine.restart(); engine.update({ accent: "#abcdef", speed: 1 }); assert.equal(runtime.callbacks.size, 0);
    engine.start(); assert.equal(runtime.callbacks.size, 1);
    engine.destroy(); assert.equal(runtime.callbacks.size, 0);
    engine.start(); assert.equal(runtime.callbacks.size, 0);
  }
});
test("unsupported canvas can be handled by a static fallback", () => {
  assert.throws(() => new StarBackgroundEngine({ getContext: () => null }, "quiet"), /CANVAS_UNAVAILABLE/);
});
