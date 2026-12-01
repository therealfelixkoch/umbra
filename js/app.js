// BANG – App-Rahmen: Laden, Speichern, Routing, Event-Delegation, Modals, Hinweise.
import * as store from './store.js';
import { toDay } from './engine/dates.js';
import { ICONS, sys, esc, setUserLogo } from './ui/kit.js';
import { unlockAudio, setSound } from './ui/sound.js';
import { APP_VERSION } from './version.js';
import { SCHEMA_VERSION } from './state.js';
import arena from './ui/arena.js';
import flow, { flowRunning } from './ui/flow.js';
import check from './ui/check.js';
import more from './ui/more.js';

const SCREENS = { arena, flow, mehr: more, check };
const TABS = [['arena', 'Strike'], ['flow', 'Flow'], ['mehr', 'Mehr']];

const app = {
  data: null,
  route: 'arena',
  ui: {}, // flüchtiger UI-Zustand je Screen
  modal: null,
};

const root = document.getElementById('app');
const modalEl = document.getElementById('modal');
const toastEl = document.getElementById('toast');

export const ctx = {
  get data() { return app.data; },
  get ui() { return app.ui; },
  today: () => toDay(),
  update(fn) {
    const next = fn(app.data);
    if (next) app.data = next;
    store.save(app.data);
    setSound(app.data.settings.sound !== false);
    applyTheme(app.data.settings.theme);
    render();
  },
  setUi(patch) {
    Object.assign(app.ui, patch);
    render();
  },
  go(route) {
    location.hash = route;
  },
  modal(html) {
    app.modal = html;
    renderModal();
  },
  system(title, body, buttons = [['close-modal', 'Verstanden']], tone = 'sys') {
    ctx.modal(sys(title, `${body}<div class="row gap">${buttons.map(([act, label, extra = '']) =>
      `<button class="btn ${extra}" data-act="${act}">${esc(label)}</button>`).join('')}</div>`, { tone, cls: 'pop' }));
  },
  // Kurzer Hinweis unten, verschwindet von selbst.
  toast(text) {
    toastEl.textContent = text;
    toastEl.classList.remove('on');
    void toastEl.offsetWidth;
    toastEl.classList.add('on');
    clearTimeout(ctx._toast);
    ctx._toast = setTimeout(() => toastEl.classList.remove('on'), 2600);
  },
  render: () => render(),
};

// App-Dateien neu laden: Service Worker abmelden, Datei-Caches leeren, neu starten.
// Die Daten liegen in IndexedDB und werden dabei nicht angefasst.
export async function repairApp() {
  try {
    const regs = await navigator.serviceWorker?.getRegistrations?.() || [];
    await Promise.all(regs.map((r) => r.unregister()));
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  } catch { /* nicht verfügbar */ }
  location.replace(location.pathname + location.hash);
}
window.__bangRepair = repairApp;

// Passen JavaScript- und CSS-Stand nach einem Update nicht zusammen (gemischter Cache), einmal selbst reparieren.
function versionMismatch() {
  const css = getComputedStyle(document.documentElement).getPropertyValue('--app-version').trim().replace(/["']/g, '');
  return css !== APP_VERSION;
}

// Hell/Dunkel: 'auto' folgt dem iPhone, sonst fest. Statusleisten-Farbe zieht mit.
const darkQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
export function applyTheme(theme = 'auto') {
  const el = document.documentElement;
  if (theme === 'light' || theme === 'dark') el.dataset.theme = theme;
  else delete el.dataset.theme;
  const dark = theme === 'dark' || (theme !== 'light' && darkQuery?.matches !== false);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b0b0b' : '#f4f1ec');
}
darkQuery?.addEventListener?.('change', () => applyTheme(app.data?.settings.theme));

function parseHash() {
  const route = location.hash.replace(/^#/, '').split('/')[0];
  app.route = SCREENS[route] ? route : 'arena';
}

let lastRoute = null;

function render() {
  if (!app.data) return;
  const route = app.route;
  const screen = SCREENS[route];
  const showTabs = route !== 'check' && !(route === 'flow' && flowRunning());
  const entering = route !== lastRoute;
  lastRoute = route;
  root.innerHTML = `<main class="screen screen-${route}${entering ? ' enter' : ''}">${screen.render(ctx)}</main>${showTabs ? tabbar(route) : ''}`;
}

function tabbar(route) {
  return `<nav class="tabbar">${TABS.map(([id, label]) =>
    `<button class="tab${route === id ? ' on' : ''}" data-act="go" data-to="${id}">${ICONS[id]}<span>${label}</span>${id === 'flow' && flowRunning() ? '<i class="dot"></i>' : ''}</button>`).join('')}</nav>`;
}

function renderModal() {
  modalEl.innerHTML = app.modal ? `<div class="backdrop" data-act="close-modal"></div><div class="modal-body">${app.modal}</div>` : '';
  modalEl.classList.toggle('open', !!app.modal);
}

const GLOBAL = {
  go: (c, d) => c.go(d.to),
  'close-modal': () => ctx.modal(null),
  'chart-row': (c, d, el) => el.classList.toggle('open'),
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  unlockAudio();
  const act = el.dataset.act;
  const handler = SCREENS[app.route].actions?.[act] || GLOBAL[act];
  if (handler) {
    e.preventDefault();
    handler(ctx, el.dataset, el);
  }
});

document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input]');
  if (el) SCREENS[app.route].onInput?.(ctx, el.dataset.input, el.value, el);
});

document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (el) SCREENS[app.route].onChange?.(ctx, el.dataset.change, el);
});

window.addEventListener('hashchange', () => {
  parseHash();
  window.scrollTo(0, 0);
  render();
});

// Neuer Tag, während die App offen ist → neu zeichnen.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && app.data) render();
});

async function boot() {
  parseHash();
  const dev = location.hostname === 'localhost' && !location.search.includes('sw');
  if (!dev && versionMismatch()) {
    let tried = false;
    try { tried = sessionStorage.getItem('bang-repair') === APP_VERSION; sessionStorage.setItem('bang-repair', APP_VERSION); } catch { /* privat */ }
    if (!tried) { repairApp(); return; }
  }
  let raw = null;
  try {
    raw = await store.load();
  } catch (e) {
    root.innerHTML = `<main class="screen">${sys('Speicher nicht verfügbar', `<p>${esc(e.message)}</p>`)}</main>`;
    return;
  }
  app.data = raw;
  setSound(app.data.settings.sound !== false);
  applyTheme(app.data.settings.theme);
  setUserLogo(await store.getLogo());
  render();
  // Erster Start nach dem Umbau: neuen Stand gleich speichern, alte Fotos wegräumen.
  if (app.data.schemaVersion === SCHEMA_VERSION) store.save(app.data).then(store.cleanupLegacy);
  store.requestPersist();
  document.documentElement.dataset.booted = APP_VERSION;
  // Offline: Service Worker hält alle App-Dateien vor. Lokal (Entwicklung) nur mit ?sw.
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !dev) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

boot();
