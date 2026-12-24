// 2026-12-11 (life plugin lib/slips.js; user: 都做；“忘了”可能漏掉她答应别人的事，这样可以): a reminder she has forgotten is not
// shown at its time and does not call her; when it comes back she is told she has just remembered; a put-off one says so.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {overdueFacts} from './core.js';

test('forgotten reminders stay out of sight until they come back; put-off ones say so',()=>{
 const now=Date.parse('2026-12-11T16:00:00+08:00'),due=now-30*60000;
 const notes=[{id:'a',text:'交水费',due},{id:'b',text:'带书给同事',due},{id:'c',text:'倒垃圾',due}];
 const out=overdueFacts({notes,now,slips:{a:{hide:true},b:{putOff:true},c:{recalled:true,recalledBy:'路过垃圾站想起来'}}});
 assert.deepEqual(out.事项.map(x=>x.事),['自己的提醒：带书给同事','自己的提醒：倒垃圾']);
 assert.equal(out.事项[0].她心里,'这件事她想往后放一放');assert.equal(out.事项[1].她是刚想起来的,'路过垃圾站想起来');
 assert.equal(overdueFacts({notes:[notes[0]],now,slips:{a:{hide:true}}}),null);
 assert.equal(overdueFacts({notes,now}).事项.length,3,'without the life plugin nothing changes');
 const host=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.ok(host.includes('return own.map(n=>s[n.id]?.hide?{...n,due:null}:n);'));assert.ok(host.includes('const overdue=overdueFacts({notes:own,slips,now:t,'));
});
