import test from 'node:test';import assert from 'node:assert/strict';
import {planChoiceRequest} from './plan-choice-request.js';
import fs from 'node:fs';
const lifeModule=new URL('../dsh-cen-shu-life/lib/agency-plan-choice.js',import.meta.url);
const choosePlan=fs.existsSync(lifeModule)?(await import(lifeModule)).choosePlan:null;
test('missing timestamp uses delivered version and actual life adoption still validates it',()=>{
 const row={id:'i',generatedAt:100,revision:0,expiresAt:1000};
 const e={config:{lifePlanningEnabled:true},content:{intentions:[structuredClone(row)]},now:()=>200,activeContent(){return this.content;},persistContent(){}};
 const req=planChoiceRequest({action:'adopt',id:'i',revision:0},[row]);
 assert.equal(req.generatedAt,100);
 if(choosePlan){assert.equal(choosePlan(e,{...req,run:'r'}).decision,'adopt');assert.equal(choosePlan(e,{...req,run:'r'}).replayed,true);}
});
test('unknown, altered or superseded versions do not gain a current-version shortcut',()=>{
 const row={id:'i',generatedAt:100,revision:0,expiresAt:1000};
 assert.throws(()=>planChoiceRequest({action:'adopt',id:'missing',revision:0},[row]),/generatedAt/);
 assert.throws(()=>planChoiceRequest({action:'adopt',id:'i',revision:1},[row]),/generatedAt/);
 assert.throws(()=>planChoiceRequest({action:'adopt',id:'i',revision:0,generatedAt:101},[row]),/不一致/);
 const req=planChoiceRequest({action:'adopt',id:'i',revision:0},[row]);
 const e={config:{lifePlanningEnabled:true},activeContent:()=>({intentions:[{...row,generatedAt:101}]}),now:()=>200};
 if(choosePlan)assert.throws(()=>choosePlan(e,{...req,run:'r'}),/失效/);
});
