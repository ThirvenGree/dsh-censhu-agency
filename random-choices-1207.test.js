// 2026-12-07 (user: 全部都做（含 C）). What she is shown comes in an order drawn each half hour, the older things she has going
// are drawn, and when she cannot make up her mind one of her ways is drawn as a reference. No network, no model.
import test from 'node:test';
import assert from 'node:assert/strict';
import {shownOrder, shownPick} from './core.js';
import {weighWays} from './weigh.js';

test('the order is the same within a half hour and keeps every item', () => {
  const list = Array.from({length: 8}, (_, i) => ({id: 'x' + i}));
  const t = Date.parse('2026-12-07T15:01:00+08:00');
  const a = shownOrder(list, 'k', t), b = shownOrder(list, 'k', t + 10 * 60000);
  assert.deepEqual(a, b);
  assert.deepEqual(a.map(x => x.id).sort(), list.map(x => x.id).sort());
  const orders = new Set(Array.from({length: 12}, (_, i) => shownOrder(list, 'k', t + i * 30 * 60000).map(x => x.id).join()));
  assert.ok(orders.size > 1, 'another half hour, another order');
  assert.equal(shownOrder([{id: 'one'}], 'k', t).length, 1);
});

test('of many things, the newest half is always there and the rest are drawn from the older ones', () => {
  const list = Array.from({length: 20}, (_, i) => ({事: 'e' + i}));
  const p = shownPick(list, 12, 'o', Date.parse('2026-12-07T15:00:00+08:00'));
  assert.equal(p.length, 12);
  assert.deepEqual(p.slice(-6).map(x => x.事), ['e14', 'e15', 'e16', 'e17', 'e18', 'e19']);
  assert.ok(p.slice(0, 6).every(x => Number(x.事.slice(1)) < 14));
  assert.deepEqual(shownPick(list.slice(0, 5), 12, 'o', 0).length, 5);
});

test('her ways are drawn by how much she wants each; it is a reference, and 青枔 is never drawn for', () => {
  const r = weighWays('下午做什么', [{way: '去洱海边走走', want: 70}, {way: '在家把画画完', want: 30}], () => 0.5);
  assert.equal(r.这一刻更想做的, '去洱海边走走'); assert.match(r.说明, /由你自己定/);
  assert.equal(weighWays('下午做什么', [{way: 'a', want: 70}, {way: 'b', want: 30}], () => 0.8).这一刻更想做的, 'b');
  assert.throws(() => weighWays('下午做什么', [{way: 'a', want: 70}]), /至少写两种/);
  assert.throws(() => weighWays('要不要联系青枔', [{way: '发', want: 50}, {way: '不发', want: 50}]), /由你自己定/);
  assert.throws(() => weighWays('', [{way: 'a', want: 1}, {way: 'b', want: 1}]), /哪件事/);
});
