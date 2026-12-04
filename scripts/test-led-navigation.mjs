import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
const fixture=JSON.parse(await readFile('.playwright-cli/led-fixture.json','utf8'));
assert.match(fixture.email,/^led-test-.*@example\.test$/);
const cli=code=>JSON.parse(execFileSync('node_modules/.bin/playwright-cli',['--raw','-s=led','run-code',code],{encoding:'utf8',timeout:60000}));
const setup=cli(`async page=>{
 const base='http://127.0.0.1:3000';
 const existing=(await (await page.request.get(base+'/api/presentations/'+${JSON.stringify(fixture.projectId)})).json()).presentation;
 const response=await page.request.post(base+'/api/presentations',{headers:{Origin:base},data:{title:'Kiểm thử rời editor khi lưu',templateKey:'dai-ngan-ha-diu',aspectRatio:'16:9',content:existing.content}});
 if(response.status()!==201)throw new Error('Create navigation fixture');
 const row=(await response.json()).presentation;const path=base+'/api/presentations/'+row.id;
 await page.goto(base+'/tao-man-hinh-led/dai-ngan-ha-diu?project='+row.id);
 let written=false;
 await page.route(path,async route=>{
  if(route.request().method()!=='PATCH'){await route.continue();return;}
  const response=await route.fetch();written=true;
  await new Promise(resolve=>setTimeout(resolve,8000));
  try{await route.fulfill({response});}catch{/* The editor intentionally aborts the pending response on unmount. */}
 });
 await page.getByLabel('Tên chú rể',{exact:true}).fill('Minh đã rời editor');
 for(let i=0;i<50&&!written;i++)await page.waitForTimeout(100);
 if(!written)throw new Error('Autosave never started');
 return {id:row.id,path};
}`);
execFileSync('node_modules/.bin/playwright-cli',['-s=led','click',"getByRole('link', {name:'← Màn hình LED của tôi',exact:true})"],{stdio:'pipe'});
execFileSync('node_modules/.bin/playwright-cli',['-s=led','dialog-accept'],{stdio:'pipe'});
const result=cli(`async page=>{
 await page.waitForURL('**/dashboard/man-hinh-led');await page.waitForTimeout(9500);
 if(new URL(page.url()).pathname!=='/dashboard/man-hinh-led')throw new Error('Late response changed navigation URL');
 const raw=await page.evaluate(key=>sessionStorage.getItem(key),${JSON.stringify('khothiep:led-recovery:v1:'+fixture.ownerId+':'+setup.id)});
 if(!raw?.includes('Minh đã rời editor'))throw new Error('Unacknowledged recovery was removed');
 const response=await page.request.get(${JSON.stringify(setup.path)});const row=(await response.json()).presentation;
 if(row.content.groom!=='Minh đã rời editor')throw new Error('Test did not commit before navigation');
 await page.unroute(${JSON.stringify(setup.path)});
 return {result:'PASS'};
}`);
assert.equal(result.result,'PASS');
console.log('PASS: confirmed navigation during autosave keeps destination URL and retains the unacknowledged tab recovery.');
