import * as db from '../db.js';
import { html, setHTML, icon } from '../ui.js';
import { DOMAINS } from '../seed.js';

export async function render(root) {
  const [goals, baselines] = await Promise.all([db.getAll('goals'), db.getAll('baselines')]);
  setHTML(root, html`
    <p class="muted">Seven connected areas. Each keeps its own baseline, goals and records — they are never averaged into one “life score”.</p>
    <div class="stack">${DOMAINS.map((d) => {
      const g = goals.filter((x) => x.domain === d.id && x.status === 'active').length;
      const b = baselines.filter((x) => x.domain === d.id).length;
      return html`<a class="card domain-card" href="#/domain/${d.id}" style="display:flex;gap:12px;align-items:center;text-decoration:none;color:inherit">
        ${icon(d.icon, 'di')}
        <div class="grow"><div class="code">${d.codename}</div><div class="name">${d.name}</div><div class="muted" style="font-size:.85rem">${d.summary}</div>
          <div class="row" style="margin-top:6px"><span class="chip">${g} active goal${g === 1 ? '' : 's'}</span><span class="chip">${b} baseline${b === 1 ? '' : 's'}</span></div></div>
        ${icon('chevron', 'dim')}</a>`;
    })}</div>`);
}
