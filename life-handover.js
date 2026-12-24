// 2026-12-08 (外部审查：主动进行 → 生活经历). Every row of her timeline is offered to the life plugin as it is written, and the
// working history (the last 150 rows) is offered again on every tick. The life side answered false for many different
// reasons (not enabled, binding not there yet, older than 24 hours, a kind it leaves out on purpose), and the sender could
// not tell them apart. A row that the life side could not take while it was in those 150 was never offered again: it stayed
// in the day archive and never became part of her life.
//
// The day archive (days/<date>.jsonl, day-log.js) holds every row and is only ever appended to. This module keeps one mark
// in it: everything before the mark has been settled with the life side (taken, known already, or a kind it leaves out).
// A pass reads on from the mark, offers each row, and stops at the first one the life side cannot take now; the mark stays
// there and the next pass begins with that row. Nothing depends on how many rows came after or how long it took.
// No model is called here and nothing is sent anywhere: a row is only handed to the life plugin's queue.
import fs from 'node:fs';
import path from 'node:path';
import {dayOf, listDays} from './day-log.js';

/** Answers after which a row needs no further handing over. Anything else means: not now, offer it again. */
export const SETTLED = new Set(['queued', 'known', 'filtered', 'invalid', 'too-old']);
const markFile = home => path.join(home, 'censhu-agency', 'life-handover.json');
const dayFile = (home, day) => path.join(home, 'censhu-agency', 'days', day + '.jsonl');
const CHUNK = 1 << 20;

export function readMark(home) {
  try { const c = JSON.parse(fs.readFileSync(markFile(home), 'utf8')); return c?.version === 1 && /^\d{4}-\d{2}-\d{2}$/.test(c.day) && Number.isSafeInteger(c.offset) && c.offset >= 0 ? {day: c.day, offset: c.offset} : null; } catch { return null; }
}
function writeMark(home, mark, extra = {}) {
  const file = markFile(home), tmp = file + '.' + process.pid + '.tmp';
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(tmp, JSON.stringify({version: 1, ...mark, ...extra})); fs.renameSync(tmp, file);
}
function readFrom(file, offset, length = CHUNK) {
  let fd; try { fd = fs.openSync(file, 'r'); } catch (e) { if (e.code === 'ENOENT') return Buffer.alloc(0); throw e; }
  try { const size = fs.fstatSync(fd).size, n = Math.max(0, Math.min(length, size - offset)), buf = Buffer.alloc(n); if (n) fs.readSync(fd, buf, 0, n, offset); return buf; } finally { fs.closeSync(fd); }
}
/** The first time: the rows of the last 24 hours are gone over once (the life side knows the ones it took); what is older stays as it was handled then. */
function firstMark(home, now) {
  const cutoff = now - 24 * 3600000, day = dayOf(cutoff); let offset = 0;
  for (;;) {
    const buf = readFrom(dayFile(home, day), offset); let pos = 0, found = false;
    for (;;) { const end = buf.indexOf(10, pos); if (end < 0) break; let row = null; try { row = JSON.parse(buf.subarray(pos, end).toString('utf8')); } catch {} if (row && Number(row.at) >= cutoff) { found = true; break; } pos = end + 1; }
    offset += pos; if (found || !pos) break;
  }
  return {day, offset};
}

/**
 * One pass. `offer(row)` returns {status} (or the status itself); a throw counts as "not now".
 * Returns {handed, taken, stalled, day, offset}: handed = rows settled in this pass, taken = of those, newly queued;
 * stalled = the answer that stopped the pass ('' when it went through to the end of what is written, or to the limit).
 */
export function handOver(home, offer, {now = Date.now(), limit = 400} = {}) {
  const began = readMark(home); let mark = began || firstMark(home, now), handed = 0, taken = 0, stalled = '';
  outer: for (;;) {
    const buf = readFrom(dayFile(home, mark.day), mark.offset); let pos = 0;
    for (;;) {
      const end = buf.indexOf(10, pos); if (end < 0) break;
      if (handed >= limit) { mark = {day: mark.day, offset: mark.offset + pos}; break outer; }
      const line = buf.subarray(pos, end).toString('utf8').trim(); let row = null; if (line) try { row = JSON.parse(line); } catch {}
      if (row) {
        let status; try { const r = offer(row); status = typeof r === 'string' ? r : r?.status; } catch { status = 'not-ready'; }
        if (!SETTLED.has(status)) { stalled = status || 'not-ready'; mark = {day: mark.day, offset: mark.offset + pos}; break outer; }
        if (status === 'queued') taken++;
      }
      handed++; pos = end + 1;
    }
    mark = {day: mark.day, offset: mark.offset + pos};
    if (pos) continue;   // more of this day may follow the part that was read
    // this day is read to the end of what is written: rows of a later day are in that day's file
    const next = listDays(home).find(d => d > mark.day); if (!next) break;
    mark = {day: next, offset: 0};
  }
  if (!began || began.day !== mark.day || began.offset !== mark.offset) writeMark(home, mark, {at: now});
  return {handed, taken, stalled, day: mark.day, offset: mark.offset};
}
