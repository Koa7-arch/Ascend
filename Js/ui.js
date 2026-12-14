// ASCEND — UI toolkit: safe HTML templating, icons, dialogs, forms, charts, formatting.
import { num, round2 } from './calc.js';

/* ---------- Safe templating: every interpolation is escaped unless wrapped in raw() ---------- */
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s ?? ''));
export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtVal(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(fmtVal).join('');
  return esc(String(v));
}
export function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < vals.length) out += fmtVal(vals[i]); });
  return new Raw(out);
}
export function setHTML(el, h) { el.innerHTML = h instanceof Raw ? h.s : esc(h); }
export function on(root, type, selector, fn) {
  root.addEventListener(type, (e) => {
    const t = e.target.closest(selector);
    if (t && root.contains(t)) fn(e, t);
  });
}

/* ---------- Icons (inline SVG, stroke-based) ---------- */
const P = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  today: 'M5 5h14v15H5zM5 9h14M9 3v4M15 3v4M9 14l2 2 4-4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 18l-6-6 6-6',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  journal: 'M6 3h11a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 7h8M8 11h8M8 15h5',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  database: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  task: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',
  dollar: 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  scale: 'M4 20h16M6 20V9h12v11M12 9V4M8 4h8',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5',
  wrench: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z',
  bulb: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  dumbbell: 'M6 6v12M18 6v12M3 9v6M21 9v6M6 12h12',
  brain: 'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a3 3 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  briefcase: 'M3 7h18v13H3zM9 7V4h6v3M3 13h18',
  coins: 'M8 8a6 3 0 1 0 0 .1M2 8v4c0 1.7 2.7 3 6 3M2 12v4c0 1.7 2.7 3 6 3M16 13a6 3 0 1 0 0 .1M10 13v4c0 1.7 2.7 3 6 3s6-1.3 6-3v-4',
  atom: 'M12 12h.01M12 2c2.5 0 4 4.5 4 10s-1.5 10-4 10-4-4.5-4-10 1.5-10 4-10zM3.3 7c1.2-2.2 5.9-1.2 10.6 1.5s7.9 6.3 6.7 8.5-5.9 1.2-10.6-1.5S2.1 9.2 3.3 7z',
  people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.1a4 4 0 0 1 0 7.8M22 21v-1a6 6 0 0 0-4-5.7',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  upload: 'M12 21V9M7 14l5-5 5 5M4 3h16',
  check: 'M5 12l5 5L20 7',
  chevron: 'M9 6l6 6-6 6',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
};
export function icon(name, cls = '') {
  return raw(`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name] || P.more}"/></svg>`);
}

/* ---------- Formatting ---------- */
export const UNKNOWN = 'Not recorded';
export function money(n, { cents = true } = {}) {
  const v = num(n);
  if (v === null) return '—';
  return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
}
export function fmtNum(n, digits = 1) {
  const v = num(n);
  if (v === null) return '—';
  return Number.isInteger(v) ? v.toLocaleString('en-US') : round2(v).toLocaleString('en-US', { maximumFractionDigits: digits });
}
export function pct(n, digits = 1) { const v = num(n); return v === null ? '—' : `${v.toFixed(digits)}%`; }
export function fmtDate(s, opts = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!s) return '—';
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  if (!y) return '—';
  return new Date(y, m - 1, d).toLocaleDateString('en-US', opts);
}
export function fmtDateLong(s) { return fmtDate(s, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }); }
export function progressBar(p) {
  if (p === null || p === undefined) return '';
  return html`<div class="progress" role="progressbar" aria-valuenow="${Math.round(p)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.max(0, Math.min(100, p))}%"></span></div>`;
}

/* ---------- Toast ---------- */
export function toast(msg, ms = 2600) {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; wrap.setAttribute('role', 'status'); wrap.setAttribute('aria-live', 'polite'); document.body.append(wrap); }
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  wrap.append(t);
  setTimeout(() => t.remove(), ms);
}

/* ---------- Sheet dialogs ---------- */
export function sheet({ title, body, foot = '', onClose }) {
  const d = document.createElement('dialog');
  d.className = 'sheet';
  setHTML(d, html`<div class="sheet-head"><h2>${title}</h2><button class="icon-btn" data-close aria-label="Close">${icon('close')}</button></div>
    <div class="sheet-body">${body}</div>${foot ? html`<div class="sheet-foot">${foot}</div>` : ''}`);
  document.body.append(d);
  const close = (v) => { if (d.open) d.close(); d.remove(); onClose?.(v); };
  d.querySelector('[data-close]').addEventListener('click', () => close(null));
  d.addEventListener('cancel', (e) => { e.preventDefault(); close(null); });
  d.addEventListener('click', (e) => { if (e.target === d) close(null); });
  d.showModal();
  return { el: d, close };
}
export function confirmDialog(message, { title = 'Confirm', okLabel = 'Confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    let result = false;
    const s = sheet({
      title, body: html`<p>${message}</p>`,
      foot: html`<button class="btn" data-no>Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${okLabel}</button>`,
      onClose: () => resolve(result),
    });
    s.el.querySelector('[data-no]').onclick = () => s.close();
    s.el.querySelector('[data-yes]').onclick = () => { result = true; s.close(); };
  });
}

/**
 * Generic form dialog.
 * field: { name, label, type: text|textarea|number|date|time|select|checkbox|tags|readonly, options:[[v,l]], required, min, max, step, hint, placeholder, showIf:(values)=>bool }
 * Resolves with values object, 'delete', or null (cancelled). Empty number fields resolve as null (unknown).
 */
export function formDialog({ title, fields, values = {}, submitLabel = 'Save', allowDelete = false, intro = '' }) {
  return new Promise((resolve) => {
    let result = null;
    const fieldHtml = (f) => {
      const v = values[f.name];
      const id = `f-${f.name}`;
      const req = f.required ? raw(' required') : '';
      const hint = f.hint ? html`<div class="hint">${f.hint}</div>` : '';
      const wrapAttr = raw(`data-field="${esc(f.name)}"`);
      switch (f.type) {
        case 'textarea':
          return html`<label class="field" ${wrapAttr}><span>${f.label}</span><textarea id="${id}" name="${f.name}" placeholder="${f.placeholder || ''}" rows="${f.rows || 5}"${req}>${v ?? ''}</textarea>${hint}</label>`;
        case 'select':
          return html`<label class="field" ${wrapAttr}><span>${f.label}</span><select id="${id}" name="${f.name}"${req}>${(f.options || []).map(([ov, ol]) => html`<option value="${ov}" ${String(v ?? f.default ?? '') === String(ov) ? raw('selected') : ''}>${ol}</option>`)}</select>${hint}</label>`;
        case 'checkbox':
          return html`<label class="field check-field" ${wrapAttr}><input type="checkbox" class="check" id="${id}" name="${f.name}" ${v ? raw('checked') : ''}><span>${f.label}</span></label>${hint}`;
        case 'tags':
          return html`<label class="field" ${wrapAttr}><span>${f.label}</span><input type="text" id="${id}" name="${f.name}" value="${(v || []).join(', ')}" placeholder="comma, separated" autocapitalize="none">${hint}</label>`;
        case 'readonly':
          return html`<div class="field"><span class="muted" style="font-size:.82rem;font-weight:650">${f.label}</span><div>${v ?? '—'}</div></div>`;
        case 'heading':
          return html`<h3 style="margin:18px 0 8px">${f.label}</h3>`;
        default: {
          const t = f.type || 'text';
          const extra = raw([
            f.min !== undefined ? `min="${esc(f.min)}"` : '', f.max !== undefined ? `max="${esc(f.max)}"` : '',
            t === 'number' ? `step="${esc(f.step ?? 'any')}" inputmode="decimal"` : '',
          ].join(' '));
          return html`<label class="field" ${wrapAttr}><span>${f.label}</span><input type="${t}" id="${id}" name="${f.name}" value="${v ?? ''}" placeholder="${f.placeholder || ''}" ${extra}${req}>${hint}</label>`;
        }
      }
    };
    const body = html`${intro ? html`<div class="notice" style="margin-bottom:14px">${intro}</div>` : ''}<form novalidate>${fields.map(fieldHtml)}<button type="submit" class="sr-only">Submit</button></form>`;
    const foot = html`${allowDelete ? html`<button class="btn danger" data-del style="flex:0 0 auto">${icon('trash')}<span class="sr-only">Delete</span></button>` : ''}<button class="btn" data-cancel>Cancel</button><button class="btn primary" data-ok>${submitLabel}</button>`;
    const s = sheet({ title, body, foot, onClose: () => resolve(result) });
    const form = s.el.querySelector('form');
    const collect = () => {
      const out = {};
      for (const f of fields) {
        if (['readonly', 'heading'].includes(f.type)) continue;
        const el = form.elements[f.name];
        if (!el) continue;
        if (f.type === 'checkbox') out[f.name] = el.checked;
        else if (f.type === 'number') out[f.name] = num(el.value);
        else if (f.type === 'tags') out[f.name] = el.value.split(',').map((t) => t.trim()).filter(Boolean);
        else out[f.name] = el.value.trim() === '' ? (f.emptyAs !== undefined ? f.emptyAs : '') : el.value;
      }
      return out;
    };
    const applyShowIf = () => {
      const vals = collect();
      for (const f of fields) if (f.showIf) form.querySelector(`[data-field="${CSS.escape(f.name)}"]`)?.classList.toggle('hidden', !f.showIf(vals));
    };
    form.addEventListener('input', applyShowIf); form.addEventListener('change', applyShowIf); applyShowIf();
    const validate = () => {
      form.querySelectorAll('.err-msg').forEach((e) => e.remove());
      let ok = true;
      const vals = collect();
      for (const f of fields) {
        const wrap = form.querySelector(`[data-field="${CSS.escape(f.name)}"]`);
        if (!wrap || wrap.classList.contains('hidden')) continue;
        const el = form.elements[f.name];
        let msg = '';
        if (f.required && (vals[f.name] === '' || vals[f.name] === null)) msg = 'Required';
        else if (f.type === 'number' && el.value.trim() !== '' && vals[f.name] === null) msg = 'Enter a valid number';
        else if (f.type === 'number' && vals[f.name] !== null && f.min !== undefined && vals[f.name] < f.min) msg = `Must be at least ${f.min}`;
        else if (f.type === 'number' && vals[f.name] !== null && f.max !== undefined && vals[f.name] > f.max) msg = `Must be at most ${f.max}`;
        else if (f.validate) msg = f.validate(vals[f.name], vals) || '';
        if (msg) { ok = false; const m = document.createElement('div'); m.className = 'err-msg'; m.textContent = msg; wrap.append(m); }
      }
      if (!ok) form.querySelector('.err-msg')?.closest('.field')?.scrollIntoView({ block: 'center' });
      return ok;
    };
    const submit = (e) => { e?.preventDefault(); if (!validate()) return; result = collect(); s.close(); };
    form.addEventListener('submit', submit);
    s.el.querySelector('[data-ok]').onclick = submit;
    s.el.querySelector('[data-cancel]').onclick = () => s.close();
    const delBtn = s.el.querySelector('[data-del]');
    if (delBtn) delBtn.onclick = async () => { if (await confirmDialog('Delete this record? This cannot be undone.', { danger: true, okLabel: 'Delete' })) { result = 'delete'; s.close(); } };
    setTimeout(() => { const first = form.querySelector('input:not([type=checkbox]),textarea,select'); if (first && !values[first.name] && window.innerWidth > 700) first.focus(); }, 50);
  });
}

/* ---------- Minimal, safe Markdown (escape first, then format) ---------- */
export function md(src) {
  if (!src) return raw('');
  const lines = esc(src).split(/\r?\n/);
  let out = '', inList = false;
  const inline = (s) => s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  for (const line of lines) {
    const li = line.match(/^\s*[-*]\s+(.*)$/);
    if (li) { if (!inList) { out += '<ul>'; inList = true; } out += `<li>${inline(li[1])}</li>`; continue; }
    if (inList) { out += '</ul>'; inList = false; }
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) out += `<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`;
    else if (/^&gt;\s?/.test(line)) out += `<blockquote>${inline(line.replace(/^&gt;\s?/, ''))}</blockquote>`;
    else if (line.trim()) out += `<p>${inline(line)}</p>`;
  }
  if (inList) out += '</ul>';
  return raw(out);
}

/* ---------- Charts (SVG, derived only from supplied data) ---------- */
export function lineChart(points, { height = 150, unit = '', refY = null, emptyText = 'Not enough data yet — at least two entries are needed for a trend.' } = {}) {
  const pts = points.filter((p) => num(p.y) !== null).sort((a, b) => a.x.localeCompare(b.x));
  if (pts.length < 2) return html`<div class="empty">${emptyText}</div>`;
  const W = 340, H = height, pl = 36, pr = 10, pt = 10, pb = 22;
  const ys = pts.map((p) => p.y).concat(refY !== null ? [refY] : []);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (lo === hi) { lo -= 1; hi += 1; }
  const padY = (hi - lo) * 0.12; lo -= padY; hi += padY;
  const t0 = Date.parse(pts[0].x), t1 = Date.parse(pts[pts.length - 1].x) || t0 + 1;
  const X = (x) => pl + ((Date.parse(x) - t0) / Math.max(1, t1 - t0)) * (W - pl - pr);
  const Y = (y) => pt + (1 - (y - lo) / (hi - lo)) * (H - pt - pb);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  const ticks = [lo + padY, (lo + hi) / 2, hi - padY];
  const label = (v) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : round2(v));
  const desc = `Trend from ${pts[0].y}${unit} on ${pts[0].x} to ${pts[pts.length - 1].y}${unit} on ${pts[pts.length - 1].x}, ${pts.length} entries.`;
  return raw(`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(desc)}">
    ${ticks.map((v) => `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text x="2" y="${(Y(v) + 3).toFixed(1)}">${esc(label(v))}</text>`).join('')}
    ${refY !== null ? `<line class="ref" x1="${pl}" x2="${W - pr}" y1="${Y(refY).toFixed(1)}" y2="${Y(refY).toFixed(1)}"/>` : ''}
    <path class="line" d="${d}"/>
    ${pts.map((p) => `<circle class="dot" cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="2.6"/>`).join('')}
    <text x="${pl}" y="${H - 6}">${esc(pts[0].x.slice(5))}</text><text x="${W - pr}" y="${H - 6}" text-anchor="end">${esc(pts[pts.length - 1].x.slice(5))}</text>
  </svg>`);
}
export function hbars(rows, { fmt = (v) => v } = {}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return html`${rows.map((r) => html`<div class="hbar"><span class="muted">${r.label}</span><div class="bar"><span style="width:${(r.value / max) * 100}%"></span></div><span class="num" style="text-align:right">${fmt(r.value)}</span></div>`)}`;
}

/* ---------- Files ---------- */
export async function saveFile(filename, text, mime = 'application/json') {
  const blob = new Blob([text], { type: mime });
  try {
    const file = new File([blob], filename, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    }
  } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
export function pickFile(accept = 'application/json,.json') {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = accept; input.style.display = 'none';
    input.onchange = async () => { const f = input.files?.[0]; input.remove(); if (!f) return resolve(null); resolve({ name: f.name, text: await f.text() }); };
    document.body.append(input); input.click();
  });
}
export function toCSV(rows, cols) {
  const cell = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.map((c) => cell(c.label)).join(','), ...rows.map((r) => cols.map((c) => cell(typeof c.get === 'function' ? c.get(r) : r[c.key])).join(','))].join('\n');
}
