// FLOW: Plan für heute (leicht variiert, mit Mobility-Check persönlich) und die Folge der Positionen.
import { FLOW, STRETCH, STRETCHES } from '../data/stretches.js';
import { selectStretches } from './mobility.js';
import { daysBetween, addDays } from './dates.js';

const dayIndex = (today) => Math.abs(daysBetween('2024-01-01', today));

/**
 * Positionen für heute. Täglich zwei Basis-Positionen gegen Alternativen getauscht.
 * Mit Mobility-Scores stehen drei Fokus-Stretches vorn, der Rest bleibt Basis.
 * @returns {{id:string, focus?:boolean}[]}
 */
export function flowItems(today, scores = null) {
  const n = dayIndex(today);
  const items = [...FLOW.base];
  for (let k = 0; k < 2; k++) {
    const slot = (n * 3 + k * 4) % items.length;
    items[slot] = FLOW.pool[(n * 2 + k) % FLOW.pool.length];
  }
  if (!scores) return items.map((id) => ({ id }));
  const ids = new Set([...FLOW.base, ...FLOW.pool, ...FLOW.focusPool]);
  const focus = selectStretches(scores, STRETCHES.filter((s) => ids.has(s.id)), n);
  const base = items.filter((id) => !focus.includes(id)).slice(0, items.length - focus.length);
  return [...focus.map((id) => ({ id, focus: true })), ...base.map((id) => ({ id }))];
}

/** Ablauf: alle Positionen, Runde für Runde. */
export function flowSequence(items, rounds = FLOW.rounds) {
  const seq = [];
  for (let r = 1; r <= rounds; r++) items.forEach((it) => seq.push({ ...it, round: r }));
  return seq;
}

/** Ungefähre Dauer in Minuten (Arbeit + Umpositionieren). */
export function flowMinutes(count, rounds = FLOW.rounds) {
  const steps = count * rounds;
  return Math.round((steps * FLOW.work + (steps - 1) * FLOW.switchSec) / 60);
}

export const stretchOf = (id) => STRETCH[id];

/** FLOW-Tage in Folge bis heute (heute noch offen zählt nicht als Bruch). */
export function flowStreak(sessions, today) {
  const days = new Set(sessions.filter((s) => s.kind === 'flow').map((s) => s.day));
  let n = 0;
  let day = days.has(today) ? today : addDays(today, -1);
  while (days.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}
