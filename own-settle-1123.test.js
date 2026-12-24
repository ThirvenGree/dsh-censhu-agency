// 2026-11-23 (user: "censhu_agency_activity · 结果未知，不重做", and "核实并重试" changed nothing).
// An activity call that stopped before it changed anything is settled as "没有改动"; anything else stays unknown.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {ownToolNoEffect,noEffect,NO_EFFECT_MARK,ACTIVITY_PRE_EFFECT_ERRORS} from './own-settle.js';
import {acceptActionVerification} from './continuity.js';

const row={actionId:'a1',name:'censhu_agency_activity',callId:'c1',state:'uncertain',at:1000,finishedAt:1200};
const error=text=>({isError:true,content:[{type:'text',text}]});

test('an error the tool marked as having changed nothing settles the call',()=>{
 const e=noEffect(Error('请简要写下当前活动和念头'));assert.ok(e.message.endsWith(NO_EFFECT_MARK));assert.equal(noEffect(e).message.split(NO_EFFECT_MARK).length,2,'marked once');
 const s=ownToolNoEffect(row,error('Error: 新加的一种校验'+NO_EFFECT_MARK));
 assert.equal(s.verification,'own-tool-no-effect');assert.deepEqual(s.receipt,{outcome:'没有改动',reason:'工具在改动任何东西之前就停下了：新加的一种校验'});
});

test('a result from before the mark existed settles only on an error this tool throws before any change',()=>{
 assert.equal(ownToolNoEffect(row,error('Error: 事件已结束')).receipt.reason,'工具在改动任何东西之前就停下了：事件已结束');
 for(const text of ACTIVITY_PRE_EFFECT_ERRORS)assert.ok(ownToolNoEffect(row,error('Error: '+text)),text);
 assert.equal(ownToolNoEffect(row,error('Error: EPERM: operation not permitted, rename')),null,'a failure that may have happened halfway stays unknown');
 assert.equal(ownToolNoEffect(row,error('Error: 动作未受理')),null,'the pet may have been asked already');
 assert.equal(ownToolNoEffect(row,{isError:false,content:[{type:'text',text:'{"ok":true}'}]}),null,'a result that is not an error is not this case');
 assert.equal(ownToolNoEffect({...row,name:'mcp__snowluma__qq_send_message'},error('Error: 事件已结束')),null,'only the plugin\'s own activity tool');
 assert.equal(ownToolNoEffect({...row,name:'censhu_agency_contact'},error('Error: 事件已结束')),null);
 assert.equal(ownToolNoEffect({...row,at:undefined},error('Error: 事件已结束')),null);
});

test('when the session no longer has the result, the plugin\'s own row for that very call is the evidence',()=>{
 const history=[
  {at:900,run:'r1',type:'调用工具',detail:'censhu_agency_activity · 动作 end'},
  {at:1150,run:'r1',type:'工具报错',detail:'censhu_agency_activity · Error: 事件已结束'},
  {at:1150,run:'r2',type:'工具报错',detail:'censhu_agency_activity · Error: 事件已结束'},
  {at:60000,run:'r1',type:'工具报错',detail:'censhu_agency_activity · Error: 事件已结束'},
  {at:1160,run:'r1',type:'工具报错',detail:'censhu_agency_recovery · Error: 恢复批次已变化'}];
 assert.equal(ownToolNoEffect(row,undefined,{history,runs:['r1']}).verification,'own-tool-no-effect');
 assert.equal(ownToolNoEffect(row,undefined,{history,runs:['r9']}),null,'another round\'s row is not evidence');
 assert.equal(ownToolNoEffect(row,undefined,{history:[...history,{at:1300,run:'r1',type:'工具报错',detail:'censhu_agency_activity · Error: 生活模板编号无效'}],runs:['r1']}),null,'two errors of this tool in the same seconds: which is this call cannot be told');
 assert.equal(ownToolNoEffect(row,undefined,{history:[{at:1150,run:'r1',type:'工具返回',detail:'censhu_agency_activity · 已记录'}],runs:['r1']}),null);
 assert.equal(ownToolNoEffect(row,undefined),null);
});

test('once settled, the interrupted round moves on instead of waiting for verification for good',()=>{
 const state={choice:{run:'r1',phase:'verify',needsVerification:true,actionStarted:true}};
 const unknown={actions:[{actionId:'a1',name:'censhu_agency_activity',state:'uncertain',verification:'unknown-no-replay'}],unknown:1};
 assert.equal(acceptActionVerification(state,'r1',unknown,5),false);assert.equal(state.choice.phase,'verify');
 const settled={actions:[{actionId:'a1',name:'censhu_agency_activity',state:'completed',verification:'own-tool-no-effect',outcome:'没有改动'}],unknown:0};
 assert.equal(acceptActionVerification(state,'r1',settled,6),true);assert.deepEqual([state.choice.phase,state.choice.needsVerification],['retry',false]);
});

test('the tool marks its own errors only while nothing has been changed yet, and the life plugin says which of its errors touched nothing',()=>{
 const host=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 const start=host.indexOf("name:'censhu_agency_activity'"),end=host.indexOf('async function dispatchWorkspace(',start),tool=host.slice(start,end);
 assert.ok(start>0&&end>start);
 assert.match(tool,/async execute\(a,exec\)\{let changed=false;try\{/);assert.match(tool,/\}catch\(error\)\{throw changed\?error:noEffect\(error\);\}\}/);
 // the flag goes up before each thing the tool changes
 for(const before of ['return await dispatchWorkspace(','const result=ctx.cenShuInnerLife.requestAgencyReflection(',"save(path.join(home,'censhu-agency/current.json'),value);",'const result=await petApi?.agencyMotion?.(a.motion);if(!result?.ok)','const result=await petApi?.agencySay?.(a.thought);','const result=await ctx.cenShuInnerLife.agencyDevelop(a.action);','const result=await ctx.cenShuInnerLife.agencyReview(a.action);'])
  assert.ok(tool.includes('changed=true;'+before),before);
 assert.match(tool,/catch\(error\)\{if\(error\?\.noEffect!==true\)changed=true;throw error;\}\n?\s*changed=true;/);
 assert.match(host,/contactNotSent\(row,result,\{[^}]*\}\)\|\|ownToolNoEffect\(row,result,\{history:state\.history,runs:\[choice\.run,choice\.thread\]\}\)/);
 const life=fs.readFileSync(process.env.LIFE_PLUGIN_ROOT?path.resolve(process.env.LIFE_PLUGIN_ROOT,'lib/shared-context.js'):new URL('../dsh-cen-shu-life/lib/shared-context.js',import.meta.url),'utf8');
 for(const text of ['主动控制未绑定','事件已结束','事件不存在或已结束，请重新读取当前事件；未推进任何阶段','已是最后阶段'])assert.ok(life.includes("throw noChange('"+text+"')"),text);
 assert.match(life,/const noChange=message=>Object\.assign\(Error\(message\),\{noEffect:true\}\);/);
});
