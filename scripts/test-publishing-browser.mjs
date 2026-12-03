import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";

const fixture = JSON.parse(await readFile(".playwright-cli/sprint6-fixture.json", "utf8"));
const db = new URL(process.env.DATABASE_URL || "postgresql://invalid");
assert.ok(process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1"].includes(db.hostname) && db.pathname === "/khothiep_dev", "Chỉ kiểm thử với database local khothiep_dev.");
assert.match(fixture.email, /^sprint6-.*@example\.test$/);
const mode = process.argv[2] || "login";
const cli = (code) => {
  try {
    const output = execFileSync("node_modules/.bin/playwright-cli", ["-s=sprint6", "run-code", code], { encoding: "utf8", timeout: 180000 });
    process.stdout.write(output.split("### Ran Playwright code")[0]);
    return output.split("### Ran Playwright code")[0];
  } catch (error) {
    console.error(String(error.stdout || "Browser test failed").split("### Ran Playwright code")[0]);
    process.exit(1);
  }
};

if (mode === "login") {
  cli(`async page => {
    await page.goto('http://127.0.0.1:3000/dang-nhap/email');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(${JSON.stringify(fixture.email)});
    await page.getByRole('button', { name: 'Gửi mã xác minh', exact: true }).click();
    await page.getByRole('textbox', { name: 'Mã xác minh 6 số' }).waitFor();
    const latest = await (await fetch('http://127.0.0.1:8025/api/v1/message/latest')).json();
    if (!JSON.stringify(latest.To).includes(${JSON.stringify(fixture.email)})) throw new Error('Wrong test email');
    const code = String(latest.Text).match(/\\b\\d{6}\\b/)[0];
    await page.getByRole('textbox', { name: 'Mã xác minh 6 số' }).fill(code);
    await page.getByRole('button', { name: 'Xác minh và tiếp tục' }).click();
    await page.waitForURL('**/dashboard');
    await page.getByRole('heading', { name: 'Quản lý thiệp cưới' }).waitFor();
    return 'PASS: đăng nhập OTP thật, database session và dashboard';
  }`);
} else if (mode === "create") {
  const result = cli(`async page => {
    const groom = 'Minh Kiểm Thử ' + Date.now();
    await page.goto('http://127.0.0.1:3000/tao-thiep/hoa-hong-ngot-ngao');
    await page.getByRole('textbox', { name: /Tên chú rể/ }).fill(groom);
    await page.getByRole('textbox', { name: /Tên cô dâu/ }).fill('Ánh Kiểm Thử');
    await page.getByRole('button', { name: 'Lưu bản nháp', exact: true }).click();
    await page.getByRole('button', { name: 'Kiểm tra', exact: true }).click();
    await page.getByText('Bản nháp đã đủ thông tin chính', { exact: true }).waitFor();
    await page.goto('http://127.0.0.1:3000/dashboard');
    await page.getByRole('button', { name: /^Đồng bộ/ }).click();
    await page.getByRole('status').filter({ hasText: 'Đã đồng bộ.' }).waitFor();
    const article = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Thiệp ' + groom + ' & Ánh Kiểm Thử', exact: true }) });
    await article.getByRole('link', { name: 'Mở trình chỉnh sửa' }).click();
    await page.getByRole('button', { name: 'Album', exact: true }).click();
    await page.getByLabel('+ Tải ảnh cưới', { exact: true }).setInputFiles('.playwright-cli/sprint6-cover.png');
    await page.getByRole('status').filter({ hasText: 'Ảnh đã được tối ưu' }).waitFor();
    await page.locator('input[accept="audio/mpeg,audio/wav,audio/ogg"]').setInputFiles('.playwright-cli/sprint6-audio.wav');
    await page.getByRole('status').filter({ hasText: 'Nhạc nền đã được tải lên' }).waitFor();
    return { result: 'PASS: tạo nháp trong editor, hoàn thiện, đồng bộ, upload ảnh/nhạc bằng UI', projectId: new URL(page.url()).searchParams.get('project') };
  }`);
  const prisma = new PrismaClient({ log: [] });
  try {
    const id = JSON.parse(result.replace('### Result', '').trim()).projectId;
    const project = await prisma.weddingProject.findFirstOrThrow({ where: { id, ownerId: fixture.ownerId, clientDraftId: { not: null }, mediaAssets: { some: { kind: 'AUDIO' } } } });
    fixture.projectId = project.id;
    await writeFile('.playwright-cli/sprint6-fixture.json', JSON.stringify(fixture), { mode: 0o600 });
  } finally { await prisma.$disconnect(); }
} else if (mode === "flow") {
  cli(`async page => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
    const must = (value, label) => { if (!value) throw new Error(label); };
    await page.setViewportSize({ width: 1440, height: 1000 });
    const projectId = ${JSON.stringify(fixture.projectId)};
    await page.goto('http://127.0.0.1:3000/dashboard/' + projectId);
    await page.getByRole('button', { name: 'Xuất bản thiệp', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Thiệp đã được xuất bản.' }).waitFor();
    const path = await page.getByRole('link', { name: 'Mở thiệp công khai' }).getAttribute('href');
    const context = await page.context().browser().newContext({ viewport: { width: 1440, height: 1000 } });
    const guest = await context.newPage();
    guest.on('pageerror', e => errors.push(e.message));
    guest.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
    await guest.goto('http://127.0.0.1:3000' + path);
    await guest.getByRole('heading', { level: 1 }).filter({ hasText: 'Minh Kiểm Thử' }).waitFor();
    must((await guest.locator('body').innerText()).includes('Ánh Kiểm Thử'), 'bride missing');
    must((await guest.locator('body').innerText()).includes('14/02/2027'), 'date missing');
    must((await guest.locator('body').innerText()).includes('Quận Ba Đình, Hà Nội'), 'venue missing');
    const loadedImage = await guest.locator('img').first().evaluate(async img => { if (!img.complete) await new Promise(resolve => img.addEventListener('load', resolve, { once: true })); return img.naturalWidth; });
    must(loadedImage > 0, 'image not decoded');
    const audioUrl = await guest.locator('audio').getAttribute('src');
    must(!(await guest.locator('audio').getAttribute('autoplay')), 'audio autoplay');
    must((await context.request.get('http://127.0.0.1:3000' + audioUrl)).status() === 200, 'audio inaccessible');
    await guest.getByRole('textbox', { name: 'Tên khách mời', exact: true }).fill('Khách browser Ánh');
    await guest.getByRole('spinbutton', { name: 'Số người tham dự' }).fill('3');
    await guest.getByRole('button', { name: 'Gửi xác nhận', exact: true }).click();
    await guest.getByRole('status').filter({ hasText: 'Cảm ơn bạn đã gửi xác nhận' }).waitFor();
    await guest.getByRole('textbox', { name: 'Tên của bạn', exact: true }).fill('Bạn browser Đỗ');
    await guest.getByRole('textbox', { name: 'Lời chúc', exact: true }).fill('BROWSER_WISH_Chúc hai bạn trăm năm hạnh phúc');
    await guest.getByRole('button', { name: 'Gửi lời chúc', exact: true }).click();
    await guest.getByRole('status').filter({ hasText: 'Nội dung sẽ hiển thị sau' }).waitFor();
    await guest.reload();
    must(!(await guest.locator('body').innerText()).includes('BROWSER_WISH_'), 'pending wish leaked');
    await page.reload();
    await page.getByText('Khách browser Ánh', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Duyệt', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Đã cập nhật phản hồi' }).waitFor();
    await guest.reload();
    await guest.getByText('“BROWSER_WISH_Chúc hai bạn trăm năm hạnh phúc”', { exact: true }).waitFor();
    await page.getByRole('checkbox', { name: 'Hiển thị sổ lời chúc và nhận lời chúc mới' }).uncheck();
    await page.getByRole('status').filter({ hasText: 'Đã lưu thiết lập.' }).waitFor();
    await guest.reload();
    must(!(await guest.locator('body').innerText()).includes('BROWSER_WISH_'), 'disabled wish leaked');
    must(await guest.getByRole('button', { name: 'Gửi lời chúc', exact: true }).count() === 0, 'disabled wish form');
    const blocked = await context.request.post('http://127.0.0.1:3000/api/public/invitations/' + path.split('/').pop() + '/wishes', { headers: { Origin: 'http://127.0.0.1:3000' }, data: { clientToken: crypto.randomUUID(), guestName: 'test', message: 'blocked' } });
    must(blocked.status() === 404, 'disabled wish API');
    await page.getByRole('checkbox', { name: 'Hiển thị sổ lời chúc và nhận lời chúc mới' }).check();
    await page.getByRole('status').filter({ hasText: 'Đã lưu thiết lập.' }).waitFor();
    await guest.reload();
    await guest.getByText('“BROWSER_WISH_Chúc hai bạn trăm năm hạnh phúc”', { exact: true }).waitFor();
    await guest.setViewportSize({ width: 390, height: 844 });
    must(await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'public mobile overflow');
    for (const image of await guest.locator('img').all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate(async img => { await img.decode(); if (!img.naturalWidth) throw new Error('Album image did not decode'); });
    }
    await guest.evaluate(() => window.scrollTo(0, 0));
    await guest.screenshot({ path: '.playwright-cli/sprint6-public-mobile.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    must(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'dashboard mobile overflow');
    await page.screenshot({ path: '.playwright-cli/sprint6-dashboard-mobile.png', fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: '.playwright-cli/sprint6-dashboard-desktop.png' });
    const imageUrl = await guest.locator('img').first().getAttribute('src');
    // Expected 404 responses are checked through APIRequestContext to keep
    // intentional negative cases out of browser console-error assertions.
    const actualErrors = [...errors];
    await page.getByRole('button', { name: 'Tạm ẩn thiệp', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Thiệp đã được tạm ẩn.' }).waitFor();
    must((await context.request.get('http://127.0.0.1:3000' + path)).status() === 404, 'unpublish page');
    must((await context.request.get('http://127.0.0.1:3000' + imageUrl)).status() === 404, 'unpublish image');
    must((await context.request.get('http://127.0.0.1:3000' + audioUrl)).status() === 404, 'unpublish audio');
    await page.getByRole('button', { name: 'Xuất bản thiệp', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Thiệp đã được xuất bản.' }).waitFor();
    must(await page.getByRole('link', { name: 'Mở thiệp công khai' }).getAttribute('href') === path, 'republish changed link');
    await guest.goto('http://127.0.0.1:3000' + path);
    await guest.getByRole('heading', { level: 1 }).waitFor();
    await context.close();
    const unexpected = actualErrors;
    must(unexpected.length === 0, 'console errors: ' + JSON.stringify(unexpected));
    return { result: 'PASS: publish, incognito, media, RSVP, moderation, wish toggle, unpublish/republish, desktop/mobile 390px', unexpectedConsoleErrors: unexpected.length };
  }`);
} else throw new Error("Dùng login hoặc flow");
