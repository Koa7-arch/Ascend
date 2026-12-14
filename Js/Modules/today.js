import * as db from '../db.js';
import { html, setHTML, on, icon, sheet, formDialog, toast, fmtDate, fmtDateLong } from '../ui.js';
import { getSettings, getActiveCampaign, getDay, saveDay, resolveMode } from '../state.js';
import { ymd, addDays, completion, num } from '../calc.js';
import { MODES, domainName, DOMAIN_OPTIONS } from '../seed.js';
import { recommend } from '../recommendations.js';

const STATUS_LABEL = { not_started: 'Not started', in_progress: 'In progress', completed: 'Completed', deferred: 'Deferred', cancelled: 'Cancelled', na: 'Not applicable' };
const REVIEW_Q = [['accomplished', 'What did I accomplish?'], ['learned', 'What did I learn?'], ['avoided', 'What did I avoid?'], ['wentWell', 'What went well?'], ['improve', 'What should I improve?'], ['tomorrow', 'Tomorrow’s highest-priority action']];
const CHECKIN = [['mood', 'Mood'], ['energy', 'Energy'], ['stress', 'Stress'], ['confidence', 'Confidence'], ['focus', 'Focus']];

/** Mode-change sheet. Records the reason in the day's mode history. Returns true if changed. */
export function changeMode(date) {
  return new Promise(async (resolve) => {
    const day = await getDay(date);
    const cur = await resolveMode(day);
    let changed = false;
    const s = sheet({
      title: `Operating mode · ${fmtDate(date, { month: 'short', day: 'numeric' })}`,
      body: html`<div class="mode-picker" role="group" aria-label="Mode">${Object.values(MODES).map((m) => html`<button data-m="${m.id}" aria-pressed="${m.id === cur}"><b>${m.label}</b></button>`)}</div>
        <p class="muted" style="font-size:.85rem;margin-top:10px" data-blurb>${MODES[cur].blurb}</p>
        <label class="field"><span>Reason (optional)</span><input type="text" data-reason placeholder="e.g. called out to a job, slept 3 h"></label>`,
      foot: html`<button class="btn" data-x>Cancel</button><button class="btn primary" data-ok>Set mode</button>`,
      onClose: () => resolve(changed),
    });
    let pick = cur;
    on(s.el, 'click', '[data-m]', (e, b) => { pick = b.dataset.m; s.el.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', x === b)); s.el.querySelector('[data-blurb]').textContent = MODES[pick].blurb; });
    s.el.querySelector('[data-x]').onclick = () => s.close();
    s.el.querySelector('[data-ok]').onclick = async () => {
      const d = await getDay(date);
      const reason = s.el.querySelector('[data-reason]').value.trim();
      if (d.mode !== pick || reason) {
        d.modeHistory = [...(d.modeHistory || []), { mode: pick, from: d.mode || null, at: new Date().toISOString(), reason }];
        d.mode = pick;
        await saveDay(d);
        changed = true;
        toast(`${MODES[pick].long} set`);
      }
      s.close();
    };
  });
}

export async function render(root, params, setTitle) {
  const date = params.date || ymd();
  const isToday = date === ymd();
  setTitle(isToday ? 'Today' : fmtDate(date, { weekday: 'short', month: 'short', day: 'numeric' }));
  const draw = async () => {
    const [s, day, camp, tasks, goals] = await Promise.all([getSettings(), getDay(date), getActiveCampaign(), db.getAll('tasks'), db.getAll('goals')]);
    const mode = await resolveMode(day);
    const objectives = day.objectives || [];
    const rec = recommend({
      mode, date, sleepHours: day.sleepHours, energy: day.energy, availableMinutes: day.availableMinutes, tasks, goals, phase: camp.phase,
      limits: s.objectiveLimits, existingTitles: [...objectives.map((o) => o.title), ...(day.dismissed || [])],
    });
    const room = Math.max(0, rec.max - objectives.filter((o) => !['cancelled', 'na'].includes(o.status)).length);
    const suggestions = rec.suggestions.slice(0, room);
    const c = completion(objectives);
    const openReview = (() => { try { const v = sessionStorage.getItem('ascend.openReview'); sessionStorage.removeItem('ascend.openReview'); return !!v; } catch { return false; } })();
    const upcoming = await Promise.all(Array.from({ length: 14 }, (_, i) => addDays(ymd(), i + 1)).map(async (d) => ({ d, rec: await db.get('dailyRecords', `day-${d}`) })));

    setHTML(root, html`
      <div class="row between">
        <a class="icon-btn" href="#/today/${addDays(date, -1)}" aria-label="Previous day">${icon('back')}</a>
        <div style="text-align:center"><div style="font-weight:650">${fmtDateLong(date)}</div>${!isToday ? html`<a href="#/today" style="font-size:.85rem">Jump to today</a>` : ''}</div>
        <a class="icon-btn" href="#/today/${addDays(date, 1)}" aria-label="Next day" style="transform:scaleX(-1)">${icon('back')}</a>
      </div>

      <div class="section-title"><h2>Operating mode</h2><span class="dim" style="font-size:.8rem">${day.mode ? '' : day.plannedMode ? 'Planned' : 'Default'}</span></div>
      <div class="mode-picker" role="group" aria-label="Operating mode">${Object.values(MODES).map((m) => html`<button data-mode="${m.id}" aria-pressed="${m.id === mode}"><b>${m.label}</b></button>`)}</div>
      <p class="muted" style="font-size:.85rem;margin:8px 0 0">${MODES[mode].blurb}</p>
      ${mode === 'recovery' ? html`<div class="notice ok" style="margin-top:10px">Recovery is part of the system. This day is recorded as intentional recovery — not a failure, and it does not break anything.</div>` : ''}
      ${mode === 'job' ? html`<div class="notice warn" style="margin-top:10px">Safety first. Study only during safe, permitted downtime. Sleep beats any objective.</div>` : ''}

      <div class="section-title"><h2>Condition</h2></div>
      <div class="card">
        <div class="grid-2">
          <label class="field" style="margin:0"><span>Sleep (hours)</span><input type="number" inputmode="decimal" step="0.25" min="0" max="24" data-field="sleepHours" value="${day.sleepHours ?? ''}" placeholder="Not recorded"></label>
          <label class="field" style="margin:0"><span>Available time</span><select data-field="availableMinutes">${[['', 'Not set'], ['15', '~15 min'], ['30', '~30 min'], ['60', '~1 h'], ['120', '~2 h'], ['240', '4 h+']].map(([v, l]) => html`<option value="${v}" ${String(day.availableMinutes ?? '') === v ? html`selected` : ''}>${l}</option>`)}</select></label>
        </div>
        <div class="field" style="margin:12px 0 0"><span id="en-l" class="muted" style="font-size:.82rem;font-weight:650">Energy</span>
          <div class="seg" role="group" aria-labelledby="en-l">${[1, 2, 3, 4, 5].map((n) => html`<button data-energy="${n}" aria-pressed="${day.energy === n}">${n}</button>`)}<button data-energy="" aria-pressed="false" class="dim">Clear</button></div></div>
      </div>
      ${rec.notes.length ? html`<div class="notice warn" style="margin-top:10px">${rec.notes.join(' ')}</div>` : ''}

      <div class="section-title"><h2>Objectives</h2><span class="dim num" style="font-size:.85rem">${c.applicable ? `${c.done}/${c.applicable}` : ''} · limit ${rec.max}</span></div>
      <div class="card">
        ${objectives.length ? html`<ul class="list">${objectives.map((o) => html`<li><div class="item ${o.status === 'completed' ? 'done' : ''}">
            <input type="checkbox" class="check" data-toggle="${o.id}" ${o.status === 'completed' ? html`checked` : ''} aria-label="Complete: ${o.title}" ${['cancelled', 'na'].includes(o.status) ? html`disabled` : ''}>
            <div class="main"><div class="t">${o.title}</div><div class="s">${[o.domain ? domainName(o.domain) : '', o.status !== 'not_started' && o.status !== 'completed' ? STATUS_LABEL[o.status] : '', o.carriedFrom ? 'carried over' : ''].filter(Boolean).join(' · ')}</div></div>
            <button class="icon-btn" data-menu="${o.id}" aria-label="Options for ${o.title}">${icon('more')}</button></div></li>`)}</ul>`
        : html`<div class="empty">No objectives yet. Accept suggestions below or add your own.</div>`}
        <button class="btn block" style="margin-top:10px" data-act="add">${icon('plus')} Add objective</button>
      </div>

      ${suggestions.length ? html`<div class="section-title"><h2>Suggested</h2><button class="btn sm" data-act="accept-all">Accept all</button></div>
        <div class="card"><ul class="list">${suggestions.map((sg, i) => html`<li><div class="item"><div class="main"><div class="t">${sg.title}</div><div class="s">${sg.reason}${sg.domain ? ' · ' + domainName(sg.domain) : ''}</div></div>
          <button class="icon-btn" data-accept="${i}" aria-label="Accept ${sg.title}" style="color:var(--success)">${icon('check')}</button>
          <button class="icon-btn" data-dismiss="${i}" aria-label="Dismiss ${sg.title}">${icon('close')}</button></div></li>`)}</ul>
          <p class="dim" style="font-size:.78rem;margin:6px 0 0">Suggestions are rule-based: mode, sleep/energy, due tasks, goal dates and campaign phase. Nothing leaves your device.</p></div>`
        : objectives.length >= rec.max ? html`<p class="dim" style="font-size:.85rem;margin-top:8px">You’re at the realistic limit for a ${MODES[mode].long.toLowerCase()}. That’s enough.</p>` : ''}

      <details class="panel" style="margin-top:16px"><summary>Mental check-in <span class="dim" style="font-weight:500;font-size:.8rem;margin-left:auto">optional</span></summary><div class="body">
        ${CHECKIN.map(([k, l]) => html`<div class="field"><span>${l}</span><div class="seg" role="group" aria-label="${l}">${[1, 2, 3, 4, 5].map((n) => html`<button data-ci="${k}" data-v="${n}" aria-pressed="${day.checkin?.[k] === n}">${n}</button>`)}</div></div>`)}
        <label class="field"><span>On my mind</span><textarea rows="3" data-ci-text="notes" placeholder="Neutral observations — no judgment">${day.checkin?.notes || ''}</textarea></label>
        <p class="dim" style="font-size:.78rem;margin:0">These are observations, not scores of your worth. Normal ups and downs are not failures.</p>
      </div></details>

      <details class="panel" style="margin-top:10px" ${openReview ? html`open` : ''} id="review"><summary>Daily review <span class="dim" style="font-weight:500;font-size:.8rem;margin-left:auto">${day.review?.savedAt ? 'saved' : '< 1 min'}</span></summary><div class="body">
        ${REVIEW_Q.map(([k, q]) => html`<label class="field"><span>${q}</span><textarea rows="2" data-review="${k}">${day.review?.[k] || ''}</textarea></label>`)}
        <button class="btn primary block" data-act="save-review">Save review</button>
      </div></details>

      ${isToday ? html`<details class="panel" style="margin-top:10px"><summary>Schedule upcoming modes</summary><div class="body">
        <p class="muted" style="font-size:.85rem">Plan expected job/yard/off days. You can always change on the day.</p>
        <ul class="list">${upcoming.map(({ d, rec: r }) => html`<li><div class="item"><div class="main"><div class="t">${fmtDate(d, { weekday: 'short', month: 'short', day: 'numeric' })}</div></div>
          <select data-plan="${d}" aria-label="Planned mode for ${d}" style="width:auto;min-width:130px"><option value="">Default</option>${Object.values(MODES).map((m) => html`<option value="${m.id}" ${(r?.mode || r?.plannedMode) === m.id ? html`selected` : ''}>${m.long}</option>`)}</select></div></li>`)}</ul>
      </div></details>` : ''}

      ${(day.modeHistory || []).length ? html`<details class="panel" style="margin-top:10px"><summary>Mode changes today</summary><div class="body"><ul class="list">${day.modeHistory.map((h) => html`<li><div class="item"><div class="main"><div class="t">${h.from ? MODES[h.from]?.long + ' → ' : ''}${MODES[h.mode]?.long}</div><div class="s">${new Date(h.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${h.reason ? ' · ' + h.reason : ''}</div></div></div></li>`)}</ul></div></details>` : ''}
    `);
    root._sugg = suggestions;
  };

  const mutate = async (fn, redraw = true) => { const d = await getDay(date); await fn(d); await saveDay(d); if (redraw) await draw(); };
  const newObj = (o) => ({ id: db.uid('obj'), status: 'not_started', createdAt: new Date().toISOString(), ...o });

  if (!root.dataset.bound) {
    root.dataset.bound = '1';
    on(root, 'click', '[data-mode]', async (e, b) => {
      const m = b.dataset.mode;
      await mutate((d) => { if (d.mode !== m) { d.modeHistory = [...(d.modeHistory || []), { mode: m, from: d.mode || null, at: new Date().toISOString(), reason: '' }]; d.mode = m; } });
      toast(`${MODES[m].long} — suggestions updated`);
    });
    on(root, 'change', '[data-field]', (e, el) => mutate((d) => { d[el.dataset.field] = num(el.value); }));
    on(root, 'click', '[data-energy]', (e, b) => mutate((d) => { d.energy = b.dataset.energy ? Number(b.dataset.energy) : null; }));
    on(root, 'change', '[data-toggle]', (e, el) => mutate((d) => { const o = d.objectives.find((x) => x.id === el.dataset.toggle); if (o) { o.status = el.checked ? 'completed' : 'not_started'; o.completedAt = el.checked ? new Date().toISOString() : null; } }));
    on(root, 'click', '[data-accept]', async (e, b) => {
      const sg = root._sugg[Number(b.dataset.accept)];
      if (sg) await mutate((d) => { d.objectives = [...(d.objectives || []), newObj({ title: sg.title, domain: sg.domain || '', source: sg.source, taskId: sg.taskId || null, goalId: sg.goalId || null })]; });
    });
    on(root, 'click', '[data-dismiss]', async (e, b) => {
      const sg = root._sugg[Number(b.dataset.dismiss)];
      if (sg) await mutate((d) => { d.dismissed = [...(d.dismissed || []), sg.title]; });
    });
    on(root, 'click', '[data-ci]', (e, b) => mutate((d) => { d.checkin = { ...(d.checkin || {}) }; const v = Number(b.dataset.v); d.checkin[b.dataset.ci] = d.checkin[b.dataset.ci] === v ? null : v; }));
    on(root, 'change', '[data-ci-text]', (e, el) => mutate((d) => { d.checkin = { ...(d.checkin || {}), notes: el.value }; }, false));
    on(root, 'change', '[data-plan]', async (e, el) => {
      const r = await getDay(el.dataset.plan);
      r.plannedMode = el.value || null;
      if (r.mode && el.value) r.mode = null; // future days: planned mode, not yet actual
      await saveDay(r); toast(el.value ? `Planned ${MODES[el.value].long}` : 'Planned mode cleared');
    });
    on(root, 'click', '[data-act]', async (e, b) => {
      const act = b.dataset.act;
      if (act === 'add') {
        const v = await formDialog({ title: 'New objective', fields: [{ name: 'title', label: 'Objective', type: 'text', required: true }, { name: 'domain', label: 'Domain', type: 'select', options: DOMAIN_OPTIONS }], submitLabel: 'Add' });
        if (v && v !== 'delete') await mutate((d) => { d.objectives = [...(d.objectives || []), newObj({ ...v, source: 'user' })]; });
      }
      if (act === 'accept-all') await mutate((d) => { d.objectives = [...(d.objectives || []), ...root._sugg.map((sg) => newObj({ title: sg.title, domain: sg.domain || '', source: sg.source, taskId: sg.taskId || null, goalId: sg.goalId || null }))]; });
      if (act === 'save-review') {
        await mutate((d) => { d.review = { ...(d.review || {}), savedAt: new Date().toISOString() }; root.querySelectorAll('[data-review]').forEach((t) => { d.review[t.dataset.review] = t.value.trim(); }); }, false);
        toast('Review saved');
        await draw();
        root.querySelector('#review')?.setAttribute('open', '');
      }
    });
    on(root, 'click', '[data-menu]', async (e, b) => {
      const d0 = await getDay(date);
      const o = d0.objectives.find((x) => x.id === b.dataset.menu);
      if (!o) return;
      const s = sheet({
        title: o.title,
        body: html`<div class="stack">
          <button class="btn block" data-o="edit">${icon('edit')} Edit</button>
          <button class="btn block" data-o="in_progress">Mark in progress</button>
          <button class="btn block" data-o="defer">Defer to tomorrow</button>
          <button class="btn block" data-o="cancelled">Cancel intentionally</button>
          <button class="btn block" data-o="na">Not applicable today</button>
          ${o.status !== 'not_started' ? html`<button class="btn block" data-o="not_started">Reset status</button>` : ''}
          <button class="btn danger block" data-o="delete">${icon('trash')} Remove</button>
          <p class="dim" style="font-size:.8rem">Cancelled and not-applicable objectives don’t count against completion.</p></div>`,
      });
      on(s.el, 'click', '[data-o]', async (ev, btn) => {
        const a = btn.dataset.o; s.close();
        if (a === 'edit') {
          const v = await formDialog({ title: 'Edit objective', fields: [{ name: 'title', label: 'Objective', type: 'text', required: true }, { name: 'domain', label: 'Domain', type: 'select', options: DOMAIN_OPTIONS }], values: o });
          if (v && v !== 'delete') await mutate((d) => { Object.assign(d.objectives.find((x) => x.id === o.id), v); });
          return;
        }
        if (a === 'delete') return mutate((d) => { d.objectives = d.objectives.filter((x) => x.id !== o.id); });
        if (a === 'defer') {
          const tomorrow = addDays(date, 1);
          const t = await getDay(tomorrow);
          t.objectives = [...(t.objectives || []), newObj({ title: o.title, domain: o.domain, source: o.source, taskId: o.taskId || null, carriedFrom: date })];
          await saveDay(t);
          if (o.taskId) { const task = await db.get('tasks', o.taskId); if (task) await db.put('tasks', { ...task, deferCount: (task.deferCount || 0) + 1 }); }
          await mutate((d) => { d.objectives.find((x) => x.id === o.id).status = 'deferred'; });
          return toast('Moved to tomorrow');
        }
        await mutate((d) => { const x = d.objectives.find((y) => y.id === o.id); x.status = a; x.completedAt = null; });
      });
    });
  }
  await draw();
}
