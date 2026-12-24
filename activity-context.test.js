import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prepareActivity,eventActivity} from './activity-context.js';

test('activity tool documents stage as the observed current index rather than destination',()=>{
 const host=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.match(host,/stage:\{type:'integer',minimum:0,description:'advance 必填：最近读取到的当前阶段编号/);
 // 2026-11-21：start 也可以填可自主选择的工作事件 id（推特等工作区）。
 assert.match(host,/start 填模板编号，或可自主选择的工作事件 id；工作事件可填 activity 表明想实际做什么；advance\/end 填 ongoing 中正在进行的事件 id/);
});
test('start retains the chosen current activity and uses the event receipt id',()=>{
 const args={action:'start',id:'reading',activity:'翻几页旧书',thought:'再坐一会',minutes:45,judgment:'今晚只读几页'};
 const p=prepareActivity(args,{sessionId:'role',run:'run',now:1000});
 const v=eventActivity(args,{id:'agency:run:reading',endsAt:99e9},p,null,1000);
 assert.equal(v.focusEventId,'agency:run:reading');assert.equal(v.until,2701000);assert.equal(v.thought,args.thought);assert.equal(v.judgment,args.judgment);
});
test('invalid current activity fails before event mutation; ending only expires its own focus',()=>{
 assert.throws(()=>prepareActivity({action:'start',activity:'看书',minutes:0},{now:1000}));
 assert.equal(eventActivity({action:'end'},{id:'book'},null,{focusEventId:'other',until:9000},1000),null);
 assert.equal(eventActivity({action:'end'},{id:'book'},null,{focusEventId:'book',until:9000},1000).until,1000);
 assert.equal(prepareActivity({action:'start',id:'book'},{now:1000}),null);
});
