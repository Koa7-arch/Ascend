import { html, setHTML, icon } from '../ui.js';

const LINKS = [
  ['#/goals', 'target', 'Goals', 'Lifetime → weekly goals, milestones, revisions'],
  ['#/campaign', 'flag', 'Campaign', 'Phases, timeline, reviews, archives'],
  ['#/journal', 'journal', 'Journal', 'Private entries, search, Markdown export'],
  ['#/tasks', 'task', 'Tasks', 'One-time tasks, deferrals, statuses'],
  ['#/data', 'database', 'Data & Backup', 'Export, restore, private profile import, CSV'],
  ['#/settings', 'gear', 'Settings', 'Profile, theme, pay, finance, dashboard'],
  ['#/about', 'bulb', 'About & roadmap', 'Version, what’s built, what’s next'],
];

export async function render(root) {
  setHTML(root, html`<h1>More</h1><div class="card"><ul class="list">${LINKS.map(([href, ic, t, s]) => html`<li><a class="item" href="${href}" style="color:inherit;text-decoration:none"><span style="color:var(--accent)">${icon(ic)}</span><div class="main"><div class="t">${t}</div><div class="s">${s}</div></div>${icon('chevron', 'dim')}</a></li>`)}</ul></div>`);
}
