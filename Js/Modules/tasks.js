import * as db from '../db.js';
import { html, setHTML, on, icon } from '../ui.js';
import { renderLog, openLogForm, TASK_STATUS } from '../logs.js';
import { ymd } from '../calc.js';

export async function render(root) {
  let view = 'open';
  const draw = async () => {
    const filters = {
      open: (t) => !['completed', 'cancelled', 'na'].includes(t.status),
      today: (t) => !['completed', 'cancelled', 'na'].includes(t.status) && t.dueDate && t.dueDate <= ymd(),
      done: (t) => t.status === 'completed',
      closed: (t) => ['cancelled', 'na'].includes(t.status),
      all: () => true,
    };
    setHTML(root, html`<div class="row between"><h1 style="margin:0">Tasks</h1></div>
      <div class="seg" style="margin:12px 0" role="group" aria-label="Filter">${[['open', 'Open'], ['today', 'Due'], ['done', 'Done'], ['closed', 'Cancelled / N/A'], ['all', 'All']].map(([k, l]) => html`<button data-v="${k}" aria-pressed="${view === k}">${l}</button>`)}</div>
      <div class="card" data-list></div>
      <p class="dim" style="font-size:.8rem;margin-top:8px">Statuses: ${TASK_STATUS.map(([, l]) => l).join(', ')}. Cancelled and N/A tasks are excluded from completion rates. Deferring an objective linked to a task increments its defer count; after 3, ASCEND suggests deciding instead of carrying guilt.</p>`);
    await renderLog(root.querySelector('[data-list]'), 'tasks', { filter: filters[view], limit: 50, preset: { status: 'not_started', priority: 'normal' }, emptyText: 'No tasks here.' });
  };
  on(root, 'click', '[data-v]', (e, b) => { view = b.dataset.v; draw(); });
  await draw();
}
