// 2026-11-16: contacts that provably sent nothing are settled instead of blocking the agency forever.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {contactNotSent,CONTACT_PRE_HANDOFF_ERRORS} from './contact-settle.js';
const err=text=>({isError:true,content:[{type:'text',text}]});
const run='d8a922a9',T=s=>Date.parse('2026-11-15T'+s+'+08:00');
// The two calls that blocked the agency from 11-15 16:50 on.
const busy={name:'censhu_agency_contact',runId:'agency:'+run,at:T('16:50:58'),finishedAt:T('16:50:58')};
const cut={name:'censhu_agency_contact',runId:'agency:'+run,at:T('16:54:11'),finishedAt:T('16:56:16')};
const handoff={id:'h',run,at:T('16:54:48'),calls:{},tracking:false};

test('the real 11-15 calls: "主会话正忙" and a handoff cut off by a restart with no send call',()=>{
 assert.equal(contactNotSent(busy,err('Error: 主会话正忙'),{handoff,runs:[run],mainIdle:true}).verification,'contact-not-sent');
 const r=contactNotSent(cut,err('Error: tool call aborted'),{handoff,runs:[run],mainIdle:true});
 assert.equal(r.verification,'contact-not-sent');assert.equal(r.receipt.outcome,'没有发出');assert.equal(r.receipt.handoffId,'h');
});

test('anything short of proof stays unknown',()=>{
 const o={handoff,runs:[run],mainIdle:true};
 assert.equal(contactNotSent(cut,null,{...o,handoff:{...handoff,calls:{c1:'mcp__snowluma__qq_send_message'}}}),null,'a send was attempted');
 assert.equal(contactNotSent(cut,null,{...o,handoff:{...handoff,calls:{c1:'mcp__snowluma__qq_reply'}}}),null);
 assert.equal(contactNotSent(cut,null,{...o,handoff:{...handoff,tracking:true}}),null,'turn still going');
 assert.equal(contactNotSent(cut,null,{...o,mainIdle:false}),null,'QQ session busy');
 assert.equal(contactNotSent(cut,err('Error: tool call aborted'),{...o,runs:['other']}),null,'handoff of another run, aborted is not pre-handoff');
 assert.equal(contactNotSent(cut,null,{runs:[run],mainIdle:true}),null,'no result, no handoff');
 assert.equal(contactNotSent({...busy,name:'censhu_agency_activity'},err('Error: 主会话正忙'),o),null,'other tools untouched');
 assert.equal(contactNotSent(cut,{isError:false,content:[{type:'text',text:'主会话已接受，尚未确认发送'}]},{runs:[run],mainIdle:true}),null);
});

test('a handoff of its own decides it even when the error text looks pre-handoff',()=>{
 assert.equal(contactNotSent(cut,err('Error: 交接前处境已变化'),{handoff:{...handoff,calls:{c:'qq_send_message'}},runs:[run],mainIdle:true}),null);
});

test('every error the contact tool throws before handing off is in the list',()=>{
 const src=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 const start=src.indexOf("name:'censhu_agency_contact'"),end=src.indexOf('reserveContact(',start);assert.ok(start>0&&end>start);
 const thrown=[...src.slice(start,end).matchAll(/throw Error\('([^']+)'\)/g)].map(m=>m[1]);
 assert.ok(thrown.length>=5);for(const t of thrown)assert.ok(CONTACT_PRE_HANDOFF_ERRORS.some(e=>t.startsWith(e)),t);
 assert.match(src,/reconcileAgencyActions\(.*,current,mainAgent,settle\);/);
});
