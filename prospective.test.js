import test from 'node:test';
import assert from 'node:assert/strict';
import {validAt,unchangedNotes,updateNote,openCues} from './prospective.js';
test('cross-day intention rejects stale actions and other owners',()=>{
 const notes=[],now=Date.UTC(2026,10,3),later=now+86400000;
 const note=updateNote(notes,{text:'窗框',triggerCue:'画窗台时',sourceRefs:['asset:1'],notBefore:later,expiresAt:later+60000},'life',now,'n');
 const refs=[{id:'n',revision:1}];
 assert.equal(validAt(note,now),false);
 assert.equal(unchangedNotes(refs,notes,later),true);
 assert.throws(()=>updateNote(notes,{id:'n',revision:1,text:'other'},'other',later));
 updateNote(notes,{id:'n',revision:1,text:'改天'},'life',later);
 assert.equal(unchangedNotes(refs,notes,later),false);
 assert.equal(validAt(notes[0],later+60000),false);
});

test('2026-11-21: a set-aside note keeps where she is stuck and which version of her work; it comes back with only the changes since',async()=>{
 const {updateNote,cueView}=await import('./prospective.js');
 const notes=[],now=Date.now();
 const n=updateNote(notes,{action:'keep',text:'那幅苍山的画',openQuestion:'云的边缘到底要不要留白',artifactRefs:['state/generated-images/a1.png','state/generated-images/a1.png']},'s1',now,'n1');
 assert.equal(n.openQuestion,'云的边缘到底要不要留白');assert.deepEqual(n.artifactRefs,['state/generated-images/a1.png']);
 n.deliveredAt=now;
 const view=cueView(n,[{观察编号:'old',at:now-1000},{观察编号:'new',at:now+5000}]);
 assert.equal(view.卡在,'云的边缘到底要不要留白');assert.deepEqual(view.此后的新变化,['new']);assert.match(view.说明,/不算她一直在想/);
 const plain=cueView({id:'p',text:'x',deliveredAt:now},[{观察编号:'new',at:now+1}]);
 assert.equal(plain.此后的新变化,undefined,'notes without a question or work look as before');
 assert.throws(()=>updateNote(notes,{text:'y',artifactRefs:Array(7).fill('a')},'s1',now,'n2'),/作品引用无效/);
});
