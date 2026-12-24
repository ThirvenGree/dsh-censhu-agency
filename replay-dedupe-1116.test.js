// 2026-11-16: a round's events seen again (e.g. resumed after a DSH restart) are not logged twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';

test('replayed tool calls, results and replies are logged once', {skip:!process.env.INNER_PLUGIN_ROOT}, async()=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'agency-replay-')),old=process.env.DSH_HOME;process.env.DSH_HOME=home;
 const dir=path.join(home,'censhu-agency');fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'control.json'),JSON.stringify({version:2,sessionId:'role'}));
 fs.writeFileSync(path.join(dir,'owner.json'),JSON.stringify({sessionId:'role',until:Date.now()+60000}));
 const {apply}=await import('./host.js');
 const lib=path.resolve(process.env.INNER_PLUGIN_ROOT,'lib');
 const {lifeActionGate}=await import(pathToFileURL(path.join(lib,'action-ledger.js')));
 const {DisplaySession}=await import(pathToFileURL(path.join(lib,'display-session.js')));
 const save=(f,v)=>{const dest=path.join(home,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,JSON.stringify(v));};
 const now=Date.parse('2026-11-03T10:00:00+08:00'),clock=Date.now;
 save('characters/censhu/integration.json',{sessionId:'role'});save('speak-up-config.json',{总开关:true,试运行:false,目标会话:['role']});
 save('censhu-inner-life/display-session.json',{sessionId:'life'});save('cen-shu-life/life-changes.json',{version:1,generation:'g',sequence:0,items:[]});
 save('censhu-agency/state.json',{version:1,notes:[],history:[],lastAt:now-3600000,choice:{phase:'retry',sessionId:'role',thread:'replayed',notes:[],changes:[],notices:[]}});
 const guards=[],offs=[];let onEvent,error,finished=false;
 const main={session:{id:'role'},status:'idle',options:{provider:'fixture',model:'fixture'}};
 const agent={session:{id:'life'},status:'idle',ctx:{on:()=>()=>{}},async followup(msg){
  try{
   const events=[
    {type:'tool/call',data:{callId:'c1',name:'censhu_time',arguments:{}}},
    {type:'tool/result',data:{message:{toolCallId:'c1',isError:true,content:[{type:'text',text:'Error: 主会话正忙'}]}}},
    {type:'assistant/message',data:{message:{id:'a1',content:[{type:'text',text:'先不联系了'}]}}},
   ];
   onEvent(this.session,{type:'user/message',data:msg});
   for(const e of events)onEvent(this.session,e);
   onEvent(this.session,{type:'user/message',data:msg});
   for(const e of events)onEvent(this.session,e);   // the same round seen again
   onEvent(this.session,{type:'turn/end',data:{reason:{kind:'completed'}}});
  }catch(e){error=e;throw e;}
 },async whenIdle(){finished=true;}};
 const noop=()=>()=>{};const ctx={provide(name,value){this[name]=value;},agents:{roots:()=>[main,agent]},workspaceRegistry:{},webServer:{register:noop},tools:{register:noop,guard(fn){guards.push(fn);return ()=>guards.splice(guards.indexOf(fn),1);}},on(name,fn){if(name==='session/event')onEvent=fn;return ()=>{};},effect(fn){const off=fn();if(typeof off==='function')offs.push(off);},sessionController:{resolveAgent:async id=>id==='life'?agent:main},cenShuLifeShared:{status:()=>({enabled:true,sessionIds:['role'],intentions:[]}),snapshot:()=>({memories:[]})}};
 const inner=path.join(home,'censhu-inner-life'),display=new DisplaySession(ctx,inner);
 const service=lifeActionGate(ctx,inner,display,()=>'life');ctx.cenShuInnerLife={registerAgencyWorker(){},claimAgencyActionTurn:(...args)=>service.claim(...args)};
 try{Date.now=()=>now;apply(ctx);
  for(const until=performance.now()+10000;!finished&&!error&&performance.now()<until;)await new Promise(r=>setTimeout(r,5));
  if(error)throw error;
  assert.ok(finished);
  const history=JSON.parse(fs.readFileSync(path.join(dir,'state.json'),'utf8')).history;
  assert.equal(history.filter(r=>r.type==='调用工具'&&r.callId==='c1').length,1,'call');
  assert.equal(history.filter(r=>r.toolCallId==='c1').length,1,'result');
  assert.equal(history.filter(r=>r.type==='岑舒的选择或总结'&&r.messageId==='a1').length,1,'reply');
 }finally{Date.now=clock;for(const off of offs.reverse())off();service.dispose();if(old===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=old;fs.rmSync(home,{recursive:true,force:true});}
});
