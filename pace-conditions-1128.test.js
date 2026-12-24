// 2026-11-28 (user: "4和6就按这个建议"): when she sets her pace she may say which kinds of change can wait and which
// should call her; without that the third of the natural gap still applies.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {changeGroup,CHANGE_GROUPS} from './core.js';
test('kinds of change are grouped the way she names them',()=>{
 assert.deepEqual(['event-stage','event-start','process-result','world-offscreen','world-offscreen-outcome','social-interaction','douyin-watch','bili-glance','runtime-recovery'].map(changeGroup),['life-event','life-event','process','world','world','social','watch','watch','other']);
 assert.deepEqual(CHANGE_GROUPS,['life-event','process','world','social','watch','other']);
});
test('the opportunity check reads canWait and wakeFor before the default gap; the pace tool stores them',()=>{
 const core=fs.readFileSync(new URL('./core.js',import.meta.url),'utf8'),host=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.ok(core.includes("const woken=!!(pc&&minorOnly&&Array.isArray(pc.wakeFor)&&pc.wakeFor.some(g=>groups.has(g)));"));
 assert.ok(core.includes("[...groups].every(g=>pc.canWait.includes(g))&&now<(state.nextConsiderAt||pc.until))return null;"));
 assert.ok(core.includes("if(!woken&&pace?.callPacing===true&&state.lastAt&&minorOnly&&after<minorGapMs&&now<schedule.nextNaturalAt)return null;"));
 assert.ok(host.includes("canWait:{type:'array',items:{type:'string',enum:CHANGE_GROUPS}") && host.includes("...(kinds(a.wakeFor)?.length?{wakeFor:kinds(a.wakeFor)}:{})"));
});
