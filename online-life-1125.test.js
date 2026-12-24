// 2026-11-25：每个主动回合的资料里带上“线上生活”近况（生活插件 onlineLife 给的，只是事实），放在可选的工作事件旁边。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('主动回合资料带上线上生活近况，取不到时只记一笔、不影响这一轮（源码核对）', () => {
  const src = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
  assert.match(src, /op\.context\.可自主选择的工作事件=workspaceEvents\(\);\s*\/\/ 2026-11-25[^\n]*\n\s*try\{const online=await ctx\.cenShuLifeShared\?\.onlineLife\?\.\(\{now\}\);if\(online\)op\.context\.线上生活=online;\}catch\(e\)\{log\('线上近况暂不可用',e\.message\);\}/);
});
