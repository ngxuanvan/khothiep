import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { assertLocalSlideshowTest } from "./slideshow-test-guard.mjs";
import { deleteMediaObject, readMediaObject } from "../src/lib/media-storage.ts";
import { maintainExpiredMetadata } from "../src/lib/infrastructure-lifecycle.ts";

assertLocalSlideshowTest();
assert.equal(process.env.MEDIA_STORAGE || "local", "local");
const fixture = JSON.parse(await readFile(".playwright-cli/slide-fixture.json", "utf8"));
assert.match(fixture.email, /^slide-test-.*@example\.test$/);
const p = new PrismaClient({ log: [] });
const metadata = ["emailOtpChallenge", "authRateLimit", "publicRateLimit"].map(model => ({ model, ids: [randomUUID(), randomUUID()] }));
try {
  const user = await p.user.findUniqueOrThrow({ where: { id: fixture.ownerId } });
  assert.equal(user.email, fixture.email);
  const wedding = await p.mediaAsset.findMany({ where: { ownerId: user.id } });
  const slides = await p.slideshowAsset.findMany({ where: { ownerId: user.id } });
  assert.ok(wedding.length && slides.length);
  for (const asset of [...wedding, ...slides]) {
    const before = await readMediaObject(asset.storageKey);
    await assert.rejects(deleteMediaObject(asset.storageKey), e => e.code === "REFERENCED");
    assert.deepEqual(await readMediaObject(asset.storageKey), before);
  }
  console.log("PASS: actual PostgreSQL references in both media tables prevent object deletion; bytes preserved");
  const now = new Date(), expired = new Date(now.getTime() - 7 * 86400000), active = new Date(now.getTime() + 86400000);
  const hash = randomUUID().replaceAll("-", "").repeat(2);
  for (const item of metadata) {
    for (let index = 0; index < 2; index++) {
      const common = { id: item.ids[index], expiresAt: index ? active : expired };
      const data = item.model === "emailOtpChallenge"
        ? { ...common, emailHash: hash, codeHash: hash, requestedIpHash: hash, purpose: "SIGN_IN", target: "EXISTING_LINKED", userId: user.id }
        : { ...common, keyHash: hash, action: "infra-test-only", windowStart: index ? now : expired };
      await p[item.model].create({ data });
    }
  }
  // Real database test is constrained to six UUIDs created above. It cannot
  // prune pre-existing operational metadata or customer records.
  const where = (item, cutoff) => ({ id: { in: item.ids }, expiresAt: { lte: cutoff } });
  const names = ["otp", "authRate", "publicRate"];
  const repository = {
    async counts(cutoff) { return Object.fromEntries(await Promise.all(metadata.map(async (item, i) => [names[i], await p[item.model].count({ where: where(item, cutoff) })]))); },
    async prune(cutoff) { return Object.fromEntries(await Promise.all(metadata.map(async (item, i) => [names[i], (await p[item.model].deleteMany({ where: where(item, cutoff) })).count]))); },
  };
  assert.deepEqual(await maintainExpiredMetadata(repository, { now }), { applied: false, otp: 1, authRate: 1, publicRate: 1 });
  for (const item of metadata) assert.equal(await p[item.model].count({ where: { id: { in: item.ids } } }), 2);
  assert.deepEqual(await maintainExpiredMetadata(repository, { now, apply: true, retentionApproved: true }), { applied: true, otp: 1, authRate: 1, publicRate: 1 });
  for (const item of metadata) assert.equal(await p[item.model].count({ where: { id: { in: item.ids } } }), 1);
  console.log("PASS: actual PostgreSQL retention leaves active metadata intact and only removes isolated expired test UUIDs");
  const response = await fetch("http://127.0.0.1:3000/slide-anh-cuoi");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.match(response.headers.get("content-security-policy"), /object-src 'none'/);
  assert.equal(response.headers.get("x-powered-by"), null);
  console.log("PASS: actual Next.js response carries baseline security headers without X-Powered-By");
} finally {
  for (const item of metadata) await p[item.model].deleteMany({ where: { id: { in: item.ids } } });
  await p.$disconnect();
}
