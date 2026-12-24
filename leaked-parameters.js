// 2026-11-26 (user: 都处理): deepseek-flash sometimes closes a text parameter with its own name ("</reflection>") instead of
// the parameter end tag. Every parameter written after it then lands inside that text and never arrives as a field.
// Seen 11-24 21:56 in censhu_agency_diary: the reflection ended with
//   ...看过去。</reflection>\n<parameter name="timing">{"validMinutes":120,...}
// so the diary went to audit with tags in it (rejected on 11-26) and without its timing. recovery-decision.js handles the
// same thing for the recovery decision's analysis field.
// Here: a tail made only of the stray closing tag and <parameter name="..."> blocks is cut off a text field. Values for
// fields the tool knows and that did not arrive are taken back (JSON when it parses, otherwise the text). Nothing else changes.
// Each block either closes and is followed only by another block or the end, or runs to the end without a close.
const TAIL = /^(?:<\/[A-Za-z_]+>\s*)?(?:<parameter\s+name\s*=\s*"[A-Za-z_]+"\s*>(?:(?!<\/parameter>)[\s\S])*?(?:<\/parameter>\s*(?=<parameter\s|$)|$))+$/;
const BLOCK = /<parameter\s+name\s*=\s*"([A-Za-z_]+)"\s*>([\s\S]*?)(?:<\/parameter>|(?=<parameter\s)|$)/g;
const parse = raw => { const text = raw.trim(); if (!/^[\[{"\d-]|^(true|false|null)$/.test(text)) return text; try { return JSON.parse(text); } catch { return text; } };
export function salvageLeakedParameters(args, fields) {
  if (!args || typeof args !== 'object') return args;
  const known = new Set(fields);
  let out = args;
  for (const [field, value] of Object.entries(args)) {
    if (typeof value !== 'string') continue;
    const start = value.search(/<\/[A-Za-z_]+>\s*<parameter\s+name\s*=|<parameter\s+name\s*=\s*"/);
    let text = value;
    if (start >= 0) {
      const tail = value.slice(start);
      const blocks = [...tail.matchAll(BLOCK)];
      // Only a real leak: the field's own stray closing tag came first, or a block names a field this tool has.
      if (!TAIL.test(tail) || !(tail.startsWith('</' + field + '>') || blocks.some(([, name]) => known.has(name) && name !== field))) continue;
      if (out === args) out = { ...args };
      for (const [, name, raw] of blocks) {
        if (known.has(name) && name !== field && (out[name] === undefined || out[name] === null || out[name] === '')) out[name] = parse(raw);
      }
      text = value.slice(0, start);
    }
    // A stray closing tag of the field itself at the very end, with or without parameters after it.
    const cleaned = text.replace(new RegExp('\\s*</' + field + '>\\s*$'), '').replace(/\s+$/, '');
    if (cleaned !== value.replace(/\s+$/, '') || start >= 0) { if (out === args) out = { ...args }; out[field] = cleaned; }
  }
  return out;
}
