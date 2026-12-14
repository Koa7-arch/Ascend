import * as db from '../db.js';
import { html, setHTML, on, fmtNum, money, pct, lineChart, hbars, progressBar, fmtDate } from '../ui.js';
import { ymd, addDays, weekStartOf, num, goalProgress, inRange } from '../calc.js';
import { getSettings, getActiveCampaign } from '../state.js';
import { DOMAINS, MODES } from '../seed.js';
import { financeSummary, physiqueSummary, workSummary, objectiveStats } from '../metrics.js';

export async function render(root) {
  let rangeKey = 'month';
  const draw = async () => {
    const s = await getSettings();
    const today = ymd();
    const { campaign } = await getActiveCampaign();
    const ranges = {
      week: [weekStartOf(today, s.weekStart), today], month: [today.slice(0, 8) + '01', today],
      quarter: [addDays(today, -89), today], year: [today.slice(0, 4) + '-01-01', today],
      campaign: campaign ? [campaign.startDate, today < campaign.endDate ? today : campaign.endDate] : [addDays(today, -364), today], all: ['0000-01-01', '9999-12-31'],
    };
    const [from, to] = ranges[rangeKey];
    const [days, goals, sessions, ph, fin, work, comm] = await Promise.all([
      db.range('dailyRecords', 'date', from, to), db.getAll('goals'), db.getAll('learningSessions'), physiqueSummary(), financeSummary(today), workSummary(today), db.getAll('communicationLogs'),
    ]);
    const st = objectiveStats(days);
    const sleepPts = days.filter((d) => num(d.sleepHours) !== null).map((d) => ({ x: d.date, y: num(d.sleepHours) }));
    const learnMin = sessions.filter((x) => inRange(x.date, from, to)).reduce((a, x) => a + (num(x.minutes) ?? 0), 0);
    const weeks = work.weeks.filter((w) => inRange(w.weekStart, addDays(from, -6), to));
    const relActions = comm.filter((c) => inRange(c.date, from, to)).length;
    const weightPts = ph.weights.filter((m) => inRange(m.date, from, to)).map((m) => ({ x: m.date, y: num(m.weight) }));

    setHTML(root, html`
      <h1>Progress</h1>
      <div class="seg" role="group" aria-label="Date range">${[['week', 'Week'], ['month', 'Month'], ['quarter', '90 days'], ['year', 'Year'], ['campaign', 'Campaign'], ['all', 'All']].map(([k, l]) => html`<button data-r="${k}" aria-pressed="${k === rangeKey}">${l}</button>`)}</div>
      <p class="dim" style="font-size:.8rem;margin:6px 0 0">${rangeKey === 'all' ? 'All recorded data' : `${fmtDate(from)} → ${fmtDate(to)}`}. Every number below comes from your records; nothing is estimated to fill gaps.</p>

      <div class="section-title"><h2>Execution</h2></div>
      <div class="card">
        ${st.applicable ? html`<div class="row" style="align-items:baseline"><div class="stat num">${st.done}/${st.applicable}</div><small>objectives completed · ${st.pct}%</small></div>
          <p class="dim" style="font-size:.78rem;margin:4px 0 0">Completed ÷ applicable objectives. ${st.excluded} cancelled/not-applicable excluded. Deferred objectives count as not completed on that day and reappear on the next.</p>` : html`<div class="empty">No objectives recorded in this range.</div>`}
        ${Object.keys(st.modes).length ? html`<h3 style="margin-top:14px">Operating modes</h3>${hbars(Object.entries(st.modes).map(([k, v]) => ({ label: MODES[k]?.label || k, value: v })), { fmt: (v) => `${v} d` })}` : ''}
      </div>

      <div class="section-title"><h2>Sleep</h2></div>
      <div class="card">${lineChart(sleepPts, { unit: ' h', refY: 7, emptyText: 'Record sleep on the Today screen to see a trend.' })}${sleepPts.length >= 2 ? html`<p class="dim" style="font-size:.78rem;margin:4px 0 0">Average ${fmtNum(sleepPts.reduce((a, p) => a + p.y, 0) / sleepPts.length)} h over ${sleepPts.length} recorded nights. Dashed line: 7 h reference.</p>` : ''}</div>

      <div class="section-title"><h2>Physique</h2></div>
      <div class="card">${lineChart(weightPts, { unit: ' lb', refY: ph.baseline, emptyText: 'Fewer than two weigh-ins in this range.' })}</div>

      <div class="section-title"><h2>Career</h2></div>
      <div class="card">${weeks.length ? html`${hbars(weeks.map((w) => ({ label: fmtDate(w.weekStart, { month: 'short', day: 'numeric' }), value: w.hours })), { fmt: (v) => fmtNum(v) + 'h' })}<p class="dim" style="font-size:.78rem;margin:4px 0 0">Paid hours per workweek.</p>` : html`<div class="empty">No work hours in this range.</div>`}</div>

      <div class="section-title"><h2>Wealth</h2></div>
      <div class="card">${fin.accounts.length ? html`<div class="grid-2"><div><div class="stat sm num">${money(fin.liquid)}</div><small>Liquid now</small></div><div><div class="stat sm num">${fin.landProgress.potentialPct === null ? '—' : pct(fin.landProgress.potentialPct)}</div><small>Land benchmark</small></div></div>` : html`<div class="empty">No accounts yet.</div>`}</div>

      <div class="section-title"><h2>Learning & relationships</h2></div>
      <div class="grid-2"><div class="card"><div class="stat sm num">${learnMin}</div><small>Learning minutes</small></div><div class="card"><div class="stat sm num">${relActions}</div><small>Relationship actions</small></div></div>

      <div class="section-title"><h2>Goals by domain</h2></div>
      <div class="stack">${DOMAINS.map((d) => {
        const gs = goals.filter((g) => g.domain === d.id && g.status === 'active');
        const done = goals.filter((g) => g.domain === d.id && g.status === 'completed').length;
        return html`<div class="card"><div class="row between"><b>${d.name}</b><small class="muted">${gs.length} active · ${done} completed</small></div>
          ${gs.length ? gs.map((g) => { const p = goalProgress(g); return html`<a href="#/goal/${g.id}" style="display:block;color:inherit;text-decoration:none;margin-top:8px"><div class="row between" style="font-size:.88rem"><span>${g.title}</span><span class="muted num">${p.pct === null ? p.label : Math.round(p.pct) + '%'}</span></div>${progressBar(p.pct)}</a>`; }) : html`<p class="dim" style="font-size:.85rem;margin:6px 0 0">No active goals.</p>`}</div>`;
      })}</div>
      <p class="dim" style="font-size:.8rem;margin-top:10px">Domains are shown separately on purpose — there is no combined life score.</p>`);
  };
  on(root, 'click', '[data-r]', (e, b) => { rangeKey = b.dataset.r; draw(); });
  await draw();
}
