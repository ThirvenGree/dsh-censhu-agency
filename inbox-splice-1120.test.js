// 2026-11-20: a prompt queued while the life session was busy is recorded as agent/inbox/spliced. Recovery after a
// restart and the delivery checks must recognise it like user/message (it blocked recovery on 11-20).
import test from 'node:test';
import assert from 'node:assert/strict';
const {eventCarriesRun,snapshotHas,recoverInterruptedChoice}=await import('./continuity.js');
const run='6c975b77-d52a-4d98-a45b-5dfa75230060';
const spliced={type:'agent/inbox/spliced',seq:43897,data:{target:'next-turn',start:0,inserted:[{id:run,role:'user',source:{kind:'plugin:dsh-censhu-agency'}}]}};
test('a queued (spliced) prompt counts as delivered',()=>{
 assert.equal(eventCarriesRun(spliced,run),true);
 assert.equal(eventCarriesRun({type:'user/message',data:{source:{agencyId:run}}},run),true);
 assert.equal(eventCarriesRun({...spliced,data:{inserted:[{id:'other'}]}},run),false);
 assert.equal(eventCarriesRun({type:'tool/call',data:{id:run}},run),false);
 assert.equal(snapshotHas([spliced],run),true);
});
test('recovery finds the spliced prompt: a finished turn keeps the choice, an unfinished one is reconsidered',()=>{
 const choice={phase:'delivered',run};
 assert.equal(recoverInterruptedChoice(choice,[spliced,{type:'turn/start'},{type:'turn/end'}],1),choice,'turn ended: settle normally');
 const resumed=recoverInterruptedChoice(choice,[spliced,{type:'turn/start'}],1);
 assert.equal(resumed.phase,'retry');assert.ok(!resumed.needsVerification);
 const called=recoverInterruptedChoice(choice,[spliced,{type:'turn/start'},{type:'tool/call'}],1);
 assert.equal(called.phase,'verify');assert.equal(called.needsVerification,true);
 assert.throws(()=>recoverInterruptedChoice(choice,[{type:'turn/start'}],1),/没有核对到原机会/,'truly absent still blocks');
});
