// 2026-11-10: long contact history and plain counts (facts only) for the agency round and the contact review.
import test from 'node:test';import assert from 'node:assert/strict';
import {archiveContacts,contactPatterns,contactOutcomes} from './continuity.js';

const H=3600000,DAY=24*H;
// 2026-11-09 is a Monday. Beijing = UTC+8.
const bj=(date,hour)=>Date.parse(date+'T'+String(hour).padStart(2,'0')+':00:00+08:00');
const sent=(run,at,extra={})=>({role:'role',run,topic:'话题'+run,ids:['m'+run],sentAt:at,surface:'qq',...extra});

test('history outlives the 100-row ledger and keeps 90 days',()=>{
 const now=bj('2026-11-09',22),state={awaitingReplies:[]};
 for(let i=0;i<150;i++){state.awaitingReplies.push(sent('r'+i,now-(150-i)*H));archiveContacts(state,now);state.awaitingReplies=state.awaitingReplies.slice(-100);}
 assert.equal(state.awaitingReplies.length,100);
 assert.equal(state.contactHistory.length,150);
 state.contactHistory.push({run:'old',role:'role',sentAt:now-91*DAY,surface:'qq',topic:'很久以前'});
 archiveContacts(state,now);
 assert.ok(!state.contactHistory.some(h=>h.run==='old'));
 assert.deepEqual(state.contactHistory.map(h=>h.sentAt),[...state.contactHistory.map(h=>h.sentAt)].sort((a,b)=>a-b));
});

test('a reply and its judged kind reach the archived row; unsent hand-offs are not archived',()=>{
 const now=bj('2026-11-09',22),state={awaitingReplies:[sent('a',now-2*H),{role:'role',run:'b',topic:'没发出',ids:[],sentAt:now-H}]};
 archiveContacts(state,now);
 assert.deepEqual(state.contactHistory.map(h=>h.run),['a']);
 state.awaitingReplies[0].observed={id:'x',at:now-H,latencyMs:H,text:'好呀',kind:'engaged'};
 archiveContacts(state,now);
 assert.equal(state.contactHistory.length,1);
 assert.deepEqual([state.contactHistory[0].kind,state.contactHistory[0].latencyMs],['engaged',H]);
 assert.equal(state.contactHistory[0].text,undefined,'reply text is not copied into the long history');
});

test('counts per Beijing hour and weekday (no fixed bands or windows), with medians and samples',()=>{
 const now=bj('2026-11-10',9);
 const rows=[
  {run:'1',role:'role',sentAt:bj('2026-11-08',21),surface:'qq',topic:'周末晚上看电影',repliedAt:bj('2026-11-08',22),latencyMs:H,kind:'engaged'},
  {run:'2',role:'role',sentAt:bj('2026-11-09',8),surface:'qq',topic:'早上的天气',repliedAt:bj('2026-11-09',8)+10*60000,latencyMs:10*60000,kind:'brief'},
  {run:'3',role:'role',sentAt:bj('2026-11-09',14),surface:'qq',topic:'下午分享的歌'},
  {run:'4',role:'role',sentAt:bj('2026-11-10',2),surface:'qq',topic:'夜里的念头'},
 ];
 const p=contactPatterns(rows,now);
 assert.deepEqual(p.统计范围,{从:'2026-11-08',到:'2026-11-10',天数:2});
 assert.deepEqual(p.合计,{发出:4,收到来信:2,来信方式:{有内容地接话:1,简短应答:1},回应用时中位分钟:10});
 assert.deepEqual(Object.keys(p.按小时),['2点','8点','14点','21点'],'only hours with contacts, in order');
 assert.equal(p.按小时['21点'].收到来信,1);
 assert.equal(p.按小时['14点'].收到来信,0);
 assert.deepEqual(Object.keys(p.按星期),['周一','周二','周日'],'Monday first');
 assert.equal(p.按星期.周一.发出,2);
 assert.equal(p.按星期.周日.发出,1);
 assert.equal(p.现在,'2026-11-10 周二 9点');
 for(const gone of ['按时段','按工作日周末','一天内发出还没见来信'])assert.equal(p[gone],undefined,gone);
 assert.equal(p.按渠道,undefined,'one channel only');
 assert.deepEqual(p.话题与回应样本[0],{时间:'11-08 周日 21点',话题:'周末晚上看电影',回应:'有内容地接话'});
 assert.equal(p.话题与回应样本[2].回应,'未见来信');
 assert.match(p.说明,/由你自己判断/);
});

test('nothing sent yet gives no section; samples are capped and channels appear when there are several',()=>{
 assert.equal(contactPatterns([],Date.now()),null);
 const now=bj('2026-11-09',22),rows=Array.from({length:60},(_,i)=>({run:String(i),role:'role',sentAt:now-(60-i)*H,surface:i%2?'qq':'douyin',topic:'t'+i}));
 const p=contactPatterns(rows,now);
 assert.equal(p.话题与回应样本.length,40);
 assert.equal(p.话题与回应样本.at(-1).话题,'t59');
 assert.deepEqual(Object.keys(p.按渠道).sort(),['douyin','qq']);
});

test('the short recent summary is unchanged',()=>{
 const r=contactOutcomes([sent('a',1,{observed:{at:2,latencyMs:120000,kind:'question'}}),sent('b',3)]);
 assert.deepEqual([r.最近发出,r.收到来信,r.最近连续未见来信,r.回应用时中位分钟],[2,1,1,2]);
});
