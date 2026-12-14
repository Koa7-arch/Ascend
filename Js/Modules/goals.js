import * as db from '../db.js';
import { html, setHTML, on, icon, formDialog, toast, fmtDate, progressBar } from '../ui.js';
import { goalProgress, GOAL_TYPES, ymd } from '../calc.js';
import { DOMAIN_OPTIONS, domainName } from '../seed.js';

export const HORIZONS = [['lifetime', 'Lifetime'], ['annual', 'Annual'], ['quarterly', 'Quarterly'], ['monthly', 'Monthly'], ['weekly', 'Weekly']];
export const GOAL_STATUS = [['active', 'Active'], ['completed', 'Completed'], ['paused', 'Paused'], ['abandoned', 'Abandoned']];
const NUMERIC = ['increase', 'decrease', 'frequency', 'duration'];

export function goalFields() {
  return [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { name: 'domain', label: 'Domain', type: 'select', options: DOMAIN_OPTIONS },
    { name: 'type', label: 'Goal type', type: 'select', options: Object.entries(GOAL_TYPES), default: 'increase' },
    { name: 'horizon', label: 'Horizon', type: 'select', options: HORIZONS, default: 'annual' },
    { name: 'startValue', label: 'Starting value', type: 'number', showIf: (v) => NUMERIC.includes(v.type) },
    { name: 'currentValue', label: 'Current value', type: 'number', showIf: (v) => NUMERIC.includes(v.type), hint: 'Leave blank if unknown — progress will show as not recorded.' },
    { name: 'targetValue', label: 'Target value', type: 'number', showIf: (v) => NUMERIC.includes(v.type) },
    { name: 'unit', label: 'Unit', type: 'text', placeholder: 'lb, reps, $, minutes…', showIf: (v) => NUMERIC.includes(v.type) },
    { name: 'startDate', label: 'Start date', type: 'date', default: ymd },
    { name: 'targetDate', label: 'Target date', type: 'date' },
    { name: 'priority', label: 'Priority', type: 'select', options: [['normal', 'Normal'], ['high', 'High'], ['low', 'Low']] },
    { name: 'status', label: 'Status', type: 'select', options: GOAL_STATUS, default: 'active' },
    { name: 'motivation', label: 'Why this matters to me', type: 'textarea', rows: 2, hint: 'Is this for me, or for approval?' },
    { name: 'description', label: 'Description', type: 'textarea', rows: 2 },
    { name: 'supportingActions', label: 'Supporting actions', type: 'textarea', rows: 2 },
    { name: 'notes', label: 'Notes', type: 'textarea', rows: 2 },
  ];
}

/** Create or edit a goal. Edits append a revision entry; history is never deleted. */
export async function openGoalForm(goal = null, preset = {}) {
  const fields = goalFields();
  const defaults = {};
  for (const f of fields) if (f.default !== undefined) defaults[f.name] = typeof f.default === 'function' ? f.default() : f.default;
  const values = goal ? { ...goal } : { ...defaults, ...preset };
  const res = await formDialog({ title: goal ? 'Edit goal' : 'New goal', fields, values, allowDelete: !!goal });
  if (res === null) return null;
  if (res === 'delete') { await db.del('goals', goal.id); toast('Goal deleted'); return 'deleted'; }
  const now = new Date().toISOString();
  let rec;
  if (goal) {
    const changed = Object.keys(res).filter((k) => JSON.stringify(res[k] ?? null) !== JSON.stringify(goal[k] ?? null));
    const revision = changed.length ? { at: now, changes: Object.fromEntries(changed.map((k) => [k, { from: goal[k] ?? null, to: res[k] ?? null }])) } : null;
    rec = { ...goal, ...res, revisions: revision ? [...(goal.revisions || []), revision] : goal.revisions || [] };
    if (res.status === 'completed' && goal.status !== 'completed') rec.completedAt = now;
  } else {
    rec = { id: db.uid('goal'), milestones: [], revisions: [{ at: now, created: true }], ...res };
    if (rec.status === 'completed') rec.completedAt = now;
  }
  const saved = await db.put('goals', rec);
  toast('Goal saved');
  return saved;
}

export function goalRow(g) {
  const p = goalProgress(g);
  return html`<li><a class="item" href="#/goal/${g.id}" style="color:inherit;text-decoration:none;display:block">
    <div class="row between"><div class="t">${g.title}</div>${g.status !== 'active' ? html`<span class="chip ${g.status === 'completed' ? 'ok' : ''}">${g.status}</span>` : p.pct !== null ? html`<span class="num muted" style="font-size:.85rem">${Math.round(p.pct)}%</span>` : ''}</div>
    <div class="s" style="margin:3px 0 6px">${[domainName(g.domain), p.label, g.targetDate ? 'by ' + fmtDate(g.targetDate) : ''].filter(Boolean).join(' · ')}</div>
    ${g.status === 'active' ? progressBar(p.pct) : ''}</a></li>`;
}

export async function render(root) {
  let filter = { domain: '', status: 'active', horizon: '' };
  const draw = async () => {
    let goals = await db.getAll('goals');
    goals = goals.filter((g) => (!filter.domain || g.domain === filter.domain) && (!filter.status || g.status === filter.status) && (!filter.horizon || g.horizon === filter.horizon))
      .sort((a, b) => ({ high: 0, normal: 1, low: 2 }[a.priority] ?? 1) - ({ high: 0, normal: 1, low: 2 }[b.priority] ?? 1) || (a.targetDate || '9999').localeCompare(b.targetDate || '9999'));
    setHTML(root, html`
      <div class="row between"><h1 style="margin:0">Goals</h1><button class="btn primary sm" data-act="new">${icon('plus')} Goal</button></div>
      <div class="grid-3" style="margin-top:12px">
        <select data-f="domain" aria-label="Domain">${[['', 'All domains'], ...DOMAIN_OPTIONS.slice(1)].map(([v, l]) => html`<option value="${v}" ${filter.domain === v ? html`selected` : ''}>${l}</option>`)}</select>
        <select data-f="status" aria-label="Status">${[['', 'Any status'], ...GOAL_STATUS].map(([v, l]) => html`<option value="${v}" ${filter.status === v ? html`selected` : ''}>${l}</option>`)}</select>
        <select data-f="horizon" aria-label="Horizon">${[['', 'Any horizon'], ...HORIZONS].map(([v, l]) => html`<option value="${v}" ${filter.horizon === v ? html`selected` : ''}>${l}</option>`)}</select>
      </div>
      <div class="card" style="margin-top:12px">${goals.length ? html`<ul class="list">${goals.map(goalRow)}</ul>` : html`<div class="empty">No goals match these filters.</div>`}</div>
      <p class="dim" style="font-size:.8rem;margin-top:10px">Progress is calculated from each goal’s own start and target values. Qualitative goals never get a made-up percentage.</p>`);
  };
  on(root, 'change', '[data-f]', (e, el) => { filter[el.dataset.f] = el.value; draw(); });
  on(root, 'click', '[data-act="new"]', async () => { const g = await openGoalForm(); if (g && g !== 'deleted') location.hash = `#/goal/${g.id}`; });
  await draw();
}
