import test from 'node:test';
import assert from 'node:assert/strict';
import {verificationRetryStatus,acceptActionVerification} from './continuity.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {apply} from './host.js';
const fixture=()=>({choice:{run:'r',thread:'original',sessionId:'role',phase:'verify',needsVerification:true,actionStarted:true,changes:[{id:'old'}]},history:[]});
const options={enabled:true,agentsIdle:true,sessionId:'role'};
test('unknown or absent ledger cannot turn a verification retry into execution',()=>{
 for(const report of [{actions:[],unknown:0},{actions:[{state:'uncertain'}],unknown:1}]){
  const state=fixture();assert.equal(verificationRetryStatus(state,options).available,true);
  assert.equal(acceptActionVerification(state,'r',report,100),false);
  assert.equal(state.choice.phase,'verify');assert.equal(state.choice.needsVerification,true);
 }
});
test('installed HTTP handler protects retry and persists verification before continuation',async()=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'agency-verify-route-')),previous=process.env.DSH_HOME;
 const write=(file,value)=>{const p=path.join(home,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(value));};
 const file='censhu-agency/state.json';
 write(file,{version:1,...fixture(),notes:[],worker:{id:'life',role:'role',phase:'ready'}});
 write('censhu-agency/control.json',{version:2,sessionId:'role'});write('characters/censhu/integration.json',{sessionId:'role'});
 write('censhu-inner-life/display-session.json',{sessionId:'life'});write('speak-up-config.json',{总开关:true,试运行:false,目标会话:['role']});
 const routes=new Map(),offs=[],noop=()=>()=>{};
 const main={status:'idle',session:{id:'role'}},life={status:'idle',session:{id:'life'}};
 let calls=0,release,wait=false,unknown=1;
 const ctx={provide(n,v){this[n]=v;},agents:{get:id=>id==='role'?main:life,roots:()=>[main,life]},workspaceRegistry:{},tools:{register:noop,guard:noop,get:()=>null},on:noop,cenShuLifeShared:{},
  cenShuInnerLife:{async reconcileAgencyActions(agent,thread,_verify,current){assert.equal(agent,life);assert.equal(thread,'original');calls++;if(wait)await new Promise(r=>release=r);assert.equal(current(),true);return {actions:[{actionId:'a',state:unknown?'uncertain':'completed'}],unknown,at:100};}},
  sessionController:{resolveAgent:()=>life},webServer:{register(r){routes.set(r.path,r);return()=>routes.delete(r.path);}},effect(fn){const off=fn();if(typeof off==='function')offs.push(off);}};
 const call=async(route,method,headers={})=>{let code,value;await routes.get('/censhu-agency/'+route).handler({method,headers:{host:'127.0.0.1:1234',origin:'http://127.0.0.1:1234',...headers},socket:{localPort:1234,remoteAddress:'127.0.0.1'}},{writeHead(c){code=c;},end(v){value=v?JSON.parse(v):null;}});return {code,value};};
 try{
  process.env.DSH_HOME=home;apply(ctx);await new Promise(setImmediate);
  const state=await call('state','GET');assert.equal(state.value.actionRecovery.available,true);
  const headers={'x-censhu-csrf':state.value.csrf,'x-censhu-run':'r'};
  assert.equal((await call('reconcile-actions','POST',{})).code,403);
  assert.equal((await call('reconcile-actions','POST',{...headers,origin:'https://untrusted.example'})).code,403);
  assert.equal((await call('reconcile-actions','POST',{...headers,'x-censhu-run':'wrong'})).code,409);
  wait=true;const pending=call('reconcile-actions','POST',headers);await new Promise(setImmediate);
  assert.equal((await call('reconcile-actions','POST',headers)).code,409);release();
  const first=await pending;assert.equal(first.code,200);assert.equal(first.value.scheduled,false);assert.equal(calls,1);
  let saved=JSON.parse(fs.readFileSync(path.join(home,file)));assert.equal(saved.choice.phase,'verify');
  unknown=0;wait=false;const second=await call('reconcile-actions','POST',headers);assert.equal(second.value.scheduled,true);
  saved=JSON.parse(fs.readFileSync(path.join(home,file)));assert.equal(saved.choice.thread,'original');assert.equal(saved.choice.phase,'retry');assert.equal(saved.actionVerification.unknown,0);
 }finally{for(const off of offs.reverse())off();if(previous===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=previous;fs.rmSync(home,{recursive:true,force:true});}
});
test('verified continuation preserves the task ledger and original evidence',()=>{
 const state=fixture(),report={actions:[{actionId:'x',state:'completed'}],unknown:0};
 assert.equal(acceptActionVerification(state,'r',report,100),true);
 assert.equal(state.choice.phase,'retry');assert.equal(state.choice.thread,'original');assert.deepEqual(state.choice.changes,[{id:'old'}]);
 assert.equal(state.choice.actionStarted,true);assert.equal(state.choice.needsVerification,false);assert.equal(state.choice.retryAt,0);
 assert.throws(()=>acceptActionVerification(state,'stale',report,101),/已变化/);
 for(const patch of [{running:true},{stopped:true},{agentsIdle:false},{enabled:false},{sessionId:'other'}])assert.equal(verificationRetryStatus(fixture(),{...options,...patch}).available,false);
});
