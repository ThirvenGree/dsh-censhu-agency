import test from 'node:test';import assert from 'node:assert/strict';
import {recoveryDecision} from './recovery-decision.js';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {apply} from './host.js';
import {pathToFileURL} from 'node:url';
const {isReadOnlyTool,isPlanControlTool,isRepeatableControlTool}=await import(process.env.LIFE_PLUGIN_ROOT?pathToFileURL(path.resolve(process.env.LIFE_PLUGIN_ROOT,'lib/tool-semantics.js')):new URL('../dsh-cen-shu-life/lib/tool-semantics.js',import.meta.url));
test('recovery decisions preserve free-form judgment but reject stale batches and past scheduling',()=>{
 const context={id:'current'},args={recoveryId:'current',analysis:'三天已过。旧活动不继续，先回顾，再决定今天的事情。',reconsiderAt:5000};
 assert.equal(recoveryDecision(context,args,'run',1000).reconsiderAt,5000);
 assert.throws(()=>recoveryDecision({id:'new'},args,'run',1000),/批次/);
 assert.throws(()=>recoveryDecision(context,{...args,reconsiderAt:999},'run',1000),/七天/);
});
test('actual agency recovery tool hands model judgment to both plugins and persists next wake time',async()=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'recovery-handoff-')),before=process.env.DSH_HOME,clock=Date.now,now=Date.parse('2026-11-05T10:00:00+08:00');
 const write=(file,value)=>{const p=path.join(home,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(value));};
 const offs=[],registered=new Map(),received=[],guards=[];let observer,finished=false,failure,result;
 const main={session:{id:'role'},status:'idle',options:{provider:'fixture',model:'fixture'}};
 const agent={session:{id:'life'},status:'idle',ctx:{on:()=>()=>{}},async followup(packet){try{
  observer(this.session,{type:'user/message',data:packet});
  // Mutate the plan after dispatch through the actual tool, exactly as the
  // character does when abandoning an old intention during recovery.
  registered.get('censhu_agency_note').execute({action:'remove',id:'old-plan',revision:1},{agent:this});
  const check=(name,args={})=>guards.map(g=>g({name,arguments:args,agent:this})).find(Boolean);
  assert.equal(check('censhu_current_state'),undefined);
  assert.equal(check('censhu_agency_recovery'),undefined);
  assert.equal(check('censhu_agency_note',{action:'read'}),undefined);
  assert.equal(check('censhu_agency_arrange',{action:'pace'}),undefined);
  assert.match(check('censhu_agency_contact',{content:'hello'}),/计划已变化/);
  assert.match(check('write',{path:'outside'}),/计划已变化/);
  assert.match(check('censhu_agency_workspace',{place:'browser',task:'go'}),/计划已变化/);
  // 2026-11-23: a mistyped batch id is no longer a reason to refuse when this round was shown the current batch (the
  // program remembers which batch the round was shown); a batch that really changed is covered by the unit test below.
  assert.throws(()=>registered.get('censhu_agency_recovery').execute({recoveryId:'stale',analysis:'x',reconsiderMinutes:0},{agent:this}),/用 reconsiderMinutes 填从现在起多少分钟/);

  result=JSON.parse(registered.get('censhu_agency_recovery').execute({recoveryId:'resume-1',analysis:'已过去三天。旧打算先保留，今天先整理收藏，半小时后再考虑。',reconsiderAt:now+1800000},{agent:this}));
  observer(this.session,{type:'turn/end',data:{reason:{kind:'completed'}}});
 }catch(e){failure=e;throw e;}},async whenIdle(){finished=true;}};
 const ctx={provide(k,v){this[k]=v;},agents:{roots:()=>[main,agent]},workspaceRegistry:{},webServer:{register:()=>()=>{}},tools:{register(t){registered.set(t.name,t);return ()=>{};},guard(fn){guards.push(fn);return ()=>{};}},on(name,fn){if(name==='session/event')observer=fn;return ()=>{};},effect(fn){const off=fn();if(typeof off==='function')offs.push(off);},sessionController:{resolveAgent:async id=>id==='life'?agent:main},cenShuLifeShared:{isReadOnlyTool,isPlanControlTool,isRepeatableControlTool,status:()=>({enabled:true,sessionIds:['role'],intentions:[]}),snapshot:()=>({memories:[]}),acceptRecoveryDecision(r){received.push(['life',r]);write('life-review.json',r);return {plugin:'life',status:'accepted'};}},cenShuInnerLife:{registerAgencyWorker(){},claimAgencyActionTurn:()=>()=>{},acceptRecoveryDecision(r){received.push(['inner-life',r]);write('inner-review.json',r);return {plugin:'inner-life',status:'accepted'};}}};
 try{
  process.env.DSH_HOME=home;Date.now=()=>now;
  write('characters/censhu/integration.json',{sessionId:'role'});write('speak-up-config.json',{总开关:true,试运行:false,目标会话:['role']});write('censhu-inner-life/display-session.json',{sessionId:'life'});write('censhu-agency/control.json',{version:2,sessionId:'role'});write('censhu-agency/presence.json',{level:'off'});
  write('cen-shu-life/life-changes.json',{version:1,generation:'g',sequence:0,items:[]});
  write('censhu-agency/state.json',{version:1,lastAt:now-3600000,notes:[{id:'old-plan',sessionId:'role',text:'old intention',revision:1,due:now-1}],history:[],runtimeRecovery:{id:'resume-1',pausedAt:now-3*86400000},choice:{phase:'retry',sessionId:'role',thread:'same',notes:[{id:'old-plan',revision:1}],changes:[],notices:[]}});
  apply(ctx);for(let i=0;i<100&&!finished&&!failure;i++)await new Promise(r=>setTimeout(r,10));
  if(failure)throw failure;assert.equal(finished,true,fs.readFileSync(path.join(home,'censhu-agency/state.json'),'utf8').slice(-1000));
  assert.deepEqual(received.map(x=>x[0]),['life','inner-life']);assert.equal(result.receipts.length,3);
  const saved=JSON.parse(fs.readFileSync(path.join(home,'censhu-agency/state.json')));assert.equal(saved.recoveryDecision.recoveryId,'resume-1');assert.equal(saved.nextConsiderAt,now+1800000);
 }finally{for(const off of offs.reverse())off();Date.now=clock;if(before===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=before;fs.rmSync(home,{recursive:true,force:true});}
});

// 2026-11-23: she no longer has to copy the batch id or work out a millisecond time.
test('the round knows which batch it was shown, and minutes from now are enough',async()=>{
 const {recoveryDecision}=await import('./recovery-decision.js');
 const context={id:'batch-1'},now=1_000_000;
 const r=recoveryDecision(context,{analysis:'泡完脚就睡',reconsiderMinutes:90},'run',now,{shownId:'batch-1'});
 assert.deepEqual([r.recoveryId,r.reconsiderAt,r.status],['batch-1',now+90*60000,'reviewed']);
 assert.equal(recoveryDecision(context,{analysis:'x',reconsiderMinutes:5,recoveryId:'抄错的编号'},'run',now,{shownId:'batch-1'}).recoveryId,'batch-1','a mistyped id does not matter when the round was shown this batch');
 assert.throws(()=>recoveryDecision({id:'batch-2'},{analysis:'x',reconsiderMinutes:5,recoveryId:'batch-2'},'run',now,{shownId:'batch-1'}),/恢复批次已变化，请重新读取当前处境$/,'a batch that changed since the round began is still refused, even with the new id typed in');
 assert.throws(()=>recoveryDecision(context,{analysis:'x',reconsiderMinutes:5},'run',now),/recoveryId 用处境里“运行恢复”的 id/,'a round that does not know what it was shown still needs the id');
 assert.equal(recoveryDecision(context,{analysis:'x',reconsiderMinutes:5,recoveryId:'batch-1'},'run',now).reconsiderAt,now+300000);
 for(const bad of [0,10081,1.5,'30'])assert.throws(()=>recoveryDecision(context,{analysis:'x',reconsiderMinutes:bad},'run',now,{shownId:'batch-1'}),/用 reconsiderMinutes 填从现在起多少分钟/);
 // 2026-11-24: a missing field gets its own message (she had written the time only inside the analysis)
 assert.throws(()=>recoveryDecision(context,{analysis:'十分钟后再看'},'run',now,{shownId:'batch-1'}),/缺少 reconsiderMinutes：请另外填这个字段/);
 assert.equal(recoveryDecision(context,{analysis:'x',reconsiderAt:now+1000},'run',now,{shownId:'batch-1'}).reconsiderAt,now+1000,'a millisecond time is still accepted');
});
test('the recovery tool requires the minutes until the next look',async()=>{
 const fs=await import('node:fs');const src=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.match(src,/name:'censhu_agency_recovery'[^]*?required:\['reconsiderMinutes','analysis'\]/);   // 2026-11-25：短字段排在前面
});
