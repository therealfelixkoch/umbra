// Kleine UI-Bausteine als Template-Strings.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function sys(title, body = '', { tone = 'sys', cls = '' } = {}) {
  return `<section class="sys ${tone} ${cls}"><div class="sys-head"><span class="sys-mark">◆</span>${esc(title)}</div>${body}</section>`;
}

export function stepper(act, value, label, { idx = '', big = false } = {}) {
  return `<div class="stepper${big ? ' big' : ''}">
    <button class="step" data-act="${act}" data-dir="-1" data-idx="${idx}" aria-label="weniger">−</button>
    <div class="step-val"><b>${value}</b>${label ? `<small>${label}</small>` : ''}</div>
    <button class="step" data-act="${act}" data-dir="1" data-idx="${idx}" aria-label="mehr">+</button>
  </div>`;
}

// Eigenes BANG-Emblem (Pinselkreis + Schriftzug). Das offizielle Logo lädt Felix selbst unter „Mehr“:
// Es liegt nur in der Datenbank auf dem iPhone und nie im Repo.
let userLogo = null;
export const setUserLogo = (url) => { userLogo = url || null; };
export const hasUserLogo = () => !!userLogo;

export const EMBLEM = `<svg class="brand-mark" viewBox="0 0 100 100" aria-hidden="true">
  <circle class="emblem-ring" cx="50" cy="50" r="40" stroke-dasharray="222 29" transform="rotate(-24 50 50)"/>
  <circle class="emblem-ring" cx="50" cy="50" r="35.5" stroke-dasharray="90 200" transform="rotate(40 50 50)" style="stroke-width:2.4;opacity:.85"/>
  <text class="emblem-text" x="50" y="59.5" text-anchor="middle">BANG</text>
</svg>`;

export function brandMark({ own = false } = {}) {
  return userLogo && !own ? `<img class="brand-mark user" src="${userLogo}" alt="Logo">` : EMBLEM;
}

export function brandHead(title, kicker = 'Bang Muay Thai') {
  return `<header class="brand">${brandMark()}<div><small>${esc(kicker)}</small><h1 class="h">${esc(title)}</h1></div></header>`;
}

export const ICONS = {
  arena: '<svg viewBox="0 0 24 24"><path d="M5 19l6-6M4 14l6 6M14 4l6 6M13 11l7-7M9 9l2 2"/></svg>',
  flow: '<svg viewBox="0 0 24 24"><path d="M3 15c3 0 3-6 6-6s3 6 6 6 3-6 6-6"/><path d="M3 20c3 0 3-3 6-3s3 3 6 3 3-3 6-3"/></svg>',
  mehr: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
};
