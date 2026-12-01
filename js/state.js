// Datenmodell: ein Dokument, das komplett in IndexedDB liegt und so auch exportiert wird.
import { emptyBmt } from './engine/bmt.js';

// v14 (CMBT): nur noch ARENA und FLOW. Alles aus der alten Trainings-App (Kraft, XP, Story, TEMPER, Hand, Fuß) fällt weg.
export const SCHEMA_VERSION = 14;

export function defaultData() {
  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    settings: {
      sound: true,
      theme: 'auto', // 'auto' | 'light' | 'dark'
      roundTimer: null, // { work, rest, rounds }
      hiitTimer: null, // { work, rest, rounds }
      footwork: null,
      bagdrill: null,
      lastBackupAt: null,
    },
    sessions: [], // kind 'arena' (Muay Thai) und 'flow'
    bmt: emptyBmt(), // Bang-Muay-Thai-Wochenpläne
    techChecks: {}, // Technik-Check je Monat (YYYY-MM)
    mobility: [], // Mobility-Checks { day, levels, scores }
  };
}

const KEEP_SETTINGS = ['sound', 'theme', 'roundTimer', 'hiitTimer', 'footwork', 'bagdrill', 'lastBackupAt'];
const ARENA_FIELDS = ['id', 'day', 'kind', 'rpe', 'intensity', 'minutes', 'bmt', 'content', 'sparRounds', 'focus', 'blocks'];

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj?.[k] !== undefined).map((k) => [k, obj[k]]));

/**
 * Alte UMBRA-Daten (Schema 1–13) → CMBT (14).
 * Bleibt: ARENA-Einheiten, FLOW-Tage, BMT-Wochen, Technik-Checks, Mobility-Checks, Timer- und Ton-Einstellungen.
 * Fällt weg: Missionen, Kraft-Log, XP, Rang, Story, TEMPER, Handgelenk, Füße, Check-ins.
 */
export function migrateToCmbt(raw) {
  const sessions = (raw.sessions || []).flatMap((s) => {
    if (s.kind === 'arena') {
      const a = pick(s, ARENA_FIELDS);
      if (a.rpe == null) a.rpe = a.intensity === 'hard' ? 8 : 4;
      delete a.intensity;
      return [a];
    }
    if (s.kind === 'flow') return [{ id: s.id, day: s.day, kind: 'flow', minutes: s.minutes || 10 }];
    return [];
  });
  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt: raw.createdAt || new Date().toISOString(),
    settings: pick(raw.settings || {}, KEEP_SETTINGS),
    sessions,
    bmt: raw.bmt,
    techChecks: raw.techChecks,
    mobility: raw.mobility,
  };
}

export function migrate(raw) {
  return (raw.schemaVersion || 1) < SCHEMA_VERSION ? migrateToCmbt(raw) : raw;
}

export function normalize(input) {
  if (!input || typeof input !== 'object' || !Array.isArray(input.sessions) || !input.settings) throw new Error('Keine gültige Sicherungsdatei.');
  if ((input.schemaVersion || 1) > SCHEMA_VERSION) throw new Error('Diese Sicherung stammt aus einer neueren App-Version.');
  const raw = migrate(input);
  const d = defaultData();
  return {
    ...d,
    schemaVersion: SCHEMA_VERSION,
    createdAt: raw.createdAt || d.createdAt,
    settings: { ...d.settings, ...pick(raw.settings, KEEP_SETTINGS) },
    sessions: raw.sessions.filter((s) => s && (s.kind === 'arena' || s.kind === 'flow') && s.day),
    bmt: raw.bmt?.weeks ? raw.bmt : emptyBmt(),
    techChecks: raw.techChecks && typeof raw.techChecks === 'object' ? raw.techChecks : {},
    mobility: Array.isArray(raw.mobility) ? raw.mobility : [],
  };
}
