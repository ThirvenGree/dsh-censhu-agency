import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
export const dayOf=now=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'}).format(now);
// 2026-11-11: the lock only guards a few milliseconds of file work. A lock older than this was left by a process that
// exited inside the critical section, so it is removed once and taken again; a fresh lock still fails with EEXIST.
export const STALE_LOCK_MS=60000;
export function takeLock(lock,now=Date.now()){
 try{return fs.openSync(lock,'wx');}catch(error){
  if(error?.code!=='EEXIST')throw error;
  let age=0;try{age=now-fs.statSync(lock).mtimeMs;}catch{return fs.openSync(lock,'wx');}
  if(age<STALE_LOCK_MS)throw error;
  try{fs.unlinkSync(lock);}catch(e){if(e?.code!=='ENOENT')throw e;}
  return fs.openSync(lock,'wx');
 }
}
export function reserveContact(home,id,run,now=Date.now(),minutes=60){
 const dir=path.join(home,'characters/censhu'),file=path.join(dir,'initiative.json'),lock=path.join(dir,'initiative.lock');
 const binding=JSON.parse(fs.readFileSync(path.join(dir,'integration.json'),'utf8'));
 if(!id||binding.sessionId!==id)throw Error('当前角色未绑定');
 const fd=takeLock(lock);try{
  const prior=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
  if(prior.agencyRun===run)throw Error('本次联系已交接，不重复执行');
  // 2026-11-11: the cooldown comes from the rhythm judge (1–1440 minutes); the program only checks that range. 60 only when no usable value.
  const m=Number(minutes),cool=Number.isFinite(m)&&m>=1&&m<=1440?m:60;
  if(now-Number(prior.at||0)<cool*60000)throw Error('共同主动冷却中');
  const tmp=file+'.'+randomUUID()+'.tmp';fs.writeFileSync(tmp,JSON.stringify({...prior,at:now,source:'censhu-agency',agencyRun:run}));fs.renameSync(tmp,file);
  return prior;
 }finally{fs.closeSync(fd);fs.unlinkSync(lock);}
}
/** 2026-11-09: nothing was sent, so this turn gives the shared cooldown back. Leaves a newer reservation alone. */
export function releaseContact(home,run,prior={}){
 const dir=path.join(home,'characters/censhu'),file=path.join(dir,'initiative.json'),lock=path.join(dir,'initiative.lock');
 const fd=takeLock(lock);try{
  const current=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
  if(current.agencyRun!==run)return false;
  const tmp=file+'.'+randomUUID()+'.tmp';fs.writeFileSync(tmp,JSON.stringify(prior));fs.renameSync(tmp,file);
  return true;
 }finally{fs.closeSync(fd);fs.unlinkSync(lock);}
}
