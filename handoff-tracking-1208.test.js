// 2026-12-08 (用户截图：QQ 会话里发送都报“主动联系已变化，暂缓生成”→“一起处理下”). The mark that says the QQ session's
// running turn is the hand-over was switched off by the context the host and the memory plugins put in as user messages,
// so every send she made in that turn was refused, none was recorded, and the tool told her the hand-over was accepted.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {trackHandoff, noteSendFailure, handoffOutcome, contactNotSent} from './contact-settle.js';

const user = (id, source) => ({type: 'user/message', data: {id, role: 'user', source, content: []}});
const SEND = 'mcp__snowluma__qq_send_message';

test('the events of the 22:19 turn, in the order the session log has them: the mark stays on until the turn ends', () => {
  const hand = {id: 'env-1', role: 'main', run: 'r1', calls: {}, planRefs: [], at: 1};
  assert.equal(trackHandoff(hand, user('env-1', {kind: 'plugin:dsh-censhu-agency', agencyId: 'r1'})), true); assert.equal(hand.tracking, true);
  for (const source of [{kind: 'runtime-context', form: 'snapshot', sections: []}, {kind: 'plugin:dsh-engram', form: 'snapshot', sections: []}, {kind: 'time-context', form: 'snapshot', sections: []},
    {kind: 'dsh-mnemon', form: 'memory-snapshot', snapshot: {}}, {kind: 'dsh-mnemon', form: 'recall'}, {kind: 'skill-catalog', form: 'catalog'}, {kind: 'repeat-tool-reminder', form: 'notice'}]) {
    assert.equal(trackHandoff(hand, user('ctx-' + source.kind + source.form, source)), false, source.kind + ' ' + source.form); assert.equal(hand.tracking, true);
  }
  assert.equal(trackHandoff(hand, user('env-1', {kind: 'plugin:dsh-censhu-agency', agencyId: 'r1'})), false, 'seen again: nothing to save');
});

test('somebody writing into the QQ session turns the mark off, as before; so does another plugin\'s own turn', () => {
  const hand = {id: 'env-1', calls: {}, tracking: true};
  assert.equal(trackHandoff(hand, user('m-9', {kind: 'user', rpcId: 'x'})), true); assert.equal(hand.tracking, false);
  assert.equal(trackHandoff(hand, user('ctx', {kind: 'runtime-context', form: 'snapshot'})), false); assert.equal(hand.tracking, false, 'context does not turn it back on');
  const other = {id: 'env-2', calls: {}, tracking: true};
  assert.equal(trackHandoff(other, user('s-1', {kind: 'speak-up', agencyId: 'z'})), true); assert.equal(other.tracking, false);
  const fresh = {id: 'env-3', calls: {}};
  assert.equal(trackHandoff(fresh, user('m-1', {kind: 'user'})), false); assert.equal(fresh.tracking, undefined, 'never on: nothing to save');
  assert.equal(trackHandoff(fresh, {type: 'tool/call', data: {}}), false); assert.equal(trackHandoff(null, user('x', {})), false);
  // the message may carry its id inside data.message
  assert.equal(trackHandoff(fresh, {type: 'user/message', data: {message: {id: 'env-3', source: {kind: 'plugin:dsh-censhu-agency'}}}}), true); assert.equal(fresh.tracking, true);
});

test('what she is told after the turn: only what the record of that turn shows', () => {
  const none = handoffOutcome({id: 'e', calls: {c0: 'censhu_look'}});
  assert.equal(none.sent, false); assert.match(none.text, /^主会话已接受这次交接，那一轮里没有做发送动作：这次联系没有发出。$/);
  assert.equal(handoffOutcome(null).sent, false, 'the hand-over is no longer this one: nothing on record');
  const hand = {id: 'e', calls: {c1: SEND, c2: SEND, c3: 'mcp__snowluma__qq_get_history'}};
  const refused = {toolCallId: 'c1', isError: true, content: [{type: 'text', text: 'Error: 主动联系已变化，\n暂缓生成'}]};
  assert.equal(noteSendFailure(hand, refused), true); assert.equal(hand.failed.c1, 'Error: 主动联系已变化， 暂缓生成');
  assert.equal(noteSendFailure(hand, {toolCallId: 'c3', isError: true, content: 'x'}), false, 'not a send');
  assert.equal(noteSendFailure(hand, {toolCallId: 'c2', isError: false, content: []}), false);
  assert.equal(handoffOutcome(hand).sent, null, 'one send has no error on record: QQ\'s receipt decides'); assert.equal(handoffOutcome(hand).text, '主会话已接受，尚未确认发送');
  noteSendFailure(hand, {toolCallId: 'c2', isError: true, content: [{type: 'text', text: 'Error: 超时'}]});
  const all = handoffOutcome(hand);
  assert.equal(all.sent, false); assert.equal(all.tried, 2);
  assert.equal(all.text, '主会话已接受这次交接，那一轮里发送了 2 次，工具每次都报错（最后一次：Error: 超时），没有一条得到发出的回执。');
  for (const text of [none.text, all.text]) { assert.match(text, /^主会话已接受/, 'the light run reads this as handed over'); assert.doesNotMatch(text, /不要|禁止|比如|例如/); }
});

test('a hand-over whose sends were recorded is not settled as "nothing was sent" by the old rule', () => {
  const row = {name: 'censhu_agency_contact', at: 10, finishedAt: 100};
  const hand = {id: 'e', run: 'r1', at: 20, tracking: false, calls: {c1: SEND}, failed: {c1: 'Error'}};
  assert.equal(contactNotSent(row, {}, {handoff: hand, runs: ['r1'], mainIdle: true}), null, 'a send was made: stays with the check against QQ');
  assert.equal(contactNotSent(row, {}, {handoff: {...hand, calls: {}}, runs: ['r1'], mainIdle: true}).verification, 'contact-not-sent');
});

test('host.js: the mark, the failures and the answer go through these', () => {
  const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
  assert.match(host, /import \{contactNotSent,trackHandoff,noteSendFailure,handoffOutcome\} from '\.\/contact-settle\.js';/);
  assert.match(host, /if\(e\.type==='user\/message'&&trackHandoff\(hand,e\)\)commit\(\);/);
  assert.doesNotMatch(host, /hand\.tracking=\[d\.id,m\.id\]\.includes\(hand\.id\)/);
  assert.match(host, /if\(e\.type==='tool\/result'\)\{if\(noteSendFailure\(hand,m\)\)commit\(\);const receipt=sendReceipt\(/);
  assert.match(host, /if\(e\.type==='turn\/end'\)\{hand\.tracking=false;commit\(\);\}/, 'the end of the turn still turns it off');
  assert.match(host, /const outcome=handoffOutcome\(state\.handoff\?\.id===envelope\?state\.handoff:null\);/);
  assert.match(host, /log\('主动联系已交接','等待QQ平台回执'\);return outcome\.text;/);
  assert.match(host, /const handed=\/主会话已接受\/\.test\(text\)/, 'the light run still recognises a hand-over by these words');
});
