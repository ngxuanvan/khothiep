import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";

const db = new URL(process.env.DATABASE_URL || 'postgresql://invalid');
assert.ok(process.env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(db.hostname) && db.pathname === '/khothiep_dev');
const fixture = JSON.parse(await readFile('.playwright-cli/led-fixture.json', 'utf8'));
assert.match(fixture.email, /^led-test-.*@example\.test$/);
function cli(code) {
  try {
    const output = execFileSync('node_modules/.bin/playwright-cli', ['-s=led', 'run-code', code], { encoding: 'utf8', timeout: 180000 });
    const result = output.split('### Ran Playwright code')[0]; console.log(result); return result;
  } catch (error) { console.error(String(error.stdout || 'Browser test failed').split('### Ran Playwright code')[0]); process.exit(1); }
}
if (process.argv[2] === 'login') {
  cli(`async page => {
    await page.goto('http://127.0.0.1:3000/dang-nhap/email');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill(${JSON.stringify(fixture.email)});
    await page.getByRole('button', { name: 'Gửi mã xác minh', exact: true }).click();
    await page.getByRole('textbox', { name: 'Mã xác minh 6 số' }).waitFor();
    const mail = await (await fetch('http://127.0.0.1:8025/api/v1/message/latest')).json();
    if (!JSON.stringify(mail.To).includes(${JSON.stringify(fixture.email)})) throw new Error('Wrong test mailbox');
    const code = String(mail.Text).match(/\\b\\d{6}\\b/)[0];
    await page.getByRole('textbox', { name: 'Mã xác minh 6 số' }).fill(code);
    await page.getByRole('button', { name: 'Xác minh và tiếp tục' }).click();
    await page.waitForURL('**/dashboard');
    return 'PASS: đăng nhập OTP thật bằng tài khoản kiểm thử LED';
  }`);
} else if (process.argv[2] === 'flow') {
  const result = cli(`async page => {
    const errors = [];
    page.setDefaultTimeout(10000);
    // Only contexts in this isolated test browser, left by a failed prior run.
    for (const context of page.context().browser().contexts()) if (context !== page.context()) await context.close();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
    const must = (value, label) => { if (!value) throw new Error(label); };
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('http://127.0.0.1:3000/tao-man-hinh-led/dai-ngan-ha-diu');
    await page.getByLabel('Tên thiết kế', { exact: true }).fill('LED Browser độc lập');
    await page.getByLabel('Tên chú rể', { exact: true }).fill('Minh LED');
    await page.getByLabel('Tên cô dâu', { exact: true }).fill('Linh LED');
    await page.getByLabel('Ngày cưới', { exact: true }).fill('2027-02-14');
    await page.getByLabel('Ngày âm (không bắt buộc)', { exact: true }).fill('Mùng 9 tháng Giêng');
    await page.getByRole('textbox', { name: 'Lời nhắn', exact: true }).fill('Hân hoan chào đón bạn');
    const player = page.getByLabel('Trình chiếu màn hình LED', { exact: true });
    must((await player.innerText()).includes('Minh LED'), 'live preview');
    await page.getByRole('button', { name: 'Lưu vào tài khoản', exact: true }).first().click();
    await page.waitForURL('**/*?project=*');
    await page.getByRole('status').filter({ hasText: /Đã lưu thiết kế vào tài khoản.|Thiết kế đã được lưu./ }).waitFor();
    const projectId = new URL(page.url()).searchParams.get('project');
    for (const template of ['dai-ngan-ha-diu', 'lua-hy-viet', 'dem-sao-tinh-lang']) {
      await page.getByRole('combobox', { name: 'Mẫu phông nền', exact: true }).selectOption(template);
      for (const ratio of ['16:9', '21:9', '4:3', '9:16', '3:4']) {
        await page.getByRole('combobox', { name: 'Tỉ lệ màn hình', exact: true }).selectOption(ratio);
        await page.waitForFunction(ratio => { const s = document.querySelector('[data-aspect-ratio]'); if (!s || s.dataset.aspectRatio !== ratio) return false; const r = s.getBoundingClientRect(), [w,h] = ratio.split(':').map(Number); return r.width > 0 && Math.abs(r.width/r.height - w/h) < 0.02; }, ratio);
      }
      await page.getByRole('combobox', { name: 'Tỉ lệ màn hình', exact: true }).selectOption('16:9');
      if (template !== 'lua-hy-viet') await player.locator('canvas[data-running="true"]').waitFor();
      else must(await player.evaluate(el => el.getAnimations({ subtree: true }).some(a => a.playState === 'running')), 'silk not animated');
      await player.screenshot({ path: '.playwright-cli/' + template + '.png' });
    }
    await page.getByRole('combobox', { name: 'Mẫu phông nền', exact: true }).selectOption('dai-ngan-ha-diu');
    await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).first().click();
    await page.getByRole('status').filter({ hasText: 'Đã lưu thiết kế vào tài khoản.' }).waitFor();
    await page.getByRole('combobox', { name: 'Lấy thông tin từ thiệp', exact: true }).selectOption(${JSON.stringify(fixture.sourceId)});
    await page.getByRole('button', { name: 'Sao chép từ thiệp', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Đã sao chép thông tin.' }).waitFor();
    const originalGroom = await page.getByLabel('Tên chú rể', { exact: true }).inputValue();
    const updatedSourceName = 'Nguồn Browser ' + Date.now();
    const changedSource = await page.evaluate(async ({ id, name }) => {
      const response = await fetch('/api/projects/' + id); const { project } = await response.json();
      const result = await fetch('/api/projects/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ baseRevision: project.revision, content: { ...project.content, groom: name } }) }); return result.status;
    }, { id: ${JSON.stringify(fixture.sourceId)}, name: updatedSourceName });
    must(changedSource === 200, 'source change');
    must(await page.getByLabel('Tên chú rể', { exact: true }).inputValue() === originalGroom, 'snapshot live-bound');
    await page.getByRole('button', { name: 'Cập nhật từ thiệp', exact: true }).click();
    await page.waitForFunction(name => document.querySelector('input[name="groom"]').value === name && !document.querySelector('input[name="groom"]').disabled, updatedSourceName);
    await page.getByLabel('Tên chú rể', { exact: true }).fill('Minh LED');
    await page.getByLabel('Tên cô dâu', { exact: true }).fill('Linh LED');
    await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).first().click();
    await page.getByRole('status').filter({ hasText: 'Đã lưu thiết kế vào tài khoản.' }).waitFor();
    await page.reload();
    must(await page.getByLabel('Tên chú rể', { exact: true }).inputValue() === 'Minh LED', 'reload persistence');
    await page.getByRole('button', { name: 'Xuất bản LED', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Đã xuất bản màn hình LED.' }).waitFor();
    const publicPath = await page.getByRole('link', { name: 'Mở trình chiếu', exact: true }).getAttribute('href');
    const context = await page.context().browser().newContext({ viewport: { width: 1920, height: 1080 } });
    const guest = await context.newPage();
    guest.on('pageerror', e => errors.push(e.message)); guest.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
    await guest.goto('http://127.0.0.1:3000' + publicPath);
    const publicPlayer = guest.getByLabel('Trình chiếu màn hình LED', { exact: true });
    must((await publicPlayer.innerText()).includes('Minh LED'), 'anonymous names');
    must(await guest.getByRole('banner').count() === 0 && await guest.getByRole('contentinfo').count() === 0, 'public chrome');
    must(await guest.locator('audio').count() === 0, 'unexpected audio');
    await publicPlayer.locator('[data-led-controls][data-hidden="true"]').waitFor({ timeout: 7000 });
    await publicPlayer.locator('canvas[data-running="true"]').waitFor();
    await publicPlayer.focus(); await guest.keyboard.press('Space');
    await guest.waitForFunction(() => document.querySelector('canvas').dataset.running === 'false');
    const frames = await guest.locator('canvas').getAttribute('data-frames');
    await guest.waitForTimeout(160); must(await guest.locator('canvas').getAttribute('data-frames') === frames, 'pause still rendering');
    await guest.keyboard.press('Space'); await publicPlayer.locator('canvas[data-running="true"]').waitFor();
    await guest.keyboard.press('r'); must(await publicPlayer.getAttribute('data-restart') === '1', 'restart');
    await guest.keyboard.press('f'); await guest.waitForFunction(() => Boolean(document.fullscreenElement));
    await guest.keyboard.press('Escape'); await guest.waitForFunction(() => !document.fullscreenElement);
    await guest.mouse.click(5, 5); await guest.waitForFunction(() => document.querySelector('[data-hidden]').dataset.hidden === 'true');
    await guest.emulateMedia({ reducedMotion: 'reduce' });
    await guest.waitForFunction(() => document.querySelector('[data-reduced-motion]').dataset.reducedMotion === 'true');
    must(await guest.locator('canvas').count() === 0, 'reduced motion retains RAF canvas');
    await guest.emulateMedia({ reducedMotion: 'no-preference' });
    await publicPlayer.locator('canvas[data-running="true"]').waitFor();
    await guest.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await guest.waitForFunction(() => document.querySelector('canvas').dataset.running === 'false');
    await guest.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await publicPlayer.locator('canvas[data-running="true"]').waitFor();
    await guest.setViewportSize({ width: 390, height: 844 });
    must(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'public mobile overflow');
    await guest.screenshot({ path: '.playwright-cli/led-public-mobile.png' });
    await page.setViewportSize({ width: 390, height: 844 });
    must(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'editor mobile overflow');
    await page.screenshot({ path: '.playwright-cli/led-editor-mobile.png', fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: '.playwright-cli/led-editor-desktop.png' });
    await page.getByRole('button', { name: 'Tạm ẩn LED', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Đã tạm ẩn màn hình LED.' }).waitFor();
    must((await context.request.get('http://127.0.0.1:3000' + publicPath)).status() === 404, 'unpublish page');
    must((await context.request.get('http://127.0.0.1:3000/api/public/presentations/' + publicPath.split('/').pop())).status() === 404, 'unpublish API');
    await page.getByRole('button', { name: 'Xuất bản LED', exact: true }).click(); await page.getByRole('status').filter({ hasText: 'Đã xuất bản màn hình LED.' }).waitFor();
    must(await page.getByRole('link', { name: 'Mở trình chiếu', exact: true }).getAttribute('href') === publicPath, 'republish slug');
    await context.close();
    const fallbackContext = await page.context().browser().newContext();
    await fallbackContext.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    const fallback = await fallbackContext.newPage();
    await fallback.goto('http://127.0.0.1:3000' + publicPath);
    await fallback.waitForFunction(() => document.querySelector('[data-reduced-motion]')?.dataset.reducedMotion === 'false' && !document.querySelector('canvas'));
    must((await fallback.locator('body').innerText()).includes('Minh LED'), 'static fallback names');
    await fallbackContext.close();
    must(errors.length === 0, 'Browser errors: ' + JSON.stringify(errors));
    return { result: 'PASS: editor/save/import snapshot/15 template-ratio combinations/fullscreen/keyboard/incognito/reduced motion/visibility/fallback/revocation/mobile', projectId, publicPath, errors: errors.length };
  }`);
  Object.assign(fixture, JSON.parse(result.replace('### Result', '').trim()));
  await writeFile('.playwright-cli/led-fixture.json', JSON.stringify(fixture), { mode: 0o600 });
} else if (process.argv[2] === 'guard') {
  cli(`async page => {
    await page.goto('http://127.0.0.1:3000/tao-man-hinh-led/dai-ngan-ha-diu?project=' + ${JSON.stringify(fixture.projectId)});
    await page.getByRole('textbox', { name: 'Tên chú rể', exact: true }).fill('Minh chưa lưu');
    return 'Prepared unsaved edit';
  }`);
  execFileSync('node_modules/.bin/playwright-cli', ['-s=led', 'click', "getByRole('link', { name: '← Màn hình LED của tôi', exact: true })"], { encoding: 'utf8' });
  execFileSync('node_modules/.bin/playwright-cli', ['-s=led', 'dialog-dismiss'], { encoding: 'utf8' });
  cli(`async page => {
    if (!page.url().includes('tao-man-hinh-led') || await page.getByRole('textbox', { name: 'Tên chú rể', exact: true }).inputValue() !== 'Minh chưa lưu') throw new Error('Unsaved edit lost');
    await page.getByRole('textbox', { name: 'Tên chú rể', exact: true }).fill('Minh LED');
    await page.getByRole('button', { name: 'Lưu thay đổi', exact: true }).first().click();
    await page.getByRole('status').filter({ hasText: 'Đã lưu thiết kế vào tài khoản.' }).waitFor();
    return 'PASS: từ chối rời trang giữ nguyên nội dung chưa lưu';
  }`);
} else if (process.argv[2] === 'lifecycle') {
  cli(`async page => {
    // Count native RAF registrations by callback identity in this test browser.
    // The app exposes no debug globals in production.
    await page.addInitScript(() => {
      const request = window.requestAnimationFrame.bind(window), cancel = window.cancelAnimationFrame.bind(window);
      window.__ledRaf = new Set(); window.__ledRafMax = 0;
      window.requestAnimationFrame = callback => {
        const isLed = callback.name === 'tick';
        const id = request(time => { if (isLed) window.__ledRaf.delete(id); callback(time); });
        if (isLed) { window.__ledRaf.add(id); window.__ledRafMax = Math.max(window.__ledRafMax, window.__ledRaf.size); }
        return id;
      };
      window.cancelAnimationFrame = id => { window.__ledRaf.delete(id); cancel(id); };
    });
    await page.goto('http://127.0.0.1:3000/tao-man-hinh-led/dai-ngan-ha-diu');
    for (let cycle = 0; cycle < 5; cycle++) {
      await page.getByRole('combobox', { name: 'Mẫu phông nền', exact: true }).selectOption('dai-ngan-ha-diu');
      await page.waitForFunction(() => window.__ledRaf.size === 1);
      await page.getByRole('combobox', { name: 'Mẫu phông nền', exact: true }).selectOption('lua-hy-viet');
      await page.waitForFunction(() => window.__ledRaf.size === 0 && !document.querySelector('canvas'));
    }
    const maximum = await page.evaluate(() => window.__ledRafMax);
    if (maximum !== 1) throw new Error('More than one LED RAF pending');
    // Save the synthetic design so the beforeunload guard is not bypassed.
    await page.getByRole('button', { name: 'Lưu vào tài khoản', exact: true }).first().click();
    await page.waitForURL('**/*?project=*');
    return { result: 'PASS: five actual Canvas-to-CSS unmount cycles, zero leftover LED RAF, maximum one RAF per engine', maximum };
  }`);
} else if (process.argv[2] === 'performance') {
  const result = cli(`async page => {
    const samples = [];
    await page.setViewportSize({ width: 1920, height: 1080 });
    const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
    const processCdp = await page.context().browser().newBrowserCDPSession();
    const cpuTime = async () => (await processCdp.send('SystemInfo.getProcessInfo')).processInfo.reduce((sum, p) => sum + p.cpuTime, 0);
    const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
    for (const key of ['dai-ngan-ha-diu', 'lua-hy-viet', 'dem-sao-tinh-lang']) {
      await page.goto('http://127.0.0.1:3000/man-hinh-led/mau/' + key);
      await page.bringToFront();
      const player = page.getByLabel('Trình chiếu màn hình LED', { exact: true }); await player.focus();
      await page.keyboard.press('f'); await page.waitForFunction(() => Boolean(document.fullscreenElement));
      await page.waitForTimeout(2000);
      const before = await metrics();
      const cpuBefore = await cpuTime();
      const timing = await page.evaluate(async () => {
        const times = []; let previous = performance.now(), start = previous;
        await new Promise(resolve => { const frame = time => { times.push(time - previous); previous = time; if (time - start < 10000) requestAnimationFrame(frame); else resolve(); }; requestAnimationFrame(frame); });
        const clean = times.filter(t => t > 0).sort((a,b) => a-b);
        return { durationMs: previous - start, fps: times.length * 1000 / (previous - start), frameP95Ms: clean[Math.floor(clean.length * .95)] };
      });
      const after = await metrics();
      const cpuAfter = await cpuTime();
      const engine = await player.locator('canvas').count() ? await player.locator('canvas').evaluate(c => ({ width: c.width, height: c.height, drawMs: Number(c.dataset.drawMs) })) : { engine: 'CSS silk' };
      samples.push({ template: key, viewport: '1920x1080', seconds: 10, fps: Number(timing.fps.toFixed(1)), frameP95Ms: Number(timing.frameP95Ms.toFixed(2)), mainThreadBusyPercent: Number(((after.TaskDuration-before.TaskDuration)/(timing.durationMs/1000)*100).toFixed(1)), browserCpuCorePercent: Number(((cpuAfter-cpuBefore)/(timing.durationMs/1000)*100).toFixed(1)), jsHeapBeforeMB: Number((before.JSHeapUsedSize/1048576).toFixed(1)), jsHeapAfterMB: Number((after.JSHeapUsedSize/1048576).toFixed(1)), nodeDelta: after.Nodes-before.Nodes, listenerDelta: after.JSEventListeners-before.JSEventListeners, ...engine });
      await page.keyboard.press('Escape');
    }
    await cdp.detach(); await processCdp.detach(); return samples;
  }`);
  await writeFile('.playwright-cli/led-performance.json', JSON.stringify(JSON.parse(result.replace('### Result', '').trim()), null, 2));
} else throw new Error('Dùng login, flow, guard, lifecycle hoặc performance');
