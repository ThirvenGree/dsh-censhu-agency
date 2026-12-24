// 2026-12-08 (外部分析：旧回合还没结束，新情况只能等). What happens in her life after a round started reaches her before the
// next model request of that round; what she was shown there is not offered again as new. No network, no model.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {midRoundPart} from './core.js';

const item=(sequence,at,extra={})=>({id:'obs-'+sequence,sequence,at,kind:'event-stage',data:{name:'烧水',stageText:'水开了'},...extra});
const snap=items=>({feed:{generation:'g1',items}});

test('changes after the round started are shown with where she has seen up to; her own receipts are not news',()=>{
 const m=midRoundPart(snap([item(4,90),item(5,110),item(6,120,{kind:'social-interaction',data:{origin:'agency'}}),item(7,130)]),{cursor:4,generation:'g1',at:100});
 assert.equal(m.count,2);assert.equal(m.last,7);
 assert.ok(m.part.required);assert.match(m.part.text,/这一轮开始以后新到的情况/);assert.match(m.part.text,/水开了/);
 assert.ok(!m.part.text.includes('obs-6'),'her own receipt is left out');
});

test('nothing new, another generation, or older changes still waiting: nothing is added',()=>{
 assert.equal(midRoundPart(snap([item(4,90)]),{cursor:4,generation:'g1',at:100}),null);
 assert.equal(midRoundPart(snap([item(5,110)]),{cursor:4,generation:'g2',at:100}),null);
 assert.equal(midRoundPart(snap([item(5,95),item(6,110)]),{cursor:4,generation:'g1',at:100}),null,'what the batch left over from before goes to the next round in order');
 assert.equal(midRoundPart(snap([item(5,110,{kind:'social-interaction',data:{origin:'agency'}})]),{cursor:4,generation:'g1',at:100}),null);
});

test('the round reads it before each request and moves the cursor past what she was shown',()=>{
 const src=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.match(src,/budgetContext\(assembled,agent,'sections','censhu-agency-current',partsNow\(\)/);
 assert.match(src,/active\.midSeen>state\.cursor&&state\.cursor>=p\.cursor&&state\.generation===p\.generation\)\{state\.cursor=active\.midSeen/);
 assert.ok(src.indexOf('await agent.whenIdle();')<src.indexOf('state.cursor=active.midSeen'));
});
