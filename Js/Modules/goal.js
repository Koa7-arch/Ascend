import * as db from '../db.js';
import { html, setHTML, on, icon, sheet, formDialog, toast, fmtDate, fmtNum, progressBar, md } from '../ui.js';
import { goalProgress, goalReached, GOAL_TYPES, num, round2, ymd } from '../calc.js';
import { domainName } from '../seed.js';
import { openGoalForm } from './goals.js';

const NUMERIC = ['increase', 'decrease', 'frequency', 'duration'];

/** Milestone acknowledgment: show where you started and what changed before any new target. */
export function acknowledge(goal) {
  return new Promise((resolve) => {
    const s0 = num(goal.startValue), c = num(goal.currentValue);
    const improvement = s0 !== null && c !== null ? round2(c - s0) : null;
    let result = null;
    const s = sheet({
      title: 'Achievement',
      body: html`<div class="stack">
        <div class="card accent"><div class="kicker">Completed</div><h2 style="margin:4px 0">${goal.title}</h2>
          ${NUMERIC.includes(goal.type) ? html`<div class="grid-3" style="margin-top:8px"><div><div class="stat sm num">${fmtNum(s0)}</div><small>Started</small></div><div><div class="stat sm num">${fmtNum(c)}</div><small>Now</small></div><div><div class="stat sm num">${improvement === null ? '—' : (improvement > 0 ? '+' : '') + fmtNum(improvement)}</div><small>Change ${goal.unit || ''}</small></div></div>` : ''}
          <p class="muted" style="margin:8px 0 0">Started ${fmtDate(goal.startDate)}.</p></div>
        <p>Take a moment with this before setting anything higher. This was evidence, not a verdict on your worth.</p>
        <label class="field"><span>Reflection</span><textarea rows="4" data-r placeholder="What did it take? What did you learn?"></textarea></label>
      </div>`,
      foot: html`<button class="btn" data-later>Not yet</button><button class="btn primary" data-ok>Acknowledge</button>`,
      onClose: () => resolve(result),
    });
    s.el.querySelector('[data-later]').onclick = () => s.close();
    s.el.querySelector('[data-ok]').onclick = async () => {
      const now = new Date().toISOString();
      const reflection = s.el.querySelector('[data-r]').value.trim();
      const g = await db.get('goals', goal.id);
      result = await db.put('goals', { ...g, status: 'completed', completedAt: g.completedAt || now, acknowledgment: { at: now, reflection, improvement }, revisions: [...(g.revisions || []), { at: now, changes: { status: { from: g.status, to: 'completed' } }, note: 'Acknowledged' }] });
      await db.put('achievements', { id: db.uid('ach'), date: ymd(), title: goal.title, goalId: goal.id, domain: goal.domain, from: s0, to: c, unit: goal.unit || '', reflection, source: 'goal' });
      s.close();
    };
  });
}

export async function render(root, { id }, setTitle) {
  const draw = async () => {
    const g = await db.get('goals', id);
    if (!g) { setHTML(root, html`<div class="empty">Goal not found. <a href="#/goals">All goals</a></div>`); return; }
    setTitle(g.title);
    const p = goalProgress(g);
    const ms = g.milestones || [];
    setHTML(root, html`
      <a href="${g.domain ? `#/domain/${g.domain}` : '#/goals'}" class="muted" style="font-size:.85rem">← ${g.domain ? domainName(g.domain) : 'Goals'}</a>
      <h1 style="margin-top:6px">${g.title}</h1>
      <div class="row wrap"><span class="chip">${GOAL_TYPES[g.type] || g.type}</span><span class="chip">${g.horizon || 'no horizon'}</span><span class="chip ${g.status === 'completed' ? 'ok' : ''}">${g.status}</span>${g.priority === 'high' ? html`<span class="chip gold">High priority</span>` : ''}</div>
      <div class="card" style="margin-top:12px">
        ${NUMERIC.includes(g.type) ? html`<div class="grid-3"><div><div class="stat sm num">${fmtNum(g.startValue)}</div><small>Start</small></div><div><div class="stat sm num">${fmtNum(g.currentValue)}</div><small>Current</small></div><div><div class="stat sm num">${fmtNum(g.targetValue)}</div><small>Target ${g.unit || ''}</small></div></div>` : ''}
        <div style="margin-top:10px">${progressBar(p.pct)}</div>
        <p class="muted" style="font-size:.85rem;margin:6px 0 0">${p.label}${p.pct !== null ? ` · ${p.pct}%` : ''}</p>
        <p class="dim" style="font-size:.8rem;margin:4px 0 0">${fmtDate(g.startDate)} → ${g.targetDate ? fmtDate(g.targetDate) : 'no target date'}</p>
        <div class="row" style="margin-top:12px">
          ${NUMERIC.includes(g.type) && g.status === 'active' ? html`<button class="btn primary grow" data-act="update">Update current</button>` : ''}
          ${g.status === 'active' ? html`<button class="btn grow" data-act="complete">Mark complete</button>` : ''}
          <button class="btn" data-act="edit" aria-label="Edit goal">${icon('edit')}</button>
        </div>
      </div>
      ${g.acknowledgment ? html`<div class="card accent" style="margin-top:12px"><div class="kicker">Acknowledged ${fmtDate(g.acknowledgment.at)}</div>${g.acknowledgment.reflection ? md(g.acknowledgment.reflection) : html`<p class="muted">No reflection written.</p>`}
        <button class="btn block" style="margin-top:10px" data-act="higher">Set a higher objective</button></div>` : ''}

      <div class="section-title"><h2>Milestones</h2><button class="btn sm" data-act="add-ms">${icon('plus')} Add</button></div>
      <div class="card">${ms.length ? html`<ul class="list">${ms.map((m) => html`<li><div class="item ${m.done ? 'done' : ''}"><input type="checkbox" class="check" data-ms="${m.id}" ${m.done ? html`checked` : ''} aria-label="${m.title}">
        <div class="main"><div class="t">${m.title}</div><div class="s">${[m.date ? fmtDate(m.date) : '', m.done ? 'reached ' + fmtDate(m.doneAt) : ''].filter(Boolean).join(' · ')}</div></div>
        <button class="icon-btn" data-ms-del="${m.id}" aria-label="Remove milestone ${m.title}">${icon('trash')}</button></div></li>`)}</ul>` : html`<div class="empty">No milestones yet.</div>`}</div>

      ${g.motivation || g.description || g.supportingActions || g.notes ? html`<div class="section-title"><h2>Details</h2></div><div class="card md">
        ${g.motivation ? html`<h3>Why</h3>${md(g.motivation)}` : ''}${g.description ? html`<h3>Description</h3>${md(g.description)}` : ''}
        ${g.supportingActions ? html`<h3>Supporting actions</h3>${md(g.supportingActions)}` : ''}${g.notes ? html`<h3>Notes</h3>${md(g.notes)}` : ''}</div>` : ''}

      <details class="panel" style="margin-top:16px"><summary>Revision history (${(g.revisions || []).length})</summary><div class="body"><ul class="list">${[...(g.revisions || [])].reverse().map((r) => html`<li><div class="item"><div class="main"><div class="t">${new Date(r.at).toLocaleString()}</div><div class="s">${r.created ? 'Created' : Object.entries(r.changes || {}).map(([k, v]) => `${k}: ${v.from ?? '—'} → ${v.to ?? '—'}`).join('; ')}${r.note ? ' — ' + r.note : ''}</div></div></div></li>`)}</ul></div></details>`);
  };

  on(root, 'click', '[data-act]', async (e, b) => {
    const g = await db.get('goals', id);
    const act = b.dataset.act;
    if (act === 'edit') { const r = await openGoalForm(g); if (r === 'deleted') { location.hash = '#/goals'; return; } }
    if (act === 'update') {
      const v = await formDialog({ title: 'Update current value', fields: [{ name: 'currentValue', label: `Current value${g.unit ? ` (${g.unit})` : ''}`, type: 'number', required: true }, { name: 'note', label: 'Note (optional)', type: 'text' }], values: { currentValue: g.currentValue } });
      if (v && v !== 'delete') {
        const now = new Date().toISOString();
        const upd = await db.put('goals', { ...g, currentValue: v.currentValue, revisions: [...(g.revisions || []), { at: now, changes: { currentValue: { from: g.currentValue ?? null, to: v.currentValue } }, note: v.note || '' }] });
        toast('Updated');
        if (goalReached(upd)) { await draw(); await acknowledge(upd); }
      }
    }
    if (act === 'complete') await acknowledge(g);
    if (act === 'higher') {
      const n = await openGoalForm(null, { title: g.title, domain: g.domain, type: g.type, unit: g.unit, horizon: g.horizon, startValue: g.currentValue, currentValue: g.currentValue, motivation: g.motivation, previousGoalId: g.id });
      if (n && n !== 'deleted') { location.hash = `#/goal/${n.id}`; return; }
    }
    if (act === 'add-ms') {
      const v = await formDialog({ title: 'New milestone', fields: [{ name: 'title', label: 'Milestone', type: 'text', required: true }, { name: 'date', label: 'Target date (optional)', type: 'date' }] });
      if (v && v !== 'delete') await db.put('goals', { ...g, milestones: [...(g.milestones || []), { id: db.uid('ms'), done: false, ...v }] });
    }
    await draw();
  });
  on(root, 'change', '[data-ms]', async (e, el) => {
    const g = await db.get('goals', id);
    const ms = (g.milestones || []).map((m) => (m.id === el.dataset.ms ? { ...m, done: el.checked, doneAt: el.checked ? new Date().toISOString() : null } : m));
    const upd = await db.put('goals', { ...g, milestones: ms });
    if (el.checked) toast('Milestone reached — acknowledged.');
    await draw();
    if (g.type === 'milestone' && goalReached(upd) && upd.status === 'active') await acknowledge(upd).then(draw);
  });
  on(root, 'click', '[data-ms-del]', async (e, b) => {
    const g = await db.get('goals', id);
    await db.put('goals', { ...g, milestones: g.milestones.filter((m) => m.id !== b.dataset.msDel) });
    await draw();
  });
  await draw();
}
