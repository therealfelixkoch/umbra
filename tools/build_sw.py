#!/usr/bin/env python3
"""Erzeugt sw.js: alle App-Dateien als Precache, damit BANG komplett offline läuft.
Aufruf aus dem Projektordner:  python3 tools/build_sw.py <version>   z. B. v48"""
import os, re, sys, json, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
version = sys.argv[1] if len(sys.argv) > 1 else None

def app_files():
    out = []
    for root in ['css', 'fonts', 'icons', 'js']:
        for dp, _, fs in os.walk(os.path.join(ROOT, root)):
            for f in fs:
                if f != '.DS_Store':
                    out.append(os.path.relpath(os.path.join(dp, f), ROOT))
    return sorted(out + ['index.html', 'manifest.webmanifest'])

sw_path = os.path.join(ROOT, 'sw.js')
old = open(sw_path, encoding='utf-8').read() if os.path.exists(sw_path) else ''
if not version:
    m = re.search(r"VERSION = 'v(\d+)'", old)
    version = f"v{int(m.group(1)) + 1 if m else 1}"

# Versionsstempel in JS und CSS: passen sie nach einem Update nicht zusammen, repariert sich die App selbst.
open(os.path.join(ROOT, 'js/version.js'), 'w', encoding='utf-8').write(
    f"// Erzeugt von tools/build_sw.py – muss zur Version in sw.js und css/app.css passen.\nexport const APP_VERSION = '{version}';\n")
css_path = os.path.join(ROOT, 'css/app.css')
css = open(css_path, encoding='utf-8').read()
stamp = f':root {{ --app-version: "{version}"; }} /* Versionsstempel, erzeugt von tools/build_sw.py */\n'
css = re.sub(r'^:root \{ --app-version: "[^"]*"; \} /\* Versionsstempel[^\n]*\n', '', css)
open(css_path, 'w', encoding='utf-8').write(stamp + css)

def fhash(rel, algo='md5'):
    # Kurzer Inhalts-Hash: Der Service Worker lädt nur Dateien neu, deren Hash sich geändert hat.
    # App-Dateien mit SHA-256, damit der Service Worker den Inhalt nachprüfen kann (crypto.subtle kennt kein MD5).
    return hashlib.new(algo, open(os.path.join(ROOT, rel), 'rb').read()).hexdigest()[:10]

def entries(rels, algo='md5'):
    return "\n".join(f"  ['./{r}', '{fhash(r, algo)}']," for r in rels)

assets = entries(app_files(), 'sha256')
sw = f"""// Service Worker – erzeugt von tools/build_sw.py, nicht von Hand ändern.
// Alle App-Dateien liegen vorab im Cache: BANG läuft danach komplett ohne Internet.
// Jede Datei steht mit Inhalts-Hash in der Liste und liegt im Cache unter "pfad?h=<hash>".
// Beim Update wird nur geholt, was sich geändert hat – Unverändertes wird aus dem alten Cache übernommen.
// Geladen wird gedrosselt, bei 429/5xx mit Wartezeit erneut (GitHub Pages sperrt sonst kurz die IP).
// Dateien werden gegen ihren Hash geprüft: Passt ein Stand auf dem Server nicht, bricht die Installation ab
// und die bisherige Version läuft weiter, statt alte und neue Dateien zu mischen.
const VERSION = '{version}';
const ASSETS = [
  ['./', '{fhash('index.html', 'sha256')}'],
{assets}
];
const PARALLEL = 3;
const key = (url, h) => `${{url}}?h=${{h}}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function pool(items, fn) {{
  let i = 0;
  await Promise.all(Array.from({{ length: PARALLEL }}, async () => {{
    while (i < items.length) await fn(items[i++]);
  }}));
}}

async function get(url, mode) {{
  for (let t = 0; ; t++) {{
    const res = await fetch(url, {{ cache: mode }});
    if (res.ok) return res;
    if ((res.status === 429 || res.status >= 500) && t < 3) {{ await wait(3000 * 2 ** t); continue; }}
    throw new Error(`${{res.status}} ${{url}}`);
  }}
}}

async function sha(res) {{
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer()));
  return Array.from(d.slice(0, 5), (b) => b.toString(16).padStart(2, '0')).join('');
}}

async function precache() {{
  const cache = await caches.open(VERSION);
  await pool(ASSETS, async ([url, h]) => {{
    const k = key(url, h);
    if (await cache.match(k)) return;
    const old = await caches.match(k);
    if (old && await sha(old) === h) {{ await cache.put(k, old); return; }}
    let res = await get(k, 'reload');
    if (await sha(res) !== h) res = await get(`${{k}}&t=${{Date.now()}}`, 'reload'); // CDN noch nicht aktuell
    if (await sha(res) !== h) throw new Error(`Falscher Stand auf dem Server: ${{url}}`);
    await cache.put(k, res);
  }});
}}

self.addEventListener('install', (e) => {{
  e.waitUntil(precache().then(() => self.skipWaiting()));
}});

// Alte Caches (frühere Versionen, alte Bilder und Audio-Clips) werden gelöscht.
self.addEventListener('activate', (e) => {{
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
}});

self.addEventListener('fetch', (e) => {{
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') {{
    e.respondWith(caches.open(VERSION).then((c) => c.match('./index.html', {{ ignoreSearch: true }}).then((r) => r || c.match('./', {{ ignoreSearch: true }}))).then((r) => r || fetch(req)));
    return;
  }}
  e.respondWith(caches.open(VERSION).then((c) => c.match(req, {{ ignoreSearch: true }}).then((hit) => hit || fetch(req).then((res) => {{
    if (res.ok) c.put(req, res.clone());
    return res;
  }}))));
}});
"""
open(sw_path, 'w', encoding='utf-8').write(sw)
print(f"sw.js geschrieben: {version}, {len(app_files())} App-Dateien")
