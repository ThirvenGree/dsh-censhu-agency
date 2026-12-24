// 2026-12-12 (user: 主动进行插件的当前状态也处理): beside the one thing written down, what else is going on at the same time.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {prepareActivity} from './activity-context.js';
import {describeActivity} from './timeline.js';

test('what else goes on at the same time is kept, told back to her and on her time line; it stays optional', () => {
  const now = Date.parse('2026-12-12T10:00:00+08:00'), base = {action: 'set', activity: '在灶上炖汤', minutes: 40, thought: ''};
  const v = prepareActivity({...base, alongside: '  一边听着广播  '}, {sessionId: 's', run: 'r', now, previous: null});
  assert.equal(v.alongside, '一边听着广播'); assert.match(describeActivity(v), /同时在做：一边听着广播/);
  assert.equal('alongside' in prepareActivity(base, {sessionId: 's', run: 'r', now, previous: null}), false);
  assert.throws(() => prepareActivity({...base, alongside: 'x'.repeat(241)}, {sessionId: 's', run: 'r', now, previous: null}), /活动判断字段无效/);
  const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8'), core = fs.readFileSync(new URL('./core.js', import.meta.url), 'utf8');
  assert.match(host, /alongside:\{type:'string',maxLength:240,/); assert.doesNotMatch(host.match(/alongside:\{[^}]*\}/)[0], /比如|例如|不要/);
  assert.match(core, /\.\.\.\(v\.alongside\?\{同时在做:v\.alongside\}:\{\}\)/);
});
