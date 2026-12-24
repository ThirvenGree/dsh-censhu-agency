// 2026-11-16: settle censhu_agency_contact calls that provably sent nothing.
// Background: the action ledger only accepts a confirmed QQ platform receipt as proof for a contact. A contact that
// never sent anything has no receipt, so it stayed "结果未知" forever and the agency waited on it indefinitely
// (11-15: "主会话正忙" and a handoff cut off by a DSH restart blocked every round for over a day).
// Only definitive evidence settles it; anything else stays unknown and is never replayed:
//  1. the call had its own handoff, that QQ turn is over, the QQ session is idle, and no send/reply/speak tool was
//     called in it (calls are recorded at tool/call, before they run);
//  2. the call had no handoff of its own and failed with one of the errors the tool throws before handing off.
export const CONTACT_PRE_HANDOFF_ERRORS = Object.freeze(['非主动回合', '联系内容无效', '主会话正忙', '联系意愿审核结果无效', '交接前处境已变化']);
const SEND_CALL = /(?:^|__)qq_(?:send|reply|speak)/i;
const textOf = result => (Array.isArray(result?.content) ? result.content : []).filter(p => p?.type === 'text' && typeof p.text === 'string').map(p => p.text).join('\n') || (typeof result?.content === 'string' ? result.content : '') || String(result?.error || '');

/** Returns {verification, receipt} when the contact provably sent nothing, otherwise null (still unknown). */
export function contactNotSent(row, result, {handoff, runs = [], mainIdle = false} = {}) {
  if (row?.name !== 'censhu_agency_contact' || !Number.isFinite(row.at)) return null;
  const end = Number.isFinite(row.finishedAt) ? row.finishedAt : Infinity;
  const own = handoff && Number.isFinite(handoff.at) && handoff.at >= row.at && handoff.at <= end && runs.filter(Boolean).includes(handoff.run);
  if (own) {
    if (handoff.tracking || !mainIdle) return null;
    const calls = Object.values(handoff.calls || {}).map(String);
    if (calls.some(name => SEND_CALL.test(name))) return null;
    return {verification: 'contact-not-sent', receipt: {outcome: '没有发出', reason: '交接给 QQ 会话的那一轮已经结束，期间没有调用任何发送工具', handoffId: handoff.id, calls}};
  }
  const text = textOf(result);
  if ((result?.isError === true || result?.error) && CONTACT_PRE_HANDOFF_ERRORS.some(e => text.includes(e)))
    return {verification: 'contact-not-sent', receipt: {outcome: '没有发出', reason: '交接给 QQ 会话之前就停下：' + text.slice(0, 120)}};
  return null;
}

// 2026-12-08 (用户截图：QQ 会话里两次发送都报“主动联系已变化，暂缓生成”→“一起处理下”).
//
// 22:10 she chose to write to 青枔; 22:19 the chosen words were handed to the QQ session; there she wrote and sent three
// times and each send was refused with “主动联系已变化，暂缓生成”. Nothing had changed. The mark that says "the turn
// now running in the QQ session is this hand-over" (handoff.tracking) was set from every user/message event of that
// session: true for the hand-over's own message, false for any other. The host and the memory plugins put their context
// in as user/message events too (runtime-context, time-context, dsh-engram, dsh-mnemon: source.form snapshot, recall,
// catalog, notice), right after the hand-over's message and again before each step, so the mark was false before her
// first send. With the mark off no send was recorded either, the tool answered “主会话已接受，尚未确认发送” and she went
// to bed thinking two sentences had gone out.
const putInAsContext = x => typeof x?.source?.form === 'string';
/**
 * Keeps handoff.tracking from one session event of the QQ session. The hand-over's own message turns it on; a message
 * that is somebody writing (no source.form) turns it off; context put in by the host or a plugin leaves it as it is.
 * The end of the turn turns it off in host.js as before. Returns whether the mark changed.
 */
export function trackHandoff(hand, e) {
  if (!hand || e?.type !== 'user/message') return false;
  const d = e.data || {}, m = d.message || {};
  const next = [d.id, m.id].includes(hand.id) ? true : putInAsContext(d) || putInAsContext(m) ? hand.tracking : false;
  if (next === hand.tracking || (!next && !hand.tracking)) return false;
  hand.tracking = next; return true;
}
/** A send tool that came back as an error, kept with the hand-over by its call. Returns whether anything was noted. */
export function noteSendFailure(hand, message) {
  const name = hand?.calls?.[message?.toolCallId];
  if (!name || !SEND_CALL.test(name) || message.isError !== true) return false;
  (hand.failed ||= {})[message.toolCallId] = textOf(message).replace(/\s+/g, ' ').trim().slice(0, 120);
  return true;
}
/**
 * What the contact tool tells her once the QQ session's turn is over. Every answer starts with “主会话已接受” (the light
 * run reads that as "handed over"). Only what the record shows: no send was made; every send came back as an error (no
 * claim that nothing left); otherwise the old line, the receipt from QQ decides.
 */
export function handoffOutcome(hand) {
  const calls = Object.entries(hand?.calls || {}).filter(([, name]) => SEND_CALL.test(String(name)));
  if (!calls.length) return {sent: false, tried: 0, text: '主会话已接受这次交接，那一轮里没有做发送动作：这次联系没有发出。'};
  const failed = calls.filter(([id]) => hand.failed && id in hand.failed);
  if (failed.length === calls.length) { const last = hand.failed[failed.at(-1)[0]];
    return {sent: false, tried: calls.length, error: last, text: '主会话已接受这次交接，那一轮里发送了 ' + calls.length + ' 次，工具每次都报错' + (last ? '（最后一次：' + last + '）' : '') + '，没有一条得到发出的回执。'}; }
  return {sent: null, tried: calls.length, text: '主会话已接受，尚未确认发送'};
}
