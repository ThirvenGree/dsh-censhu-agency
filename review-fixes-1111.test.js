// 2026-11-11 review fixes: stale contact lock, cooldown only range-checked, package ships every imported file.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {reserveContact,releaseContact,STALE_LOCK_MS} from './safety.js';

const MIN=60000;
function fixture(fn){const root=fs.mkdtempSync(path.join(os.tmpdir(),'agency-safety-'));const dir=path.join(root,'characters/censhu');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'integration.json'),JSON.stringify({sessionId:'role'}));try{return fn(root,path.join(dir,'initiative.lock'));}finally{fs.rmSync(root,{recursive:true,force:true});}}

test('a lock left by a crashed process expires; a fresh one still blocks',()=>fixture((root,lock)=>{
 const now=Date.now();fs.writeFileSync(lock,'');
 assert.throws(()=>reserveContact(root,'role','r1',now),/EEXIST/,'fresh lock still blocks');
 const old=(now-STALE_LOCK_MS-1000)/1000;fs.utimesSync(lock,old,old);
 reserveContact(root,'role','r1',now);assert.equal(fs.existsSync(lock),false,'stale lock removed and released again');
 fs.writeFileSync(lock,'');fs.utimesSync(lock,old,old);assert.equal(releaseContact(root,'r1',{}),true);
}));

test('the shared cooldown follows the rhythm value (1–1440 minutes), 60 only when unusable',()=>fixture(root=>{
 const t=Date.parse('2026-11-11T10:00:00+08:00');
 reserveContact(root,'role','a',t,20);
 assert.throws(()=>reserveContact(root,'role','b',t+19*MIN,20),/冷却/);
 reserveContact(root,'role','b',t+21*MIN,20);
 assert.throws(()=>reserveContact(root,'role','c',t+21*MIN+50*MIN,0),/冷却/,'0 is out of range: 60 applies');
 reserveContact(root,'role','c',t+21*MIN+61*MIN,5000);
}));

test('every file reachable from host.js and the other packaged entries is in package.json files',()=>{
 const dir=path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
 const pkg=JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8')),files=new Set(pkg.files),seen=new Set(),missing=[];
 const walk=f=>{if(seen.has(f))return;seen.add(f);let s;try{s=fs.readFileSync(path.join(dir,f),'utf8');}catch{return;}
  // static imports only (template strings written into other plugins are not this package's imports)
  for(const m of s.matchAll(/^\s*import\s[^'"]*['"](\.\/[^'"]+)['"]/gm)){const t=path.posix.normalize(m[1]);if(!files.has(t))missing.push(t+' ← '+f);walk(t);}};
 for(const f of files)if(/\.m?js$/.test(f))walk(f);
 assert.deepEqual(missing,[]);
});
