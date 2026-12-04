import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {PrismaClient} from '@prisma/client';
const db=new URL(process.env.DATABASE_URL||'postgresql://invalid');
assert.ok(process.env.NODE_ENV!=='production'&&['127.0.0.1','localhost'].includes(db.hostname)&&db.pathname==='/khothiep_dev');
const fixture=JSON.parse(await readFile('.playwright-cli/led-fixture.json','utf8'));
assert.match(fixture.email,/^led-test-.*@example\.test$/);
const output=execFileSync('node_modules/.bin/playwright-cli',['--raw','-s=led','run-code',`async page=>{
 const must=(v,label)=>{if(!v)throw new Error(label);};
 const base='http://127.0.0.1:3000';
 const original=(await (await page.request.get(base+'/api/presentations/'+${JSON.stringify(fixture.projectId)})).json()).presentation;
 const created=await page.request.post(base+'/api/presentations',{headers:{Origin:base},data:{title:'Kiểm thử tự lưu',templateKey:'dai-ngan-ha-diu',aspectRatio:'16:9',content:original.content}});
 must(created.status()===201,'Create test design');
 const row=(await created.json()).presentation,id=row.id,path=base+'/api/presentations/'+id;
 const editor=base+'/tao-man-hinh-led/dai-ngan-ha-diu?project='+id;
 const key='khothiep:led-recovery:v1:'+${JSON.stringify(fixture.ownerId)}+':'+id;
 const server=async()=>{const res=await page.request.get(path);must(res.status()===200,'Owner read');return (await res.json()).presentation;};
 const saved=async()=>page.getByRole('status').filter({hasText:'Đã lưu thiết kế vào tài khoản.'}).waitFor({timeout:15000});
 await page.goto(editor);await page.getByLabel('Tên chú rể',{exact:true}).waitFor();
 let patches=[];
 const count=async route=>{if(route.request().method()==='PATCH'){const body=route.request().postDataJSON();if(body.action==='save')patches.push(body);}await route.continue();};
 await page.route(path,count);
 for(const value of ['Nguyễn','Nguyễn Hoàng','Nguyễn Hoàng Minh']){await page.getByLabel('Tên chú rể',{exact:true}).fill(value);await page.waitForTimeout(200);}
 await page.waitForTimeout(1000);must(patches.length===0,'Debounce sent too early');
 await saved();must(patches.length===1,'Rapid typing not coalesced');must((await server()).content.groom==='Nguyễn Hoàng Minh','Autosave DB content');
 await page.unroute(path,count);
 patches=[];let first=true,started;const inFlight=new Promise(resolve=>started=resolve);
 const slow=async route=>{if(route.request().method()!=='PATCH'){await route.continue();return;}const body=route.request().postDataJSON();patches.push(body);if(first){first=false;const response=await route.fetch();started();await new Promise(resolve=>setTimeout(resolve,2500));await route.fulfill({response});}else await route.continue();};
 await page.route(path,slow);
 await page.getByLabel('Tên chú rể',{exact:true}).fill('Minh đang lưu');await inFlight;
 must(await page.getByLabel('Tên chú rể',{exact:true}).isEnabled(),'Autosave disabled typing');
 await page.getByLabel('Tên chú rể',{exact:true}).fill('Minh gõ tiếp khi đang lưu');
 await saved();must(patches.length===2,'New keystrokes were not saved separately');
 must(patches[1].baseRevision===patches[0].baseRevision+1,'Revision not advanced safely');
 must((await server()).content.groom==='Minh gõ tiếp khi đang lưu','In-flight input lost');await page.unroute(path,slow);
 patches=[];await page.route(path,count);
 await page.getByLabel('Tên chú rể',{exact:true}).fill('Minh lưu thủ công');await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).first().click();await saved();await page.waitForTimeout(2400);
 must(patches.length===1,'Manual save raced autosave');await page.unroute(path,count);
 const second=await page.context().newPage();await second.goto(editor);await second.getByLabel('Tên chú rể',{exact:true}).waitFor();
 await page.bringToFront();await page.getByLabel('Tên chú rể',{exact:true}).fill('Minh từ tab một');await saved();
 await second.bringToFront();await second.getByLabel('Tên chú rể',{exact:true}).fill('Minh từ tab hai chưa đồng bộ');
 await second.getByText('Một phiên khác đã sửa thiết kế.',{exact:false}).waitFor();
 must((await server()).content.groom==='Minh từ tab một','Stale tab overwrote DB');
 must(await second.getByLabel('Tên chú rể',{exact:true}).inputValue()==='Minh từ tab hai chưa đồng bộ','Conflict dropped input');
 await second.getByRole('button',{name:'Lưu thành thiết kế mới',exact:true}).click();await second.waitForURL(url=>url.searchParams.get('project')!==id);
 const copyId=new URL(second.url()).searchParams.get('project');
 const copy=(await (await second.request.get(base+'/api/presentations/'+copyId)).json()).presentation;
 must(copy.content.groom==='Minh từ tab hai chưa đồng bộ'&&copy.id!==id,'Explicit conflict copy');await second.close();await page.bringToFront();
 let failures=0;
 const fail=async route=>{if(route.request().method()==='PATCH'){failures++;await route.abort('internetdisconnected');}else await route.continue();};
 await page.route(path,fail);await page.getByLabel('Tên chú rể',{exact:true}).fill('Minh mất mạng vẫn còn');
 await page.getByRole('alert').filter({hasText:'Chưa nhận được xác nhận lưu.'}).waitFor();await page.waitForTimeout(3000);
 must(failures===1,'Failed autosave retried endlessly');must((await server()).content.groom==='Minh từ tab một','Failed save wrote DB');
 must(await page.evaluate(key=>sessionStorage.getItem(key)?.includes('Minh mất mạng vẫn còn'),key),'Recovery not saved');
 await page.unroute(path,fail);page.once('dialog',d=>d.accept());await page.reload();
 await page.getByRole('region',{name:'Khôi phục thay đổi LED'}).waitFor();await page.getByRole('button',{name:'Khôi phục thay đổi',exact:true}).click();await saved();
 must((await server()).content.groom==='Minh mất mạng vẫn còn','Recovery not persisted');must(await page.evaluate(key=>sessionStorage.getItem(key),key)===null,'Acknowledged recovery not cleared');
 const ambiguous=async route=>{if(route.request().method()==='PATCH'){await route.fetch();await route.abort('failed');}else await route.continue();};
 await page.route(path,ambiguous);await page.getByLabel('Tên chú rể',{exact:true}).fill('Minh máy chủ đã lưu nhưng mất phản hồi');
 await page.getByRole('alert').filter({hasText:'Chưa nhận được xác nhận lưu.'}).waitFor();await page.unroute(path,ambiguous);
 must((await server()).content.groom==='Minh máy chủ đã lưu nhưng mất phản hồi','Ambiguous scenario not committed');
 page.once('dialog',d=>d.accept());await page.reload();await page.getByRole('button',{name:'Khôi phục thay đổi',exact:true}).click();
 await page.getByText('Một phiên khác đã sửa thiết kế.',{exact:false}).waitFor();
 must(await page.getByLabel('Tên chú rể',{exact:true}).inputValue()==='Minh máy chủ đã lưu nhưng mất phản hồi','Ambiguous recovery lost');
 await page.getByRole('button',{name:'Lưu thành thiết kế mới',exact:true}).click();await page.waitForURL(url=>url.searchParams.get('project')!==id);
 const ambiguousCopyId=new URL(page.url()).searchParams.get('project');
 await page.goto(editor);
 await page.evaluate(()=>{window.__originalSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new DOMException('test quota','QuotaExceededError');};});
 await page.getByLabel('Tên thiết kế',{exact:true}).fill('');
 await page.getByRole('alert').filter({hasText:'Bản dự phòng chưa ghi được'}).waitFor();
 await page.getByRole('alert').filter({hasText:'Hãy đặt tên thiết kế.'}).waitFor();
 must((await server()).title==='Kiểm thử tự lưu','Invalid title wrote DB');
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Tải bản dự phòng',exact:true}).click();
 const download=await downloadPromise;await download.saveAs('.playwright-cli/led-recovery-download.json');
 await page.evaluate(()=>{Storage.prototype.setItem=window.__originalSet;delete window.__originalSet;});
 await page.getByRole('textbox',{name:'Lời nhắn',exact:true}).fill('Chúng mình <3 Việt Nam');
 page.once('dialog',d=>d.accept());await page.reload();
 await page.getByRole('button',{name:'Khôi phục thay đổi',exact:true}).click();
 must(await page.getByLabel('Tên thiết kế',{exact:true}).inputValue()==='','Unfinished title not restored');
 must(await page.getByRole('textbox',{name:'Lời nhắn',exact:true}).inputValue()==='Chúng mình <3 Việt Nam','Invalid text not retained for correction');
 await page.getByRole('alert').filter({hasText:'Hãy đặt tên thiết kế.'}).waitFor();
 await page.getByRole('textbox',{name:'Lời nhắn',exact:true}).fill('Chúng mình Việt Nam');
 await page.getByLabel('Tên thiết kế',{exact:true}).fill('Kiểm thử tự lưu');await page.getByRole('button',{name:'Thử lưu lại',exact:true}).click();await saved();
 await page.evaluate(key=>sessionStorage.setItem(key,'{broken'),key);await page.reload();
 await page.getByText('Bản dự phòng có định dạng chưa hợp lệ.',{exact:false}).waitFor();
 must(await page.evaluate(key=>sessionStorage.getItem(key),key)==='{broken','Corrupt recovery removed');
 const expected=[];for(const projectId of [id,copyId,ambiguousCopyId]){const response=await page.request.get(base+'/api/presentations/'+projectId);const r=(await response.json()).presentation;expected.push({id:r.id,revision:r.revision,groom:r.content.groom,title:r.title});}
 const result={result:'PASS',checks:['debounce','typing during in-flight save','manual save serialization','two-tab revision conflict','explicit conflict copy','network failure pause','reload recovery','ambiguous response recovery','storage quota warning','invalid data no DB mutation','unfinished/invalid form recovery','recovery download','corrupt backup preserved'],expected};
 await page.evaluate(value=>{window.__ledAutosaveResult=value;},result);
 return result;
}`],{encoding:'utf8',timeout:180000});
await writeFile('.playwright-cli/led-autosave-output.txt',output);
// A native beforeunload dialog makes CLI return early; the accepted browser flow
// continues. Wait for its final assertions rather than reporting an early PASS.
let completed=output.trim();
const deadline=Date.now()+90000;
while(!completed && Date.now()<deadline){
 await new Promise(resolve=>setTimeout(resolve,750));
 try { completed=execFileSync('node_modules/.bin/playwright-cli',['--raw','-s=led','run-code','async page=>await page.evaluate(()=>window.__ledAutosaveResult)'],{encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim(); }
 catch { /* A short-lived beforeunload modal is accepted by the running suite. */ }
}
assert.ok(completed,'Browser assertions did not complete after a modal interruption.');
const result=JSON.parse(completed);
assert.equal(result?.result,'PASS','The browser suite did not reach its final assertions.');
execFileSync('node_modules/.bin/playwright-cli',['-s=led','click',"getByRole('button', {name:'Giữ bản trên tài khoản',exact:true})"],{stdio:'pipe'});
execFileSync('node_modules/.bin/playwright-cli',['-s=led','dialog-accept'],{stdio:'pipe'});
const p=new PrismaClient({log:[]});
try{
 for(const expected of result.expected){const row=await p.presentationProject.findUniqueOrThrow({where:{id:expected.id}});assert.equal(row.ownerId,fixture.ownerId);assert.equal(row.revision,expected.revision);assert.equal(row.content.groom,expected.groom);assert.equal(row.title,expected.title);}
 const download=JSON.parse(await readFile('.playwright-cli/led-recovery-download.json','utf8'));assert.equal(download.fields.title,'');
 const storage=JSON.parse(execFileSync('node_modules/.bin/playwright-cli',['--raw','-s=led','run-code',`async page=>{
  const test=await page.context().newPage();
  await test.addInitScript(()=>Object.defineProperty(window,'sessionStorage',{get(){throw new DOMException('test storage unavailable','SecurityError');}}));
  const base='http://127.0.0.1:3000';const source=(await (await test.request.get(base+'/api/presentations/'+${JSON.stringify(result.expected[0].id)})).json()).presentation;
  const created=await test.request.post(base+'/api/presentations',{headers:{Origin:base},data:{title:'Không có bộ nhớ trình duyệt',templateKey:'dai-ngan-ha-diu',aspectRatio:'16:9',content:source.content}});
  if(created.status()!==201)throw new Error('Create storage fixture');const row=(await created.json()).presentation;
  await test.goto(base+'/tao-man-hinh-led/dai-ngan-ha-diu?project='+row.id);
  await test.getByRole('alert').filter({hasText:'Trình duyệt không lưu được bản dự phòng.'}).waitFor();
  await test.getByLabel('Tên chú rể',{exact:true}).fill('Minh không có bộ nhớ');
  await test.getByRole('status').filter({hasText:'Đã lưu thiết kế vào tài khoản.'}).waitFor();
  const saved=(await (await test.request.get(base+'/api/presentations/'+row.id)).json()).presentation;
  if(saved.content.groom!=='Minh không có bộ nhớ')throw new Error('Server save incorrectly depends on sessionStorage');
  await test.close();return {id:saved.id};
 }`],{encoding:'utf8',timeout:30000}));
 const storageRow=await p.presentationProject.findUniqueOrThrow({where:{id:storage.id}});assert.equal(storageRow.ownerId,fixture.ownerId);assert.equal(storageRow.content.groom,'Minh không có bộ nhớ');
 result.checks.push('sessionStorage unavailable: warning and server autosave still work');
 await writeFile('.playwright-cli/led-autosave-results.json',JSON.stringify(result,null,2));
 console.log('PASS: '+result.checks.join(', ')+'; actual PostgreSQL rows verified.');
}finally{await p.$disconnect();}
