// Production renderer benchmark, synthetic delivery only in the test browser.
// Never enables the application's local storage provider in production.
import assert from'node:assert/strict';import{Worker}from'node:worker_threads';import{execFileSync}from'node:child_process';import{readFile,writeFile}from'node:fs/promises';import path from'node:path';
const fixture=JSON.parse(await readFile('.playwright-cli/slide-fixture.json','utf8'));assert.match(fixture.email,/^slide-test-.*@example\.test$/);
const config=JSON.parse(await readFile('.playwright-cli/slide-soak-config.json','utf8'));assert.equal(config.records.length,3);
const root=path.resolve('.data/media',fixture.ownerId)+path.sep;
for(const asset of Object.values(config.media))assert.ok(path.resolve(asset.path).startsWith(root));
const minutes=Number(process.env.SLIDESHOW_SOAK_MINUTES||30);assert.ok(Number.isFinite(minutes)&&minutes>=30);
// The CLI uses synchronous child processes. Serve fixtures on a worker so those
// calls cannot block the HTTP server that their intercepted requests await.
const server=new Worker(new URL('data:text/javascript,'+encodeURIComponent(`
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {workerData,parentPort} from 'node:worker_threads';
const server=createServer(async(request,response)=>{const asset=workerData[request.url?.slice(1)];if(!asset){response.writeHead(404).end();return;}try{response.writeHead(200,{'Content-Type':asset.contentType,'Cache-Control':'no-store'});response.end(await readFile(asset.path));}catch{response.writeHead(404).end();}});
server.once('error',error=>{throw error;});server.listen(8031,'127.0.0.1',()=>parentPort.postMessage('ready'));
`)),{workerData:config.media});
await new Promise((resolve,reject)=>{server.once('message',resolve);server.once('error',reject);});
const cli=(session,code)=>{
 try{return JSON.parse(execFileSync('node_modules/.bin/playwright-cli',['--raw','-s='+session,'run-code',code],{encoding:'utf8',timeout:45000}));}
 catch(error){
  // Some CLI processes retain a handle after printing the completed JSON result.
  // Accept only a complete result; never substitute a sample or retry an action.
  if(error.code==='ETIMEDOUT'&&error.stdout?.trim().startsWith('{')){
   const result=JSON.parse(error.stdout.trim());console.log('CLI exit timeout after completed measurement: '+session);return result;
  }
  throw error;
 }
};
const rows=[];
try{
 for(let i=0;i<config.records.length;i++){
  const entry=config.records[i],session='slide-soak-'+i;assert.match(entry.path,/^\/trinh-chieu\/slide\/slide-[a-f0-9]{24}$/);
  execFileSync('node_modules/.bin/playwright-cli',['-s='+session,'open','http://127.0.0.1:3000/slide-anh-cuoi'],{stdio:'pipe'});
  const row={...entry,session,samples:[]};rows.push(row);
  const initial=cli(session,`async page=>{
   await page.setViewportSize({width:1920,height:1080});
   const allowed=new Set(${JSON.stringify(Object.keys(config.media))});
   await page.route('**/api/public/slideshows/'+${JSON.stringify(entry.slug)}+'/media/*',async route=>{const id=new URL(route.request().url()).pathname.split('/').pop();if(!allowed.has(id)){await route.continue();return;}const response=await fetch('http://127.0.0.1:8031/'+id);if(!response.ok)throw Error('Fixture delivery failed');await route.fulfill({status:200,contentType:response.headers.get('content-type'),headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'},body:Buffer.from(await response.arrayBuffer())});});
   await page.goto('http://127.0.0.1:3000'+${JSON.stringify(entry.path)});await page.bringToFront();
   const player=page.getByLabel('Trình chiếu slide ảnh cưới',{exact:true});await player.locator('img[src^="blob:"]').first().waitFor();
   if(!await page.locator('audio').evaluate(a=>a.paused&&a.currentTime===0))throw Error('Unexpected audio autoplay');
   await player.hover();await player.getByRole('slider',{name:'Âm lượng',exact:true}).fill('0');await player.getByRole('button',{name:'Phát nhạc',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('audio').paused&&document.querySelector('audio').volume===0);
   await player.focus();await page.keyboard.press('f');await page.waitForFunction(()=>!!document.fullscreenElement);await page.waitForTimeout(2000);
   await page.evaluate(()=>{
    const scene=document.querySelector('[data-slideshow-scene]'),root=document.querySelector('[data-slide-player]');
    const s=window.__slideSoak={start:performance.now(),frames:0,last:0,hist:new Uint32Array(10001),errors:[],audioErrors:0,visited:new Set(),advances:0,maxScenes:0,maxPreloaded:0};
    const sample=()=>{s.visited.add(Number(scene.dataset.index));s.advances++;s.maxScenes=Math.max(s.maxScenes,root.querySelectorAll('[data-slide-layer]').length);s.maxPreloaded=Math.max(s.maxPreloaded,Number(root.dataset.preloaded||0));};sample();
    s.observer=new MutationObserver(sample);s.observer.observe(scene,{attributes:true,attributeFilter:['data-index'],childList:true,subtree:false});
    addEventListener('error',e=>s.errors.push(e.message));addEventListener('unhandledrejection',()=>s.errors.push('unhandledrejection'));document.querySelector('audio').addEventListener('error',()=>s.audioErrors++);
    const frame=time=>{if(s.last){s.hist[Math.min(10000,Math.round((time-s.last)*10))]++;s.frames++;}s.last=time;s.raf=requestAnimationFrame(frame);};s.raf=requestAnimationFrame(frame);
   });return{timeOrigin:await page.evaluate(()=>performance.timeOrigin)};
  }`);
  row.initial=initial;
 }
 const started=Date.now();console.log('Started production-local 30-minute slideshow run '+new Date(started).toISOString());
 do{
  for(const row of rows){
   const sample=cli(row.session,`async page=>{
    const cdp=await page.context().newCDPSession(page);await cdp.send('Performance.enable');const m=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));await cdp.detach();
    const browser=await page.context().browser().newBrowserCDPSession();const info=(await browser.send('SystemInfo.getProcessInfo')).processInfo;await browser.detach();
    const data=await page.evaluate(()=>{const s=window.__slideSoak;if(!s)throw Error('Document reloaded');const count=s.hist.reduce((a,b)=>a+b,0);let n=0,p95=0;for(let i=0;i<s.hist.length;i++){n+=s.hist[i];if(n>=count*.95){p95=i/10;break;}}const result={timeOrigin:performance.timeOrigin,elapsedMs:performance.now()-s.start,visible:!document.hidden,frames:s.frames,p95FrameMs:p95,errors:[...s.errors],audioErrors:s.audioErrors,visited:s.visited.size,advances:s.advances,maxScenes:s.maxScenes,maxPreloaded:s.maxPreloaded,currentIndex:Number(document.querySelector('[data-slideshow-scene]').dataset.index),audioPaused:document.querySelector('audio').paused};s.hist.fill(0);return result;});
    return{...data,heapBytes:m.JSHeapUsedSize,nodes:m.Nodes,listeners:m.JSEventListeners,cpuSeconds:info.reduce((n,p)=>n+p.cpuTime,0),processIds:info.map(p=>p.id),at:Date.now()};
   }`);
   assert.equal(sample.timeOrigin,row.initial.timeOrigin);assert.equal(sample.visible,true);assert.deepEqual(sample.errors,[]);assert.equal(sample.audioErrors,0);assert.ok(sample.maxScenes<=2);assert.ok(sample.maxPreloaded<=3);
   const prior=row.samples.at(-1);if(prior){const seconds=(sample.at-prior.at)/1000;sample.fps=(sample.frames-prior.frames)/seconds;sample.browserCpuCorePercent=(sample.cpuSeconds-prior.cpuSeconds)/seconds*100;assert.ok(sample.advances>prior.advances,'Timeline stopped');}
   assert.ok(sample.processIds.every(id=>Number.isSafeInteger(id)&&id>0));
   try{const rss=execFileSync('ps',['-o','rss=','-p',sample.processIds.join(',')],{encoding:'utf8'});sample.aggregateRssMiB=rss.trim().split(/\s+/).reduce((n,s)=>n+Number(s),0)/1024;}catch{/* A short-lived utility process may exit between measurements. */}
   row.samples.push(sample);
  }
  await writeFile('.playwright-cli/slide-soak-results.json',JSON.stringify({complete:false,startedAt:new Date(started).toISOString(),elapsedSeconds:(Date.now()-started)/1000,fixtureDelivery:true,rows},null,2));
  console.log('Progress '+Math.floor((Date.now()-started)/1000)+'s '+rows.map(r=>r.template+' '+(r.samples.at(-1).fps?.toFixed(1)||'warmup')+' FPS / '+r.samples.at(-1).visited+' photos').join(' | '));
  if(Date.now()-started<minutes*60000)await new Promise(resolve=>setTimeout(resolve,30000));
 }while(Date.now()-started<minutes*60000);
 for(const row of rows){row.final=cli(row.session,`async page=>{const elapsed=await page.evaluate(()=>(performance.now()-window.__slideSoak.start)/1000);if(elapsed<1800)throw Error('Run too short');const player=page.getByLabel('Trình chiếu slide ảnh cưới',{exact:true});await player.focus();await page.keyboard.press(' ');await page.waitForFunction(()=>document.querySelector('audio').paused);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const before=await player.getAttribute('data-position-ms');await page.waitForTimeout(300);if(await player.getAttribute('data-position-ms')!==before)throw Error('Pause advanced');await page.keyboard.press(' ');await page.waitForFunction(()=>!document.querySelector('audio').paused);await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.fullscreenElement);await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.querySelector('[data-slideshow-scene]').dataset.reducedMotion==='true');await page.evaluate(()=>{cancelAnimationFrame(window.__slideSoak.raf);window.__slideSoak.observer.disconnect();});return{continuousSeconds:elapsed,visited:await page.evaluate(()=>window.__slideSoak.visited.size),pauseResumeAudio:true,fullscreen:true,reducedMotion:true};}`);assert.equal(row.final.visited,40);}
 const result={complete:true,startedAt:new Date(started).toISOString(),finishedAt:new Date().toISOString(),fixtureDelivery:true,rows};await writeFile('.playwright-cli/slide-soak-results.json',JSON.stringify(result,null,2));console.log('PASS: three production players each >30 minutes, all 40 photos visited, bounded scenes/preloads and actual WAV playback.');
}finally{for(const row of rows)try{execFileSync('node_modules/.bin/playwright-cli',['-s='+row.session,'close'],{stdio:'pipe'});}catch{}await server.terminate();}
