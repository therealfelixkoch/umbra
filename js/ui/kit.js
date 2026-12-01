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

export const ICONS = {
  arena: '<svg viewBox="0 0 24 24"><path d="M5 19l6-6M4 14l6 6M14 4l6 6M13 11l7-7M9 9l2 2"/></svg>',
  flow: '<svg viewBox="0 0 24 24"><path d="M3 15c3 0 3-6 6-6s3 6 6 6 3-6 6-6"/><path d="M3 20c3 0 3-3 6-3s3 3 6 3 3-3 6-3"/></svg>',
  mehr: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
};
