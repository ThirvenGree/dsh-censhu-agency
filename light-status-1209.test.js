// 2026-12-09 (user: 主动进行，生活，独处这些插件，在轻量运行时，也显示在运行，而不是都暂停): the status line while the main run
// is paused and the life plugin's light run is on.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {recoveryStatus, LIGHT_STATUS} from './recovery-decision.js';

test('paused with the light run on: shown as the light run, with what still goes on; without it as before', () => {
  assert.equal(recoveryStatus(true, '正在选择', true, true), LIGHT_STATUS);
  assert.match(LIGHT_STATUS, /^轻量运行中：/); assert.ok(!/暂停/.test(LIGHT_STATUS));
  assert.equal(recoveryStatus(true, '正在选择', true, false), '等待启动与中断恢复，原打算保留');
  assert.equal(recoveryStatus(true, '正在选择', true), '等待启动与中断恢复，原打算保留');
  assert.equal(recoveryStatus(false, '岑舒正在自主决定', true, true), '岑舒正在自主决定', 'the light run does not matter once the main run is back');
});

test('both places that show the status ask the life plugin whether the light run is on', () => {
  const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
  assert.equal(host.split('recoveryStatus(ctx.cenShuLifeShared.runtimeRecovery?.().pending,status,busy,ctx.cenShuLifeShared.lightRunActive?.()===true,ctx.cenShuLifeShared.lightSessionRounds?.()===true)').length - 1, 2);
  assert.ok(!host.includes('recoveryStatus(ctx.cenShuLifeShared.runtimeRecovery?.().pending,status,busy)'));
});
