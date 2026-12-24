import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
// 2026-11-19: a busy life worker (inner-life display turns) asks the display to yield and is looked at again in seconds,
// before any model call of the round; the claim itself is unchanged.
test('busy life session: ask the display to yield and retry soon, before the round makes model calls',()=>{
 const host=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.match(host,/function waitForSession\(label,workerId\)\{[\s\S]{0,200}wantAgencyTurn\?\.\(workerId\)[\s\S]{0,120}setTimeout\(\(\)=>\{soonTimer=null;void tick\(\);\},3000\)/);
 const busy=host.indexOf("waitForSession('生活会话正在处理其他事情"),summarize=host.indexOf('await summarize(op,id)'),claim=host.indexOf('claimAgencyActionTurn(agent');
 assert.ok(busy>0&&busy<summarize&&summarize<claim,'checked before the situation summary (a Gemini call) and before the claim');
 assert.match(host,/display\?\.busy/);assert.match(host,/clearTimeout\(soonTimer\)/);
});
