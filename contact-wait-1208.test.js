// 2026-12-08 (用户：一次只处理一个、进行时排斥其他的). A thought of 青枔 that comes while the chat with her is mid-turn waits
// for that turn to end, then goes through the same review against what was just said; it is no longer refused at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CONTACT_PRE_HANDOFF_ERRORS} from './contact-settle.js';

const src=fs.readFileSync(new URL('./host.js',import.meta.url),'utf8');
const body=src.slice(src.indexOf('async function handContact('));

test('the hand-off waits for the busy chat turn before reading the conversation and reviewing',()=>{
 const wait=body.indexOf('main.whenIdle()'),recent=body.indexOf('const recent=');
 assert.ok(wait>0&&wait<recent,'waits first, then reads what was said');
 assert.ok(body.indexOf("throw Error('主会话正忙')")>wait,'still busy after the wait: refused as before');
 assert.match(src,/const CONTACT_BUSY_WAIT_MS=\d+\*60000;/);
});

test('both ways of giving up after the wait settle as not sent',()=>{
 assert.ok(CONTACT_PRE_HANDOFF_ERRORS.includes('主会话正忙'));
 assert.ok(CONTACT_PRE_HANDOFF_ERRORS.includes('交接前处境已变化'));
 assert.match(body.slice(0,body.indexOf('const recent=')),/交接前处境已变化/);
});
