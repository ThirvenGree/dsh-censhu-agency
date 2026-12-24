// 2026-12-09 (user: 轻量运行时也显示在运行，而不是都暂停): light = the life plugin's light run is on. The round itself
// still waits for the main run; what does go on is said.
export const LIGHT_STATUS='轻量运行中：她想找人说话、想去线上时照常交接；主动回合等主运行恢复，原打算保留';
// 2026-12-09 (user: 醒着的段在会话里做): session = the light run handed her waking hours to the life session; the rounds
// run there as in the main run, so what the round is doing is shown.
export const LIGHT_SESSION_STATUS='轻量运行中，她醒着：在生活会话里自己过';
export function recoveryStatus(pending,status,busy=false,light=false,session=false){
 if(pending&&light&&session)return LIGHT_SESSION_STATUS+(status&&!['等待启动与中断恢复，原打算保留','等待连接'].includes(status)?' · '+status:'');
 if(pending)return light?LIGHT_STATUS:'等待启动与中断恢复，原打算保留';
 if(status==='等待启动与中断恢复，原打算保留')return busy?'恢复已放行，正在核对当前处境':'恢复已放行，等待下一次主动检查';
 return status;
}
// 2026-11-23: in one real round she submitted this seven times and failed each time, the two errors taking turns: she had
// to copy the batch id (a uuid) and work out a millisecond timestamp herself. Both are things the program knows.
//  - which batch: the round remembers the batch it was shown (shownId). When that is still the current batch the decision
//    is for it, whatever id she typed or left out; when the batch has changed since, it is refused as before. A round that
//    does not know what it was shown (taken up again after a restart) still needs the id.
//  - when to look again: reconsiderMinutes (minutes from now) is enough; a millisecond time is still accepted.
// 2026-11-25 (user: 修这个问题): the real cause behind "only the analysis arrived" (11-24, 10 of 18 calls failed). Read from
// the raw session log: deepseek-flash closes the analysis parameter with "</analysis>" instead of its own end tag, so every
// parameter written after it — <parameter name="reconsiderMinutes">90</parameter> — ends up inside the analysis text and the
// field never arrives. She kept saying she had filled it. The parameters at the very end of the analysis are taken back out:
// known fields that are missing are filled from them, and all of them (plus the stray closing tag) are removed from the text.
const SALVAGEABLE = new Set(['reconsiderMinutes', 'reconsiderAt', 'recoveryId']);
const TRAILING_PARAMETER = /<parameter\s+name\s*=\s*"([A-Za-z_]+)"\s*>([^<]*)(?:<\/parameter>)?\s*$/;
export function salvageTrailingParameters(args) {
 if (!args || typeof args.analysis !== 'string') return args;
 const out = { ...args };
 let text = args.analysis.replace(/\s+$/, ''), changed = false;
 for (let guard = 0; guard < 8; guard++) {
  const m = TRAILING_PARAMETER.exec(text);
  if (!m) break;
  const [, name, raw] = m, value = raw.trim();
  if (SALVAGEABLE.has(name) && (out[name] === undefined || out[name] === null) && value) out[name] = name === 'recoveryId' ? value : /^\d+$/.test(value) ? Number(value) : value;
  text = text.slice(0, m.index).replace(/\s+$/, ''); changed = true;
 }
 if (!changed) return args;
 out.analysis = text.replace(/<\/analysis>$/, '').replace(/\s+$/, '');
 return out;
}

export function recoveryDecision(context,args,run,now=Date.now(),{shownId}={}){
 args=salvageTrailingParameters(args);
 if(!context?.id||(shownId?shownId!==context.id:args.recoveryId!==context.id))throw Error('恢复批次已变化，请重新读取当前处境'+(shownId?'':'（recoveryId 用处境里“运行恢复”的 id）'));
 if(typeof args.analysis!=='string'||!args.analysis.trim()||args.analysis.length>4000)throw Error('请说明中断前后变化及当前决定');
 // 2026-11-24 (user: 都改): after the 12:09 resume she sent only the analysis ten times in 25 minutes; the field is now
 // required in the tool, and a missing one gets its own message.
 if((args.reconsiderMinutes===undefined||args.reconsiderMinutes===null)&&(args.reconsiderAt===undefined||args.reconsiderAt===null))throw Error('缺少 reconsiderMinutes：请另外填这个字段，写从现在起多少分钟后再考虑（1 至 10080）；只写在 analysis 里不算');
 const minutes=args.reconsiderMinutes,reconsiderAt=minutes!==undefined&&minutes!==null?(Number.isSafeInteger(minutes)&&minutes>=1&&minutes<=10080?now+minutes*60000:NaN):args.reconsiderAt;
 if(!Number.isSafeInteger(reconsiderAt)||reconsiderAt<=now||reconsiderAt>now+7*86400000)throw Error('下一次考虑时间须在现在之后的七天内：用 reconsiderMinutes 填从现在起多少分钟（1 至 10080），不用自己算时间戳');
 return {recoveryId:context.id,run,at:now,analysis:args.analysis.trim(),reconsiderAt,status:'reviewed'};
}
