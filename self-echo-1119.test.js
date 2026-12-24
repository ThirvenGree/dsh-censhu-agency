import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {opportunity,ownEcho,contextParts} from './core.js';
import {collectConsiderations,changeHint} from './considerations.js';

// 2026-11-19: her own round's receipt (life 'social-interaction' with origin 'agency') must not start the next round.
const echo=seq=>({id:'echo'+seq,sequence:seq,kind:'social-interaction',at:seq,data:{eventId:'social:'+seq,name:'自主行动经历',origin:'agency',stageText:'{"source":"self-agency"}'}});
const outside=seq=>({id:'ev'+seq,sequence:seq,kind:'event-start',at:seq,data:{eventId:'leak',name:'工作台上方渗水'}});
const base=(items,focus)=>({snap:{feed:{generation:'g',sequence:items.at(-1)?.sequence??4,items},pace:{},signature:'sig',notices:[],context:{当前自述:focus||null}},state:{lastAt:10e6-300000,cursor:4,generation:'g',signature:'sig',notes:[]}});

test('an echo of her own round does not wake her, with or without a current activity',()=>{
 const now=10e6;
 assert.equal(ownEcho(echo(5)),true);assert.equal(ownEcho(outside(5)),false);
 let {snap,state}=base([echo(5),echo(6)],{截止:now+3600000,留意线索:'物业来',关联事件:'leak'});
 assert.equal(opportunity(snap,state,now),null,'focused: stays in what she is doing');
 ({snap,state}=base([echo(5)]));
 assert.equal(opportunity(snap,state,now),null,'not focused: still no round before the natural time');
 ({snap,state}=base([echo(5)]));
 assert.ok(opportunity(snap,{...state,nextConsiderAt:now-1},now),'natural time still comes');
});

test('real changes, notices and signature changes still wake her; echoes ride along marked as her own',()=>{
 const now=10e6;
 let {snap,state}=base([echo(5),outside(6)]);
 const op=opportunity(snap,state,now);assert.equal(op.reason,'生活有变化');
 assert.equal(op.changes.find(c=>c.观察编号==='echo5').来源,'自己上一轮行动的回执（不是新发生的事）');
 assert.equal(op.changes.find(c=>c.观察编号==='ev6').来源,undefined);
 ({snap,state}=base([echo(5)]));
 assert.equal(opportunity({...snap,notices:[{id:'n'}]},state,now).reason,'新的外部情况');
 assert.equal(opportunity({...snap,signature:'changed'},state,now).reason,'心情、兴趣或打算发生变化');
 assert.equal(opportunity(snap,{...state,notes:[{id:'n',due:now-1}]},now).reason,'续接先前的打算');
});

test('each consideration says what actually changed since it was last sorted',t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'agency-hint-'));t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const write=(name,value)=>{const file=path.join(home,name+'.json');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value));};
 const day=Date.UTC(2026,10,19,0,0),now=day+8*3600000;
 write('cen-shu-life/life-changes',{version:1,generation:'g',sequence:3,items:[{sequence:1,kind:'event-start',at:day+3600000,data:{name:'档案馆漏水'}},{sequence:2,kind:'social-interaction',at:day+3700000,data:{name:'自主行动经历',origin:'agency'}},{sequence:3,kind:'event-start',at:day-3*3600000,data:{name:'更早的事'}}]});
 write('censhu-inner-life/state',{entries:[{id:'d1',at:day+1800000,feeling:'有点手忙脚乱'}]});
 write('censhu-inner-life/inner-state',{current:{at:day-7200000,expiresAt:day-3600000,nextAt:day-3600000}});
 const rows=collectConsiderations(home,{},now),inner=rows.find(x=>x.id==='inner-state');
 assert.match(inner.changeHint,/已过期/);assert.match(inner.changeHint,/新写了 1 篇日记，最近一篇：有点手忙脚乱/);
 assert.match(inner.changeHint,/生活里有 1 条变化，比如：档案馆漏水/,'her own echo and older changes are not counted');
 assert.equal(rows.find(x=>x.id==='interests').changeHint,'没有上次整理的时间记录');
 assert.equal(changeHint({id:'thoughts',lastAt:now-1000,dueAt:0,record:{},diaries:[],feed:[]},now).startsWith('上次整理在'),true);
 const parts=contextParts({context:{待自己考虑的整理:[inner]},changes:[]},[],'run',{});
 assert.match(parts[1].text,/changeHint/);assert.match(parts[1].text,/后台会按原来的节奏自己看一次/);
});
