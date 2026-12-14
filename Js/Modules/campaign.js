import * as db from '../db.js';
import { html, setHTML, on, icon, formDialog, toast, fmtDate, progressBar } from '../ui.js';
import { ymd, campaignDay, dayDiff, isYmd } from '../calc.js';
import { getActiveCampaign } from '../state.js';

const dateCheck = (v, all) => (all.startDate && all.endDate && all.endDate < all.startDate ? 'End date must be after start date' : '');

async function editCampaign(c = null) {
  const v = await formDialog({
    title: c ? 'Edit campaign' : 'New campaign',
    fields: [
      { name: 'name', label: 'Campaign name', type: 'text', required: true },
      { name: 'designation', label: 'Designation', type: 'text', placeholder: 'e.g. Project Comeback' },
      { name: 'startDate', label: 'Start date', type: 'date', required: true },
      { name: 'endDate', label: 'End date', type: 'date', required: true, validate: dateCheck },
      { name: 'philosophy', label: 'Core philosophy (one per line)', type: 'textarea', rows: 5 },
      { name: 'mission', label: 'Mission', type: 'textarea', rows: 3 },
      { name: 'completionReport', label: 'Completion report', type: 'textarea', rows: 4, showIf: () => !!c },
    ],
    values: c ? { ...c, philosophy: (c.philosophy || []).join('\n') } : { startDate: ymd() }, allowDelete: !!c,
  });
  if (!v) return null;
  if (v === 'delete') {
    for (const p of await db.byIndex('phases', 'campaignId', c.id)) await db.del('phases', p.id);
    await db.del('campaigns', c.id); toast('Campaign deleted'); return 'deleted';
  }
  const rec = { ...(c || { id: db.uid('camp'), status: (await db.getAll('campaigns')).some((x) => x.status === 'active') ? 'planned' : 'active' }), ...v, philosophy: v.philosophy.split('\n').map((s) => s.trim()).filter(Boolean) };
  return db.put('campaigns', rec);
}

async function editPhase(campaignId, p = null, order = 0) {
  const v = await formDialog({
    title: p ? 'Edit phase' : 'New phase',
    fields: [
      { name: 'name', label: 'Phase name', type: 'text', required: true },
      { name: 'startDate', label: 'Start date', type: 'date', required: true },
      { name: 'endDate', label: 'End date', type: 'date', required: true, validate: dateCheck },
      { name: 'objectives', label: 'Objectives (one per line)', type: 'textarea', rows: 6 },
      { name: 'review', label: 'Phase review', type: 'textarea', rows: 5, hint: 'Write this when the phase ends: what improved, what didn’t, what carries forward.' },
    ],
    values: p ? { ...p, objectives: (p.objectives || []).join('\n') } : {}, allowDelete: !!p,
  });
  if (!v) return;
  if (v === 'delete') { await db.del('phases', p.id); return; }
  await db.put('phases', { ...(p || { id: db.uid('phase'), campaignId, order }), ...v, objectives: v.objectives.split('\n').map((s) => s.trim()).filter(Boolean) });
}

export async function render(root) {
  const draw = async () => {
    const { campaign: c, phases, phase } = await getActiveCampaign();
    const all = (await db.getAll('campaigns')).sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
    const today = ymd();
    const cd = c ? campaignDay(c, today) : null;
    setHTML(root, html`
      ${c ? html`<div class="card accent">
          ${c.designation ? html`<div class="kicker">${c.designation}</div>` : ''}
          <h1 style="margin:4px 0">${c.name}</h1>
          <p class="muted" style="margin:0">${fmtDate(c.startDate)} → ${fmtDate(c.endDate)}</p>
          ${cd ? html`<div style="margin-top:10px">${progressBar(cd.total ? Math.max(0, Math.min(100, (cd.day / cd.total) * 100)) : null)}<small class="muted">${cd.before ? `Starts in ${1 - cd.day} day(s)` : cd.after ? 'Campaign period ended' : `Day ${cd.day} of ${cd.total}`}</small></div>` : ''}
          ${c.mission ? html`<p style="margin:10px 0 0">${c.mission}</p>` : ''}
          <button class="btn sm" style="margin-top:10px" data-act="edit">${icon('edit')} Edit campaign</button></div>
        ${(c.philosophy || []).length ? html`<div class="card" style="margin-top:10px"><div class="kicker">Philosophy</div><ul style="margin:6px 0 0;padding-left:1.1rem">${c.philosophy.map((p) => html`<li>${p}</li>`)}</ul></div>` : ''}
        <div class="section-title"><h2>Phases</h2><button class="btn sm" data-act="add-phase">${icon('plus')} Phase</button></div>
        <div class="stack">${phases.length ? phases.map((p) => {
          const cur = phase?.id === p.id, past = p.endDate < today;
          return html`<div class="card ${cur ? 'accent' : ''}" data-phase="${p.id}" role="button" tabindex="0" style="cursor:pointer">
            <div class="row between"><b>${p.name}</b><span class="chip ${cur ? 'gold' : past ? 'ok' : ''}">${cur ? 'Current' : past ? 'Complete' : 'Upcoming'}</span></div>
            <small class="muted">${fmtDate(p.startDate)} → ${fmtDate(p.endDate)}${cur ? ` · ${dayDiff(today, p.endDate)} days left` : ''}</small>
            ${(p.objectives || []).length ? html`<ul style="margin:6px 0 0;padding-left:1.1rem;font-size:.9rem">${p.objectives.map((o) => html`<li>${o}</li>`)}</ul>` : ''}
            ${p.review ? html`<p class="dim" style="font-size:.8rem;margin:6px 0 0">Review written ✓</p>` : past ? html`<p class="dim" style="font-size:.8rem;margin:6px 0 0">Tap to write the phase review.</p>` : ''}</div>`;
        }) : html`<div class="empty">No phases. Add one.</div>`}</div>`
      : html`<div class="empty">No campaign yet.</div>`}
      <div class="section-title"><h2>All campaigns</h2><button class="btn sm" data-act="new">${icon('plus')} Campaign</button></div>
      <div class="card"><ul class="list">${all.map((x) => html`<li><div class="item"><div class="main"><div class="t">${x.name}</div><div class="s">${fmtDate(x.startDate)} → ${fmtDate(x.endDate)} · ${x.status}</div></div>
        ${x.status !== 'active' ? html`<button class="btn sm" data-activate="${x.id}">Make active</button>` : html`<span class="chip gold">Active</span>`}</div></li>`)}</ul></div>
      <p class="dim" style="font-size:.8rem;margin-top:8px">Campaigns are editable and archivable, so ASCEND keeps working after this one ends. Archived campaigns keep all their phases and reviews.</p>`);
  };
  on(root, 'click', '[data-act]', async (e, b) => {
    const { campaign: c, phases } = await getActiveCampaign();
    if (b.dataset.act === 'edit') await editCampaign(c);
    if (b.dataset.act === 'new') await editCampaign(null);
    if (b.dataset.act === 'add-phase' && c) await editPhase(c.id, null, phases.length);
    draw();
  });
  on(root, 'click', '[data-phase]', async (e, el) => { const p = await db.get('phases', el.dataset.phase); if (p) { await editPhase(p.campaignId, p); draw(); } });
  on(root, 'keydown', '[data-phase]', (e, el) => { if (e.key === 'Enter') el.click(); });
  on(root, 'click', '[data-activate]', async (e, b) => {
    for (const x of await db.getAll('campaigns')) {
      if (x.id === b.dataset.activate) await db.put('campaigns', { ...x, status: 'active' });
      else if (x.status === 'active') await db.put('campaigns', { ...x, status: 'archived' });
    }
    toast('Active campaign changed'); draw();
  });
  await draw();
}
