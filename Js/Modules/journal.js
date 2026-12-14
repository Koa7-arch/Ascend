import * as db from '../db.js';
import { html, setHTML, on, icon, formDialog, toast, fmtDate, saveFile } from '../ui.js';
import { ymd } from '../calc.js';
import { JOURNAL_CATEGORIES, DOMAIN_OPTIONS } from '../seed.js';

const CAT = Object.fromEntries(JOURNAL_CATEGORIES);

export async function openJournalForm(entry = null, preset = {}) {
  const values = entry ? { ...entry } : { date: ymd(), category: 'general', ...preset };
  const res = await formDialog({
    title: entry ? 'Edit entry' : 'New journal entry',
    fields: [
      { name: 'title', label: 'Title', type: 'text' },
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'category', label: 'Category', type: 'select', options: JOURNAL_CATEGORIES },
      { name: 'body', label: 'Entry (Markdown: **bold**, *italic*, - lists, # headings)', type: 'textarea', rows: 10, required: true },
      { name: 'domain', label: 'Related domain', type: 'select', options: DOMAIN_OPTIONS },
      { name: 'tags', label: 'Tags', type: 'tags' },
      { name: 'favorite', label: 'Favorite', type: 'checkbox' },
    ],
    values, allowDelete: !!entry,
    intro: entry ? '' : 'Private and stored only on this device.',
  });
  if (res === null) return null;
  if (res === 'delete') { await db.del('journalEntries', entry.id); toast('Entry deleted'); return 'deleted'; }
  const saved = await db.put('journalEntries', { ...(entry || { id: db.uid('jour') }), ...res, time: entry?.time || new Date().toTimeString().slice(0, 5) });
  toast('Saved to journal');
  return saved;
}

export function journalToMarkdown(entries) {
  return entries.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))
    .map((j) => `## ${j.title || '(untitled)'}\n\n*${j.date}${j.time ? ' ' + j.time : ''} · ${CAT[j.category] || j.category}${(j.tags || []).length ? ' · ' + j.tags.map((t) => '#' + t).join(' ') : ''}*\n\n${j.body || ''}\n`).join('\n---\n\n');
}

export async function render(root) {
  let q = '', cat = '', fav = false, timer = null;
  const draw = async () => {
    let entries = await db.getAll('journalEntries');
    const total = entries.length;
    const ql = q.toLowerCase();
    entries = entries.filter((j) => (!cat || j.category === cat) && (!fav || j.favorite) && (!ql || [j.title, j.body, ...(j.tags || [])].join(' ').toLowerCase().includes(ql)))
      .sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')));
    const list = root.querySelector('[data-list]');
    setHTML(list, entries.length ? html`<ul class="list">${entries.slice(0, 200).map((j) => html`<li><a class="item" href="#/journal/${j.id}" style="color:inherit;text-decoration:none"><div class="main"><div class="t">${j.favorite ? '★ ' : ''}${j.title || (j.body || '').slice(0, 60) || '(untitled)'}</div><div class="s">${fmtDate(j.date)} · ${CAT[j.category] || j.category}${(j.tags || []).length ? ' · ' + j.tags.map((t) => '#' + t).join(' ') : ''}</div></div>${icon('chevron', 'dim')}</a></li>`)}</ul>${entries.length > 200 ? html`<p class="dim">Showing 200 of ${entries.length}. Narrow your search.</p>` : ''}`
      : html`<div class="empty">${total ? 'No entries match.' : 'Your journal is empty. Write your first entry.'}</div>`);
  };
  setHTML(root, html`
    <div class="row between"><h1 style="margin:0">Journal</h1><button class="btn primary sm" data-act="new">${icon('plus')} Entry</button></div>
    <input type="search" placeholder="Search entries and tags" aria-label="Search journal" data-q style="margin-top:12px">
    <div class="row" style="margin-top:8px"><select data-cat aria-label="Category" class="grow"><option value="">All categories</option>${JOURNAL_CATEGORIES.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select>
      <button class="btn" data-fav aria-pressed="false">★</button><button class="btn" data-act="export" aria-label="Export journal as Markdown">${icon('download')}</button></div>
    <div class="card" style="margin-top:12px" data-list></div>`);
  on(root, 'input', '[data-q]', (e, el) => { clearTimeout(timer); timer = setTimeout(() => { q = el.value; draw(); }, 200); });
  on(root, 'change', '[data-cat]', (e, el) => { cat = el.value; draw(); });
  on(root, 'click', '[data-fav]', (e, b) => { fav = !fav; b.setAttribute('aria-pressed', fav); b.style.color = fav ? 'var(--gold)' : ''; draw(); });
  on(root, 'click', '[data-act]', async (e, b) => {
    if (b.dataset.act === 'new') { if (await openJournalForm()) draw(); }
    if (b.dataset.act === 'export') { const all = await db.getAll('journalEntries'); if (!all.length) return toast('Nothing to export'); await saveFile(`ascend-journal-${ymd()}.md`, journalToMarkdown(all), 'text/markdown'); }
  });
  await draw();
}
