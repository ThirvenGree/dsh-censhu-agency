// 2026-11-28 (an outside review; user: "完成其他的" → "模型来处理会更动态的，就交给Gemini" → "还有写摘要啊，选什么这些都是"):
// the due upkeep: a required fact index, no program-made digest; each row in full is its own optional candidate for the
// context planner, and stays readable in the pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import {contextParts, considerationIndex} from './core.js';

const big = {exitSnapshot: {moods: 'x'.repeat(5000)}, currentSnapshot: {moods: 'y'.repeat(3000)}, id: 'resume-1', gapMs: 9};
const rows = [
  {id: 'reflection', label: '反思', revision: 'r1', tool: 'censhu_agency_activity', args: {action: 'reflection'}, lastAt: 1, dueAt: 2, reason: '之前计划的考虑时间已到；是否整理仍由你决定',
    changeHint: '原定 11/28 22:32 再看；'.repeat(40), recovery: big, error: '', unanswered: {revision: 'r1', run: 'run-0', at: 5, count: 2}, decision: null},
  {id: 'drawing', label: '画画', revision: 'r2', tool: 'censhu_agency_activity', args: {action: 'start', id: 'drawing-inspiration'}, lastAt: 3, dueAt: 4, reason: '可结合当前经历决定是否需要整理',
    changeHint: '有新的灵感', recovery: null, error: '接口超时', previousFailure: {at: 1, error: 'x'}, unanswered: null, decision: {at: 7, reason: '等画完这张再说', nextAt: 99}},
];

test('the index holds facts only, and every row in full is a candidate of its own', () => {
  const pages = {}, parts = contextParts({context: {待自己考虑的整理: rows}, changes: []}, [], 'run', pages);
  const req = parts.find(p => p.required && p.text.startsWith('有些整理'));
  assert.ok(req.text.includes('censhu_agency_consider'), 'how to defer is still said');
  const index = JSON.parse(req.text.slice(req.text.indexOf('['), req.text.lastIndexOf(']') + 1));
  assert.deepEqual(index[0], {id: 'reflection', label: '反思', revision: 'r1', tool: 'censhu_agency_activity', args: {action: 'reflection'}, lastAt: 1, dueAt: 2, reason: '之前计划的考虑时间已到；是否整理仍由你决定', changeHint: rows[0].changeHint, unanswered: 2, recovery: true});
  assert.deepEqual(index[1].decided, {at: 7, nextAt: 99}); assert.equal(index[1].failed, true);
  assert.ok(!req.text.includes('x'.repeat(50)) && !req.text.includes('等画完这张再说') , 'no snapshot and none of her free text in the required part; what changed (changeHint) stays');
  assert.ok(req.text.length < 2500);
  const full = parts.filter(p => String(p.key || '').startsWith('agency:consideration:'));
  assert.deepEqual(full.map(p => p.key), ['agency:consideration:reflection:r1', 'agency:consideration:drawing:r2']);
  assert.ok(full.every(p => !p.required && p.owner === 'agency' && p.priority === 80));
  assert.ok(full[0].text.includes('x'.repeat(5000)) && full[1].text.includes('等画完这张再说'), 'each row whole, unclipped: the planner decides its form');
  assert.equal(parts.filter(p => p.text.startsWith('待自己考虑的整理：')).length, 0, 'not offered a second time in the old form');
  assert.equal(pages['待自己考虑的整理'].length, 2, 'still readable by id in the pages');
});

test('unanswered, deferred and failed stay apart in the index', () => {
  assert.equal(considerationIndex({id: 'a', unanswered: {count: 3}}).unanswered, 3);
  assert.deepEqual(considerationIndex({id: 'a', decision: {at: 1, waitForChange: true, reason: '等新消息'}}).decided, {at: 1, waitForChange: true});
  assert.equal(considerationIndex({id: 'a', error: 'boom'}).failed, true);
  const plain = considerationIndex({id: 'a'});
  assert.ok(!('unanswered' in plain) && !('decided' in plain) && !('failed' in plain) && !('recovery' in plain));
});
