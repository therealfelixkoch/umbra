import { describe, it, expect } from './runner.js';
import { addDays, weekStart, daysBetween } from '../js/engine/dates.js';
import { defaultData, normalize, migrate, SCHEMA_VERSION } from '../js/state.js';
import { startTimer, advanceTo, nextPhase, totalMinutes } from '../js/engine/roundtimer.js';
import { levelToScore, priorities, selectStretches, isDue } from '../js/engine/mobility.js';
import { schedule, nextCommand, rng, COMMANDS } from '../js/engine/footwork.js';
import { parseWeekText, saveWeek, toggleDone, currentWeek, weekProgress, deleteWeek, nextWeekNumber, emptyBmt } from '../js/engine/bmt.js';
import { arenaStats, techCheckDue, techCompare, arenaRange } from '../js/engine/arenastats.js';
import { bagSchedule, BAG_CATS, BAG_EXTRA, BAG_POOL, BAG_TEMPOS } from '../js/engine/bagdrill.js';
import { logArena, HARD_RPE } from '../js/engine/arena.js';
import { flowItems, flowSequence, flowMinutes, flowStreak } from '../js/engine/flow.js';
import { FLOW, STRETCH, STRETCHES } from '../js/data/stretches.js';
import { REGIONS } from '../js/data/mobility.js';

const T = '2026-10-16'; // Freitag

describe('Datum', () => {
  it('daysBetween und addDays', () => {
    expect(daysBetween('2026-10-01', T)).toBe(15);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('weekStart ist Montag', () => {
    expect(weekStart(T)).toBe('2026-10-12');
    expect(weekStart('2026-10-12')).toBe('2026-10-12');
    expect(weekStart('2026-10-18')).toBe('2026-10-12');
  });
});

describe('Arena-Rundentimer', () => {
  const cfg = { work: 180, rest: 60, rounds: 3 };
  it('Bereit → Runde 1 mit Glocke', () => {
    const st = startTimer(cfg, 0);
    const r = advanceTo(st, cfg, 10000);
    expect(r.st.phase).toBe('work');
    expect(r.st.round).toBe(1);
    expect(r.event).toBe('bell');
  });
  it('Rundenende → Pause mit Gong', () => {
    const r = nextPhase({ phase: 'work', round: 1, endAt: 0 }, cfg, 0);
    expect(r.phase).toBe('rest');
    expect(r.event).toBe('gong');
  });
  it('letzte Runde → fertig mit Gong', () => {
    const r = nextPhase({ phase: 'work', round: 3, endAt: 0 }, cfg, 0);
    expect(r.phase).toBe('done');
    expect(r.event).toBe('gong');
  });
  it('ohne Pause direkt nächste Runde', () => {
    const r = nextPhase({ phase: 'work', round: 1, endAt: 0 }, { ...cfg, rest: 0 }, 0);
    expect(r.phase).toBe('work');
    expect(r.round).toBe(2);
  });
  it('holt verpasste Phasen auf, ohne Zeit zu verlieren', () => {
    const r = advanceTo(startTimer(cfg, 0), cfg, 10000 + 180000 + 60000 + 5000);
    expect(r.st.phase).toBe('work');
    expect(r.st.round).toBe(2);
    expect(r.st.endAt).toBe(10000 + 180000 + 60000 + 180000);
  });
  it('Dauer fürs Log', () => {
    expect(totalMinutes(cfg, 3)).toBe(11);
  });
  it('HIIT in Sekunden: Tabata 20/10 × 8 endet nach 10 s Vorlauf + 230 s', () => {
    const h = { work: 20, rest: 10, rounds: 8, hiit: true };
    const before = advanceTo(startTimer(h, 0), h, 10000 + 8 * 20000 + 7 * 10000 - 1);
    expect(before.st.phase).toBe('work');
    expect(before.st.round).toBe(8);
    const end = advanceTo(startTimer(h, 0), h, 10000 + 8 * 20000 + 7 * 10000);
    expect(end.st.phase).toBe('done');
    expect(end.st.round).toBe(8);
  });
});

describe('Mobility-Check', () => {
  const full = { hueftbeuger: 50, adduktoren: 25, hamstrings: 75, hueftrotation: 50, sprunggelenk: 0,
    bws: 75, schulter: 100, nacken: 75 };
  const pool = [...new Set([...FLOW.base, ...FLOW.pool, ...FLOW.focusPool])].map((id) => STRETCH[id]);
  it('Stufe → Score', () => {
    expect(levelToScore(1)).toBe(0);
    expect(levelToScore(5)).toBe(100);
  });
  it('Priorität = (100 − Score) × Muay-Thai-Gewicht', () => {
    const p = priorities(full);
    expect(p[0].region).toBe('adduktoren'); // 75 × 1,5 = 112,5
    expect(p[1].region).toBe('sprunggelenk'); // 100 × 0,8 = 80
    expect(p[p.length - 1].region).toBe('schulter');
  });
  it('3 Fokus-Stretches decken die Top-Regionen ab', () => {
    const ids = selectStretches(full, pool, 0);
    expect(ids.length).toBe(3);
    expect(STRETCH[ids[0]].regions.includes('adduktoren')).toBe(true);
    expect(STRETCH[ids[1]].regions.includes('sprunggelenk')).toBe(true);
    expect(new Set(ids).size).toBe(3);
  });
  it('Auswahl rotiert leicht von Tag zu Tag', () => {
    expect(JSON.stringify(selectStretches(full, pool, 0)) !== JSON.stringify(selectStretches(full, pool, 1))).toBe(true);
  });
  it('alles 100 → keine Fokus-Stretches', () => {
    const perfect = Object.fromEntries(Object.keys(full).map((k) => [k, 100]));
    expect(selectStretches(perfect, pool, 0).length).toBe(0);
  });
  it('Re-Test alle 4 Wochen fällig', () => {
    expect(isDue([], T)).toBe(true);
    expect(isDue([{ day: addDays(T, -27), scores: full }], T)).toBe(false);
    expect(isDue([{ day: addDays(T, -28), scores: full }], T)).toBe(true);
  });
});

describe('Footwork-Drill', () => {
  it('Kommandos nur aus dem Satz, nie dreimal gleich, Switch nie doppelt', () => {
    const plan = schedule(180, 'fast', rng(42));
    const cmds = plan.map((p) => p.cmd);
    expect(cmds.every((c) => COMMANDS.includes(c))).toBe(true);
    for (let i = 2; i < cmds.length; i++) expect(cmds[i] === cmds[i - 1] && cmds[i] === cmds[i - 2]).toBe(false);
    for (let i = 1; i < cmds.length; i++) expect(cmds[i] === 'switch' && cmds[i - 1] === 'switch').toBe(false);
  });
  it('Takt passt zur Dauer und ist unregelmäßig', () => {
    const plan = schedule(60, 'mid', rng(7));
    expect(plan.length >= 25 && plan.length <= 50).toBe(true);
    expect(plan[plan.length - 1].at < 60000).toBe(true);
    const gaps = plan.slice(1).map((p, i) => p.at - plan[i].at);
    expect(new Set(gaps).size > 5).toBe(true);
  });
  it('alle fünf Kommandos kommen vor', () => {
    expect(new Set(schedule(120, 'mid', rng(1)).map((p) => p.cmd)).size).toBe(5);
  });
  it('kein Davonwandern: nach 3× rechts wird rechts gesperrt', () => {
    const r = rng(3);
    for (let i = 0; i < 50; i++) expect(nextCommand(['right', 'forward', 'right', 'right'], r) === 'right').toBe(false);
  });
  it('gleicher Seed → gleiche Runde', () => {
    expect(JSON.stringify(schedule(60, 'mid', rng(9)))).toBe(JSON.stringify(schedule(60, 'mid', rng(9))));
  });
});

const WEEK7 = `Week 7
Warm Up
Dehnen
1x 3 min footwork

Single Sounich Series 10x
Jab, Cross, Hook

Roundkick
Each Leg Catch and Correct 25x

2 Punch Series 10x each:
Combo 2 - Lead Kick
Cross Jab - Rear Kick
Hook Cross - Lead Kick
Cross Hook - Rear Kick
(Closing the Gap üben - Zwischenschritt/Switch Kick - bei Rear)

Combo Nummern 1-4 in Order - 2 Runden 3 min

Combo Nummern mixed 1-4 (inkl Hook Cross etc) - 2x 3 min`;

describe('Bang Muay Thai', () => {
  it('Plan aus Woche 7 wird in Blöcke zerlegt', () => {
    const p = parseWeekText(WEEK7);
    expect(p.number).toBe(7);
    expect(p.blocks.map((b) => b.title)).toEqual(['Warm Up', 'Single Sounich Series 10x', 'Roundkick', '2 Punch Series 10x each:',
      'Combo Nummern 1-4 in Order - 2 Runden 3 min', 'Combo Nummern mixed 1-4 (inkl Hook Cross etc) - 2x 3 min']);
    expect(p.blocks[0].footwork).toBe(true);
    expect(p.blocks[0].timer).toEqual({ rounds: 1, work: 180 });
    expect(p.blocks[3].lines.length).toBe(5);
    expect(p.blocks[4].timer).toEqual({ rounds: 2, work: 180 });
    expect(p.blocks[5].timer).toEqual({ rounds: 2, work: 180 });
    expect(p.blocks[1].timer).toBe(null);
  });
  it('Wochen in beliebiger Reihenfolge eintragen, sortiert nach Nummer', () => {
    let b = saveWeek(emptyBmt(), { text: WEEK7, now: 1 });
    b = saveWeek(b, { number: 5, text: 'Warm Up\nDehnen', now: 2 });
    b = saveWeek(b, { number: 8, text: 'Clinch\n3x 2 min', now: 3 });
    expect(b.weeks.map((w) => w.number)).toEqual([5, 7, 8]);
    expect(nextWeekNumber(b)).toBe(9);
    expect(currentWeek(b).number).toBe(7); // erste eingetragene bleibt aktuell
  });
  it('doppelte Wochennummer wird abgelehnt, Bearbeiten erlaubt', () => {
    const b = saveWeek(emptyBmt(), { text: WEEK7, now: 1 });
    let threw = false;
    try { saveWeek(b, { number: 7, text: 'x', now: 2 }); } catch { threw = true; }
    expect(threw).toBe(true);
    const id = b.weeks[0].id;
    const edited = saveWeek(b, { id, number: 7, title: 'Kombos', text: WEEK7, now: 3 });
    expect(edited.weeks.length).toBe(1);
    expect(edited.weeks[0].title).toBe('Kombos');
  });
  it('Woche abschließen setzt die nächste offene als aktuell', () => {
    let b = saveWeek(emptyBmt(), { number: 7, text: 'a', now: 1 });
    b = saveWeek(b, { number: 8, text: 'b', now: 2 });
    const w7 = b.weeks[0].id;
    b = toggleDone(b, w7);
    expect(currentWeek(b).number).toBe(8);
    expect(b.weeks[0].done).toBe(true);
  });
  it('Fortschritt aus verknüpften ARENA-Einträgen', () => {
    const b = saveWeek(emptyBmt(), { number: 7, text: 'a', now: 1 });
    const id = b.weeks[0].id;
    let d = defaultData();
    d = logArena(d, { day: '2026-10-15', rpe: 6, minutes: 90, bmt: { weekId: id, week: 7 } }).data;
    d = logArena(d, { day: '2026-10-17', rpe: 5, minutes: 60, bmt: { weekId: id, week: 7 } }).data;
    d = logArena(d, { day: '2026-10-16', rpe: 7, minutes: 60 }).data;
    const p = weekProgress(b, d.sessions)[0];
    expect(p.sessions).toBe(2);
    expect(p.minutes).toBe(150);
    expect(p.lastDay).toBe('2026-10-17');
  });
  it('Woche löschen lässt die ARENA-Einträge stehen', () => {
    const b = saveWeek(emptyBmt(), { number: 7, text: 'a', now: 1 });
    expect(deleteWeek(b, b.weeks[0].id).weeks.length).toBe(0);
  });
});

describe('ARENA-Eintrag und Status', () => {
  it('Eintrag mit Inhalten, Sparringsrunden, Fokus', () => {
    const s = logArena(defaultData(), { day: T, rpe: 8, minutes: 90, content: ['Sparring', 'Clinch'], sparRounds: 5, focus: ' Teep halten ' }).session;
    expect(s.kind).toBe('arena');
    expect(s.content).toEqual(['Sparring', 'Clinch']);
    expect(s.sparRounds).toBe(5);
    expect(s.focus).toBe('Teep halten');
    expect(s.xp).toBe(undefined);
    expect(HARD_RPE).toBe(7);
  });
  it('Runden-Blöcke: Sparringsrunden kommen aus den Blöcken', () => {
    const s = logArena(defaultData(), { day: T, rpe: 6, minutes: 60, blocks: [{ type: 'Sparring', rounds: 3, min: 3 }, { type: 'Footwork-Drill', rounds: 2, min: 2, note: ' ' }, { type: 'Sonstiges', rounds: 0, min: 1 }] }).session;
    expect(s.sparRounds).toBe(3);
    expect(s.blocks.length).toBe(2);
    expect(s.blocks[1].note).toBe(undefined);
  });
  it('Statistik gesamt und pro Monat, nur ARENA zählt', () => {
    const ss = [{ day: '2026-09-30', kind: 'arena', minutes: 60, content: ['Technik'] },
      { day: '2026-10-02', kind: 'arena', minutes: 90, content: ['Sparring'], sparRounds: 4 },
      { day: '2026-10-03', kind: 'arena', minutes: 60 }, { day: '2026-10-03', kind: 'flow', minutes: 10 }];
    const st = arenaStats(ss);
    expect(st.total.sessions).toBe(3);
    expect(st.total.hours).toBe(3.5);
    expect(st.total.sparRounds).toBe(4);
    expect(st.total.content.Sparring).toBe(1);
    expect(st.months.map((m) => [m.key, m.sessions])).toEqual([['2026-10', 2], ['2026-09', 1]]);
    expect(arenaRange(ss, '2026-10-01', '2026-10-31').sessions).toBe(2);
  });
  it('Technik-Check einmal pro Monat, Vergleich mit dem vorherigen', () => {
    const checks = { '2026-09': { scores: { teep: 2 } }, '2026-10': { scores: { teep: 3 } } };
    expect(techCheckDue(checks, '2026-10-19')).toBe(false);
    expect(techCheckDue(checks, '2026-11-01')).toBe(true);
    const c = techCompare(checks);
    expect(c.current.key).toBe('2026-10');
    expect(c.previous.scores.teep).toBe(2);
  });
});

describe('ARENA · Runden am Sack', () => {
  const run = (cats, extra = {}) => bagSchedule({ duration: 180, tempo: 'mid', cats, seed: 7, ...extra });
  it('API: Kategorien und Zusatz-Kombis', () => {
    expect(BAG_CATS).toEqual(['kick', 'knee', 'hands']);
    expect(BAG_EXTRA).toEqual(['Jab Jab Cross', 'Hook Cross', 'Cross Hook', 'Hook', 'Cross']);
  });
  it('order: 1, 2, 3, 4, Jab Jab Cross, dann von vorn', () => {
    expect(run({ kick: 'order' }).slice(0, 7).map((x) => x.text)).toEqual(['One', 'Two', 'Three', 'Four', 'Jab Jab Cross', 'One', 'Two']);
    expect(run({ knee: 'order' }).slice(0, 5).map((x) => x.text)).toEqual(['One Knee', 'Two Knee', 'Three Knee', 'Four Knee', 'Jab Jab Cross Knee']);
  });
  it('Zusätze je Kategorie: kick ohne, knee mit „Knee“, hands mit „Hands“', () => {
    const texts = (cat) => new Set(run({ [cat]: 'mixed' }, { duration: 1200 }).map((x) => x.text));
    expect(['One', 'Hook Cross', 'Cross'].every((s) => texts('kick').has(s))).toBe(true);
    expect([...texts('knee')].every((s) => s.endsWith(' Knee'))).toBe(true);
    expect(texts('knee').has('Hook Cross Knee')).toBe(true);
    expect([...texts('hands')].every((s) => s.endsWith(' Hands'))).toBe(true);
    expect(texts('hands').has('Four Hands')).toBe(true);
    expect(texts('hands').size).toBe(BAG_POOL.length); // alle neun Kombis kommen vor
  });
  it('mixed: nie dieselbe Kombi direkt hintereinander', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = run({ hands: 'mixed' }, { seed, duration: 600 });
      expect(r.some((x, i) => i > 0 && x.text === r[i - 1].text)).toBe(false);
    }
  });
  it('mehrere Kategorien: zufällig gemischt, jede führt ihre eigene Reihenfolge weiter', () => {
    const r = run({ kick: 'order', knee: 'order', hands: 'mixed' }, { duration: 600 });
    expect(new Set(r.map((x) => x.cat)).size).toBe(3);
    expect(r.filter((x) => x.cat === 'kick').slice(0, 6).map((x) => x.combo)).toEqual(['One', 'Two', 'Three', 'Four', 'Jab Jab Cross', 'One']);
    expect(r.filter((x) => x.cat === 'knee').slice(0, 3).map((x) => x.text)).toEqual(['One Knee', 'Two Knee', 'Three Knee']);
    expect(r.some((x, i) => i > 0 && x.text === r[i - 1].text)).toBe(false);
  });
  it('Zeiten innerhalb der Dauer, aufsteigend, Abstand passt zum Tempo, gleicher Seed = gleiche Runde', () => {
    for (const tempo of ['slow', 'mid', 'fast']) {
      const r = run({ kick: 'mixed', hands: 'order' }, { tempo, duration: 120 });
      expect(r.length > 5).toBe(true);
      expect(r[0].t >= 1 && r.at(-1).t <= 120 - 1).toBe(true);
      for (let i = 1; i < r.length; i++) expect(r[i].t - r[i - 1].t >= BAG_TEMPOS[tempo] * 0.85 - 0.01).toBe(true);
    }
    const slow = run({ kick: 'mixed' }, { tempo: 'slow' }).length;
    const fast = run({ kick: 'mixed' }, { tempo: 'fast' }).length;
    expect(fast > slow).toBe(true);
    expect(JSON.stringify(run({ knee: 'mixed' }))).toBe(JSON.stringify(run({ knee: 'mixed' })));
  });
  it('ohne Kategorie oder Dauer keine Ansagen', () => {
    expect(bagSchedule({ duration: 180, cats: {} })).toEqual([]);
    expect(bagSchedule({ duration: 0, cats: { kick: 'order' } })).toEqual([]);
  });
});

describe('FLOW', () => {
  const full = { hueftbeuger: 50, adduktoren: 25, hamstrings: 75, hueftrotation: 50, sprunggelenk: 0, bws: 75, schulter: 100, nacken: 75 };
  it('alle FLOW-Positionen haben Name, Hinweise und gültige Regionen', () => {
    const regions = new Set(REGIONS.map((r) => r.id));
    for (const id of [...FLOW.base, ...FLOW.pool, ...FLOW.focusPool]) {
      const s = STRETCH[id];
      expect(!!s && !!s.name && s.cues.length > 0).toBe(true);
      expect(s.regions.every((r) => regions.has(r))).toBe(true);
    }
    expect(STRETCHES.length).toBe(25);
  });
  it('ohne Check: 8 verschiedene Positionen, täglich leicht anders', () => {
    const a = flowItems(T);
    expect(a.length).toBe(8);
    expect(new Set(a.map((x) => x.id)).size).toBe(8);
    expect(a.some((x) => x.focus)).toBe(false);
    expect(JSON.stringify(a) !== JSON.stringify(flowItems(addDays(T, 1)))).toBe(true);
  });
  it('mit Check: 3 Fokus vorn, insgesamt 8, keine doppelt', () => {
    const items = flowItems(T, full);
    expect(items.length).toBe(8);
    expect(items.filter((i) => i.focus).length).toBe(3);
    expect(items[0].focus).toBe(true);
    expect(new Set(items.map((i) => i.id)).size).toBe(8);
  });
  it('Ablauf: 2 Runden, ca. 10 min', () => {
    const seq = flowSequence(flowItems(T));
    expect(seq.length).toBe(16);
    expect(seq[8].round).toBe(2);
    expect(flowMinutes(8)).toBe(11);
  });
  it('Tage in Folge: heute offen bricht nichts, Lücke schon', () => {
    const f = (day) => ({ kind: 'flow', day });
    expect(flowStreak([f(addDays(T, -1)), f(addDays(T, -2))], T)).toBe(2);
    expect(flowStreak([f(T), f(addDays(T, -1))], T)).toBe(2);
    expect(flowStreak([f(addDays(T, -2))], T)).toBe(0);
    expect(flowStreak([{ kind: 'arena', day: T }], T)).toBe(0);
  });
});

describe('Datenübernahme UMBRA → CMBT', () => {
  const old = {
    schemaVersion: 13, createdAt: '2026-01-01T00:00:00.000Z',
    settings: { onboarded: true, sound: false, roundTimer: { work: 120, rest: 30, rounds: 6 }, equipment: { room: ['bag'] }, rankSeen: 4 },
    engine: { arc: { n: 2 } }, exState: { dip: {} }, records: { dip: 30 },
    sessions: [
      { id: 'a1', day: '2026-11-01', kind: 'arena', missionId: 'ARENA', rpe: 8, minutes: 90, xp: 60, arc: { n: 2, week: 3 }, load: 720, content: ['Sparring'], sparRounds: 4, bmt: { weekId: 'w7', week: 7 } },
      { id: 'a0', day: '2026-03-01', kind: 'arena', intensity: 'hard', minutes: 60 },
      { id: 'm1', day: '2026-11-02', kind: 'mission', missionId: 'BC_A', exercises: [] },
      { id: 'f1', day: '2026-11-03', kind: 'flow', missionId: 'FLOW', minutes: 11, xp: 10 },
      { id: 't1', day: '2026-11-03', kind: 'temper' },
      { id: 'h1', day: '2026-11-03', kind: 'hands' },
    ],
    bmt: { name: 'Bang Muay Thai', program: 'Jahr 1', weeks: [{ id: 'w7', number: 7, text: 'a' }], current: 'w7' },
    techChecks: { '2026-11': { day: '2026-11-01', scores: { teep: 3 } } },
    mobility: [{ day: '2026-10-01', levels: {}, scores: { nacken: 50 } }],
    wrist: { on: true }, feet: { stage: 2 }, temper: { done: [1] }, active: { plan: {} },
  };
  const d = normalize(old);
  it('Schema 14, nur ARENA und FLOW bleiben', () => {
    expect(SCHEMA_VERSION).toBe(14);
    expect(d.schemaVersion).toBe(14);
    expect(d.sessions.map((s) => s.id)).toEqual(['a1', 'a0', 'f1']);
  });
  it('ARENA-Einträge ohne XP/Arc, alte Intensität wird RPE', () => {
    const a1 = d.sessions[0];
    expect(a1.xp).toBe(undefined);
    expect(a1.arc).toBe(undefined);
    expect(a1.missionId).toBe(undefined);
    expect(a1.sparRounds).toBe(4);
    expect(a1.bmt.week).toBe(7);
    expect(d.sessions[1].rpe).toBe(8);
  });
  it('BMT, Technik-Checks, Mobility und Timer-Einstellungen bleiben', () => {
    expect(d.bmt.weeks.length).toBe(1);
    expect(d.bmt.current).toBe('w7');
    expect(d.techChecks['2026-11'].scores.teep).toBe(3);
    expect(d.mobility.length).toBe(1);
    expect(d.settings.roundTimer.rounds).toBe(6);
    expect(d.settings.sound).toBe(false);
  });
  it('Kraft, XP, Story, TEMPER, Hand und Fuß sind weg', () => {
    for (const k of ['engine', 'exState', 'records', 'wrist', 'feet', 'temper', 'active', 'checkins']) expect(k in d).toBe(false);
    expect('equipment' in d.settings).toBe(false);
    expect('rankSeen' in d.settings).toBe(false);
  });
  it('neue Daten bleiben beim erneuten Laden gleich', () => {
    expect(JSON.stringify(normalize(JSON.parse(JSON.stringify(d))))).toBe(JSON.stringify(d));
    expect(migrate(d)).toBe(d);
  });
  it('ganz alte Sicherung (v2) und leere Daten', () => {
    expect(normalize({ schemaVersion: 2, sessions: [], settings: {}, engine: {} }).bmt.weeks).toEqual([]);
    expect(defaultData().sessions).toEqual([]);
  });
  it('kaputte oder neuere Datei wird abgelehnt', () => {
    let a = false; let b = false;
    try { normalize({ foo: 1 }); } catch { a = true; }
    try { normalize({ schemaVersion: 99, sessions: [], settings: {} }); } catch { b = true; }
    expect(a && b).toBe(true);
  });
});
