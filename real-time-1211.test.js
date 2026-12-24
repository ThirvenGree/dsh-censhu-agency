// 2026-12-11 (用户：“去查并修”). Time goes by the real clock: a thing she sets down is being done until its time is up, and she
// is called when it ends; a round's tool calls seen again after a restart are not written into her day twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prepareActivity,shownActivity} from './activity-context.js';
import {opportunity} from './core.js';

const now=Date.parse('2026-12-11T11:18:00+08:00'),MIN=60000;
const prev={sessionId:'s',run:'r1',at:now-MIN,until:now+24*MIN,activity:'走到文献路那家米线店买一碗米线'};

test('something else set down in the same round before the first one is due asks how far the first really got',()=>{
 assert.throws(()=>prepareActivity({action:'set',activity:'端着碗回到馆里坐在台阶上吃',changed:'买到了',minutes:30},{sessionId:'s',run:'r1',now,previous:prev}),e=>e.timeAhead===true&&/从 11:17 开始，预计做到 11:42，现在才 11:18（过了 1 分钟）/.test(e.message));
 const v=prepareActivity({action:'set',activity:'回馆里接着数表',changed:'同事喊她回去',happened:'走到半路被叫回去了',minutes:20},{sessionId:'s',run:'r1',now,previous:prev});
 assert.deepEqual([v.before.happened,v.before.minutes,v.before.plannedUntil],['走到半路被叫回去了',1,prev.until]);
 assert.match(shownActivity(v).上一件,/实际做了约 1 分钟/);
 const same=prepareActivity({action:'set',activity:'走到文献路那家米线店，买小碗的',minutes:24},{sessionId:'s',run:'r1',now,previous:prev});assert.equal(same.revised,1,'the same thing said again is an update');
 const nearly=prepareActivity({action:'set',activity:'吃米线',changed:'到了',minutes:20},{sessionId:'s',run:'r1',now:prev.until-MIN,previous:prev});assert.ok(!nearly.before,'its time was all but up');
 const other=prepareActivity({action:'set',activity:'看一眼手机上的消息',changed:'手机响了',minutes:5},{sessionId:'s',run:'r2',now,previous:prev});
 assert.equal(other.before.byClock,true,'another round: broken off, the minutes kept by the clock');assert.match(other.before.happened,/到这时做了约 1 分钟/);
});

test('she is called when what she is doing is expected to end, unless she chose when to be called',()=>{
 const snap={signature:'a',feed:{generation:'g',sequence:8,items:[]},pace:{innerMergeSeconds:60,innerMinimumMinutes:45},context:{},doing:{until:now+24*MIN,at:now-MIN,sessionId:'s'}};
 const state={lastAt:now,cursor:8,generation:'g',signature:'a',notes:[]};
 assert.equal(opportunity(snap,state,now+10*MIN),null,'still doing it');
 assert.equal(opportunity(snap,state,now+25*MIN).reason,'手头的事到时候了');
 assert.equal(opportunity(snap,{...state,nextConsiderAt:now+40*MIN},now+25*MIN),null,'a time she chose is kept');
 assert.equal(opportunity({...snap,doing:{...snap.doing,until:now-5*MIN}},state,now+25*MIN),null,'what ended before the last round does not call her again');
});

test('the host looks at the day archive before writing a tool call again; the tool says time goes by the clock',()=>{
 const src=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.match(src,/function loggedBefore\(field,value\)\{[^\n]*\n[^\n]*\n[^\n]*\n   try\{const seen=active\.archived\|\|=/);
 assert.match(src,/时间按真实的钟点往前走：set 的事从这一刻开始/);
});
