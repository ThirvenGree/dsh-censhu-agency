import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {salvageLeakedParameters} from './leaked-parameters.js';

const F = ['timing', 'reflection', 'question', 'questionQuote', 'eventIds', 'observationIds'];

test('the 11-24 diary: timing written after a stray </reflection> comes back as a field', () => {
  const out = salvageLeakedParameters({reflection: '这种晚上没什么可说的，就是坐着，把字一行行看过去。</reflection>\n<parameter name="timing">{"validMinutes":120,"nextReflectionMinutes":300,"windowEndMinutes":400}', question: '页脚的铅笔线浅得快看不见了'}, F);
  assert.equal(out.reflection, '这种晚上没什么可说的，就是坐着，把字一行行看过去。');
  assert.deepEqual(out.timing, {validMinutes: 120, nextReflectionMinutes: 300, windowEndMinutes: 400});
  assert.equal(out.question, '页脚的铅笔线浅得快看不见了');
});

test('several leaked blocks, arrays parsed, fields that did arrive are kept', () => {
  const out = salvageLeakedParameters({reflection: 'a</reflection>\n<parameter name="question">为什么</parameter>\n<parameter name="eventIds">["e1"]</parameter>', questionQuote: '原样'}, F);
  assert.deepEqual(out, {reflection: 'a', question: '为什么', eventIds: ['e1'], questionQuote: '原样'});
  assert.equal(salvageLeakedParameters({reflection: 'b</reflection><parameter name="question">别的</parameter>', question: '原问题'}, F).question, '原问题');
  assert.equal(salvageLeakedParameters({reflection: '只有收尾标签</reflection>'}, F).reflection, '只有收尾标签');
});

test('ordinary text is left exactly as it is', () => {
  for (const args of [{reflection: '正常的日记  '}, {reflection: '她说<parameter name="x">是网页原文</parameter>里的话'}, {reflection: '结尾<parameter name="x">y</parameter>'}, {reflection: 7}]) assert.equal(salvageLeakedParameters(args, F), args);
});

test('the diary tool cleans its arguments before handing them to inner life', () => {
  const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
  const at = host.indexOf("name:'censhu_agency_diary'");
  const body = host.slice(at, host.indexOf('receiveAgencyDiary(', at));
  assert.match(body, /a=salvageLeakedParameters\(a,\['timing','reflection','question','questionQuote','eventIds','observationIds'\]\);/);
});
