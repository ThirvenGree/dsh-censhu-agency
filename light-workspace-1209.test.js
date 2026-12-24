// 2026-12-09 (user: 把线上生活的抽签放进轻量运行): the light run's workspace hand-off. host.js is one closure that needs
// the host to run, so this reads its source: the guards come before the hand-off, and the service offers it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
const body = host.slice(host.indexOf(' async function lightWorkspace('), host.indexOf(' // 2026-12-01: what the light run\'s judgment is told before it thinks of reaching'));

test('lightWorkspace: only in the light run, only when the agency is free and enabled, through the shared registry', () => {
  assert.ok(body.length > 200 && body.length < 2000, 'the function was found');
  const order = ['请用自己的话写下想去做什么', "lightRunActive?.()!==true)return {status:'not-light'}", "lightBusy())return {status:'busy'}", "return {status:'disabled'}",
    "Symbol.for('dsh.censhu.workspaces.v1')", "return {status:'unavailable'}", 'await entry.handoff(place,', "log('轻量运行交给工作区'"].map(x => body.indexOf(x));
  assert.ok(order.every(i => i >= 0), 'every guard is there: ' + order.join(','));
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'the guards come before the hand-off');
  assert.match(body, /run='light-'\+String\(lightId\|\|randomUUID\(\)\)/);
  assert.match(body, /notices:\[\],run\}/);
  assert.match(body, /status:r\?\.pendingVerification\?'pending-verification':'handed'/);
});

test('the recovery service offers it next to the contact hand-off', () => {
  assert.match(host, /ctx\.provide\('cenShuAgencyRecovery',\{settleInterrupted,lightContact,lightWorkspace,contactFacts,/);
});
