// 2026-11-22 (user): continuity across an interruption, a restart and a change of mind.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const {recoverInterruptedChoice,acceptActionVerification}=await import('./continuity.js');
const {overdueFacts,elapsedText,dayWord,whenText,downtimeText}=await import('./core.js');
const {updateNote,cueView}=await import('./prospective.js');
const {prepareActivity}=await import('./activity-context.js');
const {isReadOnlyTool,isRepeatableControlTool}=await import(process.env.LIFE_PLUGIN_ROOT?pathToFileURL(path.resolve(process.env.LIFE_PLUGIN_ROOT,'lib/tool-semantics.js')):new URL('../dsh-cen-shu-life/lib/tool-semantics.js',import.meta.url));

const passive=(name,args)=>isReadOnlyTool({name,arguments:args})===true||isRepeatableControlTool({name,arguments:args})===true;
const choice={run:'run-1',sessionId:'role',phase:'delivered'};
const delivered={type:'user/message',data:{id:'run-1'}},call=(name,args={})=>({type:'tool/call',data:{name,arguments:args,callId:'c'}});

test('a turn that only read something before it was cut off is reconsidered, not held for verification',()=>{
 for(const events of [[delivered,call('censhu_agency_context_page',{offset:0})],[delivered,call('censhu_agency_find_event',{query:'灯牌'}),call('censhu_agency_context_page','{"offset":4}')]]){
  const r=recoverInterruptedChoice(choice,events,5,{passive});
  assert.equal(r.phase,'retry');assert.ok(!r.needsVerification);assert.ok(!r.actionStarted);assert.equal(r.resumedAt,5);
  assert.ok(r.readBeforeInterruption.includes('censhu_agency_context_page'),'she is told what she had read');
 }
 assert.equal(recoverInterruptedChoice(choice,[delivered],5,{passive}).readBeforeInterruption,undefined);
});

test('a call that may have had an effect is still verified first, whatever was read around it',()=>{
 for(const events of [[delivered,call('censhu_agency_contact',{text:'在吗'})],[delivered,call('censhu_agency_context_page',{offset:0}),call('mcp__snowluma__qq_generate_image',{prompt:'x'})],[delivered,{type:'tool/call'}],[delivered,{type:'tool/call',data:{arguments:{}}}]]){
  const r=recoverInterruptedChoice(choice,events,5,{passive});
  assert.equal(r.phase,'verify');assert.equal(r.needsVerification,true);assert.equal(r.actionStarted,true);assert.equal(r.readBeforeInterruption,undefined);
 }
 assert.equal(recoverInterruptedChoice(choice,[delivered,call('censhu_agency_context_page')],5).phase,'verify','without a classifier nothing is assumed harmless');
 assert.equal(recoverInterruptedChoice(choice,[delivered,call('censhu_agency_context_page')],5,{passive:()=>{throw Error('x');}}).phase,'verify','a failing classifier assumes nothing');
});

test('before the fix this state could not be left: an empty ledger never settles a verification',()=>{
 const state={choice:{...recoverInterruptedChoice(choice,[delivered,call('censhu_agency_context_page')],5)}};
 assert.equal(acceptActionVerification(state,'run-1',{actions:[]},6),false);assert.equal(state.choice.phase,'verify');
});

test('time relations are handed over computed',()=>{
 const now=Date.parse('2026-11-18T10:00:00+08:00');
 assert.equal(elapsedText(25*60000),'25 分钟');assert.equal(elapsedText(3*3600000+20*60000),'3 小时 20 分钟');assert.equal(elapsedText(30*3600000),'30 小时');assert.equal(elapsedText(51*3600000),'2 天 3 小时');
 assert.equal(dayWord(Date.parse('2026-11-18T00:05:00+08:00'),now),'今天');assert.equal(dayWord(Date.parse('2026-11-17T23:50:00+08:00'),now),'昨天');
 assert.equal(dayWord(Date.parse('2026-11-16T14:00:00+08:00'),now),'前天');assert.equal(dayWord(Date.parse('2026-11-13T14:00:00+08:00'),now),'5 天前');assert.equal(dayWord(Date.parse('2026-11-19T09:00:00+08:00'),now),'明天');
 assert.equal(whenText(Date.parse('2026-11-16T14:00:00+08:00'),now),'11月16日 周一 14:00（前天）');
 assert.match(downtimeText({pausedAt:Date.parse('2026-11-17T01:00:00+08:00'),recoveredAt:Date.parse('2026-11-18T09:30:00+08:00'),reason:'软件已关闭'},now),/没有留下记录，共 32 小时：那几天日子照常在过，只是细节没记下来/); // 2026-11-28: no software wording for her
 assert.doesNotMatch(downtimeText({pausedAt:Date.parse('2026-11-17T01:00:00+08:00'),recoveredAt:Date.parse('2026-11-18T09:30:00+08:00'),reason:'软件已关闭'},now),/软件|不算经历/);
 assert.equal(downtimeText({pausedAt:5},now),null);
});

test('a reminder that came due and a plan whose window closed carry how long ago; nothing is said to be done or not done',()=>{
 const now=Date.parse('2026-11-18T10:00:00+08:00'),h=3600000;
 const facts=overdueFacts({now,downtime:'软件从…没有运行',notes:[
  {text:'去看展',due:now-46*h,deliveredAt:null,openQuestion:'周一闭不闭馆'},
  {text:'把那张画重画一版',expiresAt:now-5*h,deliveredAt:now-30*h},
  {text:'还没到的事',due:now+h},{text:'过期很久的事',expiresAt:now-9*24*h},{text:'没有时间的事'}]});
 assert.equal(facts.事项.length,3);assert.match(facts.事项[2].事,/过期很久/);;
 assert.deepEqual(facts.事项[0],{事:'自己的提醒：去看展',原定:'11月16日 周一 12:00（前天）',已过:'46 小时',卡在:'周一闭不闭馆',上次考虑:'还没考虑过'});
 assert.equal(facts.事项[1].已过期,'5 小时');assert.equal(facts.事项[1].上次考虑,'11月17日 周二 04:00（昨天）');
 assert.match(facts.说明,/不等于做了，也不等于没做/);assert.equal(facts.其间,'软件从…没有运行');
 assert.equal(overdueFacts({now,notes:[{text:'还没到的事',due:now+h}]}),null);
});

test('the step she was working out travels with her activity',()=>{
 const a=prepareActivity({action:'set',activity:'看那段视频',minutes:30,figuringOut:' 是他先松手，还是绳子先滑了；倒回到 12:40 看过一遍 '},{sessionId:'s',run:'r',now:1000});
 assert.equal(a.figuringOut,'是他先松手，还是绳子先滑了；倒回到 12:40 看过一遍');
 assert.equal(prepareActivity({action:'set',activity:'发呆',minutes:10},{sessionId:'s',run:'r',now:1000}).figuringOut,undefined);
 assert.throws(()=>prepareActivity({action:'set',activity:'x',figuringOut:'长'.repeat(241)},{sessionId:'s',run:'r',now:1}),/活动判断字段无效/);
});

test('changing her mind keeps what she understood before and what changed it; an ordinary edit keeps nothing',()=>{
 const notes=[],first=updateNote(notes,{text:'墙上那块蓝的是旧招牌，照着画成字',openQuestion:'字是什么',artifactRefs:['artwork:v1']},'s',100,'n1');
 assert.equal(first.earlier,undefined);
 assert.throws(()=>updateNote(notes,{id:'n1',revision:1,text:first.text,changedMind:'想了想'},'s',200,'x'),/都没有变/);
 assert.throws(()=>updateNote(notes,{text:'新的事',changedMind:'x'},'s',200,'n2'),/新事项没有原来的理解/);
 assert.throws(()=>updateNote(notes,{id:'n1',revision:1,text:'改了',changedMind:'  '},'s',200,'x'),/是什么让你改了想法/);
 const plain=updateNote(notes,{id:'n1',revision:1,text:'墙上那块蓝的是旧招牌，照着画成字，下次补色'},'s',250,'x');
 assert.equal(plain.earlier,undefined,'an edit without changedMind is not a change of mind');
 const second=updateNote(notes,{id:'n1',revision:2,text:'那块蓝的是玻璃反光，不是字',openQuestion:'',changedMind:'周二看到另一个角度的照片，蓝的会跟着窗框动'},'s',300,'x');
 assert.deepEqual(second.earlier,[{until:300,text:'墙上那块蓝的是旧招牌，照着画成字，下次补色',openQuestion:'字是什么',artifactRefs:['artwork:v1'],evidence:'周二看到另一个角度的照片，蓝的会跟着窗框动'}]);
 const view=cueView({...second,triggerCue:'再看到那面墙'},[]);
 assert.equal(view.原来的理解[0].当时写的,'墙上那块蓝的是旧招牌，照着画成字，下次补色');assert.equal(view.原来的理解[0].改意的依据,'周二看到另一个角度的照片，蓝的会跟着窗框动');
 assert.match(view.怎么用,/问当时为什么那样做，按当时的理解说/);
 assert.equal(cueView({...first,triggerCue:'x'},[]).原来的理解,undefined);
});

test('a recovery round is told when the background stopped and how long ago in words, with restarts in between',async()=>{
 const {contextParts}=await import('./core.js');
 const now=Date.parse('2026-11-18T10:00:00+08:00'),pausedAt=Date.parse('2026-11-16T22:00:00+08:00');
 const part=r=>contextParts({context:{手头的事:[],中断恢复:{id:'rec-1',pausedAt,现在:now,...r}},changes:[]},[],'run',{}).find(p=>p.required&&/本轮需要中断恢复判断/.test(p.text)).text;
 assert.match(part({episodes:[{},{},{}]}),/批次 rec-1，后台停止于 11月16日 周一 22:00（前天），到现在已过 36 小时（其间又重启或休眠过 2 次，一直没有恢复）。/);
 const plain=part({episodes:[{}]});assert.match(plain,/到现在已过 36 小时。/);assert.doesNotMatch(plain,/其间又重启/);
 assert.match(contextParts({context:{手头的事:[],中断恢复:{id:'rec-2',现在:now}},changes:[]},[],'run',{}).find(p=>p.required&&/本轮需要中断恢复判断/.test(p.text)).text,/后台停止于 时间未知。/);
 const pages={},parts=contextParts({context:{手头的事:[],中断期间青枔发来的话:{共几条:1,最近的:[{原话:'这幅我已经看过了'}]}},changes:[]},[],'run',pages);
 assert.equal(parts.find(p=>p.text?.startsWith('中断期间青枔发来的话：')).priority,89,'what really happened during the pause is not dropped for space');
});

test('a notice handed over while the background was stopped is still there when she can read it; the day counts running time only',async()=>{
 const {readNotices}=await import('./core.js');const fsx=await import('node:fs'),osx=await import('node:os'),px=await import('node:path');
 const home=fsx.mkdtempSync(px.join(osx.tmpdir(),'agency-notices-')),dir=px.join(home,'censhu-agency','observations');fsx.mkdirSync(dir,{recursive:true});
 const now=Date.parse('2026-11-18T10:00:00+08:00'),H=3600000,id=n=>String(n).repeat(64).slice(0,64);
 const put=(n,ageMs,extra={})=>fsx.writeFileSync(px.join(dir,id(n)+'.json'),JSON.stringify({id:id(n),sessionId:'s',source:'B站通知',at:now-ageMs,detail:'第 '+n+' 条',...extra}));
 put('a',26*H);put('b',30*H);put('c',2*H);put('d',20*24*H);put('e',5*H,{sessionId:'other'});
 fsx.writeFileSync(px.join(dir,id('b')+'.reply'),'{}');
 // the background was stopped from 27 h ago until 1 h ago
 const stoppedBetween=(from,to)=>Math.max(0,Math.min(to,now-H)-Math.max(from,now-27*H));
 const rows=readNotices(home,'s',[],now,{stoppedBetween});
 assert.deepEqual(rows.map(r=>r.detail),['第 b 条','第 a 条','第 c 条'],'a came during the stop; b had 3 h of running time before it and 1 h after; both are still inside their day');
 assert.ok(!fsx.existsSync(px.join(dir,id('d')+'.json')),'two weeks is the outer limit');assert.ok(fsx.existsSync(px.join(dir,id('e')+'.json')),'another session\'s notice is left alone');
 assert.deepEqual(readNotices(home,'s',[id('a')],now,{stoppedBetween}).map(r=>r.detail),['第 b 条','第 c 条'],'already read');
 const plain=readNotices(home,'s',[],now);
 assert.deepEqual(plain.map(r=>r.detail),['第 c 条'],'without any stop on record a day is a day');
 assert.ok(!fsx.existsSync(px.join(dir,id('a')+'.json'))&&!fsx.existsSync(px.join(dir,id('b')+'.reply')),'what is over its day is removed with its reply files');
 assert.deepEqual(readNotices(home,'s',[],now,{stoppedBetween:()=>{throw Error('x');}}).map(r=>r.detail),['第 c 条'],'a failing lookup falls back to plain time');
});

test('notices with distinct IDs or revisions retain their exact values; only offered receipts are accepted',async()=>{
 const {coalesceNotices,noticeIds,noticeView,noticedReceipts}=await import('./core.js');
 const now=Date.now(),first={id:'a',source:'预约',at:now-500,detail:'13:00'},amended={...first,version:2,detail:'15:00',at:now-200},other={...first,id:'b',at:now};
 const rows=coalesceNotices([first,first,amended,other]);
 assert.deepEqual(rows.map(n=>n.detail),['13:00','15:00','13:00']);
 const offered=rows.map(n=>noticeView(n,now)),ids=noticeIds(rows);assert.equal(new Set(ids).size,3);
 assert.deepEqual(noticedReceipts(offered,[ids[1],'invented',ids[1]]),[ids[1]]);assert.deepEqual(noticedReceipts(offered,undefined),[]);
});

// 2026-11-22 (second pass): the question she still cares about and what she tried are kept apart, so coming back she can
// keep the question and let every attempt go; a settled step can say what made her stop.
test('what she tried travels with the step, apart from the question; a settled step keeps what made her stop',()=>{
 const a=prepareActivity({action:'set',activity:'画那张合照',minutes:40,figuringOut:'怎么画出两个人之间的疏远',tried:' 拉开站位；把中间留白 '},{sessionId:'s',run:'r',now:1000});
 assert.equal(a.figuringOut,'怎么画出两个人之间的疏远');assert.equal(a.tried,'拉开站位；把中间留白');assert.equal(a.settled,undefined);
 const b=prepareActivity({action:'set',activity:'画那张合照',minutes:20,settledBy:'只画中间那把空椅子，两个人只露出手'},{sessionId:'s',run:'r2',now:2000,previous:a});
 assert.deepEqual(b.settled,{question:'怎么画出两个人之间的疏远',by:'只画中间那把空椅子，两个人只露出手',at:2000});assert.equal(b.figuringOut,undefined);
 assert.deepEqual(prepareActivity({action:'set',activity:'x',minutes:10,settledBy:'查到了出版年份'},{sessionId:'s',run:'r',now:5,previous:{...a,sessionId:'other'}}).settled,{by:'查到了出版年份',at:5},'another session\'s question is not copied');
 assert.throws(()=>prepareActivity({action:'set',activity:'x',tried:'长'.repeat(241)},{sessionId:'s',run:'r',now:1}),/活动判断字段无效/);
 assert.throws(()=>prepareActivity({action:'set',activity:'x',settledBy:'长'.repeat(241)},{sessionId:'s',run:'r',now:1}),/活动判断字段无效/);
});

test('a note she sets aside can keep what she tried; it comes back apart from the question, with the choice left to her',()=>{
 const n=updateNote([],{text:'那张合照还没画出疏远感',openQuestion:'疏远感从哪里来',tried:'拉开站位、把中间留白，都像摆拍',artifactRefs:['artwork:a','artwork:b']},'s',100,'n1');
 assert.equal(n.tried,'拉开站位、把中间留白，都像摆拍');
 const view=cueView({...n,triggerCue:'再看到那张合照'},[]);
 assert.equal(view.卡在,'疏远感从哪里来');assert.equal(view.试过的,'拉开站位、把中间留白，都像摆拍');
 assert.match(view.问题和做法,/卡在的问题和试过的做法是两回事：问题还想弄清的话，可以接着原来的做法，也可以把试过的都放下换一种；已经不在意了也可以。由你决定/);
 assert.equal(cueView({...updateNote([],{text:'x',openQuestion:'y'},'s',1,'n2'),triggerCue:'z'},[]).试过的,undefined);
 assert.throws(()=>updateNote([],{text:'x',tried:'长'.repeat(301)},'s',1,'n3'),/试过的做法请简要写下/);
 assert.equal(updateNote([],{text:'x',tried:'  '},'s',1,'n4').tried,undefined);
});

// 2026-11-22 (third document): a plan can say which outside fact it rests on; it comes back with how old that knowledge
// is. An interest can say which point still pulls her; a solitude entry can be just a question.
test('dependency edits and dated source receipts stay separate through resumption and revision',async()=>{
 const {dependsFacts}=await import('./core.js');const {describePlan}=await import('./timeline.js');
 const day=86400000,t0=Date.parse('2026-11-16T10:00:00+08:00'),now=t0+5*day;
 const n=updateNote([],{text:'周六去读书会',dependsOn:' 读书会在周六下午三点，老地方 '},'s',t0,'n1');
 assert.deepEqual([n.dependsOn,n.dependsRecordedAt,n.dependsCheckedAt],['读书会在周六下午三点，老地方',t0,undefined]);
 const facts=dependsFacts(n,now,()=>3*day);
 assert.deepEqual([facts.事实,facts.上次核对,facts.距记录,facts.其间软件没有运行],['读书会在周六下午三点，老地方',undefined,'5 天','3 天']);
 assert.match(facts.说明,/由你决定/);
 assert.equal(dependsFacts(n,now).其间软件没有运行,undefined);assert.equal(dependsFacts({text:'x'},now),null);
 const again=updateNote([n],{id:'n1',revision:1,text:'周六去读书会',dependsOn:'改到周日上午十点了'},'s',now,'x');
 assert.deepEqual([again.dependsOn,again.dependsRecordedAt,again.dependsCheckedAt],['改到周日上午十点了',now,undefined]);
 const plain=updateNote([again],{id:'n1',revision:2,text:'周日去读书会',dependsOn:again.dependsOn},'s',now+3*day,'x');
 assert.equal(plain.dependsRecordedAt,now);assert.equal(plain.dependsCheckedAt,undefined);
 const cleared=updateNote([plain],{id:'n1',revision:3,text:'周日去读书会',dependsOn:''},'s',now+2000,'x');assert.deepEqual([cleared.dependsOn,cleared.dependsCheckedAt],[undefined,undefined]);
 assert.throws(()=>updateNote([],{text:'x',dependsOn:'长'.repeat(301)},'s',1,'n9'),/取决于的外部事实请简要写下/);
 const due=overdueFacts({now,notes:[{...n,due:now-3600000}],stoppedBetween:()=>3*day});
 assert.equal(due.事项[0].取决于.距记录,'5 天');assert.equal(due.事项[0].取决于.其间软件没有运行,'3 天');
 assert.match(describePlan(n),/尚无核对依据/);
 const legacy={id:'old',text:'看展',dependsOn:'十点开门',dependsCheckedAt:t0,sessionId:'s',revision:1};
 assert.equal(dependsFacts(legacy,now).距记录,'5 天');assert.doesNotMatch(describePlan(legacy),/上次核对/);
 const notes=[legacy],edit={id:'old',text:legacy.text,revision:1,dependsSource:'partner',dependsQuote:'通知：十点开门'};
 const matched={kind:'partner',id:'original',text:edit.dependsQuote,at:t0+day,assessment:{relation:'supports',reason:'确实说了开门时间'}};
 assert.throws(()=>updateNote(notes,edit,'s',now,'x',()=>null),/找不到/);assert.equal(notes[0],legacy);
 const verified=updateNote(notes,edit,'s',now,'x',()=>matched);
 assert.equal(verified.dependsRecordedAt,t0);assert.equal(verified.dependsCheckedAt,matched.at);
 assert.equal(dependsFacts(verified,now).依据.编号,'original');assert.match(describePlan(verified),/核对依据来自/);
 const older=updateNote(notes,{...edit,revision:2},'s',now+day,'x',()=>({...matched,at:t0,id:'earlier'}));
 assert.equal(older.dependsEvidence.id,'original');
 const changed=updateNote(notes,{id:'old',text:'改下午去',dependsOn:'两点开门',revision:3},'s',now+2*day,'x');
 assert.equal(changed.dependsEvidence,undefined);assert.equal(changed.dependsCheckedAt,undefined);
});

test('source receipt and meaning stay separate for negation, hearsay, later time and a different audience',async()=>{
 const {assessDependency,updateNote,normalizeDependency}=await import('./prospective.js');
 const fact='周末开放';
 for(const [quote,sentence,relation] of [
  ['周末开放','更正：并非周末开放，周末闭馆','contradicts'],
  ['据说周六能进去','据说周六能进去，我还没有问到准信','uncertain'],
  ['周末的两天都能参观','本周新公告：周末的两天都能参观。','supports'],
  ['周末开放','周末开放仅指已报名的工作人员，游客请工作日前来。','conditional']
 ]){
  const source={kind:'partner',id:'source',at:100,text:sentence};
  const judge=async(_p,_schema,input,opt)=>{assert.equal(opt.feature,'agency-plan-evidence');assert.equal(input.source.text,sentence);return {relation,reason:sentence};};
  const assessment=await assessDependency(judge,fact,quote,source);
  const saved=updateNote([],{text:'去看展',dependsOn:fact,dependsQuote:quote,dependsSource:'partner'},'session',200,'p',()=>({...source,assessment}));
  assert.equal(saved.dependsEvidence.assessment.relation,relation);
  assert.equal(saved.dependsCheckedAt,relation==='supports'?100:undefined);
 }
 const old=normalizeDependency({dependsOn:fact,dependsEvidence:{kind:'page',id:'x',at:99,fact,quote:fact},dependsCheckedAt:99});
 assert.equal(old.dependsCheckedAt,undefined);assert.equal(old.dependsEvidence.id,'x');
 assert.equal(await assessDependency(async()=>{throw Error('offline');},fact,fact,{text:fact}),null);
});

test('an undelivered notice and a catalog entry do not count as seen; a delivered original or grouped summary does',async()=>{
 const {noticeView,presentedNotices}=await import('./core.js');
 const a=noticeView({id:'a',at:1,source:'测试',detail:'约在13点'},42),b=noticeView({id:'b',at:2,source:'测试',detail:'改到15点'},42);
 const group={receipts:[a.receipt,b.receipt],summary:'原定13点，后改为15点'};
 const request=text=>({messages:[{role:'user',source:{kind:'runtime-context'},content:[{type:'text',text}]}]});
 assert.deepEqual(presentedNotices(request('目录：'+a.receipt),[a,b],[group]),[]);
 assert.deepEqual(presentedNotices(request('本轮提供 '+JSON.stringify(b)),[a,b],[group]),[b.receipt]);
 assert.deepEqual(presentedNotices(request('通知整理：'+JSON.stringify(group)),[a,b],[group]),[a.receipt,b.receipt]);
});

test('truncated page evidence cannot verify a claim; a second text block can contradict the first',async()=>{
 const {TurnPageEvidence,assessDependency}=await import('./prospective.js');
 const registry=new TurnPageEvidence();
 const page=(id,parts,details={})=>{
  registry.observe('s',{type:'tool/call',data:{callId:id,name:'web_fetch'}},10,()=>true);
  registry.observe('s',{type:'tool/result',data:{message:{toolCallId:id,details,content:parts.map(text=>({type:'text',text}))}}},11,()=>true);
  return registry.find('s','周末开放');
 };
 const complete=page('p1',['旧公告：周末开放','更正：周末不对游客开放']);
 await assessDependency(async(_p,_s,i)=>{assert.match(i.source.text,/更正/);return {relation:'contradicts',reason:'新公告修正了旧公告'};},'周末开放','周末开放',complete);
 for(const partial of [page('p2',['周末开放'+'甲'.repeat(48000),'更正：闭馆']),page('p3',['周末开放'],{truncated:true}),page('p4',['{"text":"周末开放","hasMore":true}'])]){
  assert.equal(partial.truncated,true);
  assert.equal(await assessDependency(()=>assert.fail('截断时不能核实全部含义'),'周末开放','周末开放',partial),null);
  const n=updateNote([],{text:'看展',dependsOn:'周末开放',dependsQuote:'周末开放',dependsSource:'page'},'s',20,'p',()=>({...partial,assessment:{relation:'supports',reason:'旧公告'}}));
  assert.equal(n.dependsCheckedAt,undefined);assert.equal(n.dependsEvidence.truncated,true);
 }
});
