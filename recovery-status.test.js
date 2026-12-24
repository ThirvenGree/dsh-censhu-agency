import test from 'node:test';import assert from 'node:assert/strict';import {recoveryStatus} from './recovery-decision.js';
test('recovery display reflects the current gate while preserving real action status',()=>{
 const waiting='等待启动与中断恢复，原打算保留';
 assert.equal(recoveryStatus(true,'正在选择',true),waiting);
 assert.equal(recoveryStatus(false,waiting,true),'恢复已放行，正在核对当前处境');
 assert.equal(recoveryStatus(false,waiting,false),'恢复已放行，等待下一次主动检查');
 assert.equal(recoveryStatus(false,'岑舒正在自主决定',true),'岑舒正在自主决定');
});
