// 2026-12-09 (用户：检查下桌宠的碎碎念 → 就这样改). Since the agency took the pet over, the pet's own timed lines are paused
// and she was to speak through censhu_agency_activity action=pet with thought, but the tool never said so: not one
// “桌宠已接受台词” in any day log. The description now says what pet does; when, whether and what stay hers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');

test('the activity tool tells her the pet can show a line, and leaves the choice to her', () => {
  assert.match(source, /pet 让它做一个动作（motion），或者把 thought 里的一句话显示在它头上的气泡里，对方在桌面上会看到；说不说、什么时候说、说什么由你定。/);
  assert.match(source, /thought:\{type:'string',description:'记下活动时是你此刻心里挂着的念头；action=pet 时是要显示在桌宠气泡里的那句话'\}/);
});

test('no sample line, no rate: nothing in the description tells her what or how often to say', () => {
  const start = source.indexOf('桌宠是你在对方电脑桌面上的样子'), part = source.slice(start, source.indexOf('。', source.indexOf('由你定', start)) + 1);
  assert.ok(start > 0);
  assert.doesNotMatch(part, /比如|例如|每隔|经常|多说|记得/);
  assert.doesNotMatch(part, /青枔/);
});
