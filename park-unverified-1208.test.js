// 2026-12-08 (用户：等核实时只拦同一件事，其余照常进行). An interrupted round with unknown results no longer stops the
// whole agency (11-29 about 2.5 hours, 12-06 about 1.7 hours): it is parked with its calls, only the very same call
// waits for the check, and "核实并重试" works on the parked one. No network, no model.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {runCalls,parkUnverified,sameUnverified,verifyTarget,verificationRetryStatus,acceptActionVerification,unverifiedPart,unverifiedContacts,actionSignature} from './continuity.js';

const run='r1';
const events=[
 {type:'user/message',data:{id:'r0'}},{type:'tool/call',data:{name:'write',arguments:{file:'old.txt'}}},{type:'turn/end',data:{}},
 {type:'user/message',data:{id:run}},
 {type:'tool/call',data:{name:'censhu_read_memory',arguments:{q:'x'}}},
 {type:'tool/call',data:{name:'censhu_agency_contact',arguments:'{"content":"今天看到一只很胖的猫"}'}},
 {type:'tool/call',data:{name:'censhu_agency_note',arguments:{action:'keep',text:'明天去买菜'}}},
 {type:'turn/end',data:{reason:{kind:'error'}}},
 {type:'tool/call',data:{name:'write',arguments:{file:'later.txt'}}}];
const passive=name=>name==='censhu_read_memory';
const state=()=>({choice:{run,thread:run,sessionId:'role',phase:'verify',actionStarted:true,needsVerification:true,at:1000,reason:'想起猫'},handoff:{run,id:'h'},history:[]});

test('the calls of that round are kept; reads, other rounds and what came after its end are not',()=>{
 const calls=runCalls(events,run,{passive});
 assert.deepEqual(calls.map(c=>c.name),['censhu_agency_contact','censhu_agency_note']);
 assert.equal(calls[0].content,'今天看到一只很胖的猫');
});

test('parked: the round in front is free, the very same call is refused, anything else is not',()=>{
 const s=state();parkUnverified(s,{calls:runCalls(events,run,{passive}),now:2000});
 assert.equal(s.choice,null);assert.equal(s.unverified.length,1);assert.equal(s.unverified[0].handoff.id,'h');
 assert.ok(sameUnverified(s,'censhu_agency_contact',{content:'今天看到一只很胖的猫'}));
 assert.ok(sameUnverified(s,'censhu_agency_note',{text:'明天去买菜',action:'keep'}),'key order does not matter');
 assert.equal(sameUnverified(s,'censhu_agency_contact',{content:'晚上吃什么'}),null);
 assert.equal(sameUnverified(s,'censhu_agency_note',{action:'keep',text:'后天去买菜'}),null);
 assert.equal(actionSignature('qq_send_private',{text:'a',token:'1'}),actionSignature('qq_send_private',{text:'a',token:'2'}));
 assert.deepEqual(unverifiedContacts(s).map(c=>c.内容),['今天看到一只很胖的猫']);
});

test('the check works on the parked one; once it is checked she is told once and the call is free again',()=>{
 const s=state();parkUnverified(s,{calls:runCalls(events,run,{passive}),now:2000});
 s.choice={run:'r2',sessionId:'role',phase:'completed'};
 assert.equal(verifyTarget(s).run,run);
 const st=verificationRetryStatus(s,{enabled:true,agentsIdle:true,sessionId:'role'});assert.equal(st.available,true);assert.equal(st.run,run);
 assert.equal(acceptActionVerification(s,run,{actions:[{name:'censhu_agency_contact',state:'uncertain'}],unknown:1},3000),false);
 assert.ok(sameUnverified(s,'censhu_agency_contact',{content:'今天看到一只很胖的猫'}),'still unknown: still refused');
 const p1=unverifiedPart(s,'r3');assert.ok(p1.required);assert.match(p1.text,/还在等核实/);assert.match(p1.text,/很胖的猫/);
 assert.equal(acceptActionVerification(s,run,{actions:[{name:'censhu_agency_contact',state:'completed',outcome:'没有发出'},{name:'censhu_agency_note',state:'completed'}],unknown:0},4000),true);
 assert.equal(s.choice.run,'r2','the round in front is left alone');
 assert.equal(sameUnverified(s,'censhu_agency_contact',{content:'今天看到一只很胖的猫'}),null);
 assert.equal(verifyTarget(s),null);
 const p2=unverifiedPart(s,'r4');assert.match(p2.text,/后来核实了/);assert.match(p2.text,/没有发出/);
 assert.ok(unverifiedPart(s,'r4'),'the same round may assemble again');
 assert.equal(unverifiedPart(s,'r5'),null,'told once, then gone');assert.equal(s.unverified.length,0);
});

test('the round goes on instead of waiting; the contact review sees what may already have gone out',()=>{
 const src=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.ok(!src.includes("waiting('中断动作结果待核实，请用核实并重试；不会开启新任务绕过原账本');return;"));
 assert.match(src,/parkUnverified\(state,\{calls,now\}\)/);
 assert.match(src,/sameUnverified\(state,exec\.name,exec\.arguments\)/);
 assert.match(src,/unconfirmed:unverifiedContacts\(state\)/);
 assert.match(src,/const u=unverifiedPart\(state,run\);if\(u\)parts\.push\(u\);/);
 assert.match(src,/const choice=verifyTarget\(state\),parked=choice!==state\.choice/);
});
