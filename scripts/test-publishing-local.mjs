import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { getDemoInvitationData } from "../src/lib/templates.ts";

const origin = "http://127.0.0.1:3000";
const db = new URL(process.env.DATABASE_URL || "postgresql://invalid");
assert.ok(process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1"].includes(db.hostname) && db.pathname === "/khothiep_dev", "Chỉ chạy với khothiep_dev local.");
const prisma = new PrismaClient({ log: [] });
const fixturePath = ".playwright-cli/sprint6-fixture.json";
const models = ["user", "account", "session", "weddingProject", "mediaAsset"];
async function baseline() { return Promise.all(models.map((model) => prisma[model].findMany({ select: { id: true }, orderBy: { id: "asc" } }))); }
const report = (value) => console.log(`PASS: ${value}`);

async function request(path, method = "GET", body, token, headers = {}) {
  return fetch(origin + path, { method, redirect: "manual", headers: { Origin: origin, ...(token ? { Cookie: `authjs.session-token=${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
}

async function prepare() {
  try { await readFile(fixturePath); throw new Error("Fixture tồn tại. Hãy tiếp tục kiểm thử hoặc cleanup fixture cũ trước."); } catch (error) { if (error.code !== "ENOENT") throw error; }
  const before = await baseline();
  const tag = randomUUID();
  const owner = await prisma.user.create({ data: { name: "Kiểm thử Sprint 6", email: `sprint6-${tag}@example.test`, emailVerified: new Date(), emailOtpEnabledAt: new Date() } });
  const stranger = await prisma.user.create({ data: { email: `sprint6-other-${tag}@example.test` } });
  const ownerToken = randomUUID();
  const otherToken = randomUUID();
  await prisma.session.createMany({ data: [{ userId: owner.id, sessionToken: ownerToken, expires: new Date(Date.now() + 86400_000) }, { userId: stranger.id, sessionToken: otherToken, expires: new Date(Date.now() + 86400_000) }] });
  const demo = getDemoInvitationData("hoa-hong-ngot-ngao");
  const content = structuredClone(demo);
  delete content.bank;
  Object.assign(content, { groom: "Minh Kiểm Thử", bride: "Ánh Kiểm Thử", wishes: [], gallery: [] });
  const project = await prisma.weddingProject.create({ data: { ownerId: owner.id, title: "Kiểm thử Sprint 6", templateSlug: "hoa-hong-ngot-ngao", content } });
  const otherProject = await prisma.weddingProject.create({ data: { ownerId: stranger.id, title: "Kiểm thử cách ly", templateSlug: "hoa-hong-ngot-ngao", content } });
  await mkdir(".playwright-cli", { recursive: true });
  const fixture = { ownerId: owner.id, otherId: stranger.id, email: owner.email, ownerToken, otherToken, projectId: project.id, otherProjectId: otherProject.id, before };
  await writeFile(fixturePath, JSON.stringify(fixture), { mode: 0o600 });
  // Real image and PCM WAV fixtures. No customer media or copyrighted music.
  await writeFile(".playwright-cli/sprint6-cover.png", await sharp({ create: { width: 800, height: 600, channels: 3, background: "#E65C70" } }).png().toBuffer());
  const wav = Buffer.alloc(44 + 16000);
  wav.write("RIFF", 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(16000, 40);
  await writeFile(".playwright-cli/sprint6-audio.wav", wav);
  report("chuẩn bị tài khoản/project/media riêng; không dùng session người thật");
}

async function api(f) {
  let current = await prisma.weddingProject.findUniqueOrThrow({ where: { id: f.projectId } });
  assert.equal(current.ownerId, f.ownerId);
  const owner = await prisma.user.findUniqueOrThrow({ where: { id: f.ownerId } });
  assert.equal(owner.email, f.email);
  assert.match(owner.email, /^sprint6-.*@example\.test$/);
  current = await prisma.weddingProject.update({ where: { id: current.id }, data: { status: "DRAFT", expiresAt: null, wishesEnabled: true, rsvpEnabled: true, seoIndexEnabled: false } });
  await prisma.rsvpResponse.deleteMany({ where: { projectId: current.id } });
  await prisma.weddingWish.deleteMany({ where: { projectId: current.id } });
  await prisma.publicRateLimit.deleteMany({ where: { action: { in: [`rsvp:${current.id}`, `wish:${current.id}`] } } });
  const route = `/api/projects/${f.projectId}`;
  async function publishing(action, settings = {}, expected = 200, token = f.ownerToken) {
    const response = await request(route + "/publishing", "PATCH", { action, baseRevision: current.revision, ...settings }, token);
    const payload = await response.json();
    assert.equal(response.status, expected, JSON.stringify(payload));
    if (expected === 200) { current = await prisma.weddingProject.findUniqueOrThrow({ where: { id: f.projectId } }); assert.equal(payload.project.revision, current.revision); }
    return payload;
  }
  async function upload(projectId, token, file, type) {
    const form = new FormData(); form.set("file", new Blob([await readFile(file)]), file.split("/").at(-1)); form.set("mediaType", type);
    const r = await fetch(`${origin}/api/projects/${projectId}/media`, { method: "POST", headers: { Origin: origin, Cookie: `authjs.session-token=${token}` }, body: form });
    const p = await r.json(); assert.equal(r.status, 201, JSON.stringify(p)); assert.equal(JSON.stringify(p).includes("storageKey"), false); return p.asset;
  }
  const image = await upload(f.projectId, f.ownerToken, ".playwright-cli/sprint6-cover.png", "image");
  await upload(f.projectId, f.ownerToken, ".playwright-cli/sprint6-audio.wav", "audio");
  const otherImage = await upload(f.otherProjectId, f.otherToken, ".playwright-cli/sprint6-cover.png", "image");
  const draftSlug = "thiep-" + randomUUID().replaceAll("-", "").slice(0, 20);
  await prisma.weddingProject.update({ where: { id: current.id }, data: { publicSlug: draftSlug } });
  assert.equal((await request(`/thiep/${draftSlug}`)).status, 404);
  assert.equal((await request(`/api/public/invitations/${draftSlug}/media/${image.id}`)).status, 404);
  report("draft và media draft không công khai");
  const invalid = { ...current.content, events: [{ ...current.content.events[0], date: "2027-02-30", time: "24:00" }] };
  await prisma.weddingProject.update({ where: { id: current.id }, data: { content: invalid } });
  await publishing("publish", {}, 400);
  assert.equal((await prisma.weddingProject.findUnique({ where: { id: current.id } })).status, "DRAFT");
  await prisma.weddingProject.update({ where: { id: current.id }, data: { content: current.content } });
  for (const token of [undefined, f.otherToken]) {
    for (const suffix of ["/publishing", "/interactions"]) assert.equal((await request(route + suffix, "GET", undefined, token)).status, token ? 404 : 401);
    assert.equal((await request(`/dashboard/${current.id}`, "GET", undefined, token)).status, token ? 404 : 307);
  }
  await publishing("publish", {}, 404, f.otherToken);
  await publishing("publish");
  const slug = current.publicSlug;
  await assert.rejects(prisma.weddingProject.update({ where: { id: f.otherProjectId }, data: { publicSlug: slug } }), (error) => error.code === "P2002");
  const publicBase = `/api/public/invitations/${slug}`;
  const page = await request(`/thiep/${slug}`); const html = await page.text();
  assert.equal(page.status, 200); assert.ok(html.includes("Minh Kiểm Thử")); assert.ok(html.includes("noindex"));
  assert.equal(html.includes(f.ownerId), false); assert.equal(html.includes("storageKey"), false);
  assert.equal(html.includes(f.projectId), false); assert.match(page.headers.get("cache-control"), /no-store/);
  assert.equal((await request(publicBase + `/media/${otherImage.id}`)).status, 404);
  const media = await request(publicBase + `/media/${image.id}`); assert.equal(media.status, 200); assert.match(media.headers.get("cache-control"), /no-store/); assert.ok((await media.arrayBuffer()).byteLength > 0);
  assert.equal((await request(`/api/media/${image.id}/content`)).status, 401);
  for (const range of ["bytes=0-9", "bytes=-10"]) {
    const r = await request(publicBase + `/media/${image.id}`, "GET", undefined, undefined, { Range: range });
    assert.equal(r.status, 206); assert.equal((await r.arrayBuffer()).byteLength, 10);
  }
  report("published không cần session; ownership/dashboard/media cách ly, không lộ storage key");
  const conflict = await request(route + "/publishing", "PATCH", { action: "unpublish", baseRevision: current.revision - 1 }, f.ownerToken);
  assert.equal(conflict.status, 409); assert.match((await conflict.json()).error, /thay đổi/); assert.equal((await prisma.weddingProject.findUnique({ where: { id: current.id } })).status, "PUBLISHED");
  const guest = { clientToken: randomUUID(), guestName: "Khách Nguyễn Ánh & Đỗ", attendance: "ATTENDING", guestCount: 3, message: "Hẹn gặp bạn" };
  const post = (suffix, body, ip = "sprint6-ip") => request(publicBase + suffix, "POST", body, undefined, { "x-forwarded-for": ip });
  const result = await post("/rsvp", guest); assert.equal(result.status, 200); assert.match((await result.json()).message, /Cảm ơn/);
  const update = await post("/rsvp", { ...guest, attendance: "DECLINED" }); assert.equal(update.status, 200);
  const rows = await prisma.rsvpResponse.findMany({ where: { projectId: current.id } }); assert.equal(rows.length, 1); assert.equal(rows[0].guestCount, 0); assert.equal(rows[0].attendance, "DECLINED");
  assert.equal((await (await request(`/thiep/${slug}`)).text()).includes(guest.guestName), false);
  const bad = await post("/rsvp", { ...guest, guestName: "<script>alert(1)</script>" }); assert.equal(bad.status, 400); assert.ok((await bad.json()).error); assert.equal(await prisma.rsvpResponse.count({ where: { projectId: current.id } }), 1);
  await publishing("settings", { rsvpEnabled: false }); assert.equal((await post("/rsvp", guest)).status, 404); assert.equal(await prisma.rsvpResponse.count({ where: { projectId: current.id } }), 1);
  await publishing("settings", { rsvpEnabled: true });
  report("RSVP validation, cập nhật không trùng, từ chối và tắt RSVP đúng dữ liệu DB");
  const wish = { clientToken: randomUUID(), guestName: "Bạn Lê", message: "WISH_TEST_APPROVED_Ánh" };
  assert.equal((await post("/wishes", wish)).status, 200);
  assert.equal((await post("/wishes", { ...wish, message: "<script>bad</script>" })).status, 400);
  assert.equal(await prisma.weddingWish.count({ where: { projectId: current.id } }), 1);
  const row = await prisma.weddingWish.findFirstOrThrow({ where: { projectId: current.id } }); assert.equal(row.status, "PENDING");
  const forbidden = await request(route + "/interactions", "PATCH", { action: "moderate-wish", id: row.id, status: "APPROVED" }, f.otherToken);
  assert.equal(forbidden.status, 404); assert.equal((await prisma.weddingWish.findUnique({ where: { id: row.id } })).status, "PENDING");
  assert.equal((await (await request(`/thiep/${slug}`)).text()).includes(wish.message), false);
  for (const status of ["APPROVED", "HIDDEN", "APPROVED"]) {
    const r = await request(route + "/interactions", "PATCH", { action: "moderate-wish", id: row.id, status }, f.ownerToken); assert.equal(r.status, 200);
    assert.equal((await prisma.weddingWish.findUnique({ where: { id: row.id } })).status, status);
    assert.equal((await (await request(`/thiep/${slug}`)).text()).includes(wish.message), status === "APPROVED");
  }
  await publishing("settings", { wishesEnabled: false });
  const hiddenHtml = await (await request(`/thiep/${slug}`)).text(); assert.equal(hiddenHtml.includes(wish.message), false); assert.equal(hiddenHtml.includes("Gửi lời chúc"), false);
  assert.equal((await post("/wishes", wish)).status, 404); assert.equal((await prisma.weddingWish.findUnique({ where: { id: row.id } })).status, "APPROVED");
  await publishing("settings", { wishesEnabled: true }); assert.ok((await (await request(`/thiep/${slug}`)).text()).includes(wish.message));
  report("wish pending/approved/hidden và tắt/bật lại bảo toàn dữ liệu");
  const attempts = await Promise.all(Array.from({ length: 10 }, () => post("/rsvp", guest, "sprint6-rate")));
  assert.equal(attempts.filter((r) => r.status === 200).length, 8); assert.equal(attempts.filter((r) => r.status === 429).length, 2);
  const bucket = await prisma.publicRateLimit.findFirst({ where: { action: `rsvp:${current.id}`, count: 10 } }); assert.ok(bucket); assert.match(bucket.keyHash, /^[a-f0-9]{64}$/);
  assert.equal(await prisma.rsvpResponse.count({ where: { projectId: current.id } }), 1);
  report("rate limit song song PostgreSQL, không tạo bản ghi RSVP trùng");
  await publishing("unpublish");
  for (const path of [`/thiep/${slug}`, publicBase + `/media/${image.id}`]) assert.equal((await request(path)).status, 404);
  assert.equal((await post("/rsvp", guest)).status, 404);
  await publishing("publish"); assert.equal(current.publicSlug, slug);
  await prisma.weddingProject.update({ where: { id: current.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  for (const path of [`/thiep/${slug}`, publicBase + `/media/${image.id}`]) assert.equal((await request(path)).status, 404);
  assert.equal((await post("/rsvp", guest)).status, 404); assert.equal((await post("/wishes", wish)).status, 404);
  await publishing("publish", {}, 400);
  await publishing("publish", { expiresAt: null });
  assert.equal((await request(publicBase + "/rsvp", "PATCH", { title: "attack" })).status, 405);
  assert.equal((await request(route, "PATCH", { baseRevision: current.revision, title: "attack" })).status, 401);
  assert.notEqual((await prisma.weddingProject.findUnique({ where: { id: current.id } })).title, "attack");
  report("ẩn/hết hạn thu hồi link và media; republish giữ link; public không sửa được project");
  for (const templateSlug of ["tinh-yeu-toi-gian", "do-son-truyen-thong", "hoa-hong-ngot-ngao"]) {
    await prisma.weddingProject.update({ where: { id: current.id }, data: { templateSlug } });
    const r = await request(`/thiep/${slug}`); const text = await r.text();
    assert.equal(r.status, 200); assert.ok(text.includes("Minh Kiểm Thử")); assert.equal(text.includes("Thông báo bản demo"), false);
  }
  report("cả ba theme render published, không có thông báo demo");
  // Leave the fixture as a draft for the browser UI flow.
  await publishing("unpublish");
  await prisma.rsvpResponse.deleteMany({ where: { projectId: current.id } });
  await prisma.weddingWish.deleteMany({ where: { projectId: current.id } });
  await prisma.publicRateLimit.deleteMany({ where: { action: { in: [`rsvp:${current.id}`, `wish:${current.id}`] } } });
}

async function cleanup(f) {
  const users = await prisma.user.findMany({ where: { id: { in: [f.ownerId, f.otherId] } } });
  assert.ok(users.every((u) => u.email?.startsWith("sprint6-") && u.email.endsWith("@example.test")));
  const assets = await prisma.mediaAsset.findMany({ where: { ownerId: { in: [f.ownerId, f.otherId] } } });
  const { unlink } = await import("node:fs/promises");
  for (const asset of assets) { assert.match(asset.storageKey, /^[a-z0-9_-]+\/[a-z0-9_-]+\/[a-f0-9-]+\.(webp|wav)$/); await unlink(`.data/media/${asset.storageKey}`).catch((e) => { if (e.code !== "ENOENT") throw e; }); }
  const projects = await prisma.weddingProject.findMany({ where: { ownerId: { in: [f.ownerId, f.otherId] } }, select: { id: true } });
  await prisma.publicRateLimit.deleteMany({ where: { action: { in: projects.flatMap((p) => [`rsvp:${p.id}`, `wish:${p.id}`]) } } });
  await prisma.emailOtpChallenge.deleteMany({ where: { userId: { in: [f.ownerId, f.otherId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [f.ownerId, f.otherId] } } });
  assert.deepEqual(await baseline(), f.before, "Existing user/project/session/media IDs must be preserved.");
  await unlink(fixturePath);
  report("chỉ dọn fixture tự tạo; tất cả ID dữ liệu có trước được giữ nguyên");
}

try {
  const mode = process.argv[2];
  if (mode === "--prepare") await prepare();
  else {
    const fixture = JSON.parse(await readFile(fixturePath, "utf8"));
    if (mode === "--api") await api(fixture);
    else if (mode === "--cleanup") await cleanup(fixture);
    else throw new Error("Dùng --prepare, --api hoặc --cleanup");
  }
} finally { await prisma.$disconnect(); }
