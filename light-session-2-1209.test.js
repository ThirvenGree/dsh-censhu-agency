// 2026-12-09 (user: “在回合进行中恢复主运行或者切换到轻量运行，完善下”).
// A resume that arrives while a round of hers is running used to be refused; by then the light run had already ended,
// so nothing ran until the user tried again. Now the resume is taken, her round goes on to its end, and the first
// check after it applies the resume. The light run is told whether a round is running at this moment, so that a switch
// to it in the middle of a round leaves the round alone. Source checks; no session, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
const between = (from, to) => { const a = host.indexOf(from), b = host.indexOf(to, a + 1); return a >= 0 && b > a ? host.slice(a, b) : ''; };

test('a resume while a round is running is taken, kept, and answered as scheduled; only a stopping plugin refuses', () => {
  const handler = between('recoverRuntime:async context=>{', ' }});');
  assert.ok(handler.length > 300 && handler.length < 1800, 'the handler was found');
  const order = ["if(stopped)throw Error('主动回合正在运行、核实动作或停止');", "if(!enabled(bound()))return {status:'disabled'",
    "if(busy||verifyingActions||active||liveHandoff){state.deferredRecovery=context;commit();", "return {status:'scheduled',deferred:true,", 'await applyRecovery(context);', "return {status:'scheduled',checkpoint:"].map(x => handler.indexOf(x));
  assert.ok(order.every(i => i >= 0), order.join(','));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.equal(host.split("if(stopped||busy||verifyingActions||active||liveHandoff)throw Error(").length - 1, 0, 'a running round is no longer a refusal');
  const deferred = handler.slice(handler.indexOf('if(busy||verifyingActions'), handler.indexOf('await applyRecovery'));
  for (const word of ['resumedContext', 'state.runtimeRecovery=', 'nextConsiderAt', 'recoverInterruptedChoice']) assert.equal(deferred.includes(word), false, word + ': nothing of the round in flight is touched when the resume is only taken');
});

test('what a resume does is one function, used at once or after the round; it clears what was kept', () => {
  const body = between(' async function applyRecovery(context){', " ctx.provide('cenShuAgencyRecovery',");
  assert.ok(body.length > 800);
  const order = ["if(state.choice?.phase==='delivered'){", "if(agent?.status!=='idle')throw Error('原生活回合仍在运行');", 'state.runtimeRecovery=context;resumedContext=true;', 'closeLightDone(state.notes,context.lightRun?.due,bound())',
    'state.nextConsiderAt=Date.now();', "log('按当前时间恢复',", 'delete state.deferredRecovery;'].map(x => body.indexOf(x));
  assert.ok(order.every(i => i >= 0), order.join(','));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.equal(host.split('state.runtimeRecovery=context;').length - 1, 1, 'written in one place only');
});

test('the first check after her round applies the resume, before anything else of that check', () => {
  const tick = between(' async function tick(){', ' function loggedBefore(');
  const order = ['if(stopped||busy)return;', "{status='等待启动与中断恢复，原打算保留';return;}busy=true;", 'if(state.deferredRecovery){if(liveHandoff){', 'await applyRecovery(state.deferredRecovery);commit();',
    'if(Date.now()-adapterAudit.at>60000)'].map(x => tick.indexOf(x));
  assert.ok(order.every(i => i >= 0), order.join(','));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  // a round that has not ended is left to the check of the next 20 seconds
  assert.ok(tick.includes("catch(e){status='等原回合结束后按恢复重新考虑 · '+e.message;return;}"));
});

test('the light run is told whether a round is running at this moment', () => {
  assert.match(host, /cueAt:state\.lightCue\?\.at\|\|null,inRound:!!active\|\|!!liveHandoff\};\};/);
});
