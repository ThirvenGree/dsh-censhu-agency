// 2026-12-08 (user: 改提示，让她用得上). censhu_agency_weigh went unused (26 rounds, 0 calls on 12-06/07): it read as
// something for when she is stuck. Its description and her "what she wants right now" note now say she can draw among
// ways she wants about as much; it stays optional and stays out of anything about 青枔. No network, no model.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');

test('the weigh tool says it is for ways she wants about as much, not only for being stuck', () => {
  assert.ok(host.includes("description:'面前有两件以上都想做、想做的程度差不多，或者一件事有几种做法定不下来时，都可以用它抽一下，不用等到很为难"));
  assert.ok(host.includes('只是参考，不执行任何事，做哪个、做不做仍由你选'));
  assert.ok(host.includes('联不联系青枔、回不回、说什么不用它。'));
  assert.ok(!host.includes("description:'对一件事拿不定主意时用"));
});

test('what she wants right now points to it, and leaves using it to her', () => {
  assert.ok(host.includes('“可以做的”是摆在你面前的几件事，选其中一件、做别的或什么都不做都行。几件都想做、一时定不下来时，可以用 censhu_agency_weigh 按你自己给的想做程度抽一下作参考，用不用由你。'));
});
