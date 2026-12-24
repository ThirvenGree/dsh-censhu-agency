// 2026-12-11 (user: 检查下). A delivered round whose own end is in the record is read at once, whether or not the session is
// busy with other turns now; idle with no end is recovered like a resume; only a running round with no end yet waits.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {recoverInterruptedChoice} from './continuity.js';

test('the ended round is read without waiting for the session to be idle',()=>{
 const src=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8'),i=src.indexOf("if(choice?.phase==='delivered'){"),part=src.slice(i,i+2400);
 assert.ok(i>0);assert.match(part,/\n\s*if\(end>=0\)\{\n\s*active=\{id,run:choice\.run/);
 assert.match(part,/else if\(agent\?\.status==='idle'&&start>=0\)\{\n\s*state\.choice=recoverInterruptedChoice\(/);
 assert.ok(part.indexOf("waiting('原回合结果待核实，保留原处境')")>part.indexOf('recoverInterruptedChoice('));
});

test('a round cut off before its end, with only a read, comes back to be reconsidered',()=>{
 const run='r1',choice={phase:'delivered',run},events=[{type:'user/message',data:{id:run}},{type:'tool/call',data:{name:'censhu_agency_context_page',arguments:'{}'}}];
 const got=recoverInterruptedChoice(choice,events,1000,{passive:name=>name==='censhu_agency_context_page'});
 assert.ok(['retry','verify'].includes(got.phase));
});
