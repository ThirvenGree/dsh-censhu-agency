import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';
import {signal,observations,replyOrder,takeReply,owner,activeOwner,current} from './control.mjs';
import {opportunity} from './core.js';
import {commitDelivery} from './continuity.js';
const {isReadOnlyTool}=await import(process.env.LIFE_PLUGIN_ROOT?pathToFileURL(path.resolve(process.env.LIFE_PLUGIN_ROOT,'lib/tool-semantics.js')):new URL('../dsh-cen-shu-life/lib/tool-semantics.js',import.meta.url));
function profile(fn){return async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'agency-control-')),old=process.env.DSH_HOME;
 process.env.DSH_HOME=temp;const dir=path.join(temp,'censhu-agency');fs.mkdirSync(dir);
 fs.writeFileSync(path.join(dir,'control.json'),JSON.stringify({version:2,sessionId:'role'}));
 fs.writeFileSync(path.join(dir,'owner.json'),JSON.stringify({sessionId:'role',until:Date.now()+60000}));
 try{await fn(temp,dir);}finally{if(old===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=old;fs.rmSync(temp,{recursive:true,force:true});}
};}
test('跨进程的通知在主会话接收之前保留；只有绑定角色可决定私信文字且只能领取一次',profile((h,dir)=>{
 const id=signal('抖音来信','one','有新消息');assert.equal(signal('抖音来信','one','重复通知'),id);
 const items=observations(h,'role');assert.equal(items.length,1);assert.equal(observations(h,'other').length,0);
 const state={generation:'g',signature:'s',cursor:0,lastAt:Date.now()-120000,notes:[]};
 assert.equal(opportunity({feed:{generation:'g',sequence:0,items:[]},pace:{},signature:'s',notices:items},state,Date.now()).reason,'新的外部情况');
 const p={run:'r',notes:[],notices:[id],generation:'g',cursor:0,signature:'s',at:Date.now()};state.pending=p;commitDelivery(state,p,p.at);
 assert.equal(observations(h,'role',state.seenNotices).length,0);assert.throws(()=>replyOrder(id,'hi','other'));
 replyOrder(id,'ok','role');assert.equal(takeReply(id).text,'ok');assert.equal(takeReply(id),null);
 assert.equal(owner('other'),false);assert.equal(current(h,'role'),null);
}));
test('已安装的真实视频定时入口不再起工作会话，B站收件仍可交给主动进行',{skip:!process.env.AGENCY_PROFILE},profile(async(h)=>{
 const root=path.join(process.env.AGENCY_PROFILE,'node_modules');
 const load=(n,file)=>import(pathToFileURL(path.join(root,n,file)));
 const {ScheduledWatch}=await load('dsh-douyin-browser-local','scheduled-watch.mjs');
 const {createSessionDelivery}=await load('dsh-bili-whale','lib/session-delivery.js');
 let models=0;await new ScheduledWatch({stateDir:h,getVideoLimits(){models++;throw Error('不应运行');}}).perform();
 const d=createSessionDelivery({dshHome:h,controller:{prompt(){models++;}},config:()=>({})});
 await d.send({requestId:'notice1',content:[{text:'新通知'}]});assert.equal(models,0);assert.equal(observations(h,'role')[0].source,'B站通知');
}));
test('真实生活接口只接受角色选择的合法候选，读当前所做之事以主动记录为准',{skip:!process.env.AGENCY_PROFILE},profile(async(home,dir)=>{
 const root=path.join(process.env.AGENCY_PROFILE,'node_modules','dsh-cen-shu-life','lib');
 const {LifeEngine}=await import(pathToFileURL(path.join(root,'engine.js')));const {sharedLifeContext}=await import(pathToFileURL(path.join(root,'shared-context.js')));
 const engine=new LifeEngine({home,now:()=>Date.now(),random:()=>0});engine.saveConfig({sessionIds:['role'],maxDaily:4,maxActive:2});
 engine.templates.events=[{id:'books',name:'整理旧书',category:'personal',when:{},weight:1,cooldownHours:1,stages:[{minutes:5,text:'整理'},{minutes:5,text:'归架'}]}];
 const shared=sharedLifeContext(engine,{});const call=(action,extra={})=>shared.agencyLife({action,sessionId:'role',...extra});
 assert.ok(call('list').available.some(e=>e.id==='books'));
 const ev=call('start',{templateId:'books',eventId:'agency:fixture'});assert.equal(ev.stage,0);
 assert.equal(call('advance',{eventId:ev.id,stage:0}).stage,1);
 assert.throws(()=>call('advance',{eventId:ev.id,stage:0}),/阶段/);
 call('end',{eventId:ev.id});assert.ok(!engine.state.active.some(x=>x.id===ev.id));
 fs.writeFileSync(path.join(dir,'current.json'),JSON.stringify({sessionId:'role',until:Date.now()+60000,activity:'翻照片',thought:'窗框怎么连起来的'}));
 assert.equal(engine.life().activity,'翻照片');assert.equal(engine.life().currentThought,'窗框怎么连起来的');
 fs.writeFileSync(path.join(dir,'current.json'),JSON.stringify({sessionId:'role',until:1,activity:'旧活动'}));assert.equal(engine.life().activitySource,'unconfirmed');assert.ok(engine.life().scheduledActivity);assert.equal(engine.life().activity,'当前活动尚未确认');
}));
test('生活候选不进入选题，必须主动采纳；放下与重复提交都可核对',{skip:!process.env.AGENCY_PROFILE},profile(async(home)=>{
 const dir=path.join(process.env.AGENCY_PROFILE,'node_modules/dsh-cen-shu-life/lib');
 const load=n=>import(pathToFileURL(path.join(dir,n+'.js')));
 const {LifeEngine}=await load('engine'),{sharedLifeContext}=await load('shared-context');
 const e=new LifeEngine({home,now:()=>1700000000000});e.saveConfig({sessionIds:['role'],lifePlanningEnabled:true,contentEvolutionEnabled:true});
 const now=e.now();e.content={expiresAt:now+90000,intentions:['茶','书'].map((x,i)=>({id:String(i),text:x,priority:1,validFrom:now-10,expiresAt:now+60000,generatedAt:now-20,revision:0,templateIds:[]}))};
 e.persistContent=()=>e.write('fixture-intentions.json',e.content);
 const life=sharedLifeContext(e,{}),send=(decision,id)=>life.agencyPlan({decision,id,run:'r',generatedAt:now-20,revision:0,sessionId:'role'});
 assert.equal(send('list').length,2);assert.equal(life.status().intentions.length,0);
 send('adopt','0');assert.equal(send('adopt','0').replayed,true);send('dismiss','1');assert.equal(send('list').length,0);
 assert.deepEqual(life.status().intentions.map(x=>x.text),['茶']);assert.throws(()=>send('dismiss','0'));
}));

test('同一凌晨可自述清醒或疲惫；没有判断时只参考正在发生的疲劳事件',{skip:!process.env.AGENCY_PROFILE},profile(async(home,dir)=>{
 const file=path.join(process.env.AGENCY_PROFILE,'node_modules/dsh-cen-shu-life/lib/engine.js');
 const {LifeEngine}=await import(pathToFileURL(file));
 const engine={home,config:{sessionIds:['role'],timezone:'Asia/Shanghai'},state:{active:[]}};
 const now=Date.parse('2026-11-03T03:00:00+08:00');
 const fatigue=()=>LifeEngine.prototype.life.call(engine,now).fatigue;
 assert.equal(fatigue(),false);
 engine.state.active.push({effect:'fatigue'});
 assert.equal(fatigue(),true);
 for(const [energy,expected,fatigued] of [['rested',false],['tired',true],['uncertain',true],['手酸但还想听完',false,false],['眼睛发涩，想歇一会儿',true,true]]){
   fs.writeFileSync(path.join(dir,'current.json'),JSON.stringify({sessionId:'role',until:Date.now()+60000,energy,fatigued}));
   assert.equal(fatigue(),expected);
 }
}));

test('delivery persists the original opportunity; only an undecided failed turn is offered again',async()=>{
 const {settleChoice}=await import('./continuity.js');
 const ticket={thread:'one',notes:[{id:'note',text:'等照片扫完再考虑'}],changes:[{id:'photo'}]};
 const p={run:'run',sessionId:'s',ticket,notes:[],notices:[]},state={pending:p,notes:[]};
 commitDelivery(state,p,1000);assert.equal(state.choice.phase,'delivered');
 for(const [flags,expected] of [[{},'retry'],[{actionStarted:true},'verify'],[{actionStarted:true,confirmed:true},'confirmed'],[{expressed:true},'expressed'],[{confirmed:true,needsVerification:true},'verify']]){
  const c=Object.assign(structuredClone(state.choice),flags);settleChoice(c,'error',2000);
  assert.equal(c.phase,expected);assert.equal(c.notes[0].id,'note');assert.equal(c.thread,'one');
  if(expected==='retry')assert.ok(c.retryAt>2000);
 }
});

test('shared contact reservation observes other sources and duplicate handoffs, at any hour',async()=>{
 const {reserveContact,dayOf}=await import('./safety.js');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'agency-contact-')),dir=path.join(root,'characters/censhu');
 try{fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'integration.json'),JSON.stringify({sessionId:'role'}));
 const now=Date.parse('2026-11-03T11:00:00+08:00');
 fs.writeFileSync(path.join(dir,'initiative.json'),JSON.stringify({at:now-1000,source:'bridge'}));
 assert.throws(()=>reserveContact(root,'role','r1',now),/冷却/);
 reserveContact(root,'role','r1',now+3600000);assert.throws(()=>reserveContact(root,'role','r1',now+7200000));
 reserveContact(root,'role','r2',Date.parse('2026-11-04T04:30:00+08:00'));
 assert.equal(dayOf(Date.parse('2026-11-03T16:03:00Z')),'2026-11-04');
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('state request blocks rebinding and cross-site access',async()=>{
 const {createRequestGuard}=await import('./request-guard.js'),g=createRequestGuard();
 for(const headers of [{host:'evil.example:3388'},{host:'localhost:3388',origin:'https://evil.example'},{host:'localhost:3388','sec-fetch-site':'cross-site'}])assert.throws(()=>g.check({headers,method:'GET',socket:{localPort:3388}},'/state'));
 g.check({headers:{host:'127.0.0.1:3388'},method:'GET',socket:{localPort:3388}},'/state');
});

test('follow-up observation requires a confirmed outgoing message and a later real incoming message',async()=>{
 const {nextIncoming}=await import('./continuity.js');
 const messages=[{id:'1',role:'user',at:1},{id:'2',role:'self',at:2},{id:'3',role:'self',at:3},{id:'4',role:'user',at:4}];
 assert.equal(nextIncoming(messages,['2','3']).id,'4');assert.equal(nextIncoming(messages,['missing']),null);assert.equal(nextIncoming(messages.slice(0,3),['2']),null);
});
test('focus batches ordinary stages without consuming them, but new events, reminders and notices can wake',()=>{
 const now=Date.now(),state={lastAt:now-3600000,generation:'g',cursor:0,signature:'s',notes:[]},stage={id:'one',kind:'event-stage',sequence:1,data:{eventId:'scan'}};
 const snap={context:{当前自述:{截止:now+600000,关联事件:'scan'}},feed:{generation:'g',sequence:1,items:[stage]},signature:'s',pace:{}};
 assert.equal(opportunity(snap,state,now),null);assert.equal(state.cursor,0);
 assert.ok(opportunity({...snap,notices:[{id:'x'}]},state,now));assert.ok(opportunity(snap,{...state,notes:[{id:'n',due:now-1}]},now));
 assert.ok(opportunity({...snap,feed:{...snap.feed,items:[{...stage,kind:'event-end'}]}},state,now));
});

test('paused host keeps the lease until explicit guarded release and reclaims without enabling actions',profile(async(home,dir)=>{
 const {apply}=await import('./host.js'),routes=new Map(),dispose=[];
 const write=(file,obj)=>{const dest=path.join(home,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,JSON.stringify(obj));};
 write('characters/censhu/integration.json',{sessionId:'role'});write('speak-up-config.json',{总开关:false});
 const noop=()=>()=>{};
 const ctx={provide(name,value){this[name]=value;},agents:{roots:()=>[]},tools:{guard:noop,register:noop},webServer:{register:r=>{routes.set(r.path,r.handler);return ()=>{};}},on:noop,effect:f=>{const off=f();if(typeof off==='function')dispose.push(off);},cenShuLifeShared:{},cenShuInnerLife:{}};
 try{
 apply(ctx);
 const call=(name,method,token)=>{let code,body;const req={headers:{host:'localhost:3388','x-censhu-csrf':token},method,socket:{localPort:3388}};
 routes.get('/censhu-agency/'+name)(req,{writeHead:v=>code=v,end:v=>body=v});return {code,value:body?JSON.parse(body):null};};
 const state=call('state','GET').value;assert.equal(state.ownership.enabled,false);assert.equal(owner('role'),true);
 assert.equal((await ctx.cenShuAgencyRecovery.recoverRuntime({id:'manual',recoveredAt:Date.now()})).status,'disabled');
 assert.equal(call('release','POST','wrong').code,403);assert.equal(owner('role'),true);
 assert.equal(call('release','POST',state.csrf).code,200);assert.equal(owner('role'),false);
 assert.equal(call('enable','POST',state.csrf).value.enabled,false);assert.equal(owner('role'),true);
 }finally{for(const off of dispose.reverse())off();}
}));

test('registered plan tool separates edits, exact partner lines and scoped page receipts across restarts',profile(async home=>{
 const {apply}=await import('./host.js');
 const {sharedLifeContext}=await import(process.env.LIFE_PLUGIN_ROOT?pathToFileURL(path.join(process.env.LIFE_PLUGIN_ROOT,'lib/shared-context.js')):new URL('../dsh-cen-shu-life/lib/shared-context.js',import.meta.url));
 const write=(file,value)=>{const p=path.join(home,file);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(value));};
 write('characters/censhu/integration.json',{sessionId:'role'});write('speak-up-config.json',{总开关:false});write('censhu-inner-life/display-session.json',{sessionId:'life'});
 const t0=Date.now()-3*86400000,quote='读书会改在周日',outside='仅其他会话可见';
 write('cen-shu-life/partner-lines.json',{items:[{at:t0,sessionId:'role',text:quote},{at:t0+10,sessionId:'other',text:outside}]});
 write('censhu-agency/state.json',{version:1,history:[],notes:[{id:'old',revision:1,sessionId:'role',text:'周末安排',dependsOn:quote,dependsCheckedAt:t0}]});
 const read=(name,fallback)=>{try{return JSON.parse(fs.readFileSync(path.join(home,'cen-shu-life',name)));}catch{return fallback;}};
 const life=sharedLifeContext({bound:id=>id==='role',read});
 const off=[],listeners=new Map(),tools=new Map(),noop=()=>()=>{};
 const ctx={provide(k,v){this[k]=v;},agents:{roots:()=>[]},tools:{register(t){tools.set(t.name,t);return ()=>{};},guard:noop},webServer:{register:noop},
  on(k,v){listeners.set(k,v);return ()=>{};},effect(f){const cleanup=f();if(typeof cleanup==='function')off.push(cleanup);},cenShuLifeShared:{planPartnerSource:life.planPartnerSource,judge:async(_p,_s,input,opt)=>{assert.equal(opt.feature,'agency-plan-evidence');return {relation:'supports',reason:'测试材料直接确认了时间'};}},cenShuInnerLife:{}};
 const dispose=()=>{while(off.length)off.pop()();};
 try{
  apply(ctx);
  const run=(args,session='role')=>{const out=tools.get('censhu_agency_note').execute(args,{agent:{session:{id:session}}});const first=x=>JSON.parse(x)[0];return out?.then?out.then(first):first(out);};
  assert.equal(run({action:'read'}).dependsCheckedAt,undefined);
  const keep={action:'keep',id:'old',revision:1,text:'周末安排',dependsOn:quote};
  assert.throws(()=>run({...keep,dependsOn:outside,dependsSource:'partner',dependsQuote:outside}),/找不到/);
  const checked=await run({...keep,dependsSource:'partner',dependsQuote:quote});assert.equal(checked.dependsCheckedAt,t0);
  const unchanged=run({...keep,revision:2});assert.equal(unchanged.dependsRecordedAt,t0);assert.deepEqual(unchanged.dependsEvidence,checked.dependsEvidence);
  const event=(sid,type,data)=>listeners.get('session/event')({id:sid},{type,data});
  const pageText='周日下午闭馆';
  const page=(sid,id,isError=false)=>{event(sid,'tool/call',{callId:id,name:'web_fetch'});event(sid,'tool/result',{message:{toolCallId:id,isError,content:[{type:'text',text:pageText}]}});};
  const cite={...keep,revision:3,dependsOn:pageText,dependsSource:'page',dependsQuote:pageText};
  page('other','foreign');page('role','failed',true);assert.throws(()=>run(cite),/找不到/);
  page('role','actual');const updated=await run(cite);assert.equal(updated.dependsEvidence.id,'role:actual');
  event('role','turn/end',{});assert.throws(()=>run({...cite,revision:4}),/找不到/);
  dispose();apply(ctx);assert.deepEqual(run({action:'read'}).dependsEvidence,updated.dependsEvidence);
 }finally{dispose();}
}));

test('all three native control implementations are identical',{skip:!process.env.INNER_PLUGIN_ROOT||!process.env.LIFE_PLUGIN_ROOT},()=>{
 const canonical=fs.readFileSync(new URL('./control.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n');
 for(const root of [process.env.INNER_PLUGIN_ROOT,process.env.LIFE_PLUGIN_ROOT])assert.equal(fs.readFileSync(path.join(root,'lib/censhu-control.mjs'),'utf8').replaceAll('\r\n','\n'),canonical);
});

test('actual agency dispatch installs native ledger before followup and reuses the recovered opportunity', {skip:!process.env.INNER_PLUGIN_ROOT}, profile(async(home,dir)=>{
 const {apply}=await import('./host.js');
 const lib=path.resolve(process.env.INNER_PLUGIN_ROOT,'lib');
 const {lifeActionGate}=await import(pathToFileURL(path.join(lib,'action-ledger.js')));
 const {DisplaySession}=await import(pathToFileURL(path.join(lib,'display-session.js')));
 const save=(f,v)=>{const dest=path.join(home,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,JSON.stringify(v));};
 const now=Date.parse('2026-11-03T10:00:00+08:00'),clock=Date.now;
 save('characters/censhu/integration.json',{sessionId:'role'});save('speak-up-config.json',{总开关:true,试运行:false,目标会话:['role']});
 save('censhu-inner-life/display-session.json',{sessionId:'life'});save('cen-shu-life/life-changes.json',{version:1,generation:'g',sequence:0,items:[]});
 save('censhu-agency/state.json',{version:1,notes:[],history:[],lastAt:now-3600000,choice:{phase:'retry',sessionId:'role',thread:'first-opportunity',notes:[],changes:[],notices:[]}});
 const guards=[],hooks={},offs=[];let onEvent,attempts=0,error,finished=false;
 const main={session:{id:'role'},status:'idle',options:{provider:'fixture',model:'fixture'}};
 const agent={session:{id:'life'},status:'idle',ctx:{on:(name,fn)=>{hooks[name]=fn;return ()=>{delete hooks[name];};}},async followup(msg){
  try{
   onEvent(this.session,{type:'user/message',data:msg});
   for(let i=0;i<2;i++){
     const exec={agent:this,name:'write',arguments:{file:'fixture.txt',text:'once'},callId:'call-'+i};
     if(guards.some(g=>g(exec)))continue;
     attempts++;fs.appendFileSync(path.join(dir,'fixture.txt'),'once');
     await hooks['tools/post-execute'](exec,{isError:false},async()=>({kind:'accept'}));
   }
   onEvent(this.session,{type:'turn/end',data:{reason:{kind:'completed'}}});
  }catch(e){error=e;throw e;}
 },async whenIdle(){finished=true;}};
 const noop=()=>()=>{};const ctx={provide(name,value){this[name]=value;},agents:{roots:()=>[main,agent]},workspaceRegistry:{},webServer:{register:noop},tools:{register:noop,guard(fn){guards.push(fn);return ()=>guards.splice(guards.indexOf(fn),1);}},on(name,fn){if(name==='session/event')onEvent=fn;return ()=>{};},effect(fn){const off=fn();if(typeof off==='function')offs.push(off);},sessionController:{resolveAgent:async id=>id==='life'?agent:main},cenShuLifeShared:{status:()=>({enabled:true,sessionIds:['role'],intentions:[]}),snapshot:()=>({memories:[]})}};
 const inner=path.join(home,'censhu-inner-life'),display=new DisplaySession(ctx,inner);
 const service=lifeActionGate(ctx,inner,display,()=>'life');ctx.cenShuInnerLife={registerAgencyWorker(){},claimAgencyActionTurn:(...args)=>service.claim(...args)};
 try{Date.now=()=>now;apply(ctx);
  // Date.now is faked here, so wait on the monotonic clock: up to 10 s for slow CI runners (Windows timers tick ~15 ms).
  for(const until=performance.now()+10000;!finished&&!error&&performance.now()<until;)await new Promise(r=>setTimeout(r,5));
  if(error)throw error;
  assert.ok(finished,fs.readFileSync(path.join(dir,'state.json'),'utf8').slice(-1200));
  assert.equal(attempts,1);assert.equal(fs.readFileSync(path.join(dir,'fixture.txt'),'utf8'),'once');
  const rows=Object.values(JSON.parse(fs.readFileSync(path.join(inner,'action-ledger.json'))).actions);
  assert.deepEqual(rows.map(r=>[r.runId,r.state]),[['agency:first-opportunity','completed']]);
 }finally{Date.now=clock;for(const off of offs.reverse())off();service.dispose();}
}));

for(const [scenario,calls,phase,policyMode] of [
 ['recall object',[['censhu_agency_method',{action:'recall'}]],'retry'],
 ['recall JSON',[['censhu_agency_method','{"action":"recall"}']],'retry'],
 ['page read',[['censhu_agency_context_page',{}]],'retry'],
 ['budget catalog',[['censhu_context_recall',{action:'catalog'}]],'retry'],
 ['budget page',[['censhu_context_recall','{"action":"read","itemId":"r1","offset":0}']],'retry'],
 ['question recall',[['censhu_question_recall',{question:'以前的约定'}]],'retry'],
 ['life context',[['censhu_life_context',{}]],'retry'],
 ['memory read',[['censhu_read_memory',{backend:'openviking'}]],'retry'],
 ['private comparison',[['censhu_private_archive',{action:'compare'}]],'retry'],
 ['note read',[['censhu_agency_note','{"action":"read"}']],'retry'],
 ['file read',[['read_file',{path:'diary.md'}]],'retry'],
 ['choose after recall',[['censhu_agency_method',{action:'recall'}],['censhu_agency_method',{action:'choose'}]],'verify'],
 ['recall after write',[['write',{file:'note.txt'}],['censhu_agency_method',{action:'recall'}]],'verify'],
 ['invalid method arguments',[['censhu_agency_method','{invalid']],'verify'],
 ['archive save',[['censhu_private_archive',{action:'save'}]],'verify'],
 ['note keep',[['censhu_agency_note',{action:'keep'}]],'verify'],
 ['memory correction',[['censhu_correct_memory',{action:'replace'}]],'verify'],
 ['new shared read',[['future_shared_read',{}]],'retry','extended'],
 ['missing shared policy',[['censhu_context_recall',{action:'catalog'}]],'verify','missing'],
 ['failed shared policy',[['censhu_context_recall',{action:'catalog'}]],'verify','failed'],
 ['invalid shared policy',[['censhu_context_recall',{action:'catalog'}]],'verify','invalid'],
]){
 test('recover a failed tool round from host events: '+scenario,profile(async(home,dir)=>{
  const {apply}=await import('./host.js');
  const put=(file,data)=>{const dest=path.join(home,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,JSON.stringify(data));};
  const run='opportunity-1',now=Date.parse('2026-11-03T10:00:00+08:00');
  const policy=policyMode==='missing'?undefined:policyMode==='failed'?()=>{throw Error('policy unavailable');}:policyMode==='invalid'?()=>1:policyMode==='extended'?exec=>exec.name==='future_shared_read'||isReadOnlyTool(exec):isReadOnlyTool;
  const innerRoot=process.env.INNER_PLUGIN_ROOT;
  const ledger=innerRoot?new (await import(pathToFileURL(path.resolve(innerRoot,'lib/action-ledger.js')))).ActionLedger(dir,'shared-policy',policy):null;
  put('characters/censhu/integration.json',{sessionId:'role'});
  put('speak-up-config.json',{总开关:true,试运行:false,目标会话:['role']});
  put('censhu-inner-life/display-session.json',{sessionId:'life'});
  put('cen-shu-life/life-changes.json',{version:1,generation:'g',sequence:0,items:[]});
  put('censhu-agency/state.json',{version:1,generation:'g',lastAt:now,notes:[],history:[],worker:{id:'life',role:'role'},choice:{run,sessionId:'role',phase:'delivered',notes:[],changes:[]}});
  const events=[{type:'user/message',data:{id:run}}];
  for(const [i,[name,args]] of calls.entries()){
   const callId='call-'+i;
   const exec={name,arguments:args,callId};ledger?.claim(exec);ledger?.settle(exec,{isError:true});
   events.push({type:'tool/call',data:{name,arguments:args,callId}},{type:'tool/result',data:{message:{toolCallId:callId,isError:true,content:[{type:'text',text:'timeout'}]}}});
  }
  events.push({type:'turn/end',data:{reason:{kind:'error'}}});
  const worker={status:'idle',session:{id:'life',snapshotEvents:()=>events}};
  const offs=[],noop=()=>()=>{},oldClock=Date.now;
  const ctx={provide(name,value){this[name]=value;},agents:{roots:()=>[]},workspaceRegistry:{},webServer:{register:noop},tools:{guard:noop,register:noop},on:noop,
   sessionController:{resolveAgent:async()=>worker},cenShuLifeShared:{isReadOnlyTool:policy},cenShuInnerLife:{},
   effect(fn){const off=fn();if(typeof off==='function')offs.push(off);}};
  try{
   Date.now=()=>now;apply(ctx);await new Promise(resolve=>setImmediate(resolve));
   const saved=JSON.parse(fs.readFileSync(path.join(dir,'state.json')));
   // 2026-12-08: a round whose actions are unknown is parked (state.unverified) and no longer holds state.choice
   const choice=phase==='verify'?saved.unverified?.at(-1):saved.choice;
   if(phase==='verify'){assert.equal(saved.choice,null);assert.equal(saved.unverified.length,1);assert.ok(saved.unverified[0].calls.length>0,'the calls it made are kept');}
   assert.equal(choice.phase,phase);
   assert.equal(!!choice.actionStarted,phase==='verify');
   if(ledger)assert.equal(ledger.view().length>0,phase==='verify','ledger and opportunity recovery must use the same service judgment');
   assert.equal(choice.retryAt,phase==='retry'?now+300000:undefined);
   assert.ok(saved.history.some(r=>r.type==='工具报错'));
  }finally{Date.now=oldClock;for(const off of offs.reverse())off();}
 }));
}

test('expired or missing runtime lease keeps takeover; queued replies survive until recovery',profile((home,dir)=>{
 const id=signal('抖音来信','pause-case','new message');replyOrder(id,'ok','role');
 fs.writeFileSync(path.join(dir,'owner.json'),JSON.stringify({sessionId:'role',until:1}));
 assert.equal(owner('role'),true);assert.equal(activeOwner('role'),false);
 assert.equal(takeReply(id),null);assert.ok(fs.existsSync(path.join(dir,'observations',id+'.reply')));
 assert.ok(signal('B站通知','while-paused','notice'));
 fs.rmSync(path.join(dir,'owner.json'));assert.equal(owner('role'),true);
 fs.writeFileSync(path.join(dir,'owner.json'),JSON.stringify({sessionId:'role',until:Date.now()+60000}));
 assert.equal(takeReply(id).text,'ok');assert.equal(takeReply(id),null);
 fs.writeFileSync(path.join(dir,'control.json'),JSON.stringify({version:2,sessionId:'role',disabled:true}));
 assert.equal(owner(),false);assert.equal(signal('B站通知','released','notice'),false);
}));
