import * as db from '../db.js';
import { html, setHTML, on, icon, money, fmtNum, pct, fmtDate, fmtDateLong, progressBar } from '../ui.js';
import { getSettings, getActiveCampaign, getDay, saveDay, resolveMode, getProfile } from '../state.js';
import { ymd, campaignDay, goalProgress, completion, weekStartOf, addDays, dayDiff } from '../calc.js';
import { DOMAINS, MODES, domainName } from '../seed.js';
import { financeSummary, physiqueSummary, learningSummary, daysInRange, objectiveStats } from '../metrics.js';
import { openJournalForm } from './journal.js';
import { changeMode } from './today.js';

export async function render(root) {
  const today = ymd();
  const [s, profile, camp, day, goals, tasks, journal] = await Promise.all([getSettings(), getProfile(), getActiveCampaign(), getDay(today), db.getAll('goals'), db.getAll('tasks'), db.getAll('journalEntries')]);
  const mode = await resolveMode(day);
  const cd = campaignDay(camp.campaign, today);
  const ws = weekStartOf(today, s.weekStart);
  const [fin, phys, learn, weekDays] = await Promise.all([financeSummary(today), physiqueSummary(), learningSummary(today, s.weekStart), daysInRange(ws, addDays(ws, 6))]);

  const objectives = day.objectives || [];
  const oc = completion(objectives);
  const activeGoals = goals.filter((g) => g.status === 'active');
  const openTasks = tasks.filter((t) => !['completed', 'cancelled', 'na'].includes(t.status));
  const priority = openTasks.filter((t) => (t.dueDate && t.dueDate <= addDays(today, 2)) || ['high', 'essential'].includes(t.priority)).sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999')).slice(0, 4);
  const upcoming = activeGoals.flatMap((g) => [
    ...(g.targetDate ? [{ date: g.targetDate, title: g.title, sub: 'Goal target', href: `#/goal/${g.id}` }] : []),
    ...(g.milestones || []).filter((m) => !m.done && m.date).map((m) => ({ date: m.date, title: m.title, sub: g.title, href: `#/goal/${g.id}` })),
  ]).filter((x) => x.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  const wins = [
    ...goals.filter((g) => g.status === 'completed').map((g) => ({ date: (g.completedAt || g.modifiedAt || '').slice(0, 10), title: g.title, sub: 'Goal completed' })),
    ...journal.filter((j) => j.category === 'accomplishments').map((j) => ({ date: j.date, title: j.title || 'Accomplishment', sub: 'Journal' })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const week = objectiveStats(weekDays);
  const backupDue = !s.lastBackupAt || dayDiff(s.lastBackupAt.slice(0, 10), today) >= (s.backupReminderDays || 7);

  const cards = {
    objectives: () => html`<section class="card accent"><div class="row between"><div class="kicker">Today’s objectives</div><a href="#/today" class="chip">${oc.applicable ? `${oc.done}/${oc.applicable} done` : 'Plan day'}</a></div>
      ${objectives.length ? html`<ul class="list" style="margin-top:4px">${objectives.slice(0, 5).map((o) => html`<li><label class="item ${o.status === 'completed' ? 'done' : ''}"><input type="checkbox" class="check" data-obj="${o.id}" ${o.status === 'completed' ? html`checked` : ''} aria-label="Complete ${o.title}"><div class="main"><div class="t">${o.title}</div>${o.domain ? html`<div class="s">${domainName(o.domain)}</div>` : ''}</div></label></li>`)}</ul>
        ${objectives.length > 5 ? html`<a href="#/today" class="muted" style="font-size:.85rem">+${objectives.length - 5} more</a>` : ''}`
        : html`<p class="muted" style="margin:8px 0 10px">No objectives yet. ASCEND will suggest ${s.objectiveLimits?.[mode] ?? ''} or fewer for a ${MODES[mode].long.toLowerCase()}.</p><a class="btn primary block" href="#/today">Plan today</a>`}</section>`,
    tasks: () => priority.length ? html`<section class="card"><div class="row between"><div class="kicker">Priority tasks</div><a href="#/tasks" class="chip">All tasks</a></div><ul class="list">${priority.map((t) => html`<li><a class="item" href="#/tasks" style="color:inherit;text-decoration:none"><div class="main"><div class="t">${t.title}</div><div class="s">${t.dueDate ? (t.dueDate < today ? 'Overdue · ' : 'Due ') + fmtDate(t.dueDate) : t.priority}</div></div></a></li>`)}</ul></section>` : '',
    domains: () => html`<section><div class="section-title"><h2>Domains</h2><a href="#/domains" class="muted" style="font-size:.85rem">Open</a></div><div class="grid-2 grid-auto">${DOMAINS.map((d) => { const n = activeGoals.filter((g) => g.domain === d.id).length; return html`<a class="card domain-card" href="#/domain/${d.id}" style="text-decoration:none;color:inherit"><div class="row between">${icon(d.icon, 'di')}<span class="dim num" style="font-size:.8rem">${n} goal${n === 1 ? '' : 's'}</span></div><div class="name" style="margin-top:6px">${d.name}</div></a>`; })}</div></section>`,
    milestones: () => upcoming.length ? html`<section class="card"><div class="kicker">Upcoming milestones</div><ul class="list">${upcoming.map((u) => html`<li><a class="item" href="${u.href}" style="color:inherit;text-decoration:none"><div class="main"><div class="t">${u.title}</div><div class="s">${u.sub}</div></div><span class="chip num">${fmtDate(u.date, { month: 'short', day: 'numeric' })}</span></a></li>`)}</ul></section>` : '',
    wealth: () => html`<a class="card" href="#/domain/wealth" style="display:block;text-decoration:none;color:inherit"><div class="kicker">Financial progress</div>
      ${fin.accounts.length ? html`<div class="grid-2" style="margin-top:6px"><div><div class="stat sm num">${money(fin.liquid)}</div><small>Liquid assets</small></div>
        <div><div class="stat sm num">${fin.landProgress.potentialPct == null ? '—' : pct(fin.landProgress.potentialPct)}</div><small>Land benchmark (after reserve)</small></div></div>
        ${progressBar(fin.landProgress.potentialPct)}` : html`<p class="muted" style="margin:6px 0 0">No accounts yet. Add them in Wealth.</p>`}</a>`,
    physique: () => html`<a class="card" href="#/domain/physique" style="display:block;text-decoration:none;color:inherit"><div class="kicker">Physical progress</div>
      ${phys.latest ? html`<div class="row" style="margin-top:6px;align-items:baseline"><div class="stat sm num">${fmtNum(phys.latest.weight)} lb</div><small>${fmtDate(phys.latest.date)}</small></div><small>${phys.change === null ? 'No baseline to compare' : `${phys.change >= 0 ? '+' : ''}${fmtNum(phys.change)} lb since baseline${phys.baselineEstimated ? ' (est.)' : ''}`}</small>`
        : html`<p class="muted" style="margin:6px 0 0">${phys.baseline !== null ? `Baseline ${fmtNum(phys.baseline)} lb. Log a weigh-in to start the trend.` : 'No weight recorded yet.'}</p>`}</a>`,
    learning: () => html`<a class="card" href="#/domain/intelligence" style="display:block;text-decoration:none;color:inherit"><div class="kicker">Learning this week</div><div class="row" style="margin-top:6px;align-items:baseline"><div class="stat sm num">${learn.weekMinutes}</div><small>minutes · ${learn.weekCount} session${learn.weekCount === 1 ? '' : 's'}</small></div></a>`,
    week: () => html`<a class="card" href="#/progress" style="display:block;text-decoration:none;color:inherit"><div class="kicker">This week</div>
      ${week.applicable ? html`<div class="row" style="margin-top:6px;align-items:baseline"><div class="stat sm num">${week.done}/${week.applicable}</div><small>objectives completed (${week.pct}%)</small></div><small class="dim">Cancelled and not-applicable objectives are excluded. Recovery days are never penalized.</small>` : html`<p class="muted" style="margin:6px 0 0">No objectives recorded this week yet.</p>`}</a>`,
    accomplishments: () => wins.length ? html`<section class="card"><div class="kicker">Recent accomplishments</div><ul class="list">${wins.map((w) => html`<li><div class="item"><span style="color:var(--gold)">${icon('star')}</span><div class="main"><div class="t">${w.title}</div><div class="s">${w.sub} · ${fmtDate(w.date)}</div></div></div></li>`)}</ul></section>` : '',
    journal: () => html`<section class="card"><div class="row between"><div class="kicker">Journal</div><a class="chip" href="#/journal">${journal.length} entries</a></div><div class="row" style="margin-top:8px"><button class="btn grow" data-act="journal">${icon('journal')} Write</button><button class="btn grow" data-act="review">Daily review</button></div></section>`,
  };

  const order = (s.dashboardCards || []).filter((c) => c.visible !== false && cards[c.id]);
  setHTML(root, html`
    <div class="hero">
      <div class="date">${fmtDateLong(today)}</div>
      <h1>${profile.name ? `Hello, ${profile.name}` : 'Command Center'}</h1>
      <div class="row wrap">
        ${camp.campaign ? html`<span class="chip gold">${cd.before ? `${camp.campaign.name} starts in ${1 - cd.day} day${1 - cd.day === 1 ? '' : 's'}` : cd.after ? `${camp.campaign.name} ended` : `Day ${cd.day}${cd.total ? ` of ${cd.total}` : ''}`}</span>` : html`<a class="chip" href="#/campaign">No campaign</a>`}
        ${camp.phase ? html`<a class="chip blue" href="#/campaign">${camp.phase.name}</a>` : ''}
        <button class="chip" data-act="mode" style="cursor:pointer;min-height:28px">${MODES[mode].long}${day.mode ? '' : ' (default)'} ▾</button>
      </div>
    </div>
    ${backupDue ? html`<a class="notice warn" href="#/data" style="display:block;margin-top:12px;text-decoration:none">${s.lastBackupAt ? `Last backup ${fmtDate(s.lastBackupAt)}.` : 'No backup exported yet.'} Browser storage can be cleared — <b>export a backup</b>.</a>` : ''}
    <div class="stack" style="margin-top:14px">${order.map((c) => cards[c.id]())}</div>
  `);

  if (root.dataset.bound) return;
  root.dataset.bound = '1';
  on(root, 'change', '[data-obj]', async (e, el) => {
    const d = await getDay(today);
    const o = d.objectives.find((x) => x.id === el.dataset.obj);
    if (o) { o.status = el.checked ? 'completed' : 'not_started'; o.completedAt = el.checked ? new Date().toISOString() : null; await saveDay(d); render(root); }
  });
  on(root, 'click', '[data-act]', async (e, b) => {
    if (b.dataset.act === 'journal') openJournalForm();
    if (b.dataset.act === 'review') { try { sessionStorage.setItem('ascend.openReview', '1'); } catch {} location.hash = '#/today'; }
    if (b.dataset.act === 'mode') { if (await changeMode(today)) render(root); }
  });
}
