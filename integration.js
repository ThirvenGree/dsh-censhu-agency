import {createHash} from 'node:crypto';

// Existing life v2 accepts a namespaced stable receipt and verifies the proposed revision itself.
export function lifeInputs(service, sessionId){
 const s=service.status();
 if(!s.enabled||!s.sessionIds.includes(sessionId))throw Error('生活接口已关闭或会话未绑定');
 return {intentions:s.intentions.filter(x=>['available','upcoming'].includes(x.status)).map(({id,text,generatedAt,revision=0,priority,status})=>({id,text,generatedAt,revision,priority,status})),mood:s.mood?.ok?{qualitative:true,mixedMood:s.mood.mixedMood||null,reason:s.mood.reason,updatedAt:s.mood.updatedAt}:null};
}
export function revise(service,sessionId,run,a){
 const change={id:a.id,generatedAt:a.generatedAt,expectedRevision:a.revision,priority:a.priority,action:a.direction,reason:a.reason};
 const key=createHash('sha256').update(JSON.stringify([sessionId,run,change])).digest('hex');
 const result=service.submitInnerResult({sessionId,id:'inner:agency-'+key,intentionChanges:[change]}).intentions;
 if(!result?.accepted?.length)throw Error(result?.rejected?.[0]?.reason||'生活插件未采纳');
 return result;
}
export function nextWindow(minutes,now){
 // 2026-12-06 (user: 都修): a count written as text ("90") or with a fraction is read as the nearest whole minute; the
 // range stays, and the refusal says which field it is about, so the next call can put it right.
 if(typeof minutes==='string'&&minutes.trim()!==''&&Number.isFinite(Number(minutes)))minutes=Number(minutes);
 if(typeof minutes==='number'&&Number.isFinite(minutes))minutes=Math.round(minutes);
 if(!Number.isInteger(minutes)||minutes<1||minutes>1440)throw Error(minutes===undefined?'没有写 minutes：要写从现在起多少分钟后再考虑（1 至 1440 的整数）':'minutes 要是 1 至 1440 的整数（从现在起多少分钟后再考虑）');
 return now+minutes*60000;
}
