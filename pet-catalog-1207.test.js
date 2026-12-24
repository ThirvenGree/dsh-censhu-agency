// 2026-12-07 (用户：那个桌宠睡觉动作没受理看一下 → 改目录): on 12-07 she named sleep / walk / sit eight times and the pet
// refused all eight. The catalogue was one optional context candidate per name, which the planner dropped, and it listed the
// whole webm folder, three of whose names (the parts of a sleep set) the pet's anim route refuses.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {acceptedMotionNames, petMotionNames} from './pet-motions.js';
import {contextParts} from './core.js';

const animations = {
  idle: ['待机'], turn: ['转身'], drag: ['拖拽'], clicks: ['挥手'],
  moves: {actions: [{name: '奔跑'}]},
  categories: [{actions: ['小憩', '照镜子']}],
  events: {night: [['哈欠'], '赏月']},
  sleep: [{start: ['睡觉-开始'], loop: ['睡觉-循环'], end: ['睡觉-起来']}],
};

function fixture(t, {user} = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pet-catalog-'));
  t.after(() => fs.rmSync(home, {recursive: true, force: true}));
  const petRoot = path.join(home, 'pet');
  fs.mkdirSync(path.join(petRoot, 'assets/webm'), {recursive: true});
  fs.writeFileSync(path.join(petRoot, 'assets/config.jsonc'), '// 默认配置\n{\n  "pets": [{"id": "main"}],\n  /* 动画 */\n  "animations": ' + JSON.stringify(animations) + ',\n}\n');
  for (const n of ['待机', '转身', '拖拽', '挥手', '奔跑', '小憩', '照镜子', '哈欠', '赏月', '睡觉-开始', '睡觉-循环', '睡觉-起来']) fs.writeFileSync(path.join(petRoot, 'assets/webm', n + '.webm'), '');
  if (user) { fs.mkdirSync(path.join(home, 'dsh-pet'), {recursive: true}); fs.writeFileSync(path.join(home, 'dsh-pet/main-config.jsonc'), user); }
  return {home, petRoot};
}

test('the names are the ones the pet accepts, not the parts of a sleep set', () => {
  const names = acceptedMotionNames(animations);
  assert.deepEqual(names, ['待机', '转身', '拖拽', '挥手', '奔跑', '小憩', '照镜子', '哈欠', '赏月']);
  assert.ok(!names.some(n => n.startsWith('睡觉-')));
});

test('read from the pet config, kept to names with a file', t => {
  const {home, petRoot} = fixture(t);
  fs.rmSync(path.join(petRoot, 'assets/webm/赏月.webm'));
  assert.deepEqual(petMotionNames(home, {petRoot}), ['待机', '转身', '拖拽', '挥手', '奔跑', '小憩', '照镜子', '哈欠']);
});

test("the user's main config replaces the animations, as the pet does", t => {
  const {home, petRoot} = fixture(t, {user: '{ "pets": [{"id": "main"}], "animations": {"idle": ["待机"], "clicks": ["挥手"]} }'});
  assert.deepEqual(petMotionNames(home, {petRoot}), ['待机', '挥手']);
});

test('an unreadable pet config offers nothing', t => {
  const {home, petRoot} = fixture(t);
  fs.writeFileSync(path.join(petRoot, 'assets/config.jsonc'), '{ broken');
  assert.equal(petMotionNames(home, {petRoot}), null);
});

test('the catalogue reaches her as one required line', () => {
  const names = ['待机', '小憩', '照镜子'];
  const pages = {};
  const parts = contextParts({reason: '空当', changes: [], context: {处境摘要: '夜里', 可选桌宠动作: names}}, [], 'run', pages);
  const own = parts.filter(p => p.text.includes('可选桌宠动作'));
  assert.equal(own.length, 1);
  assert.equal(own[0].required, true);
  assert.ok(own[0].text.endsWith('待机、小憩、照镜子'));
  assert.deepEqual(pages.可选桌宠动作, names, 'still on its own page');
});

test('the installed pet: no sleep-set parts offered, ordinary motions kept', t => {
  const home = path.join(os.homedir(), '.dsh');
  const petRoot = path.join(home, 'profiles/desktop/node_modules/dsh-pet');
  if (!fs.existsSync(path.join(petRoot, 'assets/config.jsonc'))) { t.skip('no installed pet here'); return; }
  const names = petMotionNames(home, {petRoot});
  assert.ok(names.length > 50);
  assert.ok(!names.some(n => n.startsWith('睡觉-')));
  assert.ok(names.includes('原地小憩沉眠'));
});
