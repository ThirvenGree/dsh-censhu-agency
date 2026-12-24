// 2026-11-28 (user: "那就加防护和清理"): a Markdown heading the model put in front of her words is not kept as hers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {stripHeadingLines} from './format-artifacts.js';

test('heading lines are taken out of her words and kept aside; everything else stays as it was', () => {
  const r = stripHeadingLines('# 内容数据与业务逻辑全面梳理\n橘子吃完了，皮收进袋里。\n\n这盒底片跟我耗上了。');
  assert.equal(r.text, '橘子吃完了，皮收进袋里。\n\n这盒底片跟我耗上了。');
  assert.deepEqual(r.removed, ['# 内容数据与业务逻辑全面梳理']);
  assert.deepEqual(stripHeadingLines('## 小标题\n### 又一个\n正文').removed, ['## 小标题', '### 又一个']);
  for (const plain of ['#冬至 吃汤圆了', '今天的#话题#有点好笑', '第 #3 盒底片', '  橘子\n皮']) {
    const k = stripHeadingLines(plain); assert.equal(k.text, plain); assert.deepEqual(k.removed, []);
  }
  assert.equal(stripHeadingLines('# 只有标题').text, '', 'nothing of hers left: the caller keeps nothing');
});

test('the agency keeps her choice without the heading and notes what was taken out', () => {
  const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
  assert.ok(host.includes("import {stripHeadingLines} from './format-artifacts.js';"));
  assert.ok(host.includes("map(b=>stripHeadingLines(b.text))"));
  assert.ok(host.includes("...(removed.length?{removedHeadings:removed}:{})"));
});
