import assert from'node:assert/strict';import test from'node:test';
import{createSlide,defaultSlideshow,slideshowDocumentSchema,slideshowFieldsSchema,slideshowMutationSchema,slideshowSlugPattern}from'../src/lib/slideshow-document.ts';
import{TimelineEngine,transitionStyles}from'../src/lib/slideshow-timeline.ts';
import{AudioController}from'../src/lib/slideshow-audio.ts';
import{PreloadQueue}from'../src/lib/slideshow-preload.ts';
import{slideshowMediaResponse}from'../src/lib/slideshow-media-response.ts';
test('slideshow draft is independent and validates media IDs, order, crop, duration and payload bounds',()=>{
 const content=defaultSlideshow();assert.equal(content.slides.length,0);assert.equal(slideshowFieldsSchema.safeParse({title:'Ngày chung đôi',templateKey:'ky-uc-trang',aspectRatio:'16:9',content}).success,true);
 const valid={...content,coverAssetId:'photo-1',slides:[createSlide('photo-1',0)]};assert.equal(slideshowDocumentSchema.safeParse(valid).success,true);
 for(const patch of [{durationMs:0},{durationMs:60001},{transition:'script'},{crop:{fit:'cover',x:101,y:50}},{caption:'<script>'},{sortOrder:5}])assert.equal(slideshowDocumentSchema.safeParse({...valid,slides:[{...valid.slides[0],...patch}]}).success,false);
 assert.equal(slideshowDocumentSchema.safeParse({...valid,slides:[valid.slides[0],{...valid.slides[0],sortOrder:1}]}).success,false);
 assert.equal(slideshowDocumentSchema.safeParse({...valid,coverAssetId:'foreign'}).success,false);
 assert.equal(slideshowMutationSchema.safeParse({action:'unpublish',baseRevision:0}).success,false);assert.equal(slideshowSlugPattern.test('slide-'+'a'.repeat(24)),true);
});
test('timeline uses elapsed monotonic time, holds on pause, supports seek/restart/loop/end',()=>{
 let now=0;const e=new TimelineEngine([createSlide('a',0),createSlide('b',1)],false,()=>now);e.play();now=4999;assert.equal(e.snapshot().index,0);now=5000;assert.equal(e.snapshot().index,1);
 e.pause();now=9000;assert.equal(e.snapshot().positionMs,5000);e.play();now=14000;assert.equal(e.snapshot().ended,true);
 e.restart();assert.equal(e.snapshot().positionMs,0);e.seek(1);assert.equal(e.snapshot().positionMs,5000);e.setLoop(true);e.play();now+=5001;assert.equal(e.snapshot().index,0);
});
test('transition endpoints and reduced motion are bounded transform/opacity only',()=>{
 for(const kind of ['fade','slide','zoom'])for(const progress of [-1,0,.5,1,2]){const styles=transitionStyles(kind,progress);for(const layer of Object.values(styles)){assert.ok(layer.opacity>=0&&layer.opacity<=1);assert.deepEqual(Object.keys(layer).sort(),['opacity','transform']);}}
 assert.deepEqual(transitionStyles('fade',0,true).incoming,{opacity:1,transform:'none'});
});
test('audio controller changes one element, clamps volume and releases its source',async()=>{
 const element={src:'',paused:true,currentTime:3,playCalls:0,pause(){this.paused=true;},play(){this.paused=false;this.playCalls++;return Promise.resolve();},removeAttribute(){this.src='';},load(){}};
 const a=new AudioController(element);a.configure('/private-track',2,true);assert.equal(element.playCalls,0);assert.equal(element.volume,1);await a.play();a.configure('/replacement',.4,false);assert.equal(element.paused,true);assert.equal(element.src,'/replacement');a.restart();assert.equal(element.currentTime,0);a.destroy();assert.equal(element.src,'');assert.equal(element.paused,true);
});
test('preload queue deduplicates requests, caps decoded resources and revokes them',async()=>{
 const original={fetch:globalThis.fetch,Image:globalThis.Image,create:URL.createObjectURL,revoke:URL.revokeObjectURL};let calls=0,created=0;const revoked=[];
 globalThis.fetch=async()=>{calls++;return new Response(new Blob(['image']));};globalThis.Image=class{src='';decode(){return Promise.resolve();}};URL.createObjectURL=()=>`blob:test-${++created}`;URL.revokeObjectURL=url=>revoked.push(url);
 try{const q=new PreloadQueue();assert.equal(await q.load('a'),await q.load('a'));await q.load('b');await q.load('c');await assert.rejects(q.load('d'));assert.equal(q.size,3);assert.equal(calls,3);q.retain(['b','c']);assert.equal(revoked.length,1);await q.load('d');q.destroy();assert.equal(q.size,0);assert.equal(revoked.length,4);await assert.rejects(q.load('x'));}
 finally{globalThis.fetch=original.fetch;globalThis.Image=original.Image;URL.createObjectURL=original.create;URL.revokeObjectURL=original.revoke;}
});
test('slideshow media range and cache policy handles full, suffix and invalid ranges',async()=>{
 const buffer=Buffer.from('abcdef');const response=slideshowMediaResponse(new Request('http://127.0.0.1'),buffer,'audio/wav');assert.match(response.headers.get('cache-control'),/no-store/);assert.equal(await response.text(),'abcdef');
 const suffix=slideshowMediaResponse(new Request('http://127.0.0.1',{headers:{Range:'bytes=-2'}}),buffer,'audio/wav');assert.equal(suffix.status,206);assert.equal(await suffix.text(),'ef');
 assert.equal(slideshowMediaResponse(new Request('http://127.0.0.1',{headers:{Range:'bytes=999-'}}),buffer,'audio/wav').status,416);
});
test('preload disposal aborts an in-flight request and never allocates a late object URL',async()=>{
 const original=globalThis.fetch;let signal;
 globalThis.fetch=(_url,options)=>new Promise((_resolve,reject)=>{signal=options.signal;signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')));});
 try{const q=new PreloadQueue();const pending=q.load('slow');q.destroy();assert.equal(signal.aborted,true);await assert.rejects(pending);assert.equal(q.size,0);}finally{globalThis.fetch=original;}
});
