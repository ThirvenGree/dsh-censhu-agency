// 2026-12-06 (user: “都修”). At 18:23 a censhu_agency_activity call was refused with “可在1至1440分钟后重新考虑”. A count
// written as text or with a fraction is now read as whole minutes; a missing or out-of-range one names the field, and both
// refusals still count as made before any change.
import test from 'node:test';
import assert from 'node:assert/strict';
import {nextWindow} from './integration.js';
import {ACTIVITY_PRE_EFFECT_ERRORS} from './own-settle.js';

test('minutes written as text or with a fraction are read as whole minutes', () => {
  assert.equal(nextWindow('90', 0), 90 * 60000);
  assert.equal(nextWindow(29.6, 0), 30 * 60000);
});

test('a missing or out-of-range count names the field, and the refusal is known to change nothing', () => {
  for (const [v, re] of [[undefined, /^没有写 minutes/], [0, /^minutes 要是 1 至 1440 的整数/], [2000, /^minutes 要是/], ['soon', /^minutes 要是/]]) {
    assert.throws(() => nextWindow(v, 0), error => re.test(error.message) && ACTIVITY_PRE_EFFECT_ERRORS.some(text => error.message.includes(text)));
  }
});
