// Local, synthetic fixtures only. Run prepare-soak before this suite; no DB writes here.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {verifyLedPlayerOperations} from './test-led-player-operations.mjs';
const fixture=JSON.parse(await readFile('.playwright-cli/led-fixture.json','utf8'));
assert.match(fixture.email,/^led-test-.*@example\.test$/);
const config=JSON.parse(await readFile('.playwright-cli/led-soak-config.json','utf8'));
assert.equal(config.length,3);
const minutes=Number(process.env.LED_SOAK_MINUTES || 30);
assert.ok(Number.isFinite(minutes)&&minutes>=30,'A soak run must last at least 30 minutes.');
const cli=(session,code)=>{
 const output=execFileSync('node_modules/.bin/playwright-cli',['-s='+session,'run-code',code],{encoding:'utf8',timeout:60000});
 const match=output.match(/### Result\s*([\s\S]*?)\s*### Ran/);
 if(!match || /### Error/.test(output)) throw new Error(output.split('### Ran')[0]);
 return JSON.parse(match[1]);
};
const rows=[];
try {
 for(let i=0;i<config.length;i++){
  const entry=config[i], session='led-soak-'+i;
  assert.match(entry.path,/^\/trinh-chieu\/led\/led-[a-f0-9]{24}$/);
  execFileSync('node_modules/.bin/playwright-cli',['-s='+session,'open','http://127.0.0.1:3000'+entry.path],{stdio:'pipe'});
  const initial=cli(session,`async page=>{
   await page.setViewportSize({width:1920,height:1080});
   await page.bringToFront();
   await page.getByLabel('Trình chiếu màn hình LED',{exact:true}).focus();
   await page.keyboard.press('f'); await page.waitForFunction(()=>!!document.fullscreenElement);
   await page.waitForFunction(()=>document.querySelector('[data-reduced-motion]')?.dataset.reducedMotion==='false');
   await page.waitForTimeout(2000);
   await page.evaluate(()=>{
    window.__ledSoak={frames:0,last:0,start:performance.now(),hist:new Uint32Array(10001),errors:[],visibilityChanges:0};
    addEventListener('error',e=>window.__ledSoak.errors.push(e.message));
    addEventListener('unhandledrejection',()=>window.__ledSoak.errors.push('unhandledrejection'));
    document.addEventListener('visibilitychange',()=>window.__ledSoak.visibilityChanges++);
    const frame=time=>{const s=window.__ledSoak;if(s.last){s.hist[Math.min(10000,Math.max(0,Math.round((time-s.last)*10)))]++;s.frames++;}s.last=time;s.raf=requestAnimationFrame(frame);};
    window.__ledSoak.raf=requestAnimationFrame(frame);
   });
   return {timeOrigin:await page.evaluate(()=>performance.timeOrigin),visible:await page.evaluate(()=>!document.hidden)};
  }`);
  assert.equal(initial.visible,true);
  rows.push({...entry,session,initial,samples:[]});
 }
 const started=Date.now();
 console.log('Started 30-minute continuous 1080p run for all three templates at '+new Date(started).toISOString());
 do {
  for(const row of rows){
   const sample=cli(row.session,`async page=>{
    const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');
    const metrics=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
    await cdp.detach();
    const browserCdp=await page.context().browser().newBrowserCDPSession();
    const cpu=(await browserCdp.send('SystemInfo.getProcessInfo')).processInfo.reduce((sum,p)=>sum+p.cpuTime,0);await browserCdp.detach();
    const runtime=await page.evaluate(()=>{
     const s=window.__ledSoak;if(!s)throw new Error('Soak instrumentation lost: document reloaded');
     const count=s.hist.reduce((sum,n)=>sum+n,0);let cumulative=0,p95=0;for(let i=0;i<s.hist.length;i++){cumulative+=s.hist[i];if(cumulative>=count*.95){p95=i/10;break;}}
     const result={timeOrigin:performance.timeOrigin,elapsedMs:performance.now()-s.start,frames:s.frames,p95FrameMs:p95,visible:!document.hidden,visibilityChanges:s.visibilityChanges,errors:[...s.errors],engineFrames:Number(document.querySelector('canvas')?.dataset.frames||0),silkRunning:[...document.getAnimations()].filter(a=>a.playState==='running').length};
     s.hist.fill(0);return result;
    });return {...runtime,heapBytes:metrics.JSHeapUsedSize,nodes:metrics.Nodes,listeners:metrics.JSEventListeners,cpuSeconds:cpu,at:Date.now()};
   }`);
   assert.equal(sample.timeOrigin,row.initial.timeOrigin,'Document reloaded during continuous run');
   assert.equal(sample.visible,true,'Test tab became hidden');assert.deepEqual(sample.errors,[]);
   const previous=row.samples.at(-1);
   if(previous){
    const seconds=(sample.at-previous.at)/1000;
    sample.fps=(sample.frames-previous.frames)/seconds;
    sample.browserCpuCorePercent=(sample.cpuSeconds-previous.cpuSeconds)/seconds*100;
    if(row.template!=='lua-hy-viet')assert.ok(sample.engineFrames>previous.engineFrames,'Canvas stopped');
    else assert.ok(sample.silkRunning>0,'CSS animation stopped');
   }
   row.samples.push(sample);
  }
  await writeFile('.playwright-cli/led-soak-results.json',JSON.stringify({startedAt:new Date(started).toISOString(),elapsedSeconds:(Date.now()-started)/1000,complete:false,rows},null,2));
  console.log('Progress '+Math.floor((Date.now()-started)/1000)+'s: '+rows.map(r=>r.template+' '+(r.samples.at(-1).fps?.toFixed(1)||'warmup')+' FPS').join(' | '));
  if(Date.now()-started<minutes*60000)await new Promise(resolve=>setTimeout(resolve,30000));
 }while(Date.now()-started<minutes*60000);
 for(const row of rows){
  row.operations=cli(row.session,`async page=>await (${verifyLedPlayerOperations.toString()})(page,1800)`);
 }
 const finished=Date.now();
 await writeFile('.playwright-cli/led-soak-results.json',JSON.stringify({startedAt:new Date(started).toISOString(),finishedAt:new Date(finished).toISOString(),continuousSeconds:(finished-started)/1000,complete:true,rows},null,2));
 console.log('PASS: each template completed at least 30 continuous minutes; offline/resize/fullscreen/visibility/reduced motion passed.');
}finally{
 for(const row of rows)try{execFileSync('node_modules/.bin/playwright-cli',['-s='+row.session,'close'],{stdio:'pipe'});}catch{}
}
