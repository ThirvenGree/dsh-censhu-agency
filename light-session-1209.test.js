// 2026-12-09 (user: “醒着的段在会话里做，短暂醒来现在也算成醒着”，“生活会话里面的回合不计入上限”).
// While the background is paused and the light run is on, the rounds go on in the life session for the stretches she
// is awake; the life plugin says when (lightSessionRounds). Asleep, and without the light run, everything waits as
// before. What the light run wrote while she slept always reaches the round that follows. No network, no session.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {recoveryStatus, LIGHT_STATUS, LIGHT_SESSION_STATUS} from './recovery-decision.js';
import {contextParts} from './core.js';

const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
const between = (from, to) => { const a = host.indexOf(from), b = host.indexOf(to, a + 1); return a >= 0 && b > a ? host.slice(a, b) : ''; };

test('the status shown: asleep or no hand-over as before; awake in the session, what the round is doing', () => {
  assert.equal(recoveryStatus(true, '岑舒正在自主决定', true, true, true), LIGHT_SESSION_STATUS + ' · 岑舒正在自主决定');
  assert.equal(recoveryStatus(true, '等待启动与中断恢复，原打算保留', false, true, true), LIGHT_SESSION_STATUS);
  assert.equal(recoveryStatus(true, '等待连接', false, true, true), LIGHT_SESSION_STATUS);
  assert.equal(recoveryStatus(true, '岑舒正在自主决定', true, true, false), LIGHT_STATUS);
  assert.equal(recoveryStatus(true, '岑舒正在自主决定', true, false, true), '等待启动与中断恢复，原打算保留', 'no light run: the session flag alone opens nothing');
  assert.equal(recoveryStatus(false, '岑舒正在自主决定', true, true, true), '岑舒正在自主决定');
});

test('the gate: a paused background lets the round loop through only when the life plugin says she is awake in the session', () => {
  const tick = between(' async function tick(){', ' function loggedBefore(');
  assert.ok(tick.length > 5000);
  const order = ["const lightRounds=!!ctx.cenShuLifeShared.runtimeRecovery?.().pending&&ctx.cenShuLifeShared.lightSessionRounds?.()===true;",
    "if(ctx.cenShuLifeShared.runtimeRecovery?.().pending&&!lightRounds){status='等待启动与中断恢复，原打算保留';return;}busy=true;"].map(x => tick.indexOf(x));
  assert.ok(order.every(i => i >= 0) && order[0] < order[1], order.join(','));
  assert.equal(host.split('runtimeRecovery?.().pending){status=').length - 1, 0, 'the old gate that let nothing through is gone');
  // the stale "look again after a recovery" context is for a real resume, not for these rounds
  assert.ok(tick.includes('if(!lightRounds&&(resumedContext||snap.gatewayAt>(state.lastGatewayAt||0))){op.context.恢复后重新审视='));
});

test('the cue of the light run: a round now, with what it wrote; taken off when the round is delivered; old ones lapse', () => {
  const tick = between(' async function tick(){', ' function loggedBefore(');
  const order = ["const lightCue=lightRounds&&state.lightCue&&now-state.lightCue.at<6*3600000?state.lightCue:null;",
    "if(!op&&lightCue)op={changes:[],matched:[],context:snap.context,", "if(!op){status='等待生活变化、自己的提醒或自然空当';return;}",
    "if(lightCue)op.context={...op.context,轻量运行交来的这一段:lightCue.facts};", "else if(lightRounds)op.context={...op.context,主运行暂停着:",
    "if(lightCue&&state.lightCue===lightCue)delete state.lightCue;commit();}"].map(x => tick.indexOf(x));
  assert.ok(order.every(i => i >= 0), order.join(','));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  const note = tick.slice(tick.indexOf('主运行暂停着:'), tick.indexOf('主运行暂停着:') + 200);
  assert.equal(/不要|禁止|比如|例如/.test(note), false, 'the line she reads has none of those words');
});

test('lightSessionCue: only in the light run, only when the agency is on, facts kept for the next round; it starts nothing itself', () => {
  const body = between(' function lightSessionCue(', ' const lightSessionState=');
  assert.ok(body.length > 200 && body.length < 1200, 'the function was found');
  const order = ["lightRunActive?.()!==true)return {status:'not-light'}", "return {status:'disabled'}", "throw Error('交来的这一段无效')", 'state.lightCue={at:Date.now(),', "return {status:'queued'}"].map(x => body.indexOf(x));
  assert.ok(order.every(i => i >= 0), order.join(','));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  for (const word of ['followup', 'tick()', 'log(']) assert.equal(body.includes(word), false, word + ': no round is started and nothing is written to her day here');
  assert.match(host, /ctx\.provide\('cenShuAgencyRecovery',\{settleInterrupted,lightContact,lightWorkspace,contactFacts,lightSessionCue,lightSession:lightSessionState,/);
  assert.match(host, /const lightSessionState=\(\)=>\{const role=bound\(\);return \{busy:lightBusy\(\),enabled:/);
});

test('what the light run wrote while she slept is a required part of the round that follows', () => {
  const facts = {说明: '主运行暂停着，轻量运行开着', 这之前: ['23:59–07:25 睡着'], 此刻: {在做: '刚醒'}};
  const pages = {}, parts = contextParts({context: {手头的事: [], 轻量运行交来的这一段: facts}, changes: []}, [], 'run', pages);
  const part = parts.find(p => typeof p.text === 'string' && p.text.startsWith('轻量运行交来的这一段：'));
  assert.ok(part && part.required === true && part.priority === 89);
  assert.ok(part.text.includes('23:59–07:25 睡着'));
  const plain = contextParts({context: {手头的事: [], 主运行暂停着: '轻量运行开着：你醒着的时候照常在这里自己过'}, changes: []}, [], 'run', {}).find(p => typeof p.text === 'string' && p.text.startsWith('主运行暂停着：'));
  assert.ok(plain && plain.priority === 89 && !plain.required);
});
