// 2026-12-01: notes she did during the pause (the light run's judgment) leave her list at the recovery; same version only.
import test from 'node:test';import assert from 'node:assert/strict';
import {closeLightDone} from './light-notes.js';
test('a note the light run said she did is closed; a changed, someone else\'s or merely put-off one stays',()=>{
 const notes=[{id:'a',text:'买灯泡',revision:2},{id:'b',text:'回邮件',revision:0},{id:'c',text:'别人的',sessionId:'other'},{id:'d',text:'改过的',revision:3}];
 const due=[{did:'done',ref:{note:'a',revision:2},note:'下班顺路买了'},{did:'left',ref:{note:'b',revision:0}},{did:'done',ref:{note:'c',revision:0}},{did:'done',ref:{note:'d',revision:1}},{did:'done',ref:{note:'gone',revision:0}},{did:'done',ref:{intention:'x'}}];
 const r=closeLightDone(notes,due,'role');
 assert.deepEqual(r.notes.map(n=>n.id),['b','c','d']);assert.deepEqual(r.closed,[{text:'买灯泡',note:'下班顺路买了'}]);
 assert.deepEqual(closeLightDone(notes,undefined,'role'),{notes,closed:[]});
});
test('the recovery round reads the light run as one page first and its rows apart',async()=>{
 const fs=await import('node:fs'),src=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8'),core=fs.readFileSync(new URL('./core.js',import.meta.url),'utf8');
 assert.match(src,/op\.context\.暂停期间的轻量运行=light\.digest\|\|light/);assert.match(src,/op\.context\.轻量运行的各段=light\.rows/);assert.match(src,/const \{lightRun:light,\.\.\.recoveryRest\}=state\.runtimeRecovery/);
 assert.match(core,/const high=new Set\(\['暂停期间的轻量运行',/);
});
