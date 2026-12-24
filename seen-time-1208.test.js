// 2026-12-08: a message of 青枔 that waited on QQ counts as new from when she saw it, not from when it arrived.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('incoming messages are compared with the cursor by the time she came to know of them', () => {
  const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
  const line = host.split('\n').find(l => l.includes('snap.cueChanges=incoming.filter('));
  assert.ok(line, 'the line that picks the new incoming messages');
  assert.ok(line.includes('(Number(m.knownAt)||m.at)>since'), 'by knownAt when the life plugin gives one, else by its own time');
  // the same filter, run: a message that arrived before the cursor and was seen after it is picked up with its own time
  const since = 1000, incoming = [{id: 'a', at: 500, text: 'old'}, Object.defineProperty({id: 'b', at: 600, text: 'held'}, 'knownAt', {value: 1500}), {id: 'c', at: 1200, text: 'new'}, {id: 'd', at: 1300}];
  const picked = incoming.filter(m => Number.isFinite(m.at) && (Number(m.knownAt) || m.at) > since && typeof m.text === 'string').map(m => ({id: m.id, at: m.at}));
  assert.deepEqual(picked, [{id: 'b', at: 600}, {id: 'c', at: 1200}]);
});
