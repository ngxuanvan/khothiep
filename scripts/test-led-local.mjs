import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { createHmac } from "node:crypto";
import { demoPresentation, ledTemplates, aspectRatios } from "../src/lib/presentation-document.ts";
import { getDemoInvitationData } from "../src/lib/templates.ts";

const db = new URL(process.env.DATABASE_URL || "postgresql://invalid");
assert.ok(process.env.NODE_ENV !== "production" && ["127.0.0.1", "localhost"].includes(db.hostname) && db.pathname === "/khothiep_dev", "Chỉ chạy với khothiep_dev local.");
const p = new PrismaClient({ log: [] });
const origin = "http://127.0.0.1:3000", file = ".playwright-cli/led-fixture.json";
const models = ["user", "account", "session", "weddingProject", "mediaAsset", "rsvpResponse", "weddingWish", "presentationProject"];
const baseline = () => Promise.all(models.map(m => p[m].findMany({ select: { id: true }, orderBy: { id: 'asc' } })));
const pass = label => console.log(`PASS: ${label}`);
async function req(path, method = 'GET', body, token, extra = {}) {
  return fetch(origin + path, { method, redirect: 'manual', headers: { Origin: origin, ...(token ? { Cookie: `authjs.session-token=${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...extra }, body: body ? JSON.stringify(body) : undefined });
}
async function prepare() {
  try { await readFile(file); throw new Error('Fixture còn tồn tại. Tiếp tục hoặc cleanup trước.'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const before = await baseline(), tag = randomUUID();
  const owner = await p.user.create({ data: { email: `led-test-${tag}@example.test`, name: 'Kiểm thử LED', emailVerified: new Date(), emailOtpEnabledAt: new Date() } });
  const other = await p.user.create({ data: { email: `led-test-other-${tag}@example.test` } });
  const token = randomUUID(), otherToken = randomUUID();
  await p.session.createMany({ data: [{ userId: owner.id, sessionToken: token, expires: new Date(Date.now() + 86400_000) }, { userId: other.id, sessionToken: otherToken, expires: new Date(Date.now() + 86400_000) }] });
  const content = structuredClone(getDemoInvitationData('hoa-hong-ngot-ngao')); delete content.bank; content.wishes = []; content.gallery = [];
  Object.assign(content, { groom: 'Minh Nguồn', bride: 'Linh Nguồn' });
  const wedding = await p.weddingProject.create({ data: { ownerId: owner.id, title: 'Thiệp nguồn kiểm thử LED', templateSlug: 'hoa-hong-ngot-ngao', content } });
  const otherWedding = await p.weddingProject.create({ data: { ownerId: other.id, title: 'Nguồn cách ly', templateSlug: 'hoa-hong-ngot-ngao', content } });
  await mkdir('.playwright-cli', { recursive: true });
  await writeFile(file, JSON.stringify({ before, ownerId: owner.id, otherId: other.id, token, otherToken, email: owner.email, sourceId: wedding.id, otherSourceId: otherWedding.id }), { mode: 0o600 });
  pass('tạo tài khoản, session và thiệp nguồn riêng cho kiểm thử');
}
async function api(f) {
  const owner = await p.user.findUniqueOrThrow({ where: { id: f.ownerId } }); assert.equal(owner.email, f.email); assert.match(owner.email, /^led-test-.*@example\.test$/);
  const post = (body, token = f.token) => req('/api/presentations', 'POST', body, token);
  const body = { title: 'LED API độc lập', templateKey: 'dai-ngan-ha-diu', aspectRatio: '16:9', content: demoPresentation('dai-ngan-ha-diu') };
  assert.equal((await req('/api/presentations')).status, 401);
  const bad = await post({ ...body, ownerId: f.otherId }); assert.equal(bad.status, 400); assert.ok((await bad.json()).error);
  const beforeCount = await p.presentationProject.count();
  const ownerCount = await p.presentationProject.count({ where: { ownerId: f.ownerId } });
  assert.equal((await post({ ...body, content: { ...body.content, weddingDate: '2027-02-30' } })).status, 400);
  assert.equal(await p.presentationProject.count(), beforeCount);
  const created = await post(body); assert.equal(created.status, 201);
  let row = (await created.json()).presentation;
  assert.equal(row.status, 'DRAFT'); assert.equal(row.sourceWeddingProjectId, null); assert.equal('ownerId' in row, false);
  const stored = await p.presentationProject.findUniqueOrThrow({ where: { id: row.id } }); assert.equal(stored.ownerId, f.ownerId);
  async function patch(input, expected = 200, token = f.token) {
    const r = await req(`/api/presentations/${row.id}`, 'PATCH', { baseRevision: row.revision, ...input }, token);
    const payload = await r.json(); assert.equal(r.status, expected, JSON.stringify(payload));
    if (r.ok) { row = payload.presentation; const dbRow = await p.presentationProject.findUniqueOrThrow({ where: { id: row.id } }); assert.equal(dbRow.revision, row.revision); }
    return payload;
  }
  for (const template of ledTemplates.slice(1)) {
    const r = await post({ ...body, templateKey: template.key, title: template.name, content: demoPresentation(template.key) }); assert.equal(r.status, 201);
  }
  assert.equal(await p.presentationProject.count({ where: { ownerId: f.ownerId } }), ownerCount + 3);
  assert.deepEqual((await (await req('/api/presentations', 'GET', undefined, f.otherToken)).json()).presentations, []);
  for (const token of [undefined, f.otherToken]) {
    assert.equal((await req(`/api/presentations/${row.id}`, 'GET', undefined, token)).status, token ? 404 : 401);
    assert.equal((await req(`/tao-man-hinh-led/dai-ngan-ha-diu?project=${row.id}`, 'GET', undefined, token)).status, token ? 404 : 307);
  }
  await patch({ action: 'unpublish' }, 404, f.otherToken);
  const foreign = await req('/api/presentations/source', 'POST', { projectId: f.otherSourceId, templateKey: body.templateKey }, f.token); assert.equal(foreign.status, 404);
  await patch({ action: 'import', sourceWeddingProjectId: f.otherSourceId }, 404);
  const source = await p.weddingProject.findUniqueOrThrow({ where: { id: f.sourceId } });
  await patch({ action: 'import', sourceWeddingProjectId: f.sourceId }); assert.equal(row.content.groom, source.content.groom);
  const updatedGroom = 'Minh Nguồn ' + Date.now();
  await p.weddingProject.update({ where: { id: source.id }, data: { content: { ...source.content, groom: updatedGroom } } });
  assert.equal((await p.presentationProject.findUnique({ where: { id: row.id } })).content.groom, source.content.groom);
  await patch({ action: 'import', sourceWeddingProjectId: f.sourceId }); assert.equal(row.content.groom, updatedGroom);
  pass('tạo nhiều LED độc lập, ownership, snapshot và cập nhật chủ động từ thiệp');
  const unchanged = row.revision;
  const conflict = await req(`/api/presentations/${row.id}`, 'PATCH', { action: 'save', baseRevision: 1, ...body }, f.token); assert.equal(conflict.status, 409); assert.ok((await conflict.json()).error);
  assert.equal((await p.presentationProject.findUnique({ where: { id: row.id } })).revision, unchanged);
  const attempts = await Promise.all(['tab A', 'tab B'].map(title => req(`/api/presentations/${row.id}`, 'PATCH', { action: 'save', baseRevision: row.revision, ...body, title }, f.token)));
  assert.deepEqual(attempts.map(r => r.status).sort(), [200, 409]);
  const winner = (await attempts.find(r => r.status === 200).json()).presentation;
  const afterRace = await p.presentationProject.findUniqueOrThrow({ where: { id: row.id } });
  assert.equal(afterRace.revision, unchanged + 1); assert.equal(winner.revision, afterRace.revision); assert.equal(winner.title, afterRace.title);
  row = winner;
  for (const ratio of aspectRatios) { await patch({ action: 'save', ...body, aspectRatio: ratio }); assert.equal(row.aspectRatio, ratio); }
  await patch({ action: 'save', ...body, content: { ...body.content, groom: '' } });
  await patch({ action: 'publish' }, 400); assert.equal((await p.presentationProject.findUnique({ where: { id: row.id } })).status, 'DRAFT');
  await patch({ action: 'save', ...body });
  await patch({ action: 'publish' }); assert.match(row.publicSlug, /^led-[a-f0-9]{24}$/);
  const publicApi = `/api/public/presentations/${row.publicSlug}`, pagePath = `/trinh-chieu/led/${row.publicSlug}`;
  const publicResponse = await req(publicApi); assert.equal(publicResponse.status, 200); assert.match(publicResponse.headers.get('cache-control'), /no-store/);
  const payload = await publicResponse.json(); assert.deepEqual(Object.keys(payload.presentation).sort(), ['aspectRatio', 'content', 'templateKey', 'templateVersion']);
  const html = await (await req(pagePath)).text(); assert.ok(html.includes(row.content.groom)); assert.ok(html.includes('noindex')); assert.equal(html.includes(f.ownerId), false); assert.equal(html.includes(f.sourceId), false); assert.equal(html.includes(row.id), false);
  assert.equal((await req(publicApi, 'PATCH', { title: 'attack' })).status, 405);
  assert.equal((await req(`/api/presentations/${row.id}`, 'PATCH', { action: 'unpublish', baseRevision: row.revision })).status, 401);
  const csrf = await req(`/api/presentations/${row.id}`, 'PATCH', { action: 'unpublish', baseRevision: row.revision }, f.token, { Origin: 'https://attacker.example' }); assert.equal(csrf.status, 403);
  assert.equal((await p.presentationProject.findUnique({ where: { id: row.id } })).status, 'PUBLISHED');
  pass('validation/revision, năm tỉ lệ, publish ẩn danh, public projection và CSRF');
  await patch({ action: 'unpublish' });
  assert.equal((await req(publicApi)).status, 404); assert.equal((await req(pagePath)).status, 404);
  await patch({ action: 'publish' });
  await p.presentationProject.update({ where: { id: row.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
  assert.equal((await req(publicApi)).status, 404); assert.equal((await req(pagePath)).status, 404);
  await patch({ action: 'publish' }, 400);
  await patch({ action: 'publish', expiresAt: null });
  assert.equal((await req(publicApi)).status, 200);
  pass('unpublish/expiry thu hồi public link, republish cùng slug');
}
async function cleanup(f) {
  const users = await p.user.findMany({ where: { id: { in: [f.ownerId, f.otherId] } } }); assert.ok(users.every(u => u.email.startsWith('led-test-') && u.email.endsWith('@example.test')));
  const secret = process.env.AUTH_OTP_SECRET || process.env.AUTH_SECRET;
  const hashes = [f.ownerId, f.otherId].flatMap(id => ['led:create', 'led:update'].map(action => createHmac('sha256', secret).update(`public-rate:${action}:${id}`).digest('hex')));
  await p.publicRateLimit.deleteMany({ where: { keyHash: { in: hashes }, action: { in: ['led:create', 'led:update'] } } });
  await p.emailOtpChallenge.deleteMany({ where: { userId: { in: [f.ownerId, f.otherId] } } });
  await p.user.deleteMany({ where: { id: { in: [f.ownerId, f.otherId] } } });
  assert.deepEqual(await baseline(), f.before);
  await unlink(file); pass('dọn đúng fixture; giữ nguyên mọi ID dữ liệu có trước, gồm RSVP/lời chúc');
}
async function prepareSoak(f) {
  const owner = await p.user.findUniqueOrThrow({ where: { id: f.ownerId } });
  assert.equal(owner.email, f.email); assert.match(owner.email, /^led-test-.*@example\.test$/);
  const rows = [];
  for (const template of ledTemplates) {
    const response = await req('/api/presentations', 'POST', { title: `LED soak test ${template.key}`, templateKey: template.key, aspectRatio: '16:9', content: demoPresentation(template.key) }, f.token);
    assert.equal(response.status, 201);
    const row = (await response.json()).presentation;
    const published = await req(`/api/presentations/${row.id}`, 'PATCH', { action: 'publish', baseRevision: row.revision }, f.token);
    assert.equal(published.status, 200);
    rows.push({ template: template.key, path: '/trinh-chieu/led/' + (await published.json()).presentation.publicSlug });
  }
  await writeFile('.playwright-cli/led-soak-config.json', JSON.stringify(rows));
  pass('chuẩn bị ba LED public riêng cho soak test, không sửa project có trước');
}
try { if (process.argv[2] === '--prepare') await prepare(); else { const f = JSON.parse(await readFile(file, 'utf8')); if (process.argv[2] === '--api') await api(f); else if (process.argv[2] === '--prepare-soak') await prepareSoak(f); else if (process.argv[2] === '--cleanup') await cleanup(f); else throw new Error('Dùng --prepare/--api/--prepare-soak/--cleanup'); } } finally { await p.$disconnect(); }
