// 2026-11-21 (user): she gets the known times ahead, the gap to the first one, and what can be taken back; facts only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {gapFacts,UNDO_FACTS} from './core.js';

test('known times come sorted; her own current activity does not count as the next commitment',()=>{
 const now=Date.UTC(2026,10,21,12,0);
 const g=gapFacts({now,notes:[{text:'给画补颜色',due:now+90*60000},{text:'过期的',due:now-1000}],intentions:[{text:'去古城走走',status:'upcoming',validFrom:now+30*60000},{text:'已在进行',status:'available',validFrom:now-1}],activity:{text:'看书',until:now+10*60000}});
 assert.deepEqual(g.接下来已知的时间点.map(r=>r.还有分钟),[10,30,90]);
 assert.match(g.接下来已知的时间点[0].事,/手头的事预计结束/);
 assert.equal(g.到下一件已知的事,'30 分钟');
 assert.equal(g.能不能轻松撤回,UNDO_FACTS);assert.match(g.说明,/由你决定/);
 assert.equal(gapFacts({now,notes:[],intentions:[]}).到下一件已知的事,'没有已知的提醒或打算');
});
