// ASCEND — shared state helpers on top of the database.
import * as db from './db.js';
import { DEFAULT_SETTINGS, DOMAINS, genericCampaign } from './seed.js';
import { ymd, currentPhase } from './calc.js';

let settingsCache = null;

function deepMerge(base, over) {
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(over || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && base?.[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) out[k] = deepMerge(base[k], v);
    else out[k] = v;
  }
  return out;
}

export async function getSettings() {
  if (settingsCache) return settingsCache;
  const stored = await db.get('settings', 'app');
  // Merge so newly added settings keys get defaults without overwriting user values.
  settingsCache = deepMerge(DEFAULT_SETTINGS, stored || {});
  return settingsCache;
}
export async function saveSettings(patch) {
  const cur = await getSettings();
  const next = deepMerge(cur, patch);
  await db.put('settings', next);
  settingsCache = next;
  applyTheme(next);
  return next;
}
export function invalidateSettings() { settingsCache = null; }

export function applyTheme(s) {
  const root = document.documentElement;
  root.dataset.theme = s.theme === 'light' ? 'light' : 'dark';
  root.dataset.accent = s.accent || 'gold';
  try { localStorage.setItem('ascend.theme', root.dataset.theme); localStorage.setItem('ascend.accent', root.dataset.accent); } catch { /* storage unavailable */ }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', root.dataset.theme === 'light' ? '#F4F6F9' : '#090D12');
}

export async function getProfile() { return (await db.get('profile', 'me')) || { id: 'me', name: '' }; }

export async function isSeeded() { return !!(await db.get('meta', 'seeded')); }

/** Seed only generic, non-personal structure. Idempotent: never overwrites existing records. */
export async function seedGeneric({ withCampaign = true } = {}) {
  const today = ymd();
  for (const d of DOMAINS) if (!(await db.get('domains', d.id))) await db.put('domains', { ...d, notes: '' });
  if (!(await db.get('settings', 'app'))) await db.put('settings', { ...DEFAULT_SETTINGS });
  if (!(await db.get('profile', 'me'))) await db.put('profile', { id: 'me', name: '', age: null, occupation: '', employer: '' });
  if (withCampaign && !(await db.getAll('campaigns')).length) {
    const { campaign, phases } = genericCampaign(today);
    await db.put('campaigns', campaign);
    await db.bulkPut('phases', phases);
  }
  if (!(await db.get('meta', 'seeded'))) await db.put('meta', { id: 'seeded', at: new Date().toISOString() });
  invalidateSettings();
}

export async function getActiveCampaign() {
  const all = await db.getAll('campaigns');
  const c = all.find((x) => x.status === 'active') || all.sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''))[0] || null;
  if (!c) return { campaign: null, phases: [], phase: null };
  const phases = (await db.byIndex('phases', 'campaignId', c.id)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.startDate || '').localeCompare(b.startDate || ''));
  return { campaign: c, phases, phase: currentPhase(phases, ymd()) };
}

export const dayId = (date) => `day-${date}`;
export async function getDay(date) {
  return (await db.get('dailyRecords', dayId(date))) || { id: dayId(date), date, mode: null, plannedMode: null, modeHistory: [], objectives: [], sleepHours: null, energy: null, availableMinutes: null, checkin: {}, review: {}, notes: '' };
}
export async function saveDay(rec) { return db.put('dailyRecords', rec); }
export async function resolveMode(day) {
  if (day.mode) return day.mode;
  if (day.plannedMode) return day.plannedMode;
  return (await getSettings()).defaultMode || 'yard';
}
