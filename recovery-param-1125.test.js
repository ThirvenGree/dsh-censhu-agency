// 2026-11-25：中断恢复提交时，模型把后面的参数写进了 analysis 正文（用 </analysis> 收尾），字段没传到。
// 用 11-24 晚上真实日志里的几种写法核对：取回字段、正文去掉这些标签；工具参数里短字段排在前面。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { recoveryDecision, salvageTrailingParameters } from './recovery-decision.js';

const ctx = { id: 'd6b3792d-4d33-4746-8adb-582a996b5bb1' }, now = Date.parse('2026-11-24T13:43:00Z');
const body = '此刻周二 21:43，夜。台灯下就着热水翻《旧方志》剩下的小半本，看到十一点多就收。';

test('写进正文末尾的 reconsiderMinutes 取回来，正文去掉标签', () => {
  const r = recoveryDecision(ctx, { analysis: body + '</analysis>\n<parameter name="reconsiderMinutes">90</parameter>\n' }, 'run', now, { shownId: ctx.id });
  assert.equal(r.reconsiderAt, now + 90 * 60000);
  assert.equal(r.analysis, body);
});

test('几个参数一起写进去：已知字段取回，不认识的只删掉', () => {
  const a = salvageTrailingParameters({ analysis: body + '</analysis>\n<parameter name="minutes">90</parameter>\n<parameter name="reconsiderMinutes">60</parameter>\n' });
  assert.equal(a.reconsiderMinutes, 60); assert.equal(a.minutes, undefined); assert.equal(a.analysis, body);
  const b = salvageTrailingParameters({ analysis: body + '</analysis>\n<parameter name="reconsiderAt">1795533220000</parameter>\n<parameter name="reconsiderMinutes">90</parameter>\n' });
  assert.equal(b.reconsiderMinutes, 90); assert.equal(b.reconsiderAt, 1795533220000);
  const c = salvageTrailingParameters({ analysis: body + '</analysis>\n<parameter name="recoveryId">' + ctx.id });
  assert.equal(c.recoveryId, ctx.id, '结尾标签缺了也认');
});

test('字段已经正常传了，正文里同名的不覆盖它', () => {
  const r = salvageTrailingParameters({ reconsiderMinutes: 30, analysis: body + '</analysis>\n<parameter name="reconsiderMinutes">90</parameter>' });
  assert.equal(r.reconsiderMinutes, 30); assert.equal(r.analysis, body);
});

test('正常的正文不动；真的没填还是报缺少', () => {
  const plain = { analysis: body, reconsiderMinutes: 45 };
  assert.equal(salvageTrailingParameters(plain), plain);
  assert.throws(() => recoveryDecision(ctx, { analysis: body }, 'run', now, { shownId: ctx.id }), /缺少 reconsiderMinutes/);
});

test('工具参数里 reconsiderMinutes 排在 analysis 前面', () => {
  const src = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
  assert.match(src, /name:'censhu_agency_recovery'[^]*?required:\['reconsiderMinutes','analysis'\],properties:\{reconsiderMinutes:/);
});
