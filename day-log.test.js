// 2026-11-25 (user: "每天的经过存档（最重要）"): every timeline row is also kept by day; a day reads back in time order.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {appendDayRow,readDay,dayPage,listDays,dayOf} from './day-log.js';

test('rows are kept by their Shanghai date and read back without the working rows',t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'day-log-'));t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const at=h=>Date.parse('2026-11-23T'+h+':00+08:00');
 appendDayRow(home,{at:at('09:10'),type:'自主活动',detail:'把被子抱到阳台'});
 appendDayRow(home,{at:at('09:11'),type:'调用工具',detail:'censhu_agency_activity'});
 appendDayRow(home,{at:at('23:59'),type:'岑舒的选择或总结',detail:'夹上书签睡了'});
 appendDayRow(home,{at:Date.parse('2026-11-24T00:01:00+08:00'),type:'自主活动',detail:'下一天'});
 assert.deepEqual(listDays(home),['2026-11-23','2026-11-24']);
 assert.equal(dayOf(at('23:59')),'2026-11-23');
 assert.deepEqual(readDay(home,'2026-11-23').map(r=>r.detail),['把被子抱到阳台','夹上书签睡了']);
 assert.equal(readDay(home,'2026-11-23',{all:true}).length,3);
 const page=dayPage(home,'2026-11-23',{count:1});
 assert.equal(page.total,2);assert.equal(page.nextOffset,1);assert.equal(page.rows[0].time,'09:10');
 assert.match(dayPage(home,'2026-11-20').note,/没有存档/);
 assert.throws(()=>readDay(home,'昨天'),/YYYY-MM-DD/);
});
test('the host keeps every row and offers the day tool',()=>{
 const host=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 assert.match(host,/state\.history\.slice\(-150\);commit\(\);\r?\n\s*\/\/ 2026-11-25[^\n]*\r?\n\s*try\{appendDayRow\(home,row\);\}/);
 assert.match(host,/name:'censhu_agency_day_log'/);
});
