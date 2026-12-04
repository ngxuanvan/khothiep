import assert from 'node:assert/strict';
import test from 'node:test';
import {PresentationSaveGate,readPresentationRecovery} from '../src/lib/presentation-recovery.ts';
import {createPresentationSchema,defaultPresentation} from '../src/lib/presentation-document.ts';

test('LED save gate serializes mutations and acknowledges only the submitted edit',()=>{
 const gate=new PresentationSaveGate();gate.changed();const first=gate.begin();
 assert.equal(gate.begin(),null);assert.equal(gate.finish(first),true);
 const next=gate.begin();gate.changed();assert.equal(gate.finish(next),false);
 const latest=gate.begin();assert.notEqual(latest,null);assert.equal(gate.finish(latest),true);
});
test('LED edits made during a failed request remain pending for explicit retry',()=>{
 const gate=new PresentationSaveGate();const request=gate.begin();gate.changed();gate.changed();
 assert.equal(gate.finish(request),false);const retry=gate.begin();assert.equal(retry,2);assert.equal(gate.finish(retry),true);
});
const recovery={version:1,projectId:'test-led',baseRevision:4,savedAt:'2026-12-04T09:00:00.000Z',fields:{title:'Ngày hỷ Nguyễn–Trần',templateKey:'dai-ngan-ha-diu',aspectRatio:'21:9',content:{...defaultPresentation('dai-ngan-ha-diu'),groom:'Nguyễn Hoàng Minh',bride:'Trần Ngọc Ánh'},sourceWeddingProjectId:null}};
test('LED recovery round-trips Vietnamese content and the original base revision',()=>{
 const result=readPresentationRecovery(JSON.stringify(recovery));assert.equal(result.success,true);
 assert.deepEqual(result.data,recovery);assert.equal(result.data.baseRevision,4);
});
test('LED recovery rejects corrupt or incompatible data without modifying the source',()=>{
 for(const raw of ['{broken',JSON.stringify({...recovery,version:2}),JSON.stringify({...recovery,baseRevision:0}),JSON.stringify({...recovery,fields:{...recovery.fields,ownerId:'other'}})]){
  const original=raw;assert.equal(readPresentationRecovery(raw).success,false);assert.equal(raw,original);
 }
});
test('LED recovery preserves unfinished and invalid text for correction without accepting a server write',()=>{
 const incomplete={...recovery,fields:{...recovery.fields,title:'',content:{...recovery.fields.content,message:'Chúng mình <3 Việt Nam',weddingDate:'2027-02-30'}}};
 const parsed=readPresentationRecovery(JSON.stringify(incomplete));assert.equal(parsed.success,true);
 assert.deepEqual(parsed.data,incomplete);assert.equal(createPresentationSchema.safeParse(parsed.data.fields).success,false);
});
