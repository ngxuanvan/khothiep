import assert from'node:assert/strict';import{execFileSync}from'node:child_process';import{readFile}from'node:fs/promises';import sharp from'sharp';import{PrismaClient}from'@prisma/client';
import {assertLocalSlideshowTest} from './slideshow-test-guard.mjs';
assertLocalSlideshowTest();
const f=JSON.parse(await readFile('.playwright-cli/slide-fixture.json','utf8'));assert.match(f.email,/^slide-test-.*@example\.test$/);
const jpeg=await readFile('.playwright-cli/slide-files/photo-1.jpg');await sharp(jpeg).png().toFile('.playwright-cli/slide-files/photo.png');await sharp(jpeg).webp().toFile('.playwright-cli/slide-files/photo.webp');
const output=execFileSync('node_modules/.bin/playwright-cli',['--raw','-s=slide','run-code',`async page=>{
 const must=(v,label)=>{if(!v)throw Error(label);};await page.goto('http://127.0.0.1:3000/tao-slide-anh-cuoi/ky-uc-trang');await page.getByRole('button',{name:'Lưu và bắt đầu tải ảnh',exact:true}).click();await page.waitForURL('**/*?project=*');const id=new URL(page.url()).searchParams.get('project');
 const read=async()=>(await(await page.request.get('http://127.0.0.1:3000/api/slideshows/'+id)).json()).slideshow;
 await page.getByLabel('Thêm nhiều ảnh',{exact:true}).setInputFiles(['.playwright-cli/slide-files/photo-1.jpg','.playwright-cli/slide-files/photo.png','.playwright-cli/slide-files/photo.webp']);await page.getByRole('status').filter({hasText:'Đã tải 3 tệp.'}).waitFor();must((await read()).assets.every(a=>a.contentType==='image/webp'),'Images not normalized');
 const player=page.getByLabel('Trình chiếu slide ảnh cưới',{exact:true});let previous=null;const types=[];
 for(const extension of ['wav','mp3','ogg']){
  await page.getByLabel('Tải nhạc nền',{exact:true}).setInputFiles('.playwright-cli/slide-files/music.'+extension);
  await page.waitForFunction(async({id,previous})=>{const r=await fetch('/api/slideshows/'+id);return(await r.json()).slideshow.content.audio.mediaAssetId!==previous;},{id,previous});
  await page.getByRole('status').filter({hasText:'Đã tải 1 tệp.'}).waitFor();await page.waitForFunction(()=>document.querySelector('audio').paused);await player.hover();await player.getByRole('slider',{name:'Âm lượng',exact:true}).fill('0');await player.getByRole('button',{name:'Phát nhạc',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('audio').paused&&document.querySelector('audio').currentTime>.05&&!document.querySelector('audio').error);
  const row=await read();const asset=row.assets.find(a=>a.id===row.content.audio.mediaAssetId);types.push(asset.contentType);previous=asset.id;must(await page.locator('audio').count()===1,'Duplicated track');
 }
 return{id,types,images:(await read()).assets.filter(a=>a.kind!=='AUDIO').length};
}`],{encoding:'utf8',timeout:90000});
const result=JSON.parse(output);assert.deepEqual(result.types,['audio/wav','audio/mpeg','audio/ogg']);const p=new PrismaClient({log:[]});try{assert.equal(await p.slideshowAsset.count({where:{slideshowId:result.id,ownerId:f.ownerId,kind:'AUDIO'}}),1);assert.equal(result.images,3);}finally{await p.$disconnect();}
console.log('PASS: JPEG/PNG/WebP upload and normalization; WAV/MP3/Ogg actual Chromium playback and track replacement without autoplay or duplicate audio.');
