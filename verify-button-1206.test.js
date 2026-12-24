// 2026-12-06 (user: screenshots of 主动进行 stuck at “中断动作结果待核实” with 核实并重试 grey, and the card showing
// “censhu_agency_activity · 已确认”). After the 19:35 restart the role session was not loaded, and an unloaded session
// counted as busy, so the button could never be used; the card's 已确认 was an 11-30 run's check, not this round's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {verificationRetryStatus} from './continuity.js';
import {apply} from './host.js';
const fixture=()=>({choice:{run:'r',sessionId:'role',phase:'verify',actionStarted:true},history:[],actionVerification:{run:'old',actions:[{actionId:'a',state:'completed'}]}});
const options={enabled:true,agentsIdle:true,sessionId:'role'};
test('the status says why it cannot be used, and an older run\'s check is not shown as this one\'s',()=>{
 const ok=verificationRetryStatus(fixture(),options);assert.equal(ok.available,true);assert.equal(ok.last,null);
 const same={...fixture(),actionVerification:{run:'r',actions:[]}};assert.equal(verificationRetryStatus(same,options).last.run,'r');
 assert.equal(verificationRetryStatus(fixture(),{...options,agentsIdle:false,agentsWait:'生活会话正在进行一轮'}).reason,'生活会话正在进行一轮');
 assert.match(verificationRetryStatus(fixture(),{...options,enabled:false}).reason,/开启主动行动/);
 assert.match(verificationRetryStatus(fixture(),{...options,running:true}).reason,/当前回合/);
 assert.equal(verificationRetryStatus({choice:{phase:'completed'}},options).reason,'没有待核实的中断动作');
});
async function page(agents){
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'agency-verify-button-')),previous=process.env.DSH_HOME;
 const write=(file,value)=>{const p=path.join(home,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(value));};
 write('censhu-agency/state.json',{version:1,...fixture(),notes:[],worker:{id:'life',role:'role',phase:'ready'}});
 write('censhu-agency/control.json',{version:2,sessionId:'role'});write('characters/censhu/integration.json',{sessionId:'role'});
 write('censhu-inner-life/display-session.json',{sessionId:'life'});write('speak-up-config.json',{总开关:true,试运行:false,目标会话:['role']});
 const routes=new Map(),offs=[],noop=()=>()=>{};
 const ctx={provide(n,v){this[n]=v;},agents,workspaceRegistry:{},tools:{register:noop,guard:noop,get:()=>null},on:noop,cenShuLifeShared:{},cenShuInnerLife:{},
  sessionController:{resolveAgent:()=>null},webServer:{register(r){routes.set(r.path,r);return()=>routes.delete(r.path);}},effect(fn){const off=fn();if(typeof off==='function')offs.push(off);}};
 try{
  process.env.DSH_HOME=home;apply(ctx);await new Promise(setImmediate);let value;
  await routes.get('/censhu-agency/state').handler({method:'GET',headers:{host:'127.0.0.1:1234',origin:'http://127.0.0.1:1234'},socket:{localPort:1234,remoteAddress:'127.0.0.1'}},{writeHead(){},end(v){value=JSON.parse(v);}});
  return value.actionRecovery;
 }finally{for(const off of offs.reverse())off();if(previous===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=previous;fs.rmSync(home,{recursive:true,force:true});}
}
test('sessions DSH has not loaded yet are running nothing, so the check can be made',async()=>{
 assert.equal((await page({get:()=>undefined,roots:()=>[]})).available,true);
 const busy=await page({get:id=>id==='life'?{status:'running',session:{id:'life'}}:undefined,roots:()=>[]});
 assert.equal(busy.available,false);assert.equal(busy.reason,'生活会话正在进行一轮');
});
