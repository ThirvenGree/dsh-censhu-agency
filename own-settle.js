// 2026-11-23 (user: the page showed "censhu_agency_activity · 结果未知，不重做" and "核实并重试" changed nothing).
// Background: the action ledger records any tool call that ends in an error as "result unknown", because for a tool
// that reaches outside (a send, a file write) an error does not prove nothing happened. For the agency plugin's own
// activity tool that is too cautious in one case: the tool stopped before it changed anything (the event she asked to
// end had already ended, a field was invalid, ...). Such a call left nothing to verify, so after an interruption the
// round stayed "待核实" for good and every later round was held back behind it.
// Only definitive evidence settles it; anything else stays unknown and is never replayed:
//  1. the tool itself says so: an error it throws before its first change carries NO_EFFECT_MARK (host.js sets a flag
//     right before each change, and marks the error only while the flag is still down);
//  2. for results written before the mark existed: one of the errors this tool is known to throw before any change.
// The evidence is the stored tool result of that very call; if the session no longer has it, the plugin's own history
// row for the same call ("工具报错", same run, same second) is used.
export const NO_EFFECT_MARK = '（这次调用没有改动任何东西）';
/** Errors censhu_agency_activity throws before changing anything (checked against host.js and the life plugin's agencyLife). */
export const ACTIVITY_PRE_EFFECT_ERRORS = Object.freeze(['仅供绑定角色的主动回合', '这个工作事件目前不可用', '请简要写下当前活动和念头', '活动判断字段无效', '可在1至1440分钟后重新考虑', '没有写 minutes：要写从现在起多少分钟后再考虑', 'minutes 要是 1 至 1440 的整数', '生活模板编号无效',
  '事件已结束', '事件不存在或已结束', '未推进：advance 的 stage', '已是最后阶段', '主动控制未绑定']);
// 2026-11-29 (user: 都改): the same for censhu_agency_consider. At 18:59 a consider call failed with "待考虑事项已变化，
// 请重新读取" (the item had changed since she read it); DSH restarted before the round ended, and four "核实并重试" could not
// settle it, so no later round started. The tool only stores her decision as its very last step; these are its errors before that
// (host.js and considerations.js decideConsideration). Calls made from now on carry NO_EFFECT_MARK as well.
export const CONSIDER_PRE_EFFECT_ERRORS = Object.freeze(['仅供当前角色主动回合', '待考虑事项已变化，请重新读取', '请说明自己的决定或不确定之处', '请给出未来考虑时间，或等待新证据']);
const PRE_EFFECT_ERRORS = Object.freeze({censhu_agency_activity: ACTIVITY_PRE_EFFECT_ERRORS, censhu_agency_consider: CONSIDER_PRE_EFFECT_ERRORS});
const textOf = result => (Array.isArray(result?.content) ? result.content : []).filter(p => p?.type === 'text' && typeof p.text === 'string').map(p => p.text).join('\n') || (typeof result?.content === 'string' ? result.content : '') || String(result?.error || '');

/** Marks an error as thrown before anything was changed. */
export function noEffect(error) {
  if (error instanceof Error && !error.message.includes(NO_EFFECT_MARK)) error.message += NO_EFFECT_MARK;
  return error;
}

/** Returns {verification, receipt} when the activity or consider call provably changed nothing, otherwise null (still unknown). */
export function ownToolNoEffect(row, result, {history = [], runs = []} = {}) {
  if (!Object.hasOwn(PRE_EFFECT_ERRORS, row?.name) || !Number.isFinite(row.at)) return null;
  let text = '';
  if (result && (result.isError === true || result.error)) text = textOf(result);
  else if (!result) {
    // the session no longer has the result: the plugin's own row for this call, written when the error came back
    const end = Number.isFinite(row.finishedAt) ? row.finishedAt : row.at, wanted = runs.filter(Boolean);
    const rows = history.filter(h => h && h.type === '工具报错' && wanted.includes(h.run) && typeof h.detail === 'string' && h.detail.startsWith(row.name + ' · ') && Number.isFinite(h.at) && h.at >= row.at - 2000 && h.at <= end + 5000);
    // more than one error of this tool in those seconds: which one belongs to this call cannot be told
    if (rows.length === 1) text = rows[0].detail.slice(row.name.length + 3);
  }
  if (!text) return null;
  if (text.includes(NO_EFFECT_MARK) || PRE_EFFECT_ERRORS[row.name].some(e => text.includes(e)))
    return {verification: 'own-tool-no-effect', receipt: {outcome: '没有改动', reason: '工具在改动任何东西之前就停下了：' + text.replace(NO_EFFECT_MARK, '').replace(/^Error:\s*/, '').slice(0, 120)}};
  return null;
}
