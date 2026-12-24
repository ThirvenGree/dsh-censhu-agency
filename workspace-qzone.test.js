// 2026-12-01 (user: “把发qq空间也加到线上生活去” → “可以新加一个工作区和现在其他的专用的工作区一样”).
// The QQ空间 workspace (dsh-browser-router lane qzone) is a place she can hand things to, like the others.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {workspacePlaceFor, workspaceEvents} from './workspace-guard.js';

test('posting on QQ空间 in an agency turn goes to the QQ空间 workspace; looking at the space does not', () => {
  for (const action of ['publish', 'decision', 'preview']) assert.equal(workspacePlaceFor('mcp__snowluma__qq_qzone', {action}), 'qzone', action);
  for (const action of ['state', 'list', 'reconcile']) assert.equal(workspacePlaceFor('mcp__snowluma__qq_qzone', {action}), null, action);
  assert.equal(workspacePlaceFor('qq_send_message', {}), null);
});

test('QQ空间 is offered as a place once its workspace is registered', () => {
  const registry = new Map([['qzone', {places: {qzone: 'QQ空间'}, handoff() {}}]]);
  assert.deepEqual(workspaceEvents(registry), [{id: 'workspace:qzone', name: '发 QQ 空间', place: 'qzone'}]);
  const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
  assert.ok(host.includes("enum:['browser','twitter','qzone',") && host.includes('qzone 去自己的 QQ 空间（看看、发说说、配图）'));
});
