// FLOW: tägliche Mobility, geführt mit Uhr und Tönen. Dazu der Mobility-Check und sein Verlauf.
// Ablauf je Position: 10 s Umpositionieren (Doppelton, Klicks 3-2-1) → Glocke → 30 s halten und bewegen.
import { sys, esc, brandHead } from './kit.js';
import { FLOW } from '../data/stretches.js';
import { flowItems, flowSequence, flowMinutes, stretchOf, flowStreak } from '../engine/flow.js';
import { latestTest, isDue, averageScore } from '../engine/mobility.js';
import { weekStart, formatDay } from '../engine/dates.js';
import { flowTone, keepAwake } from './sound.js';
import { scoreChart, historyList } from './check.js';

const fmt = (sec) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// Läuft im Speicher: { seq, i, phase: 'switch'|'work'|'done', endAt, paused, left, cd, startedAt }
let run = null;
let ticker = null;
let ctxRef = null;

export const flowRunning = () => !!run && run.phase !== 'done';

function startTicker() {
  clearInterval(ticker);
  ticker = setInterval(tick, 200);
  keepAwake(true);
}

function stopTicker() {
  clearInterval(ticker);
  ticker = null;
  keepAwake(false);
}

function redraw() {
  if (location.hash.replace('#', '').startsWith('flow')) ctxRef?.render();
}

function begin(phase, i) {
  const now = Date.now();
  run.i = i;
  run.phase = phase;
  run.cd = null;
  run.endAt = now + (phase === 'switch' ? FLOW.switchSec : FLOW.work) * 1000;
}

function next(auto) {
  if (run.phase === 'switch') {
    begin('work', run.i);
    flowTone('bell');
  } else if (run.i + 1 >= run.seq.length) {
    run.phase = 'done';
    stopTicker();
    flowTone('bell');
  } else {
    begin('switch', run.i + 1);
    if (auto) flowTone('next');
  }
  redraw();
}

function tick() {
  if (!run || run.paused || run.phase === 'done') return;
  const left = (run.endAt - Date.now()) / 1000;
  if (left <= 0) { next(true); return; }
  if (run.phase === 'switch' && left <= 3) {
    const sec = Math.ceil(left);
    if (run.cd !== sec) { run.cd = sec; flowTone('hold'); }
  }
  const el = document.querySelector('[data-flow-clock]');
  if (el) el.textContent = fmt(left);
}

function header(label, counter, frac) {
  return `<header class="t-head"><button class="icon-btn" data-act="flow-stop" aria-label="Beenden">✕</button>
    <div><small>FLOW</small><b>${esc(label)}</b></div><span class="t-head-r"><small class="num">${counter}</small></span></header>
    <div class="t-progress"><i style="width:${Math.round(frac * 100)}%"></i></div>`;
}

function runView() {
  const { seq, i } = run;
  if (run.phase === 'done') {
    const min = Math.max(1, Math.round((Date.now() - run.startedAt) / 60000));
    return `${header('Geschafft', '✓', 1)}
      <section class="t-card center"><p class="t-target">FLOW abgeschlossen.</p><p class="muted">${min} min · ${seq.length} Positionen</p></section>
      <footer class="t-nav"><button class="btn gold grow" data-act="flow-finish">Speichern</button></footer>`;
  }
  const cur = seq[i];
  const def = stretchOf(cur.id);
  const nxt = seq[i + 1];
  const left = run.paused ? run.left : (run.endAt - Date.now()) / 1000;
  const pauseBtn = `<button class="btn" data-act="flow-pause">${run.paused ? 'Weiter' : 'Pause'}</button>`;
  if (run.phase === 'switch') {
    return `${header(def.name, `${i + 1}/${seq.length}`, i / seq.length)}
      <section class="t-card center flow switch">
        <small class="muted">Umpositionieren · gleich geht es weiter</small>
        <h1>${esc(def.name)}</h1>
        <b class="clock num calm" data-flow-clock>${fmt(left)}</b>
        <ul class="cues">${def.cues.slice(0, 2).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <p class="muted small">Doppelton = Position zu Ende · Klicks = 3, 2, 1 · Glocke = los</p>
      </section>
      <footer class="t-nav">${pauseBtn}<button class="btn primary grow" data-act="flow-skip">Jetzt starten</button></footer>`;
  }
  return `${header(def.name, `${i + 1}/${seq.length}`, i / seq.length)}
    <section class="t-card center flow">
      <small class="muted">Runde ${cur.round} von ${FLOW.rounds}${cur.focus ? ' · <b class="focus">Fokus</b>' : ''}</small>
      <h1>${esc(def.name)}</h1>
      <b class="clock num" data-flow-clock>${fmt(left)}</b>
      ${def.perSide ? '<p class="note">Seite nach der Hälfte wechseln.</p>' : ''}
      <ul class="cues">${def.cues.slice(0, 3).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      ${nxt ? `<p class="muted">Als Nächstes: ${esc(stretchOf(nxt.id).name)}</p>` : ''}
    </section>
    <footer class="t-nav">${pauseBtn}<button class="btn primary grow" data-act="flow-skip">Nächste</button></footer>`;
}

function overview(c) {
  const today = c.today();
  const tests = c.data.mobility || [];
  const last = latestTest(tests);
  const items = flowItems(today, last?.scores);
  const flows = c.data.sessions.filter((s) => s.kind === 'flow');
  const doneToday = flows.some((s) => s.day === today);
  const week = flows.filter((s) => s.day >= weekStart(today)).length;
  const streak = flowStreak(c.data.sessions, today);
  const list = `<ol class="ex-list big">${items.map((it) => {
    const d = stretchOf(it.id);
    return `<li><span>${esc(d.name)}${it.focus ? ' <b class="focus">Fokus</b>' : ''}</span><span>${FLOW.work} s${d.perSide ? ' · Seiten' : ''}</span></li>`;
  }).join('')}</ol>`;
  let out = `${brandHead('FLOW', 'Dein Mobility-Flow')}
    <section class="card">
      <div class="label">Heute${doneToday ? ' · erledigt ✓' : ''}</div>
      <p class="t-target">${items.length} Positionen à ${FLOW.work} s, ${FLOW.rounds} Runden · ca. ${flowMinutes(items.length)} min</p>
      ${list}
      <p class="muted small">Weich in die Position, darin bewegen, atmen. Nie erzwingen.${last ? ' Fokus = aus deinem Mobility-Check.' : ''}</p>
      <button class="btn primary wide big" data-act="flow-start">${doneToday ? 'Noch einmal' : 'FLOW starten'}</button>
    </section>
    <section class="card"><dl class="facts">
      <div><dt>Diese Woche</dt><dd class="num">${week}</dd></div>
      <div><dt>Tage in Folge</dt><dd class="num">${streak}</dd></div>
      <div><dt>Gesamt</dt><dd class="num">${flows.length}</dd></div></dl></section>`;
  if (!last) {
    out += sys('Mobility-Check', `<p>8 kurze Tests, etwa 10 Minuten. Danach kennst du deinen Score pro Region und dein FLOW setzt drei Fokus-Stretches nach Muay-Thai-Gewicht.</p>
      <button class="btn primary wide" data-act="go" data-to="check">Check starten</button>`);
  } else {
    out += sys(`Mobility · Ø ${averageScore(last.scores)}`, `${isDue(tests, today) ? '<p class="note">4 Wochen um: Zeit für einen neuen Check.</p>' : ''}${scoreChart(tests)}
      <details class="info-card"><summary>Alle Checks</summary>${historyList(tests)}</details>
      <button class="btn${isDue(tests, today) ? ' primary' : ''} wide" data-act="go" data-to="check">Neuen Check machen</button>`);
  }
  const recent = flows.slice(-5).reverse();
  if (recent.length) {
    out += `<section class="card"><div class="label">Zuletzt</div>${recent.map((s) =>
      `<div class="done-row"><span>${formatDay(s.day)} · ${s.minutes} min</span><button class="x" data-act="flow-del" data-id="${esc(s.id)}" aria-label="Löschen">×</button></div>`).join('')}</section>`;
  }
  return out;
}

export default {
  render(c) {
    ctxRef = c;
    return run ? runView() : overview(c);
  },
  actions: {
    'flow-start': (c) => {
      const last = latestTest(c.data.mobility || []);
      run = { seq: flowSequence(flowItems(c.today(), last?.scores)), startedAt: Date.now(), paused: false };
      begin('work', 0);
      flowTone('bell');
      startTicker();
      window.scrollTo(0, 0);
      c.render();
    },
    'flow-skip': () => next(false),
    'flow-pause': (c) => {
      if (run.paused) {
        run.endAt = Date.now() + run.left * 1000;
        run.paused = false;
      } else {
        run.left = (run.endAt - Date.now()) / 1000;
        run.paused = true;
      }
      c.render();
    },
    'flow-stop': (c) => {
      if (run.phase === 'done') { run = null; c.render(); return; }
      c.system('FLOW beenden?', '<p>Bis hierhin wird nichts gespeichert.</p>',
        [['flow-stop-yes', 'Beenden', 'danger'], ['close-modal', 'Weitermachen', 'primary']], 'warn');
    },
    'flow-stop-yes': (c) => {
      stopTicker();
      run = null;
      c.modal(null);
      c.render();
    },
    'flow-finish': (c) => {
      const minutes = Math.max(1, Math.round((Date.now() - run.startedAt) / 60000));
      run = null;
      c.update((data) => ({ ...data, sessions: [...data.sessions, { id: `f${Date.now()}`, day: c.today(), kind: 'flow', minutes }] }));
      c.toast('FLOW gespeichert.');
    },
    'flow-del': (c, d) => c.update((data) => ({ ...data, sessions: data.sessions.filter((s) => s.id !== d.id) })),
  },
};
