import test from 'node:test';
import assert from 'node:assert/strict';
import {SAFE_DAILY_ROUNDS,roundStatus,chargeRound,needsRecoveryDecision} from './round-budget.js';
import {noteContextOverflow,commitDelivery} from './continuity.js';
test('ordinary rounds have only a high safety ceiling; recovery is recorded separately',()=>{
 const s={rounds:{day:'today',count:24},runtimeRecovery:{id:'r'}};
 assert.ok(roundStatus(s,'today').count<SAFE_DAILY_ROUNDS);assert.equal(needsRecoveryDecision(s),true);
 chargeRound(s,'today',true);assert.equal(s.rounds.count,24);assert.equal(s.rounds.recoveryCount,1);
 s.rounds.count=SAFE_DAILY_ROUNDS;chargeRound(s,'today',true);assert.equal(s.rounds.count,SAFE_DAILY_ROUNDS);
 s.recoveryDecision={recoveryId:'r'};assert.equal(needsRecoveryDecision(s),false);
 chargeRound(s,'tomorrow',false);assert.deepEqual(s.rounds,{day:'tomorrow',count:1,recoveryCount:0});
});
test('recovery exemption survives dispatch, reload and overflow without refunding normal rounds',()=>{
 const s={rounds:{day:'d',count:24,recoveryCount:1},notes:[],pending:{run:'r'}};
 commitDelivery(s,{run:'r',at:1,notes:[],ticket:{roundDay:'d',roundCharged:false,recoveryRound:true}},2);
 const copy=JSON.parse(JSON.stringify(s));noteContextOverflow(copy,3,'d',copy.choice);assert.equal(copy.rounds.count,24);
 const normal={roundDay:'d',roundCharged:true};noteContextOverflow(copy,4,'d',normal);assert.equal(copy.rounds.count,23);
 noteContextOverflow(copy,5,'d',normal);assert.equal(copy.rounds.count,23);
 noteContextOverflow(copy,6,'d',{roundDay:'yesterday',roundCharged:true});assert.equal(copy.rounds.count,23);
});
