import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {apply} from './host.js';

test('registered diary tool attaches a receipt only for original text read in this active life turn', {skip:!process.env.INNER_PLUGIN_ROOT},async()=>{
 const lib=path.resolve(process.env.INNER_PLUGIN_ROOT,'lib');
 const {ReadingEvidence}=await import(pathToFileURL(path.join(lib,'reading-evidence.js')));
 const {receiveDiary,tickWithAgency,agencyDisplay}=await import(pathToFileURL(path.join(lib,'inner-agency.js')));
 const {InnerLife}=await import(pathToFileURL(path.join(lib,'core.js')));
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'agency-diary-tool-'));
 const previous=process.env.DSH_HOME,clock=Date.now,now=Date.parse('2026-11-22T10:00:00+08:00');
 const write=(file,value)=>{const dest=path.join(home,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,JSON.stringify(value));};
 const registered=new Map(),offs=[],accepted=[],noop=()=>()=>{};
 let onEvent,done=false,error,service;
 const quote='落款　林知遥',question='为何这里换了全名？';
 const main={session:{id:'role'},status:'idle',options:{provider:'fixture',model:'fixture'}};
 const agent={session:{id:'life'},status:'idle',ctx:{on:noop},async followup(msg){
  try{
   onEvent(this.session,{type:'user/message',data:msg});
   onEvent(this.session,{type:'tool/call',data:{callId:'inspect',name:'bsk_inspect',arguments:{action:'observe'}}});
   onEvent(this.session,{type:'tool/result',data:{message:{toolCallId:'inspect',content:[{type:'text',text:'旧信末尾写着：'+quote}]}}});
   const tool=registered.get('censhu_agency_diary');
   assert.ok(tool.parameters.properties.question&&!tool.parameters.required?.includes('reflection'));
   const request={question,questionQuote:quote};
   const submitted=JSON.parse(tool.execute(request,{agent:this}));assert.equal(submitted.status,'queued');
   assert.deepEqual(JSON.parse(tool.execute(request,{agent:this})),submitted);
   assert.throws(()=>tool.execute(request,{agent:main}),/仅供/);
   onEvent(this.session,{type:'turn/end',data:{reason:{kind:'completed'}}});
  }catch(e){error=e;throw e;}
 },async whenIdle(){done=true;}};
 const life={contract:'censhu.life-integration',version:2,status:()=>({enabled:true,sessionIds:['role'],timezone:'Asia/Shanghai',intentions:[],life:{}}),
  snapshot:()=>({memories:[]}),changesSince:()=>({contract:'censhu.life-changes',version:1,cursor:0,items:[]}),
  judge:async(_p,_s,input,opt)=>{if(opt.feature==='agency-situation')return {situation:'测试处境',cueIds:[],seenReceipts:[],worthInterrupting:false};accepted.push(input.candidate);return {timing:{validMinutes:45,nextReflectionMinutes:15,windowEndMinutes:23},valid:true,reason:'已核对的原文',remember:false,newFeeling:false};},submitInnerResult:async()=>({})};
 const ctx={provide(k,v){this[k]=v;},agents:{roots:()=>[main,agent]},workspaceRegistry:{},webServer:{register:noop},
  tools:{register(tool){registered.set(tool.name,tool);return ()=>{};},guard:noop},on(name,fn){if(name==='session/event')onEvent=fn;return ()=>{};},
  effect(fn){const off=fn();if(typeof off==='function')offs.push(off);},sessionController:{resolveAgent:async id=>id==='life'?agent:main},
  cenShuLifeShared:life,cenShuInnerLife:{registerAgencyWorker(){},claimAgencyActionTurn:noop,createDiaryReadingEvidence:()=>new ReadingEvidence(),receiveAgencyDiary:req=>receiveDiary(service,req)}};
 try{
  process.env.DSH_HOME=home;Date.now=()=>now;
  write('characters/censhu/integration.json',{sessionId:'role'});write('speak-up-config.json',{总开关:true,试运行:false,目标会话:['role']});
  write('censhu-inner-life/display-session.json',{sessionId:'life'});write('censhu-agency/control.json',{version:2,sessionId:'role'});
  write('cen-shu-life/life-changes.json',{version:1,generation:'g',sequence:0,items:[]});
  write('censhu-agency/state.json',{version:1,notes:[],history:[],lastAt:now-3600000,choice:{phase:'retry',sessionId:'role',thread:'diary',notes:[],changes:[],notices:[]}});
  service=new InnerLife({dir:path.join(home,'censhu-inner-life'),life,now:()=>now,reflect:()=>assert.fail('额外调用生成')});service.ingest();
  apply(ctx);
  for(let i=0;i<200&&!done&&!error;i++)await new Promise(resolve=>setTimeout(resolve,10));
  if(error)throw error;assert.ok(done);
  const tick=()=>tickWithAgency(service,service.tick.bind(service),{ingested:true});await tick();await tick();
  assert.equal(accepted.length,1);assert.deepEqual(accepted[0].questionSource,{kind:'page',id:'life:inspect',quote});
  assert.ok(agencyDisplay(service.dir,'role').some(row=>row.displayText.includes(question)&&row.displayText.includes(quote)));
 }finally{for(const off of offs.reverse())off();Date.now=clock;if(previous===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=previous;fs.rmSync(home,{recursive:true,force:true});}
});
