import {nextWindow} from './integration.js';

// Validate before changing the event. A duration describes this sitting, not
// the lifetime of a multi-day event such as reading a whole book.
export function prepareActivity(args,{sessionId,run,now,previous}){
 if(args.action!=='set'&&args.activity===undefined)return null;
 if(typeof args.activity!=='string'||!args.activity.trim()||args.activity.length>240||String(args.thought||'').length>500)throw Error('请简要写下当前活动和念头');
 if([[args.energy,300],[args.judgment,800],[args.alongside,240],[args.attentionCue,240],[args.figuringOut,240],[args.tried,240],[args.settledBy,240]].some(([v,n])=>v!==undefined&&(typeof v!=='string'||v.length>n))||(args.fatigued!==undefined&&typeof args.fatigued!=='boolean'))throw Error('活动判断字段无效');
 // 2026-12-10 (user: 都做 / 全部都完成). Two things she can say when she writes down what she is doing:
 //   changed    what is different in the real state of things since the last time she wrote (where she is, a thing, what
 //              someone said, how she feels). A set in the same round without it is the same thing said again: it is kept
 //              as an update of that thing (revised, the time of the last real change stays in changedAt), and is not a
 //              new activity for the pet, her time line, her experiences or the world.
 //   happened   how the thing before really went (done, half done, broken off, not done), kept beside what she had meant
 //              to do: an intention and what came of it are two records.
 if([args.changed,args.happened].some(v=>v!==undefined&&(typeof v!=='string'||v.length>240)))throw Error('活动判断字段无效');
 const changed=String(args.changed||'').trim(),happened=String(args.happened||'').trim(),mine=previous?.sessionId===sessionId&&typeof previous.activity==='string'&&!!previous.activity.trim();
 const again=args.action==='set'&&!changed&&mine&&previous.run===run;
 // 2026-12-11 (user: 去查并修; on 12-11 from 10:55 to 11:22 one round wrote down twenty-odd things of 15 to 35 minutes each, a walk to a
 // noodle shop, the meal and taking the bowl back in six minutes of the clock). Time goes by the real clock: a thing set
 // down is being done until its time is up. Something else set down before then, in the same round, is a change of what she
 // does now, and she says in happened how far the first one really got; the record keeps how many minutes it really had.
 const running=mine&&!previous.endedAt&&Number.isFinite(previous.at)&&Number.isFinite(previous.until)&&previous.until-now>2*60000;
 if(args.action==='set'&&!again&&running&&previous.run===run&&!happened)throw Object.assign(Error('「'+previous.activity.slice(0,60)+'」从 '+clockOf(previous.at)+' 开始，预计做到 '+clockOf(previous.until)+'，现在才 '+clockOf(now)+'（过了 '+Math.max(0,Math.round((now-previous.at)/60000))+' 分钟）。时间按真实的钟点走，这件事这时还在做。真的中途换了事，就在 happened 里写它到现在实际做到哪，再记新的；接下来才要做的，等时间真的到了再记，这一轮可以停在这里，到点时会再叫你。'),{timeAhead:true});
 const cut=running&&args.action==='set'&&!again?{plannedUntil:previous.until,minutes:Math.max(0,Math.round((now-previous.at)/60000))}:null;
 return {sessionId,run,at:now,changedAt:again?(Number(previous.changedAt)||Number(previous.at)||now):now,...(again?{revised:(Number(previous.revised)||0)+1}:{}),...(changed?{changed}:{}),...(happened&&mine?{before:{activity:previous.activity.slice(0,240),happened,at:now,...(cut||{})}}:cut?{before:{activity:previous.activity.slice(0,240),happened:'到这时做了约 '+cut.minutes+' 分钟（原本预计做到 '+clockOf(previous.until)+'）',at:now,...cut,byClock:true}}:{}),until:nextWindow(args.minutes,now),activity:args.activity,focusEventId:args.id,attentionCue:args.attentionCue,...(args.figuringOut?.trim()?{figuringOut:args.figuringOut.trim()}:{}),
  // 2026-11-22 (second pass): what she has tried so far on that step, and, when a step is settled or let go, what made her
  // stop (with the question it was about, copied from the record before this one).
  ...(args.tried?.trim()?{tried:args.tried.trim()}:{}),
  // 2026-12-12 (user: 主动进行的当前状态也处理): what else is going on at the same time, beside the one thing written down
  ...(args.alongside?.trim()?{alongside:args.alongside.trim()}:{}),
  ...(args.settledBy?.trim()?{settled:{...(previous?.sessionId===sessionId&&previous.figuringOut?{question:previous.figuringOut}:{}),by:args.settledBy.trim(),at:now}}:{}),energy:args.energy,fatigued:args.fatigued,judgment:args.judgment,thought:args.thought||''};
}

// 2026-12-10 (user: 检查下；一个回合把同一件事记了 17 次). What the tool answered held the two times as numbers of
// milliseconds. Read as clock times they came out wrong: she took the stretch she had just written down for one that
// had run out at 09:37 or 09:43, and wrote it down again, nineteen times in twenty-five minutes; each time went to her
// time line, to the pet and to the queue of her experiences. The answer now says the two times as times of the day
// in her own time zone, and that it is written down. The record that is kept is unchanged.
const clockOf=t=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false}).format(t);
const dayOf=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
export function shownActivity(v){
 if(!v||typeof v!=='object'||!Number.isFinite(v.at)||!Number.isFinite(v.until))return v;
 const {at,until,sessionId,run,changedAt,revised,...rest}=v,later=dayOf(until)!==dayOf(at),span=clockOf(at)+' 开始，预计做到'+(later?' '+dayOf(until).slice(5)+' ':' ')+clockOf(until)+'（北京时间）';
 return {记下了:revised?'没有写现实里变了什么，这次按同一件事的更新记下（不另算一件事）：'+span:'这件事已经记下：'+span,...(rest.before&&Number.isFinite(rest.before.minutes)?{上一件:'「'+String(rest.before.activity).slice(0,60)+'」实际做了约 '+rest.before.minutes+' 分钟'}:{}),...rest};
}
export function eventActivity(args,result,prepared,previous,now){
 if(prepared)return {...prepared,focusEventId:args.action==='start'||args.action==='advance'?result.id:undefined};
 if(args.action==='end'&&previous?.focusEventId===result.id)return {...previous,until:now,endedAt:now};
 return null;
}
