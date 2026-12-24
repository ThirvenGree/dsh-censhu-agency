import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {situation,save} from './core.js';
test('growth and personality affect agency input and opportunity signature, excluding withdrawn evidence',t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'agency-evidence-'));t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const put=(f,v)=>save(path.join(home,f+'.json'),v),now=Date.now();
 put('cen-shu-life/life-changes',{version:1,items:[],sequence:0});
 const first=situation(home,now);
 put('censhu-inner-life/personal-growth',{items:[{id:'g',text:'票根索引',kind:'project'},{id:'old',text:'旧项目',needsEvidenceReview:true}]});
 put('censhu-inner-life/personality',{items:[{id:'p',text:'核对来源',status:'tentative',expiresAt:now+10000},{id:'stale',text:'旧倾向',status:'tentative',expiresAt:now+10000,needsEvidenceReview:true}]});
 const next=situation(home,now);assert.notEqual(next.signature,first.signature);
 assert.deepEqual(next.context.自身积累.map(x=>x.id),['g']);assert.deepEqual(next.context.性格倾向.map(x=>x.id),['p']);
 put('censhu-inner-life/personal-growth',{items:[{id:'g',text:'票根索引',needsEvidenceReview:true}]});
 assert.notEqual(situation(home,now).signature,next.signature);assert.deepEqual(situation(home,now).context.自身积累,[]);
});
