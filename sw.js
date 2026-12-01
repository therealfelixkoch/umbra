// Service Worker – erzeugt von tools/build_sw.py, nicht von Hand ändern.
// Alle App-Dateien liegen vorab im Cache: CMBT läuft danach komplett ohne Internet.
// Jede Datei steht mit Inhalts-Hash in der Liste und liegt im Cache unter "pfad?h=<hash>".
// Beim Update wird nur geholt, was sich geändert hat – Unverändertes wird aus dem alten Cache übernommen.
// Geladen wird gedrosselt, bei 429/5xx mit Wartezeit erneut (GitHub Pages sperrt sonst kurz die IP).
// Dateien werden gegen ihren Hash geprüft: Passt ein Stand auf dem Server nicht, bricht die Installation ab
// und die bisherige Version läuft weiter, statt alte und neue Dateien zu mischen.
const VERSION = 'v48';
const ASSETS = [
  ['./', '845c2bfc86'],
  ['./css/app.css', '852036494a'],
  ['./fonts/oxanium.woff2', 'd2992b4edf'],
  ['./icons/apple-touch-icon.png', '70e8120199'],
  ['./icons/favicon-64.png', '8dfed88676'],
  ['./icons/icon-192.png', '2809473315'],
  ['./icons/icon-512-maskable.png', '8ad13e111b'],
  ['./icons/icon-512.png', 'bac882737b'],
  ['./icons/logo.png', '99012d8d2e'],
  ['./index.html', '845c2bfc86'],
  ['./js/app.js', '97be5436b3'],
  ['./js/data/mobility.js', 'cf431a5bb4'],
  ['./js/data/stretches.js', 'd717c8ec10'],
  ['./js/engine/arena.js', 'db1f917e0e'],
  ['./js/engine/arenastats.js', '244400308f'],
  ['./js/engine/bagdrill.js', 'd37d36ac2c'],
  ['./js/engine/bmt.js', '043210c33e'],
  ['./js/engine/dates.js', '2f7191f5da'],
  ['./js/engine/flow.js', '132f34a2da'],
  ['./js/engine/footwork.js', '124537e924'],
  ['./js/engine/mobility.js', 'f15c7dbf37'],
  ['./js/engine/roundtimer.js', '4a76a04248'],
  ['./js/state.js', '651d384ce8'],
  ['./js/store.js', '4ab08cab41'],
  ['./js/ui/arena.js', '7b9aca5370'],
  ['./js/ui/arenastatus.js', 'cefcfa76be'],
  ['./js/ui/bagdrill.js', '42204b77fc'],
  ['./js/ui/bmt.js', '057815f07f'],
  ['./js/ui/check.js', '2ee6e5783f'],
  ['./js/ui/flow.js', '23613f2414'],
  ['./js/ui/footwork.js', '9aab921ac8'],
  ['./js/ui/kit.js', 'efb9b6f40e'],
  ['./js/ui/more.js', 'b3e72b264d'],
  ['./js/ui/sound.js', '61ba423365'],
  ['./js/ui/voice.js', '16e6fe1d34'],
  ['./js/version.js', '37cdc04039'],
  ['./manifest.webmanifest', '7ab01ad5bf'],
];
const PARALLEL = 3;
const key = (url, h) => `${url}?h=${h}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function pool(items, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

async function get(url, mode) {
  for (let t = 0; ; t++) {
    const res = await fetch(url, { cache: mode });
    if (res.ok) return res;
    if ((res.status === 429 || res.status >= 500) && t < 3) { await wait(3000 * 2 ** t); continue; }
    throw new Error(`${res.status} ${url}`);
  }
}

async function sha(res) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer()));
  return Array.from(d.slice(0, 5), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function precache() {
  const cache = await caches.open(VERSION);
  await pool(ASSETS, async ([url, h]) => {
    const k = key(url, h);
    if (await cache.match(k)) return;
    const old = await caches.match(k);
    if (old && await sha(old) === h) { await cache.put(k, old); return; }
    let res = await get(k, 'reload');
    if (await sha(res) !== h) res = await get(`${k}&t=${Date.now()}`, 'reload'); // CDN noch nicht aktuell
    if (await sha(res) !== h) throw new Error(`Falscher Stand auf dem Server: ${url}`);
    await cache.put(k, res);
  });
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

// Alte Caches (frühere Versionen, alte Bilder und Audio-Clips) werden gelöscht.
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(VERSION).then((c) => c.match('./index.html', { ignoreSearch: true }).then((r) => r || c.match('./', { ignoreSearch: true }))).then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.open(VERSION).then((c) => c.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) c.put(req, res.clone());
    return res;
  }))));
});
