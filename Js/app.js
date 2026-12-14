// ASCEND — application shell: boot, navigation, quick capture, service worker updates.
import { openDB } from './db.js';
import { getSettings, applyTheme, isSeeded } from './state.js';
import { match, currentPath, go } from './router.js';
import { html, setHTML, icon, sheet, on, toast } from './ui.js';
import { openLogForm } from './logs.js';
import { openJournalForm } from './modules/journal.js';
import { APP_VERSION } from './seed.js';

const view = document.getElementById('view');
const titleEl = document.getElementById('page-title');
const nav = document.querySelector('.bottom-nav');
const fab = document.getElementById('fab');
const header = document.querySelector('.app-header');

let renderToken = 0;
async function render() {
  const token = ++renderToken;
  if (!(await isSeeded())) { showShell(false); const m = await import('./modules/onboarding.js'); if (token === renderToken) { const c = document.createElement('div'); view.replaceChildren(c); await m.render(c); } return; }
  showShell(true);
  const r = match(currentPath());
  if (!r) { titleEl.textContent = 'Not found'; setHTML(view, html`<div class="empty">That page doesn’t exist. <a href="#/home">Go home</a></div>`); return; }
  titleEl.textContent = r.title;
  document.title = `${r.title} · ASCEND`;
  nav.querySelectorAll('a').forEach((a) => { if (a.dataset.nav === r.nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  try {
    const mod = await import(`./modules/${r.mod}.js`);
    if (token !== renderToken) return;
    view.querySelectorAll(':scope > [hidden]').forEach((c) => c.remove());
    // Fresh container per navigation so listeners never leak between screens.
    // Rendered hidden alongside the old screen, then swapped in, so the screen never flashes empty.
    const container = document.createElement('div');
    container.hidden = true;
    view.append(container);
    await mod.render(container, r.params, (t) => { titleEl.textContent = t; document.title = `${t} · ASCEND`; });
    if (token !== renderToken) { container.remove(); return; }
    view.replaceChildren(container);
    container.hidden = false;
    window.scrollTo(0, 0);
  } catch (err) {
    console.error(err);
    setHTML(view, html`<div class="notice err"><b>Something went wrong loading this screen.</b><br>${err.message || String(err)}<br><br>Your saved records are not affected. Try reloading.</div>`);
  }
}
function showShell(on) {
  nav.classList.toggle('hidden', !on); fab.classList.toggle('hidden', !on); header.classList.toggle('hidden', !on);
}

/* ---------- Quick capture ---------- */
const QC = [
  ['journal', 'Journal', 'journal'], ['task', 'Task', 'task'], ['technical', 'Tech note', 'wrench'],
  ['expense', 'Expense', 'dollar'], ['income', 'Income', 'coins'], ['weight', 'Weight', 'scale'],
  ['work', 'Work hours', 'clock'], ['learning', 'Learning', 'book'], ['relationship', 'Relationship', 'heart'],
  ['idea', 'Idea', 'bulb'], ['accomplishment', 'Win', 'star'], ['observation', 'Observation', 'target'],
];
function quickCapture() {
  const s = sheet({ title: 'Quick capture', body: html`<div class="qc-grid">${QC.map(([k, l, i]) => html`<button data-qc="${k}">${icon(i)}<span>${l}</span></button>`)}</div>` });
  on(s.el, 'click', '[data-qc]', async (e, b) => {
    const k = b.dataset.qc; s.close();
    switch (k) {
      case 'journal': return openJournalForm();
      case 'idea': return openJournalForm(null, { category: 'ideas' });
      case 'accomplishment': return openJournalForm(null, { category: 'accomplishments' });
      case 'observation': return openJournalForm(null, { category: 'general', title: 'Observation' });
      case 'task': return openLogForm('tasks', null, { status: 'not_started', priority: 'normal' });
      case 'technical': return openLogForm('technicalNotes');
      case 'expense': return openLogForm('transactions', null, { type: 'expense' });
      case 'income': return openLogForm('transactions', null, { type: 'income' });
      case 'weight': return openLogForm('measurements');
      case 'work': return openLogForm('workLogs');
      case 'learning': return openLogForm('learningSessions');
      case 'relationship': return openLogForm('communicationLogs');
    }
  });
}

/* ---------- Service worker + update flow ---------- */
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./service-worker.js').then((reg) => {
    const offer = (w) => {
      if (document.querySelector('.update-bar')) return;
      const bar = document.createElement('div');
      bar.className = 'update-bar'; bar.setAttribute('role', 'alert');
      setHTML(bar, html`<div class="grow"><b>Update available.</b> <span class="muted">Your records stay safe.</span></div><button class="btn sm primary">Reload</button>`);
      bar.querySelector('button').onclick = () => w.postMessage({ type: 'SKIP_WAITING' });
      document.body.append(bar);
    };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
    setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  }).catch((e) => console.warn('Service worker registration failed', e));
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloading) { reloading = true; location.reload(); } });
}

/* ---------- Boot ---------- */
async function boot() {
  try {
    await openDB();
    applyTheme(await getSettings());
  } catch (err) {
    setHTML(view, html`<div class="notice err" style="margin-top:40px"><b>ASCEND can’t open its local database.</b><br>${err.message}<br><br>Private Browsing mode or blocked storage can cause this.</div>`);
    return;
  }
  fab.addEventListener('click', quickCapture);
  window.addEventListener('hashchange', render);
  window.addEventListener('ascend:navigate', (e) => go(e.detail));
  window.addEventListener('ascend:rerender', render);
  // Summary screens refresh themselves when underlying records change (e.g. via quick capture).
  let refreshTimer = null;
  const LIVE = ['home', 'progress', 'domains'];
  window.addEventListener('ascend:data', () => {
    const r = match(currentPath());
    if (!r || !LIVE.includes(r.mod)) return;
    clearTimeout(refreshTimer);
    const attempt = () => { if (document.querySelector('dialog[open]') || self.ascendBusy) { refreshTimer = setTimeout(attempt, 400); return; } const y = window.scrollY; render().then(() => window.scrollTo(0, y)); };
    refreshTimer = setTimeout(attempt, 150);
  });
  window.addEventListener('unhandledrejection', (e) => { console.error(e.reason); toast('Error: ' + (e.reason?.message || 'unexpected problem')); });
  const v = document.getElementById('app-version'); if (v) v.textContent = 'v' + APP_VERSION;
  await render();
  registerSW();
}
boot();
