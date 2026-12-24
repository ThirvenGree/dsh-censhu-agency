// 2026-12-08 (用户：桌宠动作那条查一下原因 → 两处都改). 21:43, the first round after the restart: the list of names the
// pet accepts was in her system message and she wrote motion `sit` along with an activity. The pet refused it; only the
// log said so, the tool's answer was the activity as if all had gone through. The same request read last night's four
// “桌宠动作未受理：walk / sit / walk / sleep” rows back to her as her day.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {motionRefusal} from './pet-motions.js';
import {appendDayRow, readDay, dayPage, WORKING_ROWS} from './day-log.js';

const names = ['悠闲哼歌', '哈欠连天', '原地小憩沉眠'];

test('a name the pet does not have: the answer says so and where its names are', () => {
  const text = motionRefusal('sit', {ok: false, reason: 'unknown-animation', message: 'animation not found'}, names);
  assert.match(text, /^活动已经记下；桌宠这次没有做动作。/);
  assert.match(text, /「sit」是桌宠没有的名字/); assert.match(text, /「可选桌宠动作」/); assert.match(text, /action=pet/);
  assert.ok(!names.some(n => text.includes(n)), 'the list is in her material already; no name is picked for her here');
});

test('a name it has, refused or unanswered: what the pet said, nothing guessed', () => {
  assert.equal(motionRefusal('悠闲哼歌', {ok: false, message: '桌宠  正被拖着\n走'}, names), '活动已经记下；桌宠这次没有做动作。桌宠那边的回话：桌宠 正被拖着 走');
  assert.equal(motionRefusal('悠闲哼歌', undefined, names), '活动已经记下；桌宠这次没有做动作。桌宠那边现在没有回应。');
  assert.equal(motionRefusal('sit', {ok: false, message: '主动进行未接手'}, null), '活动已经记下；桌宠这次没有做动作。桌宠那边的回话：主动进行未接手', 'the list could not be read: no claim about the name');
  assert.ok(motionRefusal('悠闲哼歌', {message: 'x'.repeat(500)}, names).length < 160);
});

test('what she is told has none of the words kept out of her prompts', () => {
  for (const text of [motionRefusal('sit', {}, names), motionRefusal('悠闲哼歌', {message: '忙'}, names), motionRefusal('悠闲哼歌', null, names)]) assert.doesNotMatch(text, /不要|禁止|比如|例如/);
});

test('the day she reads back goes without the pet\'s receipts; the archive keeps them', t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pet-feedback-')); t.after(() => fs.rmSync(home, {recursive: true, force: true}));
  const at = h => Date.parse('2026-12-08T' + h + '+08:00');
  appendDayRow(home, {at: at('21:43:57'), type: '桌宠动作未受理', detail: 'sit'});
  appendDayRow(home, {at: at('21:43:58'), type: '自主活动', detail: '台灯下把最后两页翻完'});
  appendDayRow(home, {at: at('21:53:42'), type: '桌宠动作已受理', detail: '悠闲哼歌'});
  appendDayRow(home, {at: at('21:53:50'), type: '桌宠已接受台词', detail: '水烧上了'});
  assert.ok(WORKING_ROWS.has('桌宠动作已受理') && WORKING_ROWS.has('桌宠动作未受理') && !WORKING_ROWS.has('桌宠已接受台词'));
  assert.deepEqual(readDay(home, '2026-12-08').map(r => r.type), ['自主活动', '桌宠已接受台词'], 'what she had the pet say is hers');
  assert.equal(dayPage(home, '2026-12-08').total, 2);
  assert.equal(readDay(home, '2026-12-08', {all: true}).length, 4);
});

test('the activity tool: the refusal goes into the answer, a pet that throws does not stop the activity', () => {
  const host = fs.readFileSync(new URL('./host.js', import.meta.url), 'utf8');
  const set = host.slice(host.indexOf("if(a.action==='set'){"), host.indexOf("if(a.action==='pet'){"));
  assert.match(set, /save\(path\.join\(home,'censhu-agency\/current\.json'\),value\);/);
  assert.match(set, /try\{motion=await petApi\?\.agencyMotion\?\.\(a\.motion\);\}catch\(error\)\{motion=\{ok:false,message:error\.message\};\}/);
  assert.match(set, /log\(motion\?\.ok\?'桌宠动作已受理':'桌宠动作未受理',a\.motion\);if\(!motion\?\.ok\)\{[^\n]*motionNote=motionRefusal\(a\.motion,motion,names\);\}/);
  assert.match(set, /log\(value\.revised\?'自主活动更新':'自主活动',describeActivity\(value\)\);return JSON\.stringify\(motionNote\?\{\.\.\.shownActivity\(value\),桌宠动作:motionNote\}:shownActivity\(value\)\);/);   // 2026-12-10: the times are said as times of the day (activity-shown-1210)
  assert.ok(set.indexOf('save(') < set.indexOf('agencyMotion'), 'the activity is on record before the pet is asked');
  assert.match(host, /diaryActions\(runRows\(active\.run\),active\.run\)/, 'the diary reads the archive with every row (readDay all:true)');
  assert.match(host, /readDay\(home,day,\{all:true\}\)/);
});
