// 2026-11-29 (user: 都改). A censhu_agency_consider call failed with "待考虑事项已变化，请重新读取" at 18:59, DSH restarted
// before the round ended, and "核实并重试" (four times) left it "结果未知，不重做": only contact and activity calls could be
// settled, so the round stayed "待核实" and no later round started. A consider call that stopped before storing her decision
// is settled as "没有改动" now; anything else stays unknown and is never replayed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ownToolNoEffect,noEffect,NO_EFFECT_MARK,CONSIDER_PRE_EFFECT_ERRORS,ACTIVITY_PRE_EFFECT_ERRORS} from './own-settle.js';
import {decideConsideration} from './considerations.js';

const row={actionId:'a6',name:'censhu_agency_consider',callId:'c6',state:'uncertain',at:1000,finishedAt:1100};
const error=text=>({isError:true,content:[{type:'text',text}]});

test('the stuck call of 11-29: the plugin\'s own error row settles it when the session no longer has the result',()=>{
 const history=[
  {at:990,run:'r1',type:'调用工具',detail:'censhu_agency_consider'},
  {at:1050,run:'r1',type:'工具报错',detail:'censhu_agency_consider · Error: 待考虑事项已变化，请重新读取'}];
 const s=ownToolNoEffect(row,undefined,{history,runs:['r1']});
 assert.equal(s.verification,'own-tool-no-effect');
 assert.deepEqual(s.receipt,{outcome:'没有改动',reason:'工具在改动任何东西之前就停下了：待考虑事项已变化，请重新读取'});
 assert.equal(ownToolNoEffect(row,undefined,{history,runs:['r2']}),null,'another round\'s row is not evidence');
});

test('each tool settles only on its own errors from before any change, or on the mark',()=>{
 for(const text of CONSIDER_PRE_EFFECT_ERRORS)assert.ok(ownToolNoEffect(row,error('Error: '+text)),text);
 assert.ok(ownToolNoEffect(row,error('Error: 新的一种校验'+NO_EFFECT_MARK)),'marked by the tool');
 assert.equal(ownToolNoEffect(row,error('Error: 事件已结束')),null,'an activity error is not evidence for consider');
 assert.equal(ownToolNoEffect({...row,name:'censhu_agency_activity'},error('Error: 待考虑事项已变化，请重新读取')),null,'nor the other way round');
 for(const text of ACTIVITY_PRE_EFFECT_ERRORS)assert.ok(ownToolNoEffect({...row,name:'censhu_agency_activity'},error('Error: '+text)),text);
 assert.equal(ownToolNoEffect(row,error('Error: EPERM: operation not permitted')),null,'an unknown failure stays unknown');
 assert.equal(ownToolNoEffect(row,{isError:false,content:[{type:'text',text:'{"revision":"1"}'}]}),null);
 assert.equal(ownToolNoEffect({...row,name:'censhu_agency_note'},error('Error: 待考虑事项已变化，请重新读取')),null,'only the two tools');
});

test('every error consider throws comes before her decision is stored, and is marked as such',()=>{
 const rows=[{id:'thoughts',revision:'r2'}],state={considerations:{}};
 assert.throws(()=>decideConsideration(state,rows,{id:'thoughts',revision:'r1',reason:'明晚再看',waitForChange:true}),/待考虑事项已变化，请重新读取/);
 assert.throws(()=>decideConsideration(state,rows,{id:'thoughts',revision:'r2',reason:' ',waitForChange:true}),/请说明自己的决定或不确定之处/);
 assert.throws(()=>decideConsideration(state,rows,{id:'thoughts',revision:'r2',reason:'明晚再看',nextAt:5},10),/请给出未来考虑时间，或等待新证据/);
 assert.deepEqual(state.considerations,{},'nothing stored by a failed call');
 assert.equal(decideConsideration(state,rows,{id:'thoughts',revision:'r2',reason:'明晚再看',waitForChange:true},10).revision,'r2');
 assert.ok(state.considerations.thoughts);
 // the texts in the list are the ones the code throws
 const src=fs.readFileSync(new URL('./considerations.js',import.meta.url),'utf8'),host=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 for(const text of CONSIDER_PRE_EFFECT_ERRORS)assert.ok(src.includes("throw Error('"+text+"')")||host.includes("throw Error('"+text+"')"),text);
 const start=host.indexOf("name:'censhu_agency_consider'"),tool=host.slice(start,host.indexOf("name:'censhu_agency_activity'",start));
 assert.ok(start>0);
 assert.match(tool,/let result;try\{[\s\S]*result=decideConsideration\(state,collectConsiderations\(home,state\),a\);\}catch\(error\)\{throw noEffect\(error\);\}/);
 assert.ok(noEffect(Error('待考虑事项已变化，请重新读取')).message.endsWith(NO_EFFECT_MARK));
});
