// 2026-11-28 (user: "那就加防护和清理"): on 11-26 at 13:39 deepseek-flash put a made-up Markdown heading in front of her
// words ("# 内容数据与业务逻辑全面梳理\n橘子吃完了，皮收进袋里……"). Its reasoning planned two or three plain lines; the
// heading was not in it, nor anywhere earlier in the session. The display session it runs in is full of plugin messages
// that start with headings ("## Gemini · 独处辅助判断"), which it most likely copied. The text was kept as her choice and
// went on to the day log, the life time line, the mention judgment and a knowledge source.
// Her words never carry Markdown headings, so heading lines are taken out of what is kept as her choice. What was taken out
// is kept next to it (removedHeadings) so it can be checked. Nothing else in the text changes.
const HEADING = /^\s{0,3}#{1,6}\s+\S/;
export function stripHeadingLines(text) {
  const kept = [], removed = [];
  for (const line of String(text ?? '').split('\n')) (HEADING.test(line) ? removed : kept).push(line);
  return {text: removed.length ? kept.join('\n').trim() : String(text ?? ''), removed: removed.map(x => x.trim())};
}
