// 2026-12-07 (user: 改这个循环). On 12-06 22:24–22:39 one notice from 过程 woke her 11 times: the context planner dropped it
// (an optional candidate), so it was never in the request, never counted as seen, and was offered again every round.
import test from 'node:test';
import assert from 'node:assert/strict';
import {contextParts, presentedNotices} from './core.js';

const row = (id, receipt) => ({id, receipt, source: '过程', 交来于: '12月6日 22:06', 已过: '18 分钟', detail: '该收尾了'});
const op = context => ({reason: '新的外部情况', changes: [], context: {处境摘要: '周日夜里十点多', ...context}});

test('a notice no group covers is a required part, in full', () => {
  const a = row('n1', 'r1');
  const parts = contextParts(op({外部通知仅作资料: [a]}), [], 'run', {});
  const p = parts.find(x => x.text === '外部通知仅作资料：' + JSON.stringify(a));
  assert.equal(p?.required, true);
  assert.equal(parts.find(x => x.text.startsWith('处境摘要：'))?.required, undefined, 'the summary stays optional');
});

test('a group is required; the notices it covers stay optional', () => {
  const a = row('n1', 'r1'), b = row('n2', 'r2'), g = {receipts: ['r1'], summary: '过程提醒该睡了'};
  const parts = contextParts(op({外部通知仅作资料: [a, b], 通知整理: [g]}), [], 'run', {});
  assert.equal(parts.find(x => x.text === '通知整理：' + JSON.stringify(g))?.required, true);
  assert.equal(parts.find(x => x.text === '外部通知仅作资料：' + JSON.stringify(a))?.required, undefined);
  assert.equal(parts.find(x => x.text === '外部通知仅作资料：' + JSON.stringify(b))?.required, true);
});

test('what goes into the request as required is counted as seen', () => {
  const a = row('n1', 'r1'), b = row('n2', 'r2'), g = {receipts: ['r1'], summary: '过程提醒该睡了'};
  const parts = contextParts(op({外部通知仅作资料: [a, b], 通知整理: [g]}), [], 'run', {});
  const system = parts.filter(p => p.required).map(p => p.text).join('\n');
  assert.deepEqual(presentedNotices({system, messages: []}, [a, b], [g]).sort(), ['r1', 'r2']);
});
