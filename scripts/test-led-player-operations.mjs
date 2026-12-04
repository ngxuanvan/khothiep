import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';

export async function verifyLedPlayerOperations(page, minimumContinuousSeconds = 0) {
  const must = (value, label) => { if (!value) throw new Error(label); };
  const continuousElapsedSeconds = await page.evaluate(() => window.__ledSoak ? (performance.now() - window.__ledSoak.start) / 1000 : 0);
  must(continuousElapsedSeconds >= minimumContinuousSeconds, 'Continuous run shorter than required');
  const player = page.getByLabel('Trình chiếu màn hình LED', {exact:true});
  await player.locator('[data-led-controls][data-hidden="true"]').waitFor({timeout:7000});
  const composition = await page.locator('[data-led-composition]').innerText();
  const background = () => page.evaluate(() => ({
    frames: Number(document.querySelector('canvas')?.dataset.frames || 0),
    silkTime: Number(document.getAnimations().find(a => a.animationName?.includes('silkFold'))?.currentTime || 0),
    canvas: Boolean(document.querySelector('canvas')),
  }));
  const before = await background();
  await page.context().setOffline(true);
  await page.waitForTimeout(5000);
  const after = await background();
  must(before.canvas ? after.frames > before.frames + 100 : after.silkTime > before.silkTime + 1000, 'Actual background stopped offline');
  must(await page.locator('[data-led-composition]').innerText() === composition, 'Offline content changed');
  await page.context().setOffline(false);
  if (await page.evaluate(() => Boolean(document.fullscreenElement))) { await player.focus(); await page.keyboard.press('Escape'); }
  await page.waitForFunction(() => !document.fullscreenElement);
  for (let cycle = 0; cycle < 20; cycle++) {
    await page.setViewportSize(cycle % 2 ? {width:1920,height:1080} : {width:1280,height:720});
    await page.waitForFunction(() => {
      const inner = document.querySelector('[data-aspect-ratio]'), outer = document.querySelector('[aria-label="Trình chiếu màn hình LED"]');
      const box = inner.getBoundingClientRect(), frame = outer.getBoundingClientRect(), [w,h] = inner.dataset.aspectRatio.split(':').map(Number);
      return box.width > 0 && box.width <= frame.width + 1 && box.height <= frame.height + 1 && Math.abs(box.width / box.height - w / h) < .01;
    });
  }
  await player.focus(); await page.keyboard.press('f'); await page.waitForFunction(() => Boolean(document.fullscreenElement));
  await page.keyboard.press(' ');
  await page.waitForFunction(() => document.querySelector('canvas') ? document.querySelector('canvas').dataset.running === 'false' : document.getAnimations().every(a => a.playState !== 'running'));
  const paused = await background(); await page.waitForTimeout(500); const still = await background();
  must(paused.canvas ? still.frames === paused.frames : still.silkTime === paused.silkTime, 'Pause did not freeze actual background');
  await page.keyboard.press(' ');
  await page.waitForFunction(() => document.querySelector('canvas') ? document.querySelector('canvas').dataset.running === 'true' : document.getAnimations().some(a => a.playState === 'running'));
  await page.evaluate(() => { Object.defineProperty(document,'hidden',{configurable:true,value:true}); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForFunction(() => document.querySelector('canvas') ? document.querySelector('canvas').dataset.running === 'false' : document.getAnimations().every(a => a.playState !== 'running'));
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForFunction(() => document.querySelector('canvas') ? document.querySelector('canvas').dataset.running === 'true' : document.getAnimations().some(a => a.playState === 'running'));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(() => !document.querySelector('canvas') && !document.getAnimations().some(a => a.playState === 'running'));
  must(await page.locator('[data-led-composition]').innerText() === composition, 'Reduced motion removed content');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(() => document.querySelector('canvas')?.dataset.running === 'true' || document.getAnimations().some(a => a.playState === 'running'));
  await page.evaluate(() => { if(window.__ledSoak) cancelAnimationFrame(window.__ledSoak.raf); });
  return {continuousElapsedSeconds,offline:'PASS (actual Canvas frames / CSS currentTime, 5s)',resize:'PASS (20 cycles, bounds and ratio)',fullscreen:'PASS',pauseResume:'PASS (actual background freeze)',visibility:'PASS (simulated hidden event, Canvas/CSS pause)',reducedMotion:'PASS',initialControlsAutoHide:'PASS'};
}

if(process.argv[2] === '--run-local') {
  const fixture = JSON.parse(await readFile('.playwright-cli/led-fixture.json','utf8'));
  assert.match(fixture.email,/^led-test-.*@example\.test$/);
  const config = JSON.parse(await readFile('.playwright-cli/led-soak-config.json','utf8'));
  const results = [];
  for(let i=0;i<config.length;i++) {
    const entry = config[i], session = 'led-ops-'+i;
    assert.match(entry.path,/^\/trinh-chieu\/led\/led-[a-f0-9]{24}$/);
    try {
      execFileSync('node_modules/.bin/playwright-cli',['-s='+session,'open','http://127.0.0.1:3000'+entry.path],{stdio:'pipe'});
      const result = JSON.parse(execFileSync('node_modules/.bin/playwright-cli',['--raw','-s='+session,'run-code',`async page=>{await page.setViewportSize({width:1920,height:1080});return await (${verifyLedPlayerOperations.toString()})(page);}`],{encoding:'utf8',timeout:60000}));
      results.push({template:entry.template,...result});
    } finally { execFileSync('node_modules/.bin/playwright-cli',['-s='+session,'close'],{stdio:'pipe'}); }
  }
  await writeFile('.playwright-cli/led-player-operations.json',JSON.stringify(results,null,2));
  console.log('PASS: actual background offline/pause/visibility, resize/fullscreen/reduced motion and initial controls for all three templates.');
}
