// 2026-12-10 (user: “检查下”; one turn wrote the same stretch down nineteen times). The answer of censhu_agency_activity gave
// its two times as numbers of milliseconds; read as clock times they came out as already past. It now says them as
// times of the day. No model, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prepareActivity, shownActivity} from './activity-context.js';

const bj = s => Date.parse(s + '+08:00');
test('what she is told after writing down what she is doing: times of the day, and that it is written down', () => {
  const now = bj('2026-12-10T09:45:11'), value = prepareActivity({action: 'set', activity: '把这一叠推完', minutes: 25, thought: '', energy: '还行'}, {sessionId: 'session-x', run: 'run-1', now, previous: {}});
  assert.equal(value.at, now); assert.ok(Number.isFinite(value.until), 'the record that is kept still holds the numbers');
  const shown = shownActivity(value), until = new Intl.DateTimeFormat('zh-CN', {timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false}).format(value.until);
  assert.equal(shown.记下了, '这件事已经记下：09:45 开始，预计做到 ' + until + '（北京时间）');
  for (const k of ['at', 'until', 'sessionId', 'run']) assert.equal(k in shown, false, k + ' is not handed back');
  assert.equal(shown.activity, '把这一叠推完'); assert.equal(shown.energy, '还行');
  assert.ok(!/\d{12,}/.test(JSON.stringify(shown)), 'no number of milliseconds is left to be read as a time');
});
test('a stretch that runs past midnight names the day; what is not an activity is handed back as it is', () => {
  const shown = shownActivity({at: bj('2026-12-10T23:50:00'), until: bj('2026-12-11T00:20:00'), activity: '收拾睡下'});
  assert.match(shown.记下了, /23:50 开始，预计做到 12-11 00:20/);
  assert.equal(shownActivity(null), null); assert.deepEqual(shownActivity({name: '事件'}), {name: '事件'});
});
test('the tool answers through it, for set and for the events', () => {
  const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
  assert.ok(host.includes('JSON.stringify(motionNote?{...shownActivity(value),桌宠动作:motionNote}:shownActivity(value))'));
  assert.ok(host.includes('currentActivity:shownActivity(activity)'));
  assert.ok(host.includes("save(path.join(home,'censhu-agency/current.json'),value)"), 'what is saved is the record itself');
});

// 2026-12-10 (user: 都做 / 全部都完成): what changed, and how the thing before really went
test('a set in the same round without `changed` is an update of the same thing; with it, or in another round, a new one',()=>{
 const t0=bj('2026-12-10T09:45:00'),ctx={sessionId:'session-x',run:'run-1'};
 const first=prepareActivity({action:'set',activity:'把这一叠推完',minutes:25},{...ctx,now:t0,previous:{}});
 assert.equal(first.changedAt,t0);assert.equal(first.revised,undefined);
 const again=prepareActivity({action:'set',activity:'把这一叠推完，十点起身',minutes:20},{...ctx,now:t0+60000,previous:first});
 assert.equal(again.revised,1);assert.equal(again.changedAt,t0,'the time of the last real change stays');assert.equal(again.at,t0+60000);
 const third=prepareActivity({action:'set',activity:'十点起身去廊下',minutes:15},{...ctx,now:t0+120000,previous:again});
 assert.equal(third.revised,2);assert.equal(third.changedAt,t0);
 const moved=prepareActivity({action:'set',activity:'在廊下站着',minutes:10,changed:'人已经出了屋，站在廊下'},{...ctx,now:t0+900000,previous:third});
 assert.equal(moved.revised,undefined);assert.equal(moved.changedAt,t0+900000);assert.equal(moved.changed,'人已经出了屋，站在廊下');
 const next=prepareActivity({action:'set',activity:'回来接着推',minutes:30},{sessionId:'session-x',run:'run-2',now:t0+3600000,previous:moved});
 assert.equal(next.revised,undefined,'another round');assert.equal(next.changedAt,t0+3600000);
 assert.match(shownActivity(again).记下了,/^没有写现实里变了什么，这次按同一件事的更新记下（不另算一件事）：09:46 开始/);
 for(const k of ['changedAt','revised'])assert.equal(k in shownActivity(again),false);
});
test('how the thing before really went is kept beside what she had meant to do',()=>{
 const t0=bj('2026-12-10T11:25:00'),prev={sessionId:'session-x',run:'run-1',at:t0,until:t0+50*60000,activity:'去廊下吃午饭'};
 const v=prepareActivity({action:'set',activity:'回小资料室',minutes:30,happened:'饭吃了一半就被叫走'},{sessionId:'session-x',run:'run-2',now:t0+3600000,previous:prev});
 assert.deepEqual(v.before,{activity:'去廊下吃午饭',happened:'饭吃了一半就被叫走',at:t0+3600000});
 assert.equal(prepareActivity({action:'set',activity:'x',minutes:5,happened:'y'},{sessionId:'session-x',run:'r',now:t0,previous:{}}).before,undefined,'nothing before it');
 assert.throws(()=>prepareActivity({action:'set',activity:'x',minutes:5,changed:'字'.repeat(241)},{sessionId:'s',run:'r',now:t0,previous:{}}),/活动判断字段无效/);
});
test('the tool logs an update apart from a new activity, and what really happened as a row of its own',()=>{
 const host=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.ok(host.includes("if(value.before)log('上一件事的实际经过',value.before.activity+'\\n实际：'+value.before.happened);log(value.revised?'自主活动更新':'自主活动',describeActivity(value));"));
 assert.ok(host.includes("changed:{type:'string',maxLength:240,")&&host.includes("happened:{type:'string',maxLength:240,"));
 const said=host.slice(host.indexOf("name:'censhu_agency_activity',description:"),host.indexOf("parameters:{type:'object',required:['action']",host.indexOf("name:'censhu_agency_activity',description:")));
 assert.ok(!/不要|禁止|比如|例如/.test(said.slice(said.indexOf('同一回合里再次 set 时'))),'no forbidding and no examples in what was added');
});
