// Mehr: Design (Hell/Dunkel, eigenes Logo), Über BANG, Ton, Sichern und Wiederherstellen, App-Version.
import { sys, esc, brandMark, hasUserLogo, setUserLogo } from './kit.js';
import { exportFile, readImportFile, getLegacy, dropLegacy, setLogo, dropLogo } from '../store.js';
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
    const theme = d.settings.theme || 'auto';
    const seg = [['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([v, l]) =>
      `<button class="${theme === v ? 'on' : ''}" data-act="m-theme" data-v="${v}">${l}</button>`).join('');
    return `<h1 class="h">Mehr</h1>
      ${sys('Design', `<div class="seg">${seg}</div>
        <p class="muted small">Automatisch folgt der Einstellung deines iPhones.</p>
        <div class="logo-preview">${brandMark()}<div><b>${hasUserLogo() ? 'Dein Logo' : 'BANG-Emblem'}</b>
          <p class="muted small">${hasUserLogo() ? 'Liegt nur auf diesem iPhone, nicht in der Sicherung.' : 'Lade dein Bang-Muay-Thai-Logo. Es bleibt nur auf diesem iPhone.'}</p></div></div>
        <label class="btn wide file-btn">${hasUserLogo() ? 'Anderes Logo laden' : 'Logo laden'}<input type="file" accept="image/*" data-change="m-logo" hidden></label>
        ${hasUserLogo() ? '<button class="btn ghost wide" data-act="m-logo-drop">Zurück zum BANG-Emblem</button>' : ''}`)}
      <button class="btn wide" data-act="m-about">Über BANG</button>
      ${sys('Ton', `<div class="field"><span>Signaltöne</span><button class="chip${d.settings.sound !== false ? ' on' : ''}" data-act="m-sound">${d.settings.sound !== false ? 'An' : 'Aus'}</button></div>
        <p class="muted small">Die Rundenglocke klingt immer. Musik läuft weiter, Töne mischen sich darunter. Bei Lautlos-Schalter bleibt nur das Blinken.</p>
        <button class="btn wide" data-act="m-test">Ton testen</button>`)}
      ${sys('Sichern', `<p>Alle Daten liegen nur auf diesem iPhone. Eine Sicherung ist eine JSON-Datei, z. B. für iCloud Drive.</p>
        <p class="muted small">${arena} STRIKE-Einheiten · ${flows} FLOWs · ${d.bmt.weeks.length} BMT-Wochen · ${d.mobility.length} Mobility-Checks${last ? ` · zuletzt gesichert ${formatDay(last.slice(0, 10))}` : ''}</p>
        <button class="btn primary wide" data-act="m-export">Sicherung exportieren</button>
        <label class="btn wide file-btn">Sicherung importieren<input type="file" accept="application/json,.json" data-change="m-import" hidden></label>`)}
      ${legacy ? sys('Alte UMBRA-Daten', `<p>Beim Umbau wurde dein kompletter alter Stand (Kraft, XP, Story …) beiseitegelegt. Die App nutzt ihn nicht mehr.</p>
        <button class="btn wide" data-act="m-legacy-export">Alten Stand exportieren</button>
        <button class="btn ghost wide danger" data-act="m-legacy-drop">Alten Stand löschen</button>`, { tone: 'calm' }) : ''}
      ${sys('App', `<p class="muted small">BANG ${esc(APP_VERSION)} · läuft komplett offline vom Homescreen.</p>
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
    'm-repair': () => window.__bangRepair?.(),
    'm-theme': (c, d) => c.update((data) => ({ ...data, settings: { ...data.settings, theme: d.v } })),
    'm-about': (c) => c.modal(about()),
    'm-logo-drop': async (c) => {
      await dropLogo();
      setUserLogo(null);
      c.render();
      c.toast('BANG-Emblem ist zurück.');
    },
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
    if (name === 'm-logo' && el.files?.[0]) {
      try {
        const url = await shrink(el.files[0]);
        await setLogo(url);
        setUserLogo(url);
        c.render();
        c.toast('Logo gespeichert.');
      } catch {
        c.system('Logo nicht lesbar', '<p>Das Bild ließ sich nicht öffnen. Versuch es mit einem PNG oder JPG.</p>', undefined, 'warn');
      }
      el.value = '';
      return;
    }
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

// Logo auf höchstens 512 px verkleinern (PNG, Transparenz bleibt erhalten).
function shrink(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const src = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.naturalWidth * k));
      cv.height = Math.max(1, Math.round(img.naturalHeight * k));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(src);
      resolve(cv.toDataURL('image/png'));
    };
    img.onerror = () => { URL.revokeObjectURL(src); reject(new Error('Bild')); };
    img.src = src;
  });
}

// Über BANG: das System kurz in eigenen Worten, dazu wie die App es abbildet.
function about() {
  return sys('Über BANG', `<div class="about">
    <div class="logo-preview">${brandMark()}</div>
    <h2>Bang Muay Thai</h2>
    <p>Ein Striking-System von Duane „Bang“ Ludwig: Muay Thai als Fundament, verbunden mit dem Druck und den Kombinationen des niederländischen Kickboxens.</p>
    <p>Ludwig hat selbst als Kickboxer und MMA-Kämpfer gekämpft und wurde später als Trainer bekannt. Geprägt haben ihn unter anderem Bas Rutten und Trevor Wittman.</p>
    <div class="pill-row"><span>Muay Thai</span><span>Dutch Kickboxing</span><span>Technik</span><span>Timing</span></div>
    <h2>Eine lebende Kunst</h2>
    <p>BMT versteht sich nicht als fertiges Lehrbuch. Das System wächst mit dem, was Trainer und Schüler weltweit einbringen. Traditionelle Werte, moderne Methoden.</p>
    <h2>Dein Weg in dieser App</h2>
    <p><b>STRIKE</b> ist dein Muay Thai: Einheiten eintragen, deine BMT-Wochen aus dem Kurs, Rundentimer, Drills am Sack und für die Füße, dazu Status und Technik-Check.</p>
    <p><b>FLOW</b> ist dein eigener Teil: jeden Tag geführte Mobility, damit Hüfte, Rücken und Schultern mitkommen.</p>
    <p class="muted small">Private Trainingsbegleitung für den eigenen Gebrauch. Kein offizielles Produkt von Bang Muay Thai. Die Kursinhalte trägst du selbst ein, sie bleiben auf deinem iPhone.</p>
  </div><div class="row gap"><button class="btn primary" data-act="close-modal">Los geht's</button></div>`, { cls: 'pop' });
}
