// 2026-11-17: agency items for the life plugin's 节奏复核 (dsh-cen-shu-life lib/schedule-review.js).
// - the next natural consideration: earlier / later / skip this one / a focus for that round;
// - considerations she deferred to a time (not "wait for change"): earlier / later only — the choice stays hers;
// - note reminders (notBefore): earlier / later / drop the reminder — the note itself stays hers.
import fs from 'node:fs';
import path from 'node:path';
import {timing} from './continuity.js';
const MINUTE = 60000;

export function agencyScheduleProvider({state, commit, home, now = () => Date.now()}) {
  const pace = () => { try { const r = JSON.parse(fs.readFileSync(path.join(home, 'cen-shu-life', 'rhythm.json'), 'utf8')); return r.plan?.values || {}; } catch { return {}; } };
  return {
    key: 'agency', plugin: '主动进行',
    list(t) {
      const out = [], s = state();
      const next = timing(pace(), s, t);
      if (next.nextNaturalAt > t) out.push({id: 'consider', what: '下一次按生活节奏主动考虑做什么（有新变化时仍会随时考虑）', at: next.nextNaturalAt, actions: ['earlier', 'later', 'cancel', 'change'], min: 1, max: 1440, ...(s.scheduleFocus ? {direction: s.scheduleFocus.text} : {})});
      for (const [kind, c] of Object.entries(s.considerations || {}))
        if (!c.waitForChange && Number.isFinite(c.nextAt) && c.nextAt > t) out.push({id: 'consideration:' + kind, what: '她推迟到这个时间再考虑的整理机会：' + kind, at: c.nextAt, actions: ['earlier', 'later'], min: 1, max: 10080});
      for (const n of s.notes || [])
        if (Number.isFinite(n.notBefore) && n.notBefore > t) out.push({id: 'note:' + n.id, what: '她记下的事的提醒：' + String(n.text || '').slice(0, 80), at: n.notBefore, actions: ['earlier', 'later', 'cancel'], min: 1, max: 10080});
      return out;
    },
    apply(id, d) {
      const s = state(), t = now();
      if (id === 'consider') {
        if (d.action === 'earlier' || d.action === 'later') s.nextConsiderAt = d.at;
        else if (d.action === 'cancel') { const n = timing(pace(), s, t); s.nextConsiderAt = Math.max(n.nextNaturalAt, t) + n.naturalMinutes * MINUTE; }
        else if (d.action === 'change') s.scheduleFocus = {text: d.note, reason: d.reason, at: t};
      } else if (id.startsWith('consideration:')) {
        const c = s.considerations?.[id.slice('consideration:'.length)];
        if (!c || c.waitForChange) throw Error('这个整理机会已经不在等时间');
        c.nextAt = d.at;
      } else if (id.startsWith('note:')) {
        const n = (s.notes || []).find(x => x.id === id.slice('note:'.length));
        if (!n) throw Error('这条记下的事已经不在');
        n.notBefore = d.action === 'cancel' ? null : d.at; n.revision = (n.revision || 0) + 1;
      } else throw Error('未知的主动进行节奏项：' + id);
      commit();
    },
  };
}
