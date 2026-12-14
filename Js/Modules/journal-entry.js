import * as db from '../db.js';
import { html, setHTML, on, icon, fmtDateLong, md } from '../ui.js';
import { JOURNAL_CATEGORIES, domainName } from '../seed.js';
import { openJournalForm } from './journal.js';

export async function render(root, { id }, setTitle) {
  const draw = async () => {
    const j = await db.get('journalEntries', id);
    if (!j) { setHTML(root, html`<div class="empty">Entry not found. <a href="#/journal">Journal</a></div>`); return; }
    setTitle(j.title || 'Journal entry');
    setHTML(root, html`<a href="#/journal" class="muted" style="font-size:.85rem">← Journal</a>
      <h1 style="margin-top:6px">${j.favorite ? '★ ' : ''}${j.title || '(untitled)'}</h1>
      <div class="row wrap"><span class="chip">${fmtDateLong(j.date)}${j.time ? ' · ' + j.time : ''}</span><span class="chip blue">${(JOURNAL_CATEGORIES.find(([k]) => k === j.category) || [, j.category])[1]}</span>${j.domain ? html`<span class="chip">${domainName(j.domain)}</span>` : ''}${(j.tags || []).map((t) => html`<span class="chip">#${t}</span>`)}</div>
      <article class="card md" style="margin-top:12px">${md(j.body)}</article>
      <button class="btn block" style="margin-top:12px" data-edit>${icon('edit')} Edit</button>`);
  };
  on(root, 'click', '[data-edit]', async () => { const j = await db.get('journalEntries', id); const r = await openJournalForm(j); if (r === 'deleted') location.hash = '#/journal'; else draw(); });
  await draw();
}
