// Mehr: Ton, Sichern und Wiederherstellen, App-Version.
import { sys, esc } from './kit.js';
import { exportFile, readImportFile, getLegacy, dropLegacy } from '../store.js';
import { testSound } from './sound.js';
import { formatDay } from '../engine/dates.js';
import { APP_VERSION } from '../version.js';

let legacy = null; // null = unbekannt, false = keine, true = vorhanden
const checkLegacy = (c) => getLegacy().then((x) => { const has = !!x; if (has !== legacy) { legacy = has; c.render(); } }).catch(() => {});

export default {
  render(c) {
    const d = c.data;
    if (legacy === null) checkLegacy(c);
    const arena = d.sessions.filter((s) => s.kind === 'arena').length;
    const flows = d.sessions.filter((s) => s.kind === 'flow').length;
    const last = d.settings.lastBackupAt;
    return `<h1 class="h">Mehr</h1>
      ${sys('Ton', `<div class="field"><span>Signaltöne</span><button class="chip${d.settings.sound !== false ? ' on' : ''}" data-act="m-sound">${d.settings.sound !== false ? 'An' : 'Aus'}</button></div>
        <p class="muted small">Die Rundenglocke klingt immer. Musik läuft weiter, Töne mischen sich darunter. Bei Lautlos-Schalter bleibt nur das Blinken.</p>
        <button class="btn wide" data-act="m-test">Ton testen</button>`)}
      ${sys('Sichern', `<p>Alle Daten liegen nur auf diesem iPhone. Eine Sicherung ist eine JSON-Datei, z. B. für iCloud Drive.</p>
        <p class="muted small">${arena} ARENA-Einheiten · ${flows} FLOWs · ${d.bmt.weeks.length} BMT-Wochen · ${d.mobility.length} Mobility-Checks${last ? ` · zuletzt gesichert ${formatDay(last.slice(0, 10))}` : ''}</p>
        <button class="btn primary wide" data-act="m-export">Sicherung exportieren</button>
        <label class="btn wide file-btn">Sicherung importieren<input type="file" accept="application/json,.json" data-change="m-import" hidden></label>`)}
      ${legacy ? sys('Alte UMBRA-Daten', `<p>Beim Umbau wurde dein kompletter alter Stand (Kraft, XP, Story …) beiseitegelegt. Die App nutzt ihn nicht mehr.</p>
        <button class="btn wide" data-act="m-legacy-export">Alten Stand exportieren</button>
        <button class="btn ghost wide danger" data-act="m-legacy-drop">Alten Stand löschen</button>`, { tone: 'calm' }) : ''}
      ${sys('App', `<p class="muted small">CMBT ${esc(APP_VERSION)} · läuft komplett offline vom Homescreen.</p>
        <button class="btn ghost wide" data-act="m-repair">App-Dateien neu laden</button>
        <p class="muted small">Hilft, wenn nach einem Update etwas hakt. Deine Daten bleiben erhalten.</p>`, { tone: 'calm' })}`;
  },
  actions: {
    'm-sound': (c) => c.update((data) => ({ ...data, settings: { ...data.settings, sound: data.settings.sound === false } })),
    'm-test': (c) => {
      const r = testSound();
      c.toast(`Ton: ${r.webAudio} · Bildschirm wach: ${r.wakeLock}`);
    },
    'm-export': async (c) => {
      const day = c.today();
      if (await exportFile(c.data, day)) {
        c.update((data) => ({ ...data, settings: { ...data.settings, lastBackupAt: new Date().toISOString() } }));
        c.toast('Sicherung exportiert.');
      }
    },
    'm-legacy-export': async (c) => {
      const raw = await getLegacy();
      if (raw) await exportFile(raw, c.today(), `umbra-alt-${c.today()}.json`);
    },
    'm-legacy-drop': (c) => c.system('Alten Stand löschen?', '<p>Kraft, XP und Story aus der alten App sind danach weg. Vorher exportieren, falls du sie behalten willst. Das lässt sich nicht rückgängig machen.</p>',
      [['m-legacy-drop-yes', 'Löschen', 'danger'], ['close-modal', 'Abbrechen', 'primary']], 'warn'),
    'm-legacy-drop-yes': async (c) => {
      await dropLegacy();
      legacy = false;
      c.modal(null);
      c.render();
    },
    'm-repair': () => window.__cmbtRepair?.(),
    'm-import-yes': (c) => {
      const data = c.ui.pendingImport;
      c.ui.pendingImport = null;
      c.modal(null);
      if (data) {
        c.update(() => data);
        c.toast('Sicherung importiert.');
      }
    },
  },
  async onChange(c, name, el) {
    if (name !== 'm-import' || !el.files?.[0]) return;
    try {
      const data = await readImportFile(el.files[0]);
      c.system('Sicherung importieren?', `<p>${data.sessions.length} Einträge aus der Datei ersetzen den aktuellen Stand auf diesem iPhone.</p>`,
        [['m-import-yes', 'Ersetzen', 'danger'], ['close-modal', 'Abbrechen', 'primary']], 'warn');
      c.ui.pendingImport = data;
    } catch (e) {
      c.system('Import fehlgeschlagen', `<p>${esc(e.message)}</p>`, undefined, 'warn');
    }
    el.value = '';
  },
};
