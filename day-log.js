// 2026-11-25 (user: "每天的经过存档（最重要）"). The agency's timeline (state.history) keeps only its last 150 rows, about ten
// hours; on 11-25 nothing of 11-23 was left, so when 青枔 asked "昨天干什么去了" there was nothing to look up and she filled
// the day in from a twenty-day summary. Every timeline row is now also appended, unchanged, to days/<date>.jsonl (the
// date in Asia/Shanghai). Nothing is trimmed and no model is called. Reading picks the rows that say what she did and
// thought; the working rows (tool calls, waits, model start/return) are left out unless asked for.
import fs from 'node:fs';
import path from 'node:path';

export const dayOf = (at, timeZone = 'Asia/Shanghai') => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at));
const dir = home => path.join(home, 'censhu-agency', 'days');
export function appendDayRow(home, row, timeZone) {
  if (!row || !Number.isFinite(row.at)) return;
  fs.mkdirSync(dir(home), { recursive: true });
  fs.appendFileSync(path.join(dir(home), dayOf(row.at, timeZone) + '.jsonl'), JSON.stringify(row) + '\n');
}
export const WORKING_ROWS = new Set(['调用工具', '工具返回', '工具报错', 'Gemini 开始', 'Gemini 已返回', '机会等待', '整理机会尚未决定', '开始', '回合结束',
  // 2026-12-08: the pet's receipt of a motion name. Read back as part of her day, last night's “未受理：sit” rows were copied.
  '桌宠动作已受理', '桌宠动作未受理']);
export function listDays(home) {
  try { return fs.readdirSync(dir(home)).filter(f => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(f)).map(f => f.slice(0, 10)).sort(); } catch { return []; }
}
/** Rows of one day, oldest first. `all` keeps the working rows too. */
export function readDay(home, date, { all = false } = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) throw Error('date 须为 YYYY-MM-DD');
  let text = '';
  try { text = fs.readFileSync(path.join(dir(home), date + '.jsonl'), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  return text.split('\n').filter(Boolean).flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } })
    .filter(r => all || !WORKING_ROWS.has(r.type));
}
export function dayPage(home, date, { offset = 0, count = 20, all = false, timeZone = 'Asia/Shanghai' } = {}) {
  const rows = readDay(home, date, { all }), start = Math.max(0, Number.isSafeInteger(offset) ? offset : 0), n = Math.min(100, Math.max(1, Number.isSafeInteger(count) ? count : 20));
  const time = at => new Intl.DateTimeFormat('zh-CN', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(at));
  return {
    date, total: rows.length, offset: start, nextOffset: start + n < rows.length ? start + n : null,
    knownDays: listDays(home).slice(-14),
    rows: rows.slice(start, start + n).map(r => ({ time: time(r.at), type: r.type, detail: String(r.detail || '').slice(0, 600) })),
    ...(rows.length ? {} : { note: '这一天没有存档。存档从 2026-11-25 开始；更早的日子可以查生活事件、日记或聊天原文。' }),
  };
}
