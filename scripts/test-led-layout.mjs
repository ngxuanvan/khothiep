import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
const fixture=JSON.parse(await readFile('.playwright-cli/led-fixture.json','utf8'));
assert.match(fixture.email,/^led-test-.*@example\.test$/);
const output=execFileSync('node_modules/.bin/playwright-cli',['--raw','-s=led','run-code',`async page=>{
 const errors=[];const onError=e=>errors.push(e.message);page.on('pageerror',onError);
 const must=(v,label)=>{if(!v)throw new Error(label);};
 await page.goto('http://127.0.0.1:3000/tao-man-hinh-led/dai-ngan-ha-diu');
 await page.setViewportSize({width:1920,height:1080});
 const player=page.getByLabel('Trình chiếu màn hình LED',{exact:true});
 const samples=[];
 for(const density of ['normal','maximum']){
  await page.getByLabel('Tên chú rể',{exact:true}).fill(density==='normal'?'Nguyễn Hoàng Minh':'Nguyễn Hoàng Minh '.repeat(7).slice(0,100));
  await page.getByLabel('Tên cô dâu',{exact:true}).fill(density==='normal'?'Trần Ngọc Ánh':'Trần Ngọc Ánh '.repeat(8).slice(0,100));
  await page.getByLabel('Nghi lễ',{exact:true}).fill(density==='normal'?'Lễ Thành Hôn':'Lễ Thành Hôn Và Tiệc Cưới '.repeat(5).slice(0,100));
  await page.getByLabel('Ngày cưới',{exact:true}).fill('2027-02-14');
  await page.getByRole('textbox',{name:'Ngày âm (không bắt buộc)',exact:true}).fill(density==='normal'?'Mùng 9 tháng Giêng năm Đinh Mùi':'Ngày âm lịch '.repeat(12).slice(0,120));
  await page.getByRole('textbox',{name:'Lời nhắn',exact:true}).fill(density==='normal'?'Trân trọng chào đón bạn đến chung vui':'Cảm ơn gia đình và bạn bè đã đến chung vui trong ngày trọng đại của hai chúng mình. '.repeat(6).slice(0,400));
  for(const group of ['Gia đình nhà trai','Gia đình nhà gái'])for(const name of ['Tên bố','Tên mẹ'])await page.getByRole('group',{name:group}).getByRole('textbox',{name,exact:true}).fill(density==='normal'?'Nguyễn Hoàng Thành':'Nguyễn Hoàng Thành '.repeat(8).slice(0,120));
  await page.getByRole('slider',{name:/Cỡ chữ:/}).fill(density==='normal'?'100':'140');
  for(const template of ['dai-ngan-ha-diu','lua-hy-viet','dem-sao-tinh-lang']){
   await page.getByRole('combobox',{name:'Mẫu phông nền',exact:true}).selectOption(template);
   for(const ratio of ['16:9','21:9','4:3','9:16','3:4']){
    await page.getByRole('combobox',{name:'Tỉ lệ màn hình',exact:true}).selectOption(ratio);
    await player.focus();await page.keyboard.press('f');await page.waitForFunction(()=>!!document.fullscreenElement);
    await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(150);
    const result=await player.evaluate((el,{template,ratio,density})=>{
     const stage=el.querySelector('[data-aspect-ratio]').getBoundingClientRect();
     const composition=el.querySelector('[data-led-composition]');
     const frame=el.querySelector('[data-led-safe-frame]').getBoundingClientRect();
     const violations=[];
     for(const n of composition.querySelectorAll('p,strong,span'))if(n.textContent.trim()){
      const range=document.createRange();range.selectNodeContents(n);
      for(const box of range.getClientRects())if(box.top<frame.top-2||box.bottom>frame.bottom+2||box.left<frame.left-2||box.right>frame.right+2)violations.push(n.textContent.slice(0,30));
     }
     const blocks=[...composition.children].filter(n=>n.textContent.trim()).map(n=>({name:n.className,rect:n.getBoundingClientRect()}));
     const overlaps=[];for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){const a=blocks[i],b=blocks[j];if(Math.min(a.rect.right,b.rect.right)-Math.max(a.rect.left,b.rect.left)>2&&Math.min(a.rect.bottom,b.rect.bottom)-Math.max(a.rect.top,b.rect.top)>2)overlaps.push([a.name,b.name]);}
     const name=composition.querySelector('[class*="names"] span');
     return {template,ratio,density,fitScale:Number(composition.dataset.fitScale),namePx:Number.parseFloat(getComputedStyle(name).fontSize)*Number(composition.dataset.fitScale),safeInsets:{top:(frame.top-stage.top)/stage.height,left:(frame.left-stage.left)/stage.width},violations,overlaps};
    },{template,ratio,density});
    must(result.violations.length===0,'Text outside safe area '+JSON.stringify(result));must(result.overlaps.length===0,'Text overlaps '+JSON.stringify(result));samples.push(result);
    if(density==='normal')await player.screenshot({path:'.playwright-cli/review-'+template+'-'+ratio.replace(':','-')+'.png'});
    await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.fullscreenElement);
   }
  }
 }
 await page.setViewportSize({width:390,height:844});
 must(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile editor overflow');
 const targets=await page.locator('main button,main input,main select').evaluateAll(nodes=>nodes.filter(n=>!n.disabled).map(n=>n.getBoundingClientRect().height));
 must(targets.every(h=>h>=44),'Mobile touch target below 44px');
 await page.screenshot({path:'.playwright-cli/review-editor-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'Lưu vào tài khoản',exact:true}).first().click();await page.waitForURL('**/*?project=*');
 page.removeListener('pageerror',onError);must(errors.length===0,JSON.stringify(errors));
 return {result:'PASS',samples,mobile:'390px: no overflow, enabled form controls >=44px',errors};
}`],{encoding:'utf8',timeout:180000});
const result=JSON.parse(output);
await writeFile('.playwright-cli/led-layout-results.json',JSON.stringify(result,null,2));
console.log(`PASS: ${result.samples.length} full-screen template/ratio/content-density cases; ${result.mobile}; ${result.errors.length} runtime errors.`);
