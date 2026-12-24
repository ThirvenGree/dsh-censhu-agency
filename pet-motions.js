// 2026-12-07 (用户：那个桌宠睡觉动作没受理看一下 → 改目录): the motions she may name are the ones the pet accepts.
// The catalogue used to be every file in dsh-pet/assets/webm. The pet's anim route accepts only the names its config
// lists (idle, turn, drag, clicks, moves, categories, events — dsh-pet `animationNames`); the three 睡觉-* files are the
// parts of a sleep set (start → loop → end) and are refused as single motions. The pet's layering: the user's main config
// replaces a top-level field whole, and a pet entry may carry its own. Nothing written, no model.
import fs from 'node:fs';
import path from 'node:path';

function stripJsonc(text) {
  return String(text).replace(/"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, m => m[0] === '"' ? m : '').replace(/,(\s*[}\]])/g, '$1');
}
function readJsonc(file) {
  try { const v = JSON.parse(stripJsonc(fs.readFileSync(file, 'utf8'))); return v && typeof v === 'object' ? v : null; } catch { return null; }
}
const strings = v => Array.isArray(v) ? v.filter(x => typeof x === 'string' && x !== '') : typeof v === 'string' && v ? [v] : [];

// The same walk as dsh-pet `animationNames`.
export function acceptedMotionNames(animations) {
  const a = animations && typeof animations === 'object' ? animations : {};
  const out = [];
  const push = names => { for (const n of names) if (!out.includes(n)) out.push(n); };
  push(strings(a.idle)); push(strings(a.turn)); push(strings(a.drag)); push(strings(a.clicks));
  push(Array.isArray(a.moves?.actions) ? a.moves.actions.map(m => m && typeof m === 'object' ? m.name : undefined).filter(x => typeof x === 'string' && x) : []);
  if (Array.isArray(a.categories)) for (const c of a.categories) if (c && typeof c === 'object') push(strings(c.actions));
  const events = a.events && typeof a.events === 'object' ? a.events : {};
  for (const pool of Object.values(events)) {
    if (!Array.isArray(pool)) continue;
    for (const slot of pool) push(typeof slot === 'string' ? [slot] : strings(slot));
  }
  return out;
}

function petAnimations(own, petId) {
  if (!own) return undefined;
  const pet = Array.isArray(own.pets) ? own.pets.find(p => p && p.id === petId) : null;
  if (pet && pet.animations && typeof pet.animations === 'object') return pet.animations;
  return own.animations && typeof own.animations === 'object' ? own.animations : undefined;
}

/**
 * 2026-12-08: what the activity tool tells her when a motion written along with an activity was not played. Until now only
 * the log knew (“桌宠动作未受理”); she learned it a round later from her own records, or never. Facts only; the activity
 * itself is recorded either way.
 */
export function motionRefusal(name, result, names) {
  const head = '活动已经记下；桌宠这次没有做动作。';
  if (Array.isArray(names) && names.length && !names.includes(name)) return head + '「' + name + '」是桌宠没有的名字。它认的名字都列在本轮资料「可选桌宠动作」里，要原样照写；想让它动，可以再用 action=pet 从里面选一个。';
  const why = String(result?.message || result?.reason || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  return head + (why ? '桌宠那边的回话：' + why : '桌宠那边现在没有回应。');
}

// Names the pet `main` accepts and has a file for. Null when its config cannot be read (the caller then offers nothing
// rather than names that would be refused).
export function petMotionNames(home, {petId = 'main', petRoot = path.join(home, 'profiles/desktop/node_modules/dsh-pet')} = {}) {
  const base = readJsonc(path.join(petRoot, 'assets/config.jsonc'));
  if (!base) return null;
  const user = readJsonc(path.join(home, 'dsh-pet/main-config.jsonc'));
  const animations = petAnimations(user, petId) ?? petAnimations(base, petId);
  if (!animations) return null;
  let files = null;
  try { files = new Set(fs.readdirSync(path.join(petRoot, 'assets/webm')).filter(x => x.endsWith('.webm')).map(x => x.slice(0, -5))); } catch { files = null; }
  const names = acceptedMotionNames(animations);
  return files ? names.filter(n => files.has(n)) : names;
}
