// Persistenz: ein Dokument in IndexedDB. Dazu Export/Import als JSON-Datei.
// Die Datenbank heißt weiter „umbra“: So bleiben die Daten aus der alten App beim Update erhalten.
import { defaultData, normalize, SCHEMA_VERSION } from './state.js';

const DB_NAME = 'umbra';
const STORE = 'kv';
const KEY = 'data';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(mode, fn) {
  return openDb().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  }));
}

export async function load() {
  const raw = await tx('readonly', (s) => s.get(KEY));
  if (!raw) return defaultData();
  // Erster Start nach dem Umbau: das komplette alte UMBRA-Dokument einmal beiseitelegen (unter „Mehr“ exportierbar).
  if ((raw.schemaVersion || 1) < SCHEMA_VERSION && !(await getLegacy())) await tx('readwrite', (s) => s.put(raw, LEGACY));
  return normalize(raw);
}

const LEGACY = 'legacy-umbra';
export const getLegacy = () => tx('readonly', (s) => s.get(LEGACY));
export const dropLegacy = () => tx('readwrite', (s) => s.delete(LEGACY));

// Eigenes Logo (Bild als Data-URL). Liegt getrennt von den Trainingsdaten und ist nicht Teil der Sicherung.
const LOGO = 'brand-logo';
export const getLogo = () => tx('readonly', (s) => s.get(LOGO)).catch(() => null);
export const setLogo = (url) => tx('readwrite', (s) => s.put(url, LOGO));
export const dropLogo = () => tx('readwrite', (s) => s.delete(LOGO));

let pending = Promise.resolve();
export function save(data) {
  // Schreibvorgänge nacheinander, damit nichts überholt wird.
  pending = pending.then(() => tx('readwrite', (s) => s.put(data, KEY))).catch((e) => console.error(e));
  return pending;
}

// Alte Fotos (Fußabdruck) aus der UMBRA-Zeit wegräumen. Einmalig, still.
export function cleanupLegacy() {
  return tx('readwrite', (s) => {
    const req = s.getAllKeys();
    req.onsuccess = () => req.result.filter((k) => String(k).startsWith('photo:')).forEach((k) => s.delete(k));
    return req;
  }).catch(() => {});
}

export async function requestPersist() {
  try {
    if (navigator.storage?.persisted && await navigator.storage.persisted()) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

// true = gesichert, false = abgebrochen
export async function exportFile(data, day, name = `bang-backup-${day}.json`) {
  const json = JSON.stringify(data, null, 2);
  const file = new File([json], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'BANG Backup' });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  return true;
}

export async function readImportFile(file) {
  return normalize(JSON.parse(await file.text()));
}
