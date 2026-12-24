// 2026-11-15: how many agency turns stay is the life context planner's (model's) historyTurns.
import test from 'node:test';import assert from 'node:assert/strict';
import {agencyRequestHistory,historyLimitsFor,HISTORY_LIMITS} from './request-history.js';

const turn=i=>[{role:'user',id:'t'+i,source:{kind:'plugin:dsh-censhu-agency'},content:'内部主动机会'+i},{role:'assistant',id:'a'+i,content:'回应'+i}];
const history=n=>Array.from({length:n},(_,i)=>turn(i)).flat();

test('a valid model decision sets the turn count and lifts the fixed character bound',()=>{
 assert.deepEqual(historyLimitsFor(3),{turns:3,chars:Infinity});
 for(const bad of [null,undefined,0,-1,2.5,'3'])assert.strictEqual(historyLimitsFor(bad),HISTORY_LIMITS);
});

test('the decided turn count is what stays',()=>{
 const kept=agencyRequestHistory(history(10),new Set(),historyLimitsFor(3));
 assert.deepEqual(kept.filter(m=>m.role==='user').map(m=>m.id),['t7','t8','t9']);
 const more=agencyRequestHistory(history(40),new Set(),historyLimitsFor(35));
 assert.equal(more.filter(m=>m.role==='user').length,35,'more than the old fixed 30 when the model asks for it');
 const fallback=agencyRequestHistory(history(40),new Set());
 assert.equal(fallback.filter(m=>m.role==='user').length,30,'without a decision the fixed bound still applies');
});
