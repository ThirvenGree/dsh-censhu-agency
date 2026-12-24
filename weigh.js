// 2026-12-07 (user: 先列清单，还有就是她的选择相关的要不要加入一个抽？ then: 全部都做（含 C）;
// dsh-cen-shu-life/docs/random-choices-inventory-20261207.md, 四 C). When she cannot make up her mind about something, she
// writes the ways she sees and how much she wants each (0–100, her own numbers); the program draws one in proportion with
// the shared randomness source and tells her it is what she leans to this moment. It is a reference only: nothing is
// done, and which way she takes, or none, stays hers. Whether to contact 青枔, whether to answer and what to say are
// hers alone and are not drawn here (decided earlier with the user).
import {entropyRandom, uniformIndex} from './entropy-link.js';

const clean = (s, n) => String(s ?? '').trim().slice(0, n);
export const WEIGH_NOT_FOR = /青枔|回复|回她|回消息|发消息|发给|联系|说什么|怎么回/;

export function weighWays(about, ways, random = entropyRandom) {
  const topic = clean(about, 200);
  if (!topic) throw Error('先写拿不定主意的是哪件事');
  const list = (Array.isArray(ways) ? ways : []).map(w => ({way: clean(w?.way, 200), want: Number(w?.want)})).filter(w => w.way && Number.isInteger(w.want) && w.want >= 0 && w.want <= 100);
  if (list.length < 2) throw Error('至少写两种做法，各带想做的程度（0 到 100 的整数）');
  if (list.length > 6) throw Error('最多六种做法');
  if (WEIGH_NOT_FOR.test(topic + list.map(w => w.way).join(''))) throw Error('联不联系青枔、回不回、说什么由你自己定，不用抽');
  const total = list.reduce((n, w) => n + w.want, 0);
  let index;
  if (total > 0) { let at = uniformIndex(total, random); index = list.length - 1; for (let i = 0; i < list.length; i++) { if (at < list[i].want) { index = i; break; } at -= list[i].want; } }
  else index = uniformIndex(list.length, random);
  return {about: topic, 这一刻更想做的: list[index].way, 抽法: '按你写的想做的程度抽：' + list.map(w => w.way.slice(0, 30) + ' ' + w.want).join('；'),
    说明: '只是参考：做哪个、做不做、要不要换一种，都由你自己定。', drawnIndex: index, wants: list.map(w => w.want)};
}
