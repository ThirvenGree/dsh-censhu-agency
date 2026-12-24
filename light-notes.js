// 2026-12-01 (life plugin's light run; user: “现在轻量运行能不能给主运行减轻事项” → “四处都做”): notes the light run's
// judgment said she did during the pause leave her list at the recovery, as when she removes a done one herself.
// Only the same version of the note (she may have changed it since), and only her own.
export function closeLightDone(notes, due, owner) {
  const closed = []; let rest = Array.isArray(notes) ? notes : [];
  for (const d of (Array.isArray(due) ? due : []).filter(d => d?.did === 'done' && d.ref?.note)) {
    const prior = rest.find(n => n.id === d.ref.note);
    if (!prior || prior.sessionId && prior.sessionId !== owner || (prior.revision || 0) !== (d.ref.revision || 0)) continue;
    rest = rest.filter(n => n !== prior); closed.push({text: prior.text, note: String(d.note || '').slice(0, 120)});
  }
  return {notes: rest, closed};
}
