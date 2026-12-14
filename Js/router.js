// ASCEND — hash router with lazily loaded view modules (works on GitHub Pages sub-paths).
const routes = [
  { re: /^\/?$/, mod: 'home', nav: 'home', title: 'Command Center' },
  { re: /^\/home$/, mod: 'home', nav: 'home', title: 'Command Center' },
  { re: /^\/today(?:\/(\d{4}-\d{2}-\d{2}))?$/, mod: 'today', nav: 'today', title: 'Today', keys: ['date'] },
  { re: /^\/domains$/, mod: 'domains', nav: 'domains', title: 'Domains' },
  { re: /^\/domain\/([a-z]+)$/, mod: 'domain', nav: 'domains', title: 'Domain', keys: ['id'] },
  { re: /^\/goals$/, mod: 'goals', nav: 'more', title: 'Goals' },
  { re: /^\/goal\/([\w-]+)$/, mod: 'goal', nav: 'more', title: 'Goal', keys: ['id'] },
  { re: /^\/campaign$/, mod: 'campaign', nav: 'more', title: 'Campaign' },
  { re: /^\/journal$/, mod: 'journal', nav: 'more', title: 'Journal' },
  { re: /^\/journal\/([\w-]+)$/, mod: 'journal-entry', nav: 'more', title: 'Journal', keys: ['id'] },
  { re: /^\/tasks$/, mod: 'tasks', nav: 'more', title: 'Tasks' },
  { re: /^\/progress$/, mod: 'progress', nav: 'progress', title: 'Progress' },
  { re: /^\/more$/, mod: 'more', nav: 'more', title: 'More' },
  { re: /^\/settings$/, mod: 'settings', nav: 'more', title: 'Settings' },
  { re: /^\/data$/, mod: 'data', nav: 'more', title: 'Data & Backup' },
  { re: /^\/about$/, mod: 'about', nav: 'more', title: 'About' },
];

export function match(path) {
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) { const params = {}; (r.keys || []).forEach((k, i) => { params[k] = m[i + 1]; }); return { ...r, params }; }
  }
  return null;
}
export function currentPath() { return decodeURIComponent(location.hash.replace(/^#/, '')) || '/'; }
export function go(path) { if (currentPath() === path) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = path; }
