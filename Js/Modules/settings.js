import * as db from '../db.js';
import { html, setHTML, on, icon, formDialog, toast, money } from '../ui.js';
import { getSettings, saveSettings, getProfile } from '../state.js';
import { MODE_OPTIONS, DASHBOARD_CARDS } from '../seed.js';

const DAYS = [['0', 'Sunday'], ['1', 'Monday'], ['2', 'Tuesday'], ['3', 'Wednesday'], ['4', 'Thursday'], ['5', 'Friday'], ['6', 'Saturday']];
const CARD_LABEL = Object.fromEntries(DASHBOARD_CARDS);

export async function render(root) {
  const draw = async () => {
    const [s, p] = await Promise.all([getSettings(), getProfile()]);
    const row = (act, title, sub) => html`<li><button class="item" data-act="${act}" style="width:100%;background:none;border:0;color:inherit;font:inherit;text-align:left;cursor:pointer"><div class="main"><div class="t">${title}</div><div class="s">${sub}</div></div>${icon('chevron', 'dim')}</button></li>`;
    setHTML(root, html`<h1>Settings</h1>
      <div class="card"><ul class="list">
        ${row('profile', 'Profile', [p.name || 'No name', p.age ? `age ${p.age}` : '', p.occupation].filter(Boolean).join(' · '))}
        ${row('appearance', 'Appearance', `${s.theme === 'light' ? 'Light' : 'Dark'} theme · ${s.accent} accent`)}
        ${row('modes', 'Operating modes & workload', `Default: ${MODE_OPTIONS.find(([k]) => k === s.defaultMode)?.[1]} · limits ${['job', 'yard', 'off', 'recovery'].map((k) => s.objectiveLimits[k]).join('/')}`)}
        ${row('calendar', 'Week & workweek', `Week starts ${DAYS[s.weekStart][1]} · workweek starts ${DAYS[s.workweekStart][1]}`)}
        ${row('pay', 'Pay rates', s.pay.regularRate == null ? 'Not set' : `${money(s.pay.regularRate)}/h · OT ${money(s.pay.overtimeRate)}/h over ${s.pay.overtimeThreshold} h`)}
        ${row('finance', 'Finance', `Budget ${money(s.finance.monthlyBudget)} · reserve ${money(s.finance.minimumReserve)} · land allocation ${money(s.finance.landAllocated)}`)}
        ${row('nutrition', 'Nutrition & allergies', `${s.nutrition.calories || '—'} kcal · ${s.nutrition.protein || '—'} g protein · allergies: ${(s.nutrition.allergies || []).join(', ') || 'none recorded'}`)}
        ${row('backup', 'Backup reminders', `Every ${s.backupReminderDays} days`)}
      </ul></div>

      <div class="section-title"><h2>Dashboard cards</h2></div>
      <div class="card"><ul class="list">${s.dashboardCards.map((c, i) => html`<li><div class="item">
        <input type="checkbox" class="check" data-vis="${c.id}" ${c.visible !== false ? html`checked` : ''} aria-label="Show ${CARD_LABEL[c.id]}">
        <div class="main"><div class="t">${CARD_LABEL[c.id] || c.id}</div></div>
        <button class="icon-btn" data-up="${i}" aria-label="Move ${CARD_LABEL[c.id]} up" ${i === 0 ? html`disabled` : ''} style="transform:rotate(90deg)">${icon('back')}</button>
        <button class="icon-btn" data-down="${i}" aria-label="Move ${CARD_LABEL[c.id]} down" ${i === s.dashboardCards.length - 1 ? html`disabled` : ''} style="transform:rotate(-90deg)">${icon('back')}</button></div></li>`)}</ul></div>

      <div class="section-title"><h2>Not yet available</h2></div>
      <div class="notice">Gamification (off by default, optional), notifications, and an optional PIN interface lock are planned. A PIN screen would only hide the interface — it would not encrypt data — and ASCEND will say so plainly when it ships.</div>
      <a class="btn block" href="#/data" style="margin-top:14px">${icon('database')} Data & Backup</a>`);
  };

  const forms = {
    async profile() {
      const p = await getProfile();
      const v = await formDialog({ title: 'Profile', fields: [{ name: 'name', label: 'Name', type: 'text' }, { name: 'age', label: 'Age', type: 'number', min: 0, max: 130 }, { name: 'occupation', label: 'Occupation', type: 'text' }, { name: 'employer', label: 'Employer', type: 'text' }, { name: 'heightIn', label: 'Height (inches)', type: 'number', min: 0 }], values: p });
      if (v && v !== 'delete') await db.put('profile', { ...p, ...v, id: 'me' });
    },
    async appearance() {
      const s = await getSettings();
      const v = await formDialog({ title: 'Appearance', fields: [{ name: 'theme', label: 'Theme', type: 'select', options: [['dark', 'Dark'], ['light', 'Light']] }, { name: 'accent', label: 'Accent colour', type: 'select', options: [['gold', 'Gold'], ['blue', 'Blue']] }], values: s });
      if (v && v !== 'delete') await saveSettings(v);
    },
    async modes() {
      const s = await getSettings();
      const L = s.objectiveLimits;
      const v = await formDialog({ title: 'Operating modes', fields: [
        { name: 'defaultMode', label: 'Default mode when none is set', type: 'select', options: MODE_OPTIONS },
        { name: 'job', label: 'Max objectives · Job day', type: 'number', min: 1, max: 10, step: 1 }, { name: 'yard', label: 'Max objectives · Yard day', type: 'number', min: 1, max: 12, step: 1 },
        { name: 'off', label: 'Max objectives · Off day', type: 'number', min: 1, max: 15, step: 1 }, { name: 'recovery', label: 'Max objectives · Recovery day', type: 'number', min: 1, max: 5, step: 1 }],
        values: { defaultMode: s.defaultMode, ...L } });
      if (v && v !== 'delete') await saveSettings({ defaultMode: v.defaultMode, objectiveLimits: { job: v.job ?? L.job, yard: v.yard ?? L.yard, off: v.off ?? L.off, recovery: v.recovery ?? L.recovery } });
    },
    async calendar() {
      const s = await getSettings();
      const v = await formDialog({ title: 'Week settings', fields: [{ name: 'weekStart', label: 'Week starts on', type: 'select', options: DAYS }, { name: 'workweekStart', label: 'Payroll workweek starts on', type: 'select', options: DAYS, hint: 'Overtime is calculated per workweek. Confirm this with payroll.' }], values: { weekStart: String(s.weekStart), workweekStart: String(s.workweekStart) } });
      if (v && v !== 'delete') await saveSettings({ weekStart: Number(v.weekStart), workweekStart: Number(v.workweekStart) });
    },
    async pay() {
      const s = await getSettings();
      const v = await formDialog({ title: 'Pay rates', intro: 'Used only for estimated gross earnings. Estimates never replace your actual paychecks.', fields: [{ name: 'regularRate', label: 'Regular rate ($/h)', type: 'number', min: 0 }, { name: 'overtimeRate', label: 'Overtime rate ($/h)', type: 'number', min: 0 }, { name: 'overtimeThreshold', label: 'Overtime after (hours per workweek)', type: 'number', min: 0, max: 168, required: true }], values: s.pay });
      if (v && v !== 'delete') await saveSettings({ pay: v });
    },
    async finance() {
      const s = await getSettings();
      const v = await formDialog({ title: 'Finance', fields: [{ name: 'monthlyBudget', label: 'Monthly spending budget ($)', type: 'number', min: 0 }, { name: 'minimumReserve', label: 'Protected minimum reserve ($)', type: 'number', min: 0, hint: 'Excluded from potential land capital.' }, { name: 'landAllocated', label: 'Money genuinely dedicated to land ($)', type: 'number', min: 0, hint: 'Optional. Kept separate from total liquid assets.' }], values: s.finance });
      if (v && v !== 'delete') await saveSettings({ finance: v });
    },
    async nutrition() {
      const s = await getSettings();
      const v = await formDialog({ title: 'Nutrition', intro: 'Reference estimates only — adjust them to your real weight trend. ASCEND does not give medical advice.', fields: [{ name: 'calories', label: 'Calories (text, e.g. 3000–3500)', type: 'text' }, { name: 'protein', label: 'Protein (text, e.g. 130–160 g)', type: 'text' }, { name: 'allergies', label: 'Allergies', type: 'tags' }], values: s.nutrition });
      if (v && v !== 'delete') await saveSettings({ nutrition: v });
    },
    async backup() {
      const s = await getSettings();
      const v = await formDialog({ title: 'Backup reminders', fields: [{ name: 'backupReminderDays', label: 'Remind me after this many days', type: 'number', min: 1, max: 90, step: 1, required: true }], values: s });
      if (v && v !== 'delete') await saveSettings(v);
    },
  };
  on(root, 'click', '[data-act]', async (e, b) => { await forms[b.dataset.act](); draw(); });
  on(root, 'change', '[data-vis]', async (e, el) => { const s = await getSettings(); await saveSettings({ dashboardCards: s.dashboardCards.map((c) => (c.id === el.dataset.vis ? { ...c, visible: el.checked } : c)) }); });
  const move = async (i, d) => { const s = await getSettings(); const arr = [...s.dashboardCards]; const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; await saveSettings({ dashboardCards: arr }); draw(); };
  on(root, 'click', '[data-up]', (e, b) => move(Number(b.dataset.up), -1));
  on(root, 'click', '[data-down]', (e, b) => move(Number(b.dataset.down), 1));
  await draw();
}
