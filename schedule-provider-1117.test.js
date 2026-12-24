// 2026-11-17: agency items for the life plugin's 节奏复核.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {agencyScheduleProvider} from './schedule-provider.js';
const MIN=60000;
test('next consideration, deferred considerations and note reminders move; choices stay hers',()=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'agency-schedule-'));
 try{
  fs.mkdirSync(path.join(home,'cen-shu-life'));fs.writeFileSync(path.join(home,'cen-shu-life','rhythm.json'),JSON.stringify({plan:{values:{innerMinimumMinutes:40}}}));
  const now=Date.parse('2026-11-17T10:00:00+08:00');let commits=0;
  const s={lastAt:now-10*MIN,considerations:{drawing:{nextAt:now+60*MIN,waitForChange:false},reflection:{nextAt:null,waitForChange:true}},notes:[{id:'n1',text:'给青枔带饵块',notBefore:now+120*MIN,revision:2}]};
  const p=agencyScheduleProvider({state:()=>s,commit:()=>commits++,home,now:()=>now});
  const items=p.list(now);
  assert.deepEqual(items.map(i=>i.id),['consider','consideration:drawing','note:n1']);assert.equal(items[0].at,now+30*MIN,'last + 40 minutes from the rhythm');
  p.apply('consider',{action:'later',at:now+90*MIN});assert.equal(s.nextConsiderAt,now+90*MIN);
  p.apply('consider',{action:'cancel'});assert.equal(s.nextConsiderAt,now+130*MIN);
  p.apply('consider',{action:'change',note:'快到午饭，可以想想吃什么',reason:'r'});assert.equal(s.scheduleFocus.text,'快到午饭，可以想想吃什么');
  p.apply('consideration:drawing',{action:'earlier',at:now+20*MIN});assert.equal(s.considerations.drawing.nextAt,now+20*MIN);
  assert.throws(()=>p.apply('consideration:reflection',{action:'earlier',at:now+5*MIN}),/不在等时间/);
  p.apply('note:n1',{action:'cancel'});assert.equal(s.notes[0].notBefore,null);assert.equal(s.notes[0].revision,3);assert.equal(s.notes[0].text,'给青枔带饵块');
  assert.ok(commits>=5);
  const host=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
  assert.match(host,/if\(state\.scheduleFocus\)\{op\.context\.节奏提示=/);assert.match(host,/registerSchedule\(agencyScheduleProvider\(/);assert.match(host,/scheduleUnregister\?\.\(\)/);
 }finally{fs.rmSync(home,{recursive:true,force:true});}
});

test('agency considerations see her city\'s real-world situation when the life plugin has a fresh one',()=>{
 assert.match(fs.readFileSync(new URL('./host.js',import.meta.url),'utf8'),/const rw=ctx\.cenShuLifeShared\?\.status\?\.\(\)\?\.realWorld;if\(rw\)op\.context\.真实世界=rw;/);
});

test('agency considerations see running processes; due or blocked ones are only reminders',()=>{
 const src=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.match(src,/op\.context\.进行中的过程=\{说明:/);assert.match(src,/只是提醒，怎么收尾、要不要结束由你自己决定/);
});

test('agency considerations see her world record (people, places, things, money, relationship)',()=>{
 assert.match(fs.readFileSync(new URL('./host.js',import.meta.url),'utf8'),/const world=ctx\.cenShuLifeShared\?\.status\?\.\(\)\?\.world;if\(world\)op\.context\.她的世界=world;/);
});
