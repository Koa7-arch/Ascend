// ASCEND — generic record types ("logs") with schema-driven forms and lists.
import * as db from './db.js';
import { html, on, setHTML, formDialog, toast, money, fmtDate, fmtNum, icon } from './ui.js';
import { ymd, paidHours, TX_TYPES } from './calc.js';
import { DOMAIN_OPTIONS } from './seed.js';

const today = () => ymd();
const PRIORITY = [['normal', 'Normal'], ['high', 'High'], ['essential', 'Essential'], ['low', 'Low']];
export const TASK_STATUS = [['not_started', 'Not started'], ['in_progress', 'In progress'], ['completed', 'Completed'], ['deferred', 'Deferred'], ['cancelled', 'Cancelled'], ['na', 'Not applicable']];
const COMPETENCY = [['not_introduced', 'Not introduced'], ['introduced', 'Introduced'], ['studying', 'Studying'], ['fundamentals', 'Understands fundamentals'], ['observed', 'Observed in practice'], ['supervised', 'Performed under supervision'], ['independent', 'Independently performed when authorized'], ['verified', 'Verified competency']];
const ACADEMIES = [['financial', 'Financial Intelligence'], ['zoology', 'Zoology & Natural Sciences'], ['science', 'Scientific Literacy'], ['business', 'Business Intelligence'], ['design', 'Design & Creation'], ['cdl', 'CDL'], ['technical', 'Technical (oilfield)'], ['communication', 'Communication'], ['other', 'Other']];

async function accountOptions(includeBlank = false) {
  const accts = (await db.getAll('financialAccounts')).filter((a) => !a.archived);
  return [...(includeBlank ? [['', '—']] : []), ...accts.map((a) => [a.id, a.name])];
}

export const LOGS = {
  measurements: {
    store: 'measurements', title: 'Body measurement', plural: 'Measurements', icon: 'scale', sort: 'date',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true, default: today },
      { name: 'weight', label: 'Body weight (lb)', type: 'number', min: 50, max: 600 },
      { name: 'estimated', label: 'Estimated (not measured)', type: 'checkbox' },
      { name: 'chest', label: 'Chest (in)', type: 'number', min: 0 }, { name: 'shoulders', label: 'Shoulders (in)', type: 'number', min: 0 },
      { name: 'waist', label: 'Waist (in)', type: 'number', min: 0 }, { name: 'upperArm', label: 'Upper arm (in)', type: 'number', min: 0 },
      { name: 'forearm', label: 'Forearm (in)', type: 'number', min: 0 }, { name: 'thigh', label: 'Thigh (in)', type: 'number', min: 0 },
      { name: 'calf', label: 'Calf (in)', type: 'number', min: 0 }, { name: 'bodyFat', label: 'Body fat estimate (%)', type: 'number', min: 2, max: 60 },
      { name: 'conditions', label: 'Conditions', type: 'text', placeholder: 'e.g. morning, before food' },
      { name: 'notes', label: 'Notes', type: 'textarea', rows: 3 },
    ],
    summary: (r) => ({ t: r.weight != null ? `${fmtNum(r.weight)} lb${r.estimated ? ' (est.)' : ''}` : 'Measurements', s: [fmtDate(r.date), ['chest', 'waist', 'upperArm'].filter((k) => r[k] != null).map((k) => `${k} ${r[k]}″`).join(' · ')].filter(Boolean).join(' · ') }),
  },
  workLogs: {
    store: 'workLogs', title: 'Work hours', plural: 'Work log', icon: 'clock', sort: 'date',
    fields: [
      { name: 'date', label: 'Work date', type: 'date', required: true, default: today },
      { name: 'workType', label: 'Work type', type: 'select', options: [['job', 'Job'], ['yard', 'Yard'], ['travel', 'Travel'], ['training', 'Training'], ['other', 'Other']] },
      { name: 'start', label: 'Start time', type: 'time' }, { name: 'end', label: 'End time', type: 'time', hint: 'An end time earlier than the start is treated as past midnight.' },
      { name: 'breakMinutes', label: 'Unpaid breaks (minutes)', type: 'number', min: 0, max: 1440 },
      { name: 'paidHours', label: 'Paid hours (override)', type: 'number', min: 0, max: 24, hint: 'Leave blank to calculate from start/end minus breaks.' },
      { name: 'travelHours', label: 'Travel hours (info only)', type: 'number', min: 0, max: 24 },
      { name: 'location', label: 'Job location (optional)', type: 'text' },
      { name: 'notes', label: 'Notes', type: 'textarea', rows: 3 },
    ],
    validate: (v) => (v.paidHours == null && !(v.start && v.end) ? 'Enter start and end times, or paid hours.' : ''),
    summary: (r) => { const h = paidHours(r); return { t: h == null ? 'Hours not recorded' : `${fmtNum(h, 2)} h · ${r.workType || 'work'}`, s: [fmtDate(r.date), r.start && r.end ? `${r.start}–${r.end}` : '', r.location].filter(Boolean).join(' · ') }; },
  },
  financialAccounts: {
    store: 'financialAccounts', title: 'Account', plural: 'Accounts', icon: 'coins', sort: 'name',
    fields: [
      { name: 'name', label: 'Account name', type: 'text', required: true },
      { name: 'kind', label: 'Type', type: 'select', options: [['checking', 'Checking'], ['savings', 'Savings'], ['cash', 'Cash'], ['asset', 'Other asset'], ['liability', 'Liability (debt)']] },
      { name: 'liquid', label: 'Counts as liquid', type: 'checkbox', hint: 'Checking, savings and cash are normally liquid.' },
      { name: 'openingBalance', label: 'Opening balance ($)', type: 'number', required: true, hint: 'For a debt, enter the amount owed as a positive number.' },
      { name: 'openingDate', label: 'Balance as of', type: 'date', required: true, default: today },
      { name: 'archived', label: 'Archived', type: 'checkbox' },
      { name: 'notes', label: 'Notes', type: 'textarea', rows: 2 },
    ],
    summary: (r) => ({ t: r.name, s: `${r.kind || 'account'}${r.liquid ? ' · liquid' : ''} · opening ${money(r.openingBalance)} on ${fmtDate(r.openingDate)}` }),
  },
  transactions: {
    store: 'transactions', title: 'Transaction', plural: 'Transactions', icon: 'dollar', sort: 'date',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true, default: today },
      { name: 'type', label: 'Type', type: 'select', options: Object.entries(TX_TYPES), default: 'expense', hint: 'Transfers and balance adjustments never count as income or spending.' },
      { name: 'amount', label: 'Amount ($)', type: 'number', required: true, hint: 'Positive number. For a balance adjustment, use negative to decrease.' },
      { name: 'account', label: 'Account', type: 'select', required: true, optionsFrom: () => accountOptions(true) },
      { name: 'toAccount', label: 'To account', type: 'select', optionsFrom: () => accountOptions(true), showIf: (v) => v.type === 'transfer' },
      { name: 'category', label: 'Category', type: 'text', placeholder: 'e.g. Fuel, Food, Rent & phone, Paycheck', showIf: (v) => !['transfer', 'adjustment'].includes(v.type) },
      { name: 'description', label: 'Description', type: 'text' },
      { name: 'notes', label: 'Notes', type: 'textarea', rows: 2 },
    ],
    validate: (v) => {
      if (v.type !== 'adjustment' && v.amount != null && v.amount <= 0) return 'Amount must be positive.';
      if (v.type === 'transfer' && (!v.toAccount || v.toAccount === v.account)) return 'Choose a different destination account.';
      return '';
    },
    summary: (r) => ({ t: `${r.type === 'expense' ? '−' : r.type === 'transfer' ? '⇄ ' : r.type === 'adjustment' ? '± ' : '+'}${money(Math.abs(r.amount))} ${r.description || r.category || TX_TYPES[r.type] || ''}`, s: `${fmtDate(r.date)} · ${TX_TYPES[r.type] || r.type}${r.category ? ' · ' + r.category : ''}` }),
  },
  learningSessions: {
    store: 'learningSessions', title: 'Learning session', plural: 'Learning sessions', icon: 'book', sort: 'date',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true, default: today },
      { name: 'minutes', label: 'Minutes', type: 'number', min: 1, max: 1440, required: true },
      { name: 'subject', label: 'Area', type: 'select', options: ACADEMIES },
      { name: 'topic', label: 'Topic', type: 'text', required: true },
      { name: 'notes', label: 'What I learned', type: 'textarea', rows: 4 },
    ],
    summary: (r) => ({ t: r.topic, s: `${fmtDate(r.date)} · ${r.minutes} min · ${(ACADEMIES.find(([k]) => k === r.subject) || [, 'Other'])[1]}` }),
  },
  technicalNotes: {
    store: 'technicalNotes', title: 'Troubleshooting entry', plural: 'Troubleshooting journal', icon: 'wrench', sort: 'date',
    intro: 'Record observations only. Never perform unauthorized repairs, unsafe tests, or bypass workplace procedures.',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true, default: today },
      { name: 'equipment', label: 'Equipment', type: 'text', required: true },
      { name: 'symptoms', label: 'Symptoms', type: 'textarea', rows: 3 },
      { name: 'conditions', label: 'Operating conditions', type: 'textarea', rows: 2 },
      { name: 'readings', label: 'Relevant readings', type: 'textarea', rows: 2 },
      { name: 'causes', label: 'Potential causes (unconfirmed)', type: 'textarea', rows: 2 },
      { name: 'observations', label: 'Diagnostic observations', type: 'textarea', rows: 2 },
      { name: 'actions', label: 'Actions performed by authorized personnel', type: 'textarea', rows: 2 },
      { name: 'confirmedCause', label: 'Confirmed cause', type: 'text', placeholder: 'Leave blank until confirmed' },
      { name: 'resolution', label: 'Resolution', type: 'textarea', rows: 2 },
      { name: 'lessons', label: 'Lessons learned', type: 'textarea', rows: 2 },
      { name: 'sources', label: 'Source references', type: 'textarea', rows: 2 },
    ],
    summary: (r) => ({ t: r.equipment, s: `${fmtDate(r.date)} · ${r.confirmedCause ? 'Cause confirmed' : 'Unconfirmed'}` }),
  },
  equipment: {
    store: 'equipment', title: 'Equipment record', plural: 'Equipment database', icon: 'wrench', sort: 'name',
    fields: [
      { name: 'name', label: 'Equipment name', type: 'text', required: true },
      { name: 'manufacturer', label: 'Manufacturer', type: 'text' }, { name: 'model', label: 'Model', type: 'text' },
      { name: 'category', label: 'Category', type: 'text' },
      { name: 'function', label: 'What does it do?', type: 'textarea', rows: 2 },
      { name: 'principles', label: 'How does it work?', type: 'textarea', rows: 3 },
      { name: 'components', label: 'Major components', type: 'textarea', rows: 2 },
      { name: 'specs', label: 'Specifications', type: 'textarea', rows: 2 },
      { name: 'manuals', label: 'Reference manuals / procedures', type: 'textarea', rows: 2 },
      { name: 'maintenance', label: 'Maintenance requirements', type: 'textarea', rows: 2 },
      { name: 'failureModes', label: 'Known failure modes', type: 'textarea', rows: 2 },
      { name: 'observations', label: 'Recorded observations (not diagnoses)', type: 'textarea', rows: 3 },
      { name: 'sources', label: 'Verified sources', type: 'textarea', rows: 2 },
      { name: 'notes', label: 'Personal notes', type: 'textarea', rows: 2 },
    ],
    summary: (r) => ({ t: r.name, s: [r.manufacturer, r.model, r.category].filter(Boolean).join(' · ') }),
  },
  competencies: {
    store: 'competencies', title: 'Competency', plural: 'Competency tracker', icon: 'check', sort: 'skill',
    fields: [
      { name: 'skill', label: 'Skill', type: 'text', required: true },
      { name: 'area', label: 'Area', type: 'text', placeholder: 'e.g. Nitrogen, Coil tubing, CDL' },
      { name: 'status', label: 'Status (evidence-based)', type: 'select', options: COMPETENCY, hint: 'Reading a lesson is not operational qualification.' },
      { name: 'evidence', label: 'Evidence', type: 'textarea', rows: 2 },
      { name: 'notes', label: 'Notes', type: 'textarea', rows: 2 },
    ],
    summary: (r) => ({ t: r.skill, s: `${(COMPETENCY.find(([k]) => k === r.status) || [, 'Not introduced'])[1]}${r.area ? ' · ' + r.area : ''}` }),
  },
  commitments: {
    store: 'commitments', title: 'Commitment', plural: 'Commitments', icon: 'flag', sort: 'targetDate',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true },
      { name: 'description', label: 'Description', type: 'textarea', rows: 2 },
      { name: 'domain', label: 'Domain', type: 'select', options: DOMAIN_OPTIONS },
      { name: 'reason', label: 'Why it matters', type: 'textarea', rows: 2 },
      { name: 'startDate', label: 'Start date', type: 'date', default: today }, { name: 'targetDate', label: 'Target date', type: 'date' },
      { name: 'priority', label: 'Priority', type: 'select', options: PRIORITY },
      { name: 'status', label: 'Status', type: 'select', options: [['active', 'Active'], ['completed', 'Completed'], ['paused', 'Paused'], ['released', 'Intentionally released']] },
      { name: 'criteria', label: 'Completion criteria', type: 'textarea', rows: 2 },
      { name: 'evidence', label: 'Completion evidence / progress notes', type: 'textarea', rows: 2 },
    ],
    summary: (r) => ({ t: r.title, s: [r.status || 'active', r.targetDate ? 'by ' + fmtDate(r.targetDate) : ''].filter(Boolean).join(' · ') }),
  },
  tasks: {
    store: 'tasks', title: 'Task', plural: 'Tasks', icon: 'task', sort: 'dueDate',
    fields: [
      { name: 'title', label: 'Task', type: 'text', required: true },
      { name: 'domain', label: 'Domain', type: 'select', options: DOMAIN_OPTIONS },
      { name: 'dueDate', label: 'Due date', type: 'date' },
      { name: 'priority', label: 'Priority', type: 'select', options: PRIORITY, hint: 'Only “Essential” tasks are suggested on recovery days.' },
      { name: 'status', label: 'Status', type: 'select', options: TASK_STATUS },
      { name: 'estimatedMinutes', label: 'Estimated minutes', type: 'number', min: 0 },
      { name: 'notes', label: 'Notes', type: 'textarea', rows: 3 },
    ],
    summary: (r) => ({ t: r.title, s: [(TASK_STATUS.find(([k]) => k === r.status) || [, 'Not started'])[1], r.dueDate ? 'due ' + fmtDate(r.dueDate) : '', r.priority && r.priority !== 'normal' ? r.priority : '', r.deferCount ? `deferred ×${r.deferCount}` : ''].filter(Boolean).join(' · ') }),
  },
  relationshipRecords: {
    store: 'relationshipRecords', title: 'Person', plural: 'Important people', icon: 'people', sort: 'name',
    intro: 'Optional and private. Store only what helps you show up well — nothing sensitive is required.',
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'category', label: 'Relationship', type: 'select', options: [['partner', 'Partner'], ['family', 'Family'], ['friend', 'Friend'], ['work', 'Work'], ['other', 'Other']] },
      { name: 'birthday', label: 'Birthday', type: 'date' }, { name: 'anniversary', label: 'Anniversary', type: 'date' },
      { name: 'importantDates', label: 'Other important dates', type: 'textarea', rows: 2 },
      { name: 'interests', label: 'Shared interests', type: 'textarea', rows: 2 },
      { name: 'giftIdeas', label: 'Gift ideas', type: 'textarea', rows: 2 },
      { name: 'plans', label: 'Upcoming plans / commitments', type: 'textarea', rows: 2 },
      { name: 'notes', label: 'Conversation reminders / memories', type: 'textarea', rows: 3 },
    ],
    summary: (r) => ({ t: r.name, s: [r.category, r.birthday ? 'birthday ' + fmtDate(r.birthday, { month: 'short', day: 'numeric' }) : ''].filter(Boolean).join(' · ') }),
  },
  communicationLogs: {
    store: 'communicationLogs', title: 'Relationship action', plural: 'Relationship actions', icon: 'heart', sort: 'date',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true, default: today },
      { name: 'person', label: 'Who', type: 'text' },
      { name: 'action', label: 'What I did', type: 'text', required: true, placeholder: 'e.g. Called, expressed appreciation, followed through' },
      { name: 'notes', label: 'Notes', type: 'textarea', rows: 3 },
    ],
    summary: (r) => ({ t: r.action, s: [fmtDate(r.date), r.person].filter(Boolean).join(' · ') }),
  },
  knowledgeNotes: {
    store: 'knowledgeNotes', title: 'Knowledge note', plural: 'Knowledge vault', icon: 'bulb', sort: 'modifiedAt',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true },
      { name: 'kind', label: 'Kind', type: 'select', options: [['note', 'Note'], ['definition', 'Definition'], ['concept', 'Concept'], ['book', 'Book notes'], ['reference', 'Technical reference'], ['question', 'Question'], ['idea', 'Idea'], ['research', 'Research']] },
      { name: 'subject', label: 'Area', type: 'select', options: ACADEMIES },
      { name: 'body', label: 'Content (Markdown)', type: 'textarea', rows: 8 },
      { name: 'source', label: 'Source (only if real and checked)', type: 'text' },
      { name: 'tags', label: 'Tags', type: 'tags' },
    ],
    summary: (r) => ({ t: r.title, s: [r.kind, (r.tags || []).map((t) => '#' + t).join(' ')].filter(Boolean).join(' · ') }),
  },
};

export async function openLogForm(key, record = null, preset = {}) {
  const L = LOGS[key];
  const fields = await Promise.all(L.fields.map(async (f) => (f.optionsFrom ? { ...f, options: await f.optionsFrom() } : f)));
  const defaults = {};
  for (const f of L.fields) if (f.default !== undefined) defaults[f.name] = typeof f.default === 'function' ? f.default() : f.default;
  if (key === 'financialAccounts' && !record) defaults.liquid = true;
  const values = record ? { ...record } : { ...defaults, ...preset };
  if (key === 'transactions' && !values.account && fields.find((f) => f.name === 'account').options.length <= 1) {
    toast('Add a financial account first (Wealth → Accounts).'); return null;
  }
  const withValidate = L.validate ? fields.map((f, i) => (i === 0 ? { ...f, validate: (_v, all) => L.validate(all) } : f)) : fields;
  const res = await formDialog({ title: record ? `Edit ${L.title.toLowerCase()}` : `New ${L.title.toLowerCase()}`, fields: withValidate, values, allowDelete: !!record, intro: L.intro });
  if (res === null) return null;
  if (res === 'delete') { await db.del(L.store, record.id); toast('Deleted'); return 'deleted'; }
  const saved = await db.put(L.store, { ...(record || {}), ...preset, ...res });
  toast('Saved');
  return saved;
}

function sortRecords(recs, key) {
  if (['date', 'targetDate', 'dueDate', 'modifiedAt'].includes(key)) return recs.sort((a, b) => String(b[key] || '').localeCompare(String(a[key] || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return recs.sort((a, b) => String(a[key] || '').localeCompare(String(b[key] || '')));
}

/** Renders a list of a log type into container. Re-renders itself when its store changes. */
export async function renderLog(container, key, { filter = null, limit = 8, preset = {}, emptyText, extra = null } = {}) {
  const L = LOGS[key];
  let showAll = false;
  const draw = async () => {
    if (!container.isConnected) return;
    let recs = await db.getAll(L.store);
    if (filter) recs = recs.filter(filter);
    recs = sortRecords(recs, L.sort);
    const shown = showAll ? recs : recs.slice(0, limit);
    const extraHtml = extra ? await extra(recs) : '';
    if (!container.isConnected) return;
    setHTML(container, html`
      <div class="row between" style="margin-bottom:6px"><span class="muted" style="font-size:.85rem">${recs.length} record${recs.length === 1 ? '' : 's'}</span>
        <button class="btn sm" data-add>${icon('plus')} Add</button></div>
      ${extraHtml}
      ${recs.length ? html`<ul class="list">${shown.map((r) => { const s = L.summary(r); return html`<li><div class="item tap" data-id="${r.id}" role="button" tabindex="0"><div class="main"><div class="t">${s.t}</div><div class="s">${s.s}</div></div>${icon('chevron', 'dim')}</div></li>`; })}</ul>
        ${recs.length > shown.length ? html`<button class="btn ghost block sm" data-more>Show all ${recs.length}</button>` : ''}`
        : html`<div class="empty">${emptyText || `No ${L.plural.toLowerCase()} recorded yet.`}</div>`}`);
  };
  if (!container.dataset.bound) {
    container.dataset.bound = '1';
    on(container, 'click', '[data-add]', () => openLogForm(key, null, preset));
    on(container, 'click', '[data-more]', () => { showAll = true; draw(); });
    on(container, 'click', '[data-id]', async (e, el) => { const r = await db.get(L.store, el.dataset.id); if (r) openLogForm(key, r); });
    on(container, 'keydown', '[data-id]', (e, el) => { if (e.key === 'Enter') el.click(); });
    const handler = (e) => { if (!container.isConnected) { removeEventListener('ascend:data', handler); return; } if (e.detail.store === L.store || (['transactions', 'financialAccounts'].includes(key) && ['transactions', 'financialAccounts'].includes(e.detail.store))) draw(); };
    addEventListener('ascend:data', handler);
  }
  await draw();
}
