// 2026-11-10：昨晚的梦与夜间整理进入主动回合资料，由 Gemini 处境摘要判断是否与眼前有关。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {contextParts} from './core.js';

const night={梦:{记得多少:'只剩片段',标题:'玻璃下的河',片段:'票根顺着水漂走',余味:'有点怅然',带到白天:'说话慢半拍',余味散掉于:1},夜间整理:{整理于:1,连着的事:['擦玻璃和整理票根'],还没解决:['票根还没想好怎么处理'],可以放下:[]},说明:'梦是你睡着时做的，不是发生过的事'};

test('the dream section is carried as her own inner material, with its label intact',()=>{
 const pages={},parts=contextParts({context:{手头的事:[],昨晚的梦与夜间整理:night},changes:[]},[],'run',pages);
 const part=parts.find(p=>p.text?.startsWith('昨晚的梦与夜间整理：'));
 assert.ok(part);assert.equal(part.owner,'inner');assert.equal(part.priority,46,'ordinary optional material, not forced to the top');
 assert.match(part.text,/不是发生过的事/);assert.deepEqual(pages.昨晚的梦与夜间整理,[night]);
});

test('without a dream or sorting the section is absent',()=>{
 const parts=contextParts({context:{手头的事:[]},changes:[]},[],'run',{});
 assert.ok(!parts.some(p=>p.text?.includes('昨晚的梦')));
});

test('the host reads it before the Gemini summary and tells Gemini what it is',()=>{
 const source=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
 const read=source.indexOf('ctx.cenShuInnerLife.agencyNight?.()'),summary=source.indexOf('await summarize(op,id)');
 assert.ok(read>0&&read<summary,'the material must reach the situation summary');
 assert.match(source,/梦不是发生过的事，夜间整理不是新证据；它们和眼前的事有关才提/);
});
