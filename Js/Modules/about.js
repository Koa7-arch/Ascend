import { html, setHTML } from '../ui.js';
import { APP_VERSION } from '../seed.js';
import { SCHEMA_VERSION } from '../db.js';

const BUILT = ['Command Center dashboard (configurable cards)', 'Four adaptive operating modes with history and scheduling', 'Deterministic daily objective suggestions', 'Seven domain pages with editable baselines (revision history) and goals', 'Goal system: 7 goal types, milestones, revisions, achievement acknowledgment', 'Campaigns and phases (editable, archivable)', 'Private journal with search, Markdown and export', 'Tasks, commitments, mental check-ins, daily review', 'Weight & measurements with trend chart', 'Work hours with per-workweek overtime and estimated gross', 'Accounts, transactions (transfers excluded), reconciliation, budget, land tracker', 'Equipment database, troubleshooting journal, competency tracker', 'Learning sessions, knowledge vault, relationship records & actions', 'Full JSON backup/restore (merge or replace), CSV exports, private profile import', 'Offline support, installable PWA'];
const NEXT = [['v0.2', 'Habits, focus timer, discipline analytics'], ['v0.3', 'Workouts, exercise library, nutrition & recovery logs, progress photos'], ['v0.4', 'CDL academy, paycheck tracker, projections calculator'], ['v0.5', 'Personal academy: courses, lessons, spaced repetition, projects'], ['v0.6', 'Communication academy, reflection library'], ['v0.7', 'Weekly/monthly/annual reviews, achievements, advanced analytics'], ['v0.8', 'Accessibility, performance, testing'], ['v1.0', 'Complete system']];

export async function render(root) {
  setHTML(root, html`<h1>About ASCEND</h1>
    <div class="card"><p style="margin:0"><b>Version ${APP_VERSION}</b> · database schema ${SCHEMA_VERSION}</p><p class="muted" style="margin:6px 0 0">Local-first. No accounts, tracking, ads or network calls for your data.</p></div>
    <div class="section-title"><h2>Built in this version</h2></div>
    <div class="card"><ul style="margin:0;padding-left:1.1rem">${BUILT.map((b) => html`<li>${b}</li>`)}</ul></div>
    <div class="section-title"><h2>Roadmap</h2></div>
    <div class="card"><ul class="list">${NEXT.map(([v, t]) => html`<li><div class="item"><span class="chip">${v}</span><div class="main"><div class="s" style="color:var(--text)">${t}</div></div></div></li>`)}</ul></div>
    <p class="dim" style="font-size:.8rem;margin-top:10px">Discipline over motivation. Evidence over ego. Recovery over self-destruction.</p>`);
}
