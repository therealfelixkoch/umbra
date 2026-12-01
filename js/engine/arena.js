// ARENA-Eintrag: Muay Thai mit Intensität (RPE 1–10), Dauer, Inhalten und Runden-Blöcken.

export const HARD_RPE = 7;
export const ROUND_TYPES = ['Sparring', 'Footwork-Drill', 'Hand-Footwork-Drill', 'Sonstiges'];

export function logArena(data, { day, rpe, minutes = 60, bmt = null, content = null, sparRounds = null,
  focus = null, blocks = null, now = Date.now() }) {
  const rb = (blocks || []).filter((b) => b.rounds > 0).map((b) => ({ type: b.type, rounds: b.rounds, min: b.min, note: b.note?.trim() || undefined }));
  const spar = rb.filter((b) => b.type === 'Sparring').reduce((n, b) => n + b.rounds, 0);
  if (spar) sparRounds = spar;
  const session = { id: `a${now}`, day, kind: 'arena', rpe, minutes,
    bmt: bmt || undefined, content: content?.length ? content : undefined, sparRounds: sparRounds || undefined,
    focus: focus?.trim() || undefined, blocks: rb.length ? rb : undefined };
  return { data: { ...data, sessions: [...data.sessions, session] }, session };
}
