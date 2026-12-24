// 2026-12-08 (外部审查：主动进行、QQ 回执 → 独处日记). A diary she writes in a round is given what was done in that round.
// It used to be "the last 12 rows of the kinds that count": a sending that had been called and had no receipt from the
// platform yet could fall out of the twelve when many tool calls came after it, and what was found out about it later
// (the platform check, the check of an interrupted action) was not among the kinds at all.
// Now every row that says how a sending stands is given, however much came after it; the twelve are only for the other tool rows.
export const SEND_STATUS = ['QQ 已确认发出', 'QQ 部分已确认', '发送已调用 · 缺平台回执', 'QQ 平台回查确认', '中断动作核实'];
const OTHER = ['工具返回', '工具报错'];

/** rows: timeline rows from anywhere (working history, day archive), in any order, the same row possibly twice. */
export function diaryActions(rows, run, {others = 12} = {}) {
  if (!run) return [];
  const mine = [...new Map((rows || []).filter(r => r && r.run === run && Number.isFinite(r.at)).map(r => [r.timelineId || r.at + '|' + r.type + '|' + r.detail, r])).values()].sort((a, b) => a.at - b.at);
  const send = mine.filter(r => SEND_STATUS.includes(r.type)), rest = mine.filter(r => OTHER.includes(r.type)).slice(-others);
  return [...send, ...rest].sort((a, b) => a.at - b.at).map(({at, type, detail}) => ({at, type, detail}));
}
