// 2026-12-06 (dsh-cen-shu-life docs/real-world-research-8-20261206.md; user: “那除了重启都做”, “感觉例子只会有负面作用”).
// Her own turns get one way of writing drawn from the lots the life plugin keeps, as a suggestion beside what she has in
// hand, and the fixed example sentence is out of the tool's description.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = f => fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8');

test('a way of writing is drawn for her own turn from the life plugin’s lots', () => {
  const core = src('core.js');
  assert.match(core, /get\('cen-shu-life\/wording-habits'\)/);
  assert.match(core, /这一次可以这样写:x\.way\.slice\(0,100\)\+'（只是一个建议/);
  assert.match(core, /Number\(w\.wayNone\)/, 'the chance of none is counted in the draw');
  assert.ok(core.indexOf('这一次可以这样写') < core.indexOf('手头的事', core.indexOf('这一次可以这样写')), 'it sits before what she has in hand');
});

test('the fixed example sentence is out of the tool description', () => {
  assert.ok(!src('host.js').includes('想看看这些天有没有人找我'));
});
