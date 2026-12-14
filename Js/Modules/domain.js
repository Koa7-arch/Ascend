import * as db from '../db.js';
import { html, setHTML, on, icon, sheet, formDialog, toast, fmtDate, fmtNum, money, pct, progressBar, lineChart, md, raw } from '../ui.js';
import { ymd, num, round2, payPeriodLabel, dayDiff, addDays } from '../calc.js';
import { DOMAIN_MAP, JOURNAL_TEMPLATES, JOURNAL_CATEGORIES } from '../seed.js';
import { getSettings, saveSettings } from '../state.js';
import { renderLog, openLogForm } from '../logs.js';
import { openGoalForm, goalRow } from './goals.js';
import { openJournalForm } from './journal.js';
import { financeSummary, physiqueSummary, workSummary, learningSummary, sumComponents } from '../metrics.js';

const panel = (title, slot, { open = false, sub = '' } = {}) => html`<details class="panel" style="margin-top:10px" ${open ? raw('open') : ''}><summary>${title}${sub ? html`<span class="dim" style="font-weight:500;font-size:.8rem;margin-left:auto">${sub}</span>` : ''}</summary><div class="body" data-slot="${slot}"></div></details>`;
const planned = (items) => html`<div class="notice" style="margin-top:10px"><b>Planned, not yet built:</b> ${items}. These are on the roadmap and intentionally not shown as fake screens.</div>`;

/* ---------- Baselines (original preserved; corrections keep revision history) ---------- */
async function baselineEditor(slot, domain) {
  const draw = async () => {
    const list = (await db.byIndex('baselines', 'domain', domain)).sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.label.localeCompare(b.label));
    setHTML(slot, html`
      ${list.length ? html`<ul class="list">${list.map((b) => html`<li><div class="item tap" data-bl="${b.id}" role="button" tabindex="0"><div class="main">
        <div class="t">${b.label}</div>
        <div class="s">Baseline: ${b.value === null || b.value === undefined || b.value === '' ? 'Unknown' : `${b.value}${b.unit ? ' ' + b.unit : ''}`}${b.estimated ? ' (estimated)' : ''} · ${fmtDate(b.date)}${b.current !== undefined && b.current !== null && b.current !== '' ? ` → Now: ${b.current}${b.unit ? ' ' + b.unit : ''} (${fmtDate(b.currentDate)})` : ''}</div>
      </div>${icon('chevron', 'dim')}</div></li>`)}</ul>` : html`<div class="empty">No baselines recorded for this domain.</div>`}
      <button class="btn block sm" style="margin-top:8px" data-bl-add>${icon('plus')} Add baseline</button>`);
  };
  on(slot, 'click', '[data-bl-add]', async () => {
    const v = await formDialog({ title: 'New baseline', fields: [
      { name: 'label', label: 'What is measured', type: 'text', required: true }, { name: 'value', label: 'Baseline value', type: 'text', hint: 'Leave blank if unknown.' },
      { name: 'unit', label: 'Unit', type: 'text' }, { name: 'estimated', label: 'Estimated (not verified)', type: 'checkbox' }, { name: 'date', label: 'Date', type: 'date', default: ymd() }, { name: 'notes', label: 'Notes', type: 'textarea', rows: 2 }], values: { date: ymd() } });
    if (v && v !== 'delete') { await db.put('baselines', { id: db.uid('base'), domain, ...v, value: v.value === '' ? null : v.value, revisions: [] }); draw(); }
  });
  on(slot, 'click', '[data-bl]', async (e, el) => {
    const b = await db.get('baselines', el.dataset.bl);
    const s = sheet({ title: b.label, body: html`<div class="stack">
      <div class="card"><div class="kicker">Original baseline · ${fmtDate(b.date)}</div><div class="stat sm">${b.value ?? 'Unknown'} ${b.unit || ''}</div>${b.estimated ? html`<span class="chip warn">Estimated</span>` : html`<span class="chip">Recorded</span>`}${b.notes ? html`<div class="md" style="margin-top:8px">${md(b.notes)}</div>` : ''}</div>
      <button class="btn primary block" data-x="current">Update current status</button>
      <button class="btn block" data-x="correct">Correct the baseline</button>
      ${(b.revisions || []).length ? html`<details class="panel"><summary>Revision history (${b.revisions.length})</summary><div class="body"><ul class="list">${[...b.revisions].reverse().map((r) => html`<li><div class="item"><div class="main"><div class="t">${r.field}: ${r.from ?? '—'} → ${r.to ?? '—'}</div><div class="s">${new Date(r.at).toLocaleString()}${r.note ? ' · ' + r.note : ''}</div></div></div></li>`)}</ul></div></details>` : ''}
      <button class="btn danger block" data-x="delete">Delete baseline</button></div>` });
    on(s.el, 'click', '[data-x]', async (ev, btn) => {
      const x = btn.dataset.x; s.close();
      const now = new Date().toISOString();
      if (x === 'current') {
        const v = await formDialog({ title: `Current: ${b.label}`, fields: [{ name: 'current', label: `Current value${b.unit ? ` (${b.unit})` : ''}`, type: 'text', required: true }, { name: 'currentDate', label: 'As of', type: 'date', required: true }], values: { current: b.current ?? '', currentDate: ymd() } });
        if (v && v !== 'delete') await db.put('baselines', { ...b, ...v, revisions: [...(b.revisions || []), { at: now, field: 'current', from: b.current ?? null, to: v.current }] });
      } else if (x === 'correct') {
        const v = await formDialog({ title: 'Correct baseline', intro: 'Corrections are logged. The original value stays in the revision history.', fields: [{ name: 'value', label: 'Corrected value', type: 'text' }, { name: 'estimated', label: 'Estimated', type: 'checkbox' }, { name: 'note', label: 'Reason for correction', type: 'text', required: true }], values: b });
        if (v && v !== 'delete') await db.put('baselines', { ...b, value: v.value === '' ? null : v.value, estimated: v.estimated, revisions: [...(b.revisions || []), { at: now, field: 'value', from: b.value ?? null, to: v.value || null, note: v.note }] });
      } else if (x === 'delete') {
        const ok = await formDialog({ title: 'Delete baseline?', intro: 'Baselines are your starting evidence. Deleting removes it and its history permanently.', fields: [{ name: 'confirm', label: 'Type DELETE to confirm', type: 'text', required: true, validate: (v) => (v === 'DELETE' ? '' : 'Type DELETE') }], submitLabel: 'Delete' });
        if (ok && ok !== 'delete') await db.del('baselines', b.id);
      }
      draw();
    });
  });
  on(slot, 'keydown', '[data-bl]', (e, el) => { if (e.key === 'Enter') el.click(); });
  await draw();
}

async function goalList(slot, domain) {
  const draw = async () => {
    const goals = (await db.getAll('goals')).filter((g) => g.domain === domain).sort((a, b) => (a.status === 'active' ? 0 : 1) - (b.status === 'active' ? 0 : 1));
    setHTML(slot, html`${goals.length ? html`<ul class="list">${goals.map(goalRow)}</ul>` : html`<div class="empty">No goals yet.</div>`}<button class="btn block sm" style="margin-top:8px" data-g-add>${icon('plus')} Add goal</button>`);
  };
  on(slot, 'click', '[data-g-add]', async () => { await openGoalForm(null, { domain }); draw(); });
  await draw();
}

async function domainNotes(slot, domain) {
  const draw = async () => {
    const d = await db.get('domains', domain);
    setHTML(slot, html`${d?.notes ? html`<div class="md">${md(d.notes)}</div>` : html`<p class="muted">No notes yet.</p>`}<button class="btn sm" data-n-edit>${icon('edit')} Edit notes</button>`);
  };
  on(slot, 'click', '[data-n-edit]', async () => {
    const d = (await db.get('domains', domain)) || { id: domain, ...DOMAIN_MAP[domain] };
    const v = await formDialog({ title: 'Domain notes', fields: [{ name: 'notes', label: 'Notes (Markdown)', type: 'textarea', rows: 10 }], values: d });
    if (v && v !== 'delete') { await db.put('domains', { ...d, notes: v.notes }); draw(); }
  });
  await draw();
}

async function journalFor(slot, cats) {
  const entries = (await db.getAll('journalEntries')).filter((j) => cats.includes(j.category)).sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || ''))).slice(0, 5);
  setHTML(slot, entries.length ? html`<ul class="list">${entries.map((j) => html`<li><a class="item" href="#/journal/${j.id}" style="color:inherit;text-decoration:none"><div class="main"><div class="t">${j.title || '(untitled)'}</div><div class="s">${fmtDate(j.date)} · ${(JOURNAL_CATEGORIES.find(([k]) => k === j.category) || [, ''])[1]}</div></div></a></li>`)}</ul>` : html`<div class="empty">No related journal entries.</div>`);
}

/* ---------- Specialized sections ---------- */
const SPECIAL = {
  async physique(root) {
    const top = root.querySelector('[data-slot="top"]');
    const drawTop = async () => {
    const [ph, s] = await Promise.all([physiqueSummary(), getSettings()]);
    if (!top.isConnected) return;
    setHTML(top, html`<div class="card"><div class="row between"><div class="kicker">Body weight</div><button class="btn sm" data-log="measurements">${icon('plus')} Weigh-in</button></div>
      ${ph.latest ? html`<div class="row" style="align-items:baseline;margin:4px 0"><div class="stat num">${fmtNum(ph.latest.weight)} lb</div><small>${ph.change === null ? '' : `${ph.change >= 0 ? '+' : ''}${fmtNum(ph.change)} lb vs baseline`}</small></div>` : ''}
      ${lineChart(ph.weights.map((m) => ({ x: m.date, y: num(m.weight) })), { unit: ' lb', refY: ph.baseline })}
      ${ph.baseline !== null ? html`<p class="dim" style="font-size:.78rem;margin:4px 0 0">Dashed line: baseline ${fmtNum(ph.baseline)} lb${ph.baselineEstimated ? ' (estimated)' : ''}.</p>` : ''}</div>
      <div class="card" style="margin-top:10px"><div class="kicker">Nutrition reference</div>
        <p style="margin:6px 0 0">Calories: <b>${s.nutrition?.calories || 'not set'}</b> · Protein: <b>${s.nutrition?.protein || 'not set'}</b></p>
        <p class="dim" style="font-size:.8rem;margin:4px 0 0">Adjustable estimates, not prescriptions — tune them against your actual weight trend. Unknown meals stay unknown.</p>
        ${(s.nutrition?.allergies || []).length ? html`<div class="notice warn" style="margin-top:8px">Allergies on file: <b>${s.nutrition.allergies.join(', ')}</b>. Always verify labels and cross-contact warnings — never assume a product is safe.</div>` : ''}</div>`);
    };
    addEventListener('ascend:data', function h(e) { if (!top.isConnected) return removeEventListener('ascend:data', h); if (['measurements', 'settings', 'baselines'].includes(e.detail.store)) drawTop(); });
    await drawTop();
    on(top, 'click', '[data-log]', () => openLogForm('measurements'));
    await renderLog(root.querySelector('[data-slot="s1"]'), 'measurements');
  },
  async mental(root) {
    const top = root.querySelector('[data-slot="top"]');
    const days = (await db.range('dailyRecords', 'date', addDays(ymd(), -13), ymd())).filter((d) => d.checkin && Object.values(d.checkin).some((v) => v !== null && v !== '')).sort((a, b) => b.date.localeCompare(a.date));
    setHTML(top, html`<div class="notice">Your worth is not a number and is never scored here. This domain is for building capability — confidence, focus, decisiveness — through reflection and evidence. It is educational, not professional mental-health treatment.</div>
      <div class="grid-2" style="margin-top:10px"><button class="btn" data-tpl="thought">Thought record</button><button class="btn" data-tpl="decision">Decision tool</button></div>
      <div class="card" style="margin-top:10px"><div class="kicker">Check-ins · last 14 days</div>
        ${days.length ? html`<div class="scroll-x"><table class="table"><thead><tr><th>Date</th><th class="r">Mood</th><th class="r">Energy</th><th class="r">Stress</th><th class="r">Conf.</th><th class="r">Focus</th></tr></thead><tbody>${days.map((d) => html`<tr><td>${fmtDate(d.date, { month: 'short', day: 'numeric' })}</td>${['mood', 'energy', 'stress', 'confidence', 'focus'].map((k) => html`<td class="r num">${d.checkin[k] ?? '—'}</td>`)}</tr>`)}</tbody></table></div>`
        : html`<div class="empty">No check-ins yet. They’re optional, on the Today screen.</div>`}</div>`);
    on(top, 'click', '[data-tpl]', (e, b) => openJournalForm(null, JOURNAL_TEMPLATES[b.dataset.tpl]));
    await journalFor(root.querySelector('[data-slot="s1"]'), ['mental', 'accomplishments', 'philosophy', 'difficult']);
  },
  async discipline(root) {
    const tasks = await db.getAll('tasks');
    const open = tasks.filter((t) => !['completed', 'cancelled', 'na'].includes(t.status));
    const deferred = open.filter((t) => (t.deferCount || 0) >= 3);
    const top = root.querySelector('[data-slot="top"]');
    setHTML(top, html`<div class="grid-3"><a class="card" href="#/tasks" style="text-decoration:none;color:inherit"><div class="stat sm num">${open.length}</div><small>Open tasks</small></a>
      <div class="card"><div class="stat sm num">${tasks.filter((t) => t.status === 'completed').length}</div><small>Completed</small></div>
      <div class="card"><div class="stat sm num">${deferred.length}</div><small>Deferred 3+ times</small></div></div>
      <p class="dim" style="font-size:.8rem;margin-top:8px">Rest is not avoidance. Gaming and shows aren’t failures — the question is whether you chose them.</p>`);
    await renderLog(root.querySelector('[data-slot="s1"]'), 'commitments');
  },
  async career(root) {
    const top = root.querySelector('[data-slot="top"]');
    const drawTop = async () => {
    const w = await workSummary();
    const R = w.settings.pay;
    if (!top.isConnected) return;
    setHTML(top, html`<div class="card"><div class="row between"><div class="kicker">Work hours</div><button class="btn sm" data-log="workLogs">${icon('plus')} Log hours</button></div>
      <div class="grid-3" style="margin-top:6px"><div><div class="stat sm num">${fmtNum(w.thisWeek?.hours ?? 0, 2)}</div><small>This workweek</small></div><div><div class="stat sm num">${fmtNum(w.thisWeek?.overtime ?? 0, 2)}</div><small>Overtime</small></div><div><div class="stat sm num">${w.ytd?.gross != null ? money(w.ytd.gross, { cents: false }) : '—'}</div><small>YTD gross (est.)</small></div></div>
      ${w.missingRates ? html`<div class="notice warn" style="margin-top:8px">Pay rates aren’t set, so earnings can’t be estimated. Set them in Settings.</div>` : html`<p class="dim" style="font-size:.78rem;margin:8px 0 0">Estimated gross at ${money(R.regularRate)}/h regular and ${money(R.overtimeRate)}/h over ${R.overtimeThreshold} h per workweek (week starts ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][w.settings.workweekStart]}). Not your paycheck — taxes and deductions are not included.</p>`}
      ${w.weeks.length ? html`<details style="margin-top:10px"><summary class="muted" style="cursor:pointer;min-height:36px">By workweek</summary><div class="scroll-x"><table class="table"><thead><tr><th>Week of</th><th class="r">Hours</th><th class="r">Reg</th><th class="r">OT</th><th class="r">Gross est.</th></tr></thead><tbody>${[...w.weeks].reverse().slice(0, 12).map((x) => html`<tr><td>${fmtDate(x.weekStart, { month: 'short', day: 'numeric' })}</td><td class="r num">${fmtNum(x.hours, 2)}</td><td class="r num">${fmtNum(x.regular, 2)}</td><td class="r num">${fmtNum(x.overtime, 2)}</td><td class="r num">${money(x.gross)}</td></tr>`)}</tbody></table></div></details>
        <details><summary class="muted" style="cursor:pointer;min-height:36px">By earning period (1st–15th / 16th–end)</summary><div class="scroll-x"><table class="table"><thead><tr><th>Period</th><th class="r">Hours</th><th class="r">OT</th><th class="r">Gross est.</th></tr></thead><tbody>${w.periods.slice(0, 8).map((x) => html`<tr><td style="font-size:.8rem">${payPeriodLabel(x.key)}</td><td class="r num">${fmtNum(x.hours, 2)}</td><td class="r num">${fmtNum(x.overtime, 2)}</td><td class="r num">${money(x.gross)}</td></tr>`)}</tbody></table></div><p class="dim" style="font-size:.75rem">Paydays are the 1st and 15th; how your employer maps work dates to paydays may differ. Compare against real paychecks.</p></details>` : ''}
    </div>
    <div class="grid-2" style="margin-top:10px"><button class="btn" data-tpl="equipment">Learn equipment (7 questions)</button><button class="btn" data-log="technicalNotes">Troubleshooting entry</button></div>`);
    };
    addEventListener('ascend:data', function h(e) { if (!top.isConnected) return removeEventListener('ascend:data', h); if (['workLogs', 'settings'].includes(e.detail.store)) drawTop(); });
    await drawTop();
    on(top, 'click', '[data-log]', (e, b) => openLogForm(b.dataset.log));
    on(top, 'click', '[data-tpl]', () => openJournalForm(null, JOURNAL_TEMPLATES.equipment));
    await renderLog(root.querySelector('[data-slot="s1"]'), 'workLogs');
    await renderLog(root.querySelector('[data-slot="s2"]'), 'equipment');
    await renderLog(root.querySelector('[data-slot="s3"]'), 'technicalNotes');
    await renderLog(root.querySelector('[data-slot="s4"]'), 'competencies');
  },
  async wealth(root) {
    const top = root.querySelector('[data-slot="top"]');
    const drawTop = async () => {
      const f = await financeSummary();
      const lp = f.landProgress;
      const budgetLeft = f.budget !== null ? round2(f.budget - f.month.expenses) : null;
      const unknownComps = (f.land?.components || []).filter((c) => num(c.amount) === null);
      setHTML(top, html`
        ${f.accounts.length ? html`<div class="grid-2">
          <div class="card"><div class="stat sm num">${money(f.liquid)}</div><small>Liquid assets</small></div>
          <div class="card"><div class="stat sm num">${money(f.netWorth)}</div><small>Net worth</small></div>
          <div class="card"><div class="stat sm num">${money(f.month.income)}</div><small>Income this month</small></div>
          <div class="card"><div class="stat sm num">${money(f.month.expenses)}</div><small>Spent this month</small></div></div>
          <div class="card" style="margin-top:10px"><div class="kicker">Monthly budget</div>
            ${f.budget !== null ? html`<div class="row between" style="margin-top:4px"><span>${money(f.month.expenses)} of ${money(f.budget)}</span><span class="${budgetLeft < 0 ? 'chip err' : 'chip ok'}">${budgetLeft < 0 ? 'Over by ' + money(-budgetLeft) : money(budgetLeft) + ' left'}</span></div>${progressBar(Math.min(100, (f.month.expenses / f.budget) * 100))}` : html`<p class="muted" style="margin:4px 0 0">No budget set (Settings).</p>`}
            <p class="dim" style="font-size:.78rem;margin:6px 0 0">Savings rate this month: ${f.month.savingsRate === null ? '— (no income recorded)' : pct(f.month.savingsRate * 100)}. Transfers and balance adjustments are excluded.</p></div>`
        : html`<div class="empty">Add your accounts below to see balances, net worth and land progress.</div>`}
        <div class="card accent" style="margin-top:10px"><div class="row between"><div class="kicker">Land acquisition</div><button class="btn sm" data-land>${icon('edit')} Edit</button></div>
          ${f.land ? html`<p style="margin:4px 0 0"><b>${f.land.title || 'Land'}</b>${f.land.acreage ? ` · ≥ ${f.land.acreage} acres` : ''}</p>
            <div class="grid-2" style="margin-top:8px"><div><div class="stat sm num">${money(f.landTarget, { cents: false })}</div><small>Benchmark target</small></div><div><div class="stat sm num">${money(f.reserve, { cents: false })}</div><small>Protected reserve</small></div></div>
            <div style="margin-top:10px"><div class="row between"><span>Potential capital (liquid − reserve)</span><b class="num">${money(lp.potential)}</b></div>${progressBar(lp.potentialPct)}<small class="muted">${lp.potentialPct === null ? '—' : pct(lp.potentialPct)} of benchmark${lp.remaining !== null ? ` · ${money(lp.remaining)} to go` : ''}</small></div>
            <div style="margin-top:10px"><div class="row between"><span>Dedicated land allocation</span><b class="num">${money(lp.allocated)}</b></div>${progressBar(lp.allocatedPct)}<small class="muted">${lp.allocated === null ? 'No dedicated allocation recorded (Settings).' : pct(lp.allocatedPct) + ' of benchmark'}</small></div>
            ${unknownComps.length ? html`<p class="dim" style="font-size:.78rem;margin:8px 0 0">Not yet estimated (excluded from target): ${unknownComps.map((c) => c.label).join(', ')}.</p>` : ''}
            ${f.land.note ? html`<p class="dim" style="font-size:.78rem;margin:4px 0 0">${f.land.note}</p>` : ''}`
          : html`<p class="muted" style="margin:4px 0 0">No land goal yet. Tap Edit to set a benchmark.</p>`}</div>
        ${f.milestones.length ? html`<div class="card" style="margin-top:10px"><div class="kicker">Liquid-asset milestones</div><p class="dim" style="font-size:.78rem;margin:2px 0 6px">Total liquid assets — not land funding.</p>
          <div class="row wrap">${f.milestones.map((m) => { const hit = f.liquid !== null && f.liquid >= m; return html`<span class="chip ${hit ? 'ok' : ''}">${hit ? '✓ ' : ''}${money(m, { cents: false })}</span>`; })}</div></div>` : ''}
        ${f.excluded.length ? html`<div class="notice warn" style="margin-top:10px">${f.excluded.length} transaction(s) are dated before their account’s opening-balance date and are not applied to balances.</div>` : ''}`);
    };
    on(top, 'click', '[data-land]', async () => {
      const f = await financeSummary();
      const land = f.land || { id: 'fgoal-land', kind: 'land', title: 'Land', acreage: null, components: [{ key: 'purchase', label: 'Purchase price', amount: null }, { key: 'closing', label: 'Closing costs', amount: null }, { key: 'survey', label: 'Survey', amount: null }, { key: 'legal', label: 'Legal costs', amount: null }, { key: 'taxes', label: 'Property taxes', amount: null }, { key: 'improvements', label: 'Initial improvements', amount: null }, { key: 'utilities', label: 'Utilities', amount: null }, { key: 'emergency', label: 'Emergency reserve', amount: null }] };
      const fields = [{ name: 'title', label: 'Title', type: 'text', required: true }, { name: 'acreage', label: 'Minimum acreage', type: 'number', min: 0 }, { name: 'heading', label: 'Cost components (blank = not yet estimated)', type: 'heading' },
        ...land.components.map((c) => ({ name: 'c_' + c.key, label: `${c.label} ($)`, type: 'number', min: 0 })), { name: 'note', label: 'Note', type: 'textarea', rows: 2 }];
      const vals = { title: land.title, acreage: land.acreage, note: land.note, ...Object.fromEntries(land.components.map((c) => ['c_' + c.key, c.amount])) };
      const v = await formDialog({ title: 'Land benchmark', fields, values: vals });
      if (v && v !== 'delete') {
        await db.put('financialGoals', { ...land, title: v.title, acreage: v.acreage, note: v.note, components: land.components.map((c) => ({ ...c, amount: v['c_' + c.key] })) });
        drawTop();
      }
    });
    addEventListener('ascend:data', function h(e) { if (!top.isConnected) return removeEventListener('ascend:data', h); if (['transactions', 'financialAccounts', 'financialGoals', 'settings'].includes(e.detail.store)) drawTop(); });
    await drawTop();
    await renderLog(root.querySelector('[data-slot="s1"]'), 'financialAccounts', {
      extra: async () => { const f = await financeSummary(); return f.accounts.length ? html`<div class="scroll-x" style="margin-bottom:8px"><table class="table"><thead><tr><th>Account</th><th class="r">Balance</th><th></th></tr></thead><tbody>${f.accounts.map((a) => html`<tr><td>${a.name}</td><td class="r num">${money(f.balances[a.id])}</td><td class="r"><button class="btn sm ghost" data-reconcile="${a.id}">Reconcile</button></td></tr>`)}</tbody></table></div>` : ''; },
    });
    on(root.querySelector('[data-slot="s1"]'), 'click', '[data-reconcile]', async (e, b) => {
      e.stopPropagation();
      const fs = await financeSummary();
      const a = fs.accounts.find((x) => x.id === b.dataset.reconcile);
      const cur = fs.balances[a.id];
      const v = await formDialog({ title: `Reconcile ${a.name}`, intro: `ASCEND calculates ${money(cur)}. Enter the real balance from your bank; the difference is recorded as a balance adjustment (never counted as income or spending).`, fields: [{ name: 'actual', label: 'Actual balance ($)', type: 'number', required: true }, { name: 'date', label: 'As of', type: 'date', required: true }], values: { date: ymd() } });
      if (v && v !== 'delete') {
        const diff = round2(v.actual - cur);
        if (diff === 0) { toast('Already reconciled'); return; }
        await db.put('transactions', { id: db.uid('tx'), date: v.date, type: 'adjustment', amount: diff, account: a.id, description: 'Reconciliation', notes: `Calculated ${cur}, actual ${v.actual}` });
        toast(`Adjustment of ${money(diff)} recorded`);
      }
    });
    await renderLog(root.querySelector('[data-slot="s2"]'), 'transactions', { limit: 10 });
  },
  async intelligence(root) {
    const l = await learningSummary(ymd(), (await getSettings()).weekStart);
    const top = root.querySelector('[data-slot="top"]');
    setHTML(top, html`<div class="grid-2"><div class="card"><div class="stat sm num">${l.weekMinutes}</div><small>Minutes this week</small></div><div class="card"><div class="stat sm num">${l.total}</div><small>Sessions recorded</small></div></div>
      <div class="card" style="margin-top:10px"><div class="kicker">Academies</div>
        <ul class="list">${['Financial Intelligence', 'Zoology & Natural Sciences', 'Scientific Literacy', 'Business Intelligence', 'Design & Creation'].map((a) => html`<li><div class="item"><div class="main"><div class="t">${a}</div><div class="s">Lessons, flashcards and assessments: planned for v0.5. Log self-directed study below meanwhile.</div></div><span class="chip">Planned</span></div></li>`)}</ul>
        <p class="dim" style="font-size:.78rem;margin:6px 0 0">No placeholder courses are shown. Starter content will be added as real, sourced lessons.</p></div>`);
    await renderLog(root.querySelector('[data-slot="s1"]'), 'learningSessions');
    await renderLog(root.querySelector('[data-slot="s2"]'), 'knowledgeNotes');
  },
  async relationships(root) {
    const top = root.querySelector('[data-slot="top"]');
    const people = await db.getAll('relationshipRecords');
    const t = ymd();
    const soon = people.flatMap((p) => ['birthday', 'anniversary'].filter((k) => p[k]).map((k) => {
      const md_ = p[k].slice(5); let next = `${t.slice(0, 4)}-${md_}`; if (next < t) next = `${Number(t.slice(0, 4)) + 1}-${md_}`;
      return { name: p.name, kind: k, next, days: dayDiff(t, next) };
    })).filter((x) => x.days <= 30).sort((a, b) => a.days - b.days);
    setHTML(top, html`${soon.length ? html`<div class="card accent"><div class="kicker">Coming up</div><ul class="list">${soon.map((x) => html`<li><div class="item"><div class="main"><div class="t">${x.name}’s ${x.kind}</div><div class="s">${fmtDate(x.next)}</div></div><span class="chip">${x.days === 0 ? 'Today' : `${x.days} d`}</span></div></li>`)}</ul></div>` : ''}
      <div class="grid-2" style="margin-top:10px"><button class="btn" data-log="communicationLogs">${icon('heart')} Log action</button><button class="btn" data-tpl="communication">Reflect</button></div>
      <p class="dim" style="font-size:.8rem;margin-top:8px">No scores or rankings of people — ever. This is about how you show up.</p>`);
    on(top, 'click', '[data-log]', () => openLogForm('communicationLogs'));
    on(top, 'click', '[data-tpl]', () => openJournalForm(null, JOURNAL_TEMPLATES.communication));
    await renderLog(root.querySelector('[data-slot="s1"]'), 'relationshipRecords');
    await renderLog(root.querySelector('[data-slot="s2"]'), 'communicationLogs');
  },
};

const LAYOUT = {
  physique: { sections: [['Measurements', 's1']], planned: 'workout logging & exercise library, nutrition logs (simplified and detailed), sleep/recovery logs, progress photos (v0.3)' },
  mental: { sections: [['Related journal entries', 's1']], planned: 'reflection prompt library and mental-development lessons (v0.6)' },
  discipline: { sections: [['Commitments', 's1']], planned: 'habit tracker, focus timer and discipline analytics (v0.2)' },
  career: { sections: [['Work log', 's1'], ['Equipment database', 's2'], ['Troubleshooting journal', 's3'], ['Competency tracker', 's4']], planned: 'CDL academy (Texas modules, flashcards, practice exams — sourced from current official material), paycheck tracker (v0.4)' },
  wealth: { sections: [['Accounts', 's1'], ['Transactions', 's2']], planned: 'category budgets, recurring transactions, paycheck tracker, projection calculator, financial academy (v0.4–0.5)' },
  intelligence: { sections: [['Learning sessions', 's1'], ['Knowledge vault', 's2']], planned: 'course architecture, lessons, spaced-repetition flashcards, practical projects (v0.5)' },
  relationships: { sections: [['Important people', 's1'], ['Relationship actions', 's2']], planned: 'communication academy (v0.6)' },
};

export async function render(root, { id }, setTitle) {
  const d = DOMAIN_MAP[id];
  if (!d) { setHTML(root, html`<div class="empty">Unknown domain. <a href="#/domains">All domains</a></div>`); return; }
  setTitle(d.name);
  const L = LAYOUT[id];
  setHTML(root, html`
    <a href="#/domains" class="muted" style="font-size:.85rem">← Domains</a>
    <div class="domain-card" style="margin:6px 0 12px"><div class="code">${d.codename}</div><h1 style="margin:2px 0">${d.name}</h1><p class="muted" style="margin:0">${d.summary}</p></div>
    <div data-slot="top"></div>
    ${panel('Goals', 'goals', { open: true })}
    ${panel('Baseline & current status', 'baselines')}
    ${L.sections.map(([t, slot], i) => panel(t, slot, { open: i === 0 && id !== 'mental' }))}
    ${panel('Notes', 'notes')}
    ${planned(L.planned)}`);
  await Promise.all([
    goalList(root.querySelector('[data-slot="goals"]'), id),
    baselineEditor(root.querySelector('[data-slot="baselines"]'), id),
    domainNotes(root.querySelector('[data-slot="notes"]'), id),
    SPECIAL[id](root),
  ]);
}
