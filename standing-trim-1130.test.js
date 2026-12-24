// 2026-11-30 (user: 常驻裁剪). Requests on the display session that the current round's projection does not cover are
// trimmed with the same limits; other sessions and the round's own requests are left alone. No DSH runtime needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {standingHistoryRequest,HISTORY_LIMITS} from './request-history.js';

const turn=(i)=>[
 {id:'u'+i,role:'user',source:{kind:'plugin:dsh-censhu-agency'},content:[{type:'text',text:'第'+i+'轮'}]},
 {id:'a'+i,role:'assistant',content:[{type:'text',text:'回'+i}]}];
const history=n=>Array.from({length:n},(_,i)=>turn(i)).flat();

test('a resumed round on the display session goes out trimmed',()=>{
 const options={sessionId:'session-life',messages:history(HISTORY_LIMITS.turns+40)};
 const out=standingHistoryRequest(options,{executionId:'life'});
 assert.notEqual(out,options);
 assert.equal(out.messages.filter(m=>m.role==='user').length,HISTORY_LIMITS.turns);
 assert.equal(out.messages.at(-1).id,options.messages.at(-1).id,'the newest turn stays');
 assert.equal(out.sessionId,options.sessionId);
});

test('the planner-chosen number of turns wins',()=>{
 const out=standingHistoryRequest({sessionId:'life',messages:history(12)},{executionId:'life',turns:3});
 assert.deepEqual(out.messages.filter(m=>m.role==='user').map(m=>m.id),['u9','u10','u11']);
});

test('display-only turns are dropped using the session events',()=>{
 const display={id:'d1',role:'user',source:{kind:'censhu-inner-life',displayEntryId:'e'},content:[{type:'text',text:'展示'}]};
 const shown={id:'d2',role:'assistant',content:[{type:'text',text:'展示正文'}]};
 const events=[{type:'turn/start'},{type:'user/message',data:display},{type:'assistant/message',data:{message:shown}},{type:'turn/end'}];
 const out=standingHistoryRequest({sessionId:'life',messages:[display,shown,...history(2)]},{executionId:'life',events});
 assert.deepEqual(out.messages.map(m=>m.id),['u0','a0','u1','a1']);
});

test('other sessions and the current round are left to their own handling',()=>{
 const other={sessionId:'role',messages:history(HISTORY_LIMITS.turns+5)};
 assert.equal(standingHistoryRequest(other,{executionId:'life'}),other);
 const own={sessionId:'life',messages:history(HISTORY_LIMITS.turns+5)};
 assert.equal(standingHistoryRequest(own,{executionId:'life',activeRun:'u3'}),own);
 const small={sessionId:'life',messages:history(2)};
 assert.equal(standingHistoryRequest(small,{executionId:'life'}),small,'nothing to trim: the same object');
 assert.equal(standingHistoryRequest(small,{executionId:undefined}),small,'no display session known yet');
});

test('host.js registers it for the plugin lifetime, after the round projection',async()=>{
 const src=(await import('node:fs')).readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.ok(src.includes("id:'censhu-agency-history:standing',priority:11"));
 assert.ok(src.includes("id:'censhu-agency-history:'+run,priority:10"));
});
