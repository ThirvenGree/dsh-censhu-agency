// 2026-12-08 (外部审查：模块之间的交接)
//   主动进行 → 生活经历   a row the life plugin could not take is handed over later from the day archive, wherever it is by then
//   主动进行 → 独处日记   every row on how a sending stands goes with the diary, however many tool rows came after it
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {appendDayRow} from './day-log.js';
import {handOver,readMark,SETTLED} from './life-handover.js';
import {diaryActions,SEND_STATUS} from './diary-actions.js';

const at=s=>Date.parse(s+'+08:00');
const fixture=t=>{const home=fs.mkdtempSync(path.join(os.tmpdir(),'agency-handover-'));t.after(()=>fs.rmSync(home,{recursive:true,force:true}));return home;};
const row=(time,n,more={})=>({timelineId:'t'+n,at:at(time),type:'自主活动',detail:'第 '+n+' 件事',run:'r1',...more});
const life=()=>{const got=[];let ready=true,full=0;return {got,set ready(v){ready=v;},set fullAfter(n){full=n;},offer(r){if(!ready)return {status:'not-ready'};if(full&&got.length>=full)return {status:'queue-full'};if(got.includes(r.timelineId))return {status:'known'};if(r.type==='机会等待')return {status:'filtered'};got.push(r.timelineId);return {status:'queued'};}};};

test('rows the life side could not take are handed over later, though far more than 150 came after',t=>{
 const home=fixture(t),l=life(),now=at('2026-12-08T20:00:00');
 for(let i=1;i<=400;i++)appendDayRow(home,row('2026-12-08T10:00:00',i,{at:at('2026-12-08T10:00:00')+i*1000}));
 l.ready=false;
 let r=handOver(home,x=>l.offer(x),{now});
 assert.equal(r.stalled,'not-ready');assert.equal(r.handed,0);assert.deepEqual(readMark(home),{day:'2026-12-08',offset:0});
 l.ready=true;
 r=handOver(home,x=>l.offer(x),{now,limit:1000});
 assert.equal(r.stalled,'');assert.equal(r.handed,400);assert.equal(r.taken,400);assert.equal(l.got.length,400);assert.equal(l.got[0],'t1');assert.equal(l.got[399],'t400');
 assert.equal(handOver(home,x=>l.offer(x),{now}).handed,0,'nothing is gone over twice');
 appendDayRow(home,row('2026-12-08T19:00:00',401));
 r=handOver(home,x=>l.offer(x),{now});assert.equal(r.handed,1);assert.equal(l.got.at(-1),'t401');
});

test('a pass stops at the first row that cannot be taken now and the next one begins with it',t=>{
 const home=fixture(t),l=life(),now=at('2026-12-08T20:00:00');
 for(let i=1;i<=10;i++)appendDayRow(home,row('2026-12-08T12:00:00',i,{at:at('2026-12-08T12:00:00')+i*1000,...(i===3?{type:'机会等待'}:{})}));
 l.fullAfter=4;
 let r=handOver(home,x=>l.offer(x),{now});
 assert.equal(r.stalled,'queue-full');assert.deepEqual(l.got,['t1','t2','t4','t5']);assert.equal(r.handed,5,'four taken and one the life side leaves out');
 l.fullAfter=0;
 r=handOver(home,x=>l.offer(x),{now});assert.equal(r.stalled,'');assert.deepEqual(l.got,['t1','t2','t4','t5','t6','t7','t8','t9','t10']);
 // an error on the life side is "not now", never "done"
 appendDayRow(home,row('2026-12-08T13:00:00',11));
 r=handOver(home,()=>{throw Error('生活插件还没加载');},{now});assert.equal(r.stalled,'not-ready');
 r=handOver(home,x=>l.offer(x),{now});assert.equal(l.got.at(-1),'t11');
});

test('the mark goes on through the days; the first pass looks back 24 hours and no further',t=>{
 const home=fixture(t),l=life(),now=at('2026-12-08T20:00:00');
 appendDayRow(home,row('2026-12-06T09:00:00',1));
 appendDayRow(home,row('2026-12-07T08:00:00',2));    // older than 24 hours at the first pass
 appendDayRow(home,row('2026-12-07T21:00:00',3));
 appendDayRow(home,row('2026-12-08T09:00:00',4));
 let r=handOver(home,x=>l.offer(x),{now});
 assert.deepEqual(l.got,['t3','t4']);assert.equal(r.day,'2026-12-08');
 // a long stop: three days of rows, all handed over when the life side is back, with the day they belong to
 l.ready=false;
 appendDayRow(home,row('2026-12-09T09:00:00',5));appendDayRow(home,row('2026-12-10T09:00:00',6));appendDayRow(home,row('2026-12-12T09:00:00',7));
 const later=at('2026-12-12T20:00:00');
 assert.equal(handOver(home,x=>l.offer(x),{now:later}).stalled,'not-ready');
 l.ready=true;
 const seen=[];r=handOver(home,x=>{seen.push([x.timelineId,later-x.at>24*3600000]);return l.offer(x);},{now:later});
 assert.deepEqual(seen,[['t5',true],['t6',true],['t7',false]]);assert.deepEqual(l.got,['t3','t4','t5','t6','t7']);assert.equal(r.day,'2026-12-12');
});

test('a pass has a size and the next one carries on; a broken line is passed over',t=>{
 const home=fixture(t),l=life(),now=at('2026-12-08T20:00:00');
 for(let i=1;i<=5;i++)appendDayRow(home,row('2026-12-08T12:00:00',i,{at:at('2026-12-08T12:00:00')+i*1000}));
 fs.appendFileSync(path.join(home,'censhu-agency','days','2026-12-08.jsonl'),'{"timelineId":\n');
 appendDayRow(home,row('2026-12-08T12:30:00',6));
 assert.equal(handOver(home,x=>l.offer(x),{now,limit:2}).handed,2);
 assert.equal(handOver(home,x=>l.offer(x),{now,limit:2}).handed,2);
 handOver(home,x=>l.offer(x),{now});assert.deepEqual(l.got,['t1','t2','t3','t4','t5','t6']);
 assert.ok(['queued','known','filtered','invalid','too-old'].every(x=>SETTLED.has(x)));assert.equal(SETTLED.has('not-ready'),false);assert.equal(SETTLED.has('queue-full'),false);
});

test('a diary is given every row on how a sending stands, and the latest of the other tool rows',()=>{
 const t0=at('2026-12-08T15:00:00'),rows=[];
 rows.push({timelineId:'a',at:t0,type:'发送已调用 · 缺平台回执',detail:'qq_send',run:'r1'});
 for(let i=1;i<=30;i++)rows.push({timelineId:'k'+i,at:t0+i*1000,type:i%7?'工具返回':'工具报错',detail:'第 '+i+' 次',run:'r1'});
 rows.push({timelineId:'b',at:t0+40000,type:'QQ 平台回查确认',detail:'消息编号 12345678 的发送账号和私聊对象均已核对',run:'r1'});
 rows.push({timelineId:'x',at:t0+500,type:'QQ 已确认发出',detail:'别的回合',run:'r2'});
 rows.push({timelineId:'c',at:t0+50000,type:'岑舒的选择或总结',detail:'不属于行动回执',run:'r1'});
 const out=diaryActions([...rows,...rows.slice(0,5)],'r1');   // the same rows from the archive and from the working history
 assert.equal(out.length,14);assert.deepEqual(out[0],{at:t0,type:'发送已调用 · 缺平台回执',detail:'qq_send'});
 assert.equal(out.at(-1).type,'QQ 平台回查确认');
 assert.deepEqual(out.slice(1,13).map(x=>x.detail),Array.from({length:12},(_,i)=>'第 '+(19+i)+' 次'));
 assert.deepEqual(diaryActions(rows,''),[]);assert.ok(SEND_STATUS.includes('中断动作核实'));
});

test('host: the handover runs from the archive on every tick, and the diary uses the full list',()=>{
 const host=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.match(host,/if\(!stopped\)handOverToLife\(\);/);
 assert.match(host,/handOver\(home,row=>offerLife\(row,true\),\{now\}\)/);
 assert.match(host,/if\(!SETTLED\.has\(offerLife\(row,false\)\?\.status\)\)handoverAt=0;/);
 assert.match(host,/actions:diaryActions\(runRows\(active\.run\),active\.run\)\}\);/);
 assert.match(host,/refreshAgencyDiaryActions\?\.\(\{sessionId:row\.sessionId,run,actions:diaryActions\(runRows\(run\),run\)\}\)/);
 assert.doesNotMatch(host,/\.slice\(-12\)\.map\(\(\{at,type,detail\}\)/);
});
