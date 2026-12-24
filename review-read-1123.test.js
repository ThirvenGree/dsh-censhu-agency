// 2026-11-23 (user: give the sentence review more read access): the two event lookups answer a read made by the review
// outside an agency round, from the bound role's events; any other caller still needs the round.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('find_event and event_history answer a review read outside a round; everyone else still needs the round',()=>{
 const host=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 for(const name of ['censhu_agency_find_event','censhu_agency_event_history']){
  const start=host.indexOf("name:'"+name+"'"),tool=host.slice(start,host.indexOf('}}));',start));
  assert.ok(start>0,name);
  assert.match(tool,/const reviewing=!!ctx\.cenShuLifeShared\.reviewRead\?\.\(\);/,name);
  assert.match(tool,/if\(!reviewing&&\(!active\?\.tracking\|\|active\.ended\|\|!same\(exec\.agent\?\.session\?\.id\|\|exec\.agent\?\.id,executionId\(\)\)\)\)throw Error\('仅供绑定角色的主动回合'\);/,name);
  assert.match(tool,/sessionId:reviewing\?bound\(\):active\.id/,name+' reads the bound role\'s events for the review');
 }
 // the tools that change something keep their round check untouched
 const activity=host.slice(host.indexOf("name:'censhu_agency_activity'"),host.indexOf('async function dispatchWorkspace('));
 assert.match(activity,/if\(!active\?\.tracking\|\|active\.ended\|\|!same\(exec\.agent\?\.session\?\.id\|\|exec\.agent\?\.id,executionId\(\)\)\)throw Error\('仅供绑定角色的主动回合'\);/);
 assert.doesNotMatch(activity,/reviewRead/);
});
