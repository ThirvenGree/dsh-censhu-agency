import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,20);
const when=t=>t?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(t):'';
const clip=(s,n)=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n)+'…':s;};
/** 2026-11-19: what actually happened since this item was last sorted, so she can tell whether it is worth doing now
 * (before, every item only carried one of two fixed sentences). Facts only; the decision stays hers. */
export function changeHint({id,lastAt,dueAt,record,diaries,feed},now){
 const parts=[];
 if(id==='inner-state'&&record.current?.expiresAt&&record.current.expiresAt<=now)parts.push('内在状态 '+when(record.current.at)+' 判断的，'+when(record.current.expiresAt)+' 已过期');
 if(dueAt&&dueAt<=now)parts.push('原定 '+when(dueAt)+' 再看');
 const since=lastAt||0;
 if(!since){parts.push('没有上次整理的时间记录');return clip(parts.join('；'),300);}
 const newDiaries=diaries.filter(x=>x.at>since);
 if(newDiaries.length)parts.push(when(since)+' 整理后新写了 '+newDiaries.length+' 篇日记，最近一篇：'+clip(newDiaries.at(-1).feeling||newDiaries.at(-1).reflection,40));
 const changes=feed.filter(x=>x.at>since&&!(x.kind==='social-interaction'&&x.data?.origin==='agency'));
 const names=[...new Set(changes.map(x=>x.data?.name||x.data?.title).filter(Boolean).reverse())].slice(0,3);
 if(changes.length)parts.push((newDiaries.length?'':when(since)+' 整理后')+'生活里有 '+changes.length+' 条变化'+(names.length?'，比如：'+names.map(n=>clip(n,24)).join('、'):''));
 if(!newDiaries.length&&!changes.length)parts.push('上次整理在 '+when(since)+'，之后没有新的日记或生活变化');
 return clip(parts.join('；'),300);
}
const definitions=[['personality','性格发展','personalityEnabled'],['growth','自身积累','personalGrowthEnabled','personal-growth'],['interests','兴趣整理'],['thoughts','想法整理','thoughtsEnabled'],['inner-state','内在状态','innerStateEnabled'],['reflection','回忆与独处反思',null,'state'],['drawing','画画灵感']];
export function collectConsiderations(home,state={},now=Date.now()){
 const get=n=>{try{return JSON.parse(fs.readFileSync(path.join(home,n+'.json'),'utf8'));}catch(e){if(e.code==='ENOENT')return {};throw e;}};
 const cfg=get('censhu-inner-life/config'),lifeCfg=get('cen-shu-life/config'),life=get('cen-shu-life/state'),diary=get('censhu-inner-life/state');
 const evidence=(diary.entries||[]).filter(x=>!x.supersededAt&&!x.rejected).slice(-12).map(x=>[x.id,x.at]);
 const events=(life.active||[]).map(x=>[x.id,x.stage]);
 const memories=get('cen-shu-life/memory-writeback').sources||[];
 const diaries=(diary.entries||[]).filter(x=>!x.supersededAt&&!x.rejected),feedItems=get('cen-shu-life/life-changes').items,feed=Array.isArray(feedItems)?feedItems:[];
 return definitions.map(([id,label,flag,file=id])=>{
  const r=get(id==='drawing'?'cen-shu-life/drawing-inspiration':'censhu-inner-life/'+file),prior=state.considerations?.[id];
  const lastAt=r.lastChoice?.at||r.lastAt||r.current?.at||r.history?.at(-1)?.at||r.lastJudgmentAt||0;
  const dueAt=r.nextAt||r.nextReviewAt||r.current?.nextAt||r.nextOccasionAt||0;
  const revision=hash([id,lastAt,dueAt,evidence,events,memories.filter(x=>x.state==='reviewed').slice(-6).map(x=>[x.id,x.accepted]),(r.proposals||[]).map(x=>x.id),r.attempt?[r.attempt.id,r.attempt.phase,!!r.attempt.agencyRequest]:null]);
  const disabled=cfg.enabled===false||(flag&&cfg[flag]===false)||(id==='drawing'&&(lifeCfg.enabled===false||lifeCfg.categories?.hobby===false));
  const blocked=disabled?'功能已关闭':r.configurationError?'配置错误：'+(r.error||'等待修复'):r.retryAt>now?'接口退避中':r.attempt&&['audit','apply'].includes(r.attempt.phase)?'已有审核/应用任务':id==='reflection'&&(r.attempt?.agencyRequest||r.agencyReflectionRequested)?'已有独处任务':id==='drawing'&&(life.active||[]).some(x=>x.templateId==='drawing-inspiration')?'画画事件已在进行':'';
  const same=prior?.revision===revision;
  const deferred=same&&(prior.waitForChange||prior.nextAt>now);
  const due=!dueAt||dueAt<=now;
  const ready=!blocked&&!deferred&&(due||!!prior&&!same);
  return {id,label,revision,lastAt,dueAt,ready,blocked,sourceStatus:r.status||'尚未生成',error:r.error||'',previousFailure:r.previousFailure||null,recovery:r.recovery||null,retryAt:r.retryAt||0,decision:same?prior:null,offered:state.considerationOffers?.[id]||null,unanswered:state.considerationUnanswered?.[id]||null,
   tool:'censhu_agency_activity',args:id==='drawing'?{action:'start',id:'drawing-inspiration'}:{action:id},
   reason:dueAt&&due?'之前计划的考虑时间已到；是否整理仍由你决定':!same&&prior?'相关经历或处理结果有变化':'可结合当前经历决定是否需要整理',
   changeHint:changeHint({id,lastAt,dueAt,record:r,diaries,feed},now)};
 });
}
export function recordUnansweredConsiderations(state,offered,run,now=Date.now()){
 state.considerationUnanswered||={};const unanswered=[];
 for(const row of offered||[]){
  const decision=state.considerations?.[row.id];
  if(decision?.revision===row.revision||(run&&decision?.run===run)){delete state.considerationUnanswered[row.id];continue;}
  const old=state.considerationUnanswered[row.id];
  if(old?.run===run)continue;
  state.considerationUnanswered[row.id]={revision:row.revision,run,at:now,count:(old?.count||0)+1};unanswered.push(row.id);
 }
 return unanswered;
}
export function decideConsideration(state,rows,{id,revision,reason,nextAt,waitForChange},now=Date.now()){
 const row=rows.find(x=>x.id===id);if(!row||row.revision!==revision)throw Error('待考虑事项已变化，请重新读取');
 if(typeof reason!=='string'||!reason.trim()||reason.length>600)throw Error('请说明自己的决定或不确定之处');
 if(waitForChange!==true&&(!Number.isFinite(nextAt)||nextAt<=now))throw Error('请给出未来考虑时间，或等待新证据');
 state.considerations||={};return state.considerations[id]={revision,at:now,reason,nextAt:waitForChange?null:nextAt,waitForChange:waitForChange===true};
}
export function recordConsideration(state,rows,id,result,now=Date.now(),run=null){
 const row=rows.find(x=>x.id===id);if(!row)return;
 const nextAt=result?.retryAt||result?.nextAt||result?.nextReviewAt||result?.current?.nextAt||row.dueAt>now&&row.dueAt||null;
 state.considerations||={};state.considerations[id]={revision:row.revision,at:now,run,reason:'已调用整理工具；结果：'+(result?.status||'已受理'),resultStatus:result?.status||'accepted',error:result?.error||'',nextAt:nextAt||now+3600000,waitForChange:!result?.error&&!nextAt};
}
