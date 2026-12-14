// ASCEND — deterministic daily objective recommendations. No AI, no network.
// Same inputs always produce the same output. Every suggestion carries a plain-language reason.
import { dayDiff, num } from './calc.js';

export const TEMPLATES = {
  job: [
    { title: 'Drink water steadily through the shift', domain: 'physique', essential: true },
    { title: 'Eat available protein / snacks (verify labels: peanut & citrus)', domain: 'physique', essential: true },
    { title: 'Learn one technical concept during safe, permitted downtime', domain: 'career' },
    { title: 'Record one workplace observation', domain: 'career' },
    { title: 'Send a message to someone important', domain: 'relationships' },
    { title: '30-second reflection before sleep, if time permits', domain: 'mental' },
  ],
  yard: [
    { title: 'Complete the planned workout', domain: 'physique', training: true },
    { title: 'Study CDL material for 20–30 minutes', domain: 'career' },
    { title: 'Review technical notes from recent jobs', domain: 'career' },
    { title: 'Review this week’s spending', domain: 'wealth' },
    { title: 'Have one intentional conversation', domain: 'relationships' },
    { title: 'Complete one meaningful personal task', domain: 'discipline' },
  ],
  off: [
    { title: 'Complete a full workout', domain: 'physique', training: true },
    { title: 'Complete a structured lesson (45–90 min)', domain: 'intelligence' },
    { title: 'Work on a practical project', domain: 'intelligence' },
    { title: 'Review financial progress and update balances', domain: 'wealth' },
    { title: 'Spend meaningful time with someone you care about', domain: 'relationships' },
    { title: 'Prepare for the next job (food, gear, sleep plan)', domain: 'discipline' },
    { title: 'Write a weekly review', domain: 'mental', weekly: true },
  ],
  recovery: [
    { title: 'Sleep as much as you need', domain: 'physique', essential: true },
    { title: 'Eat real meals and drink water', domain: 'physique', essential: true },
    { title: 'Handle only necessary responsibilities', domain: 'discipline', essential: true },
  ],
};

const PRIORITY_RANK = { essential: 4, high: 3, normal: 2, low: 1 };

/**
 * @param {object} p
 * @param {'job'|'yard'|'off'|'recovery'} p.mode
 * @param {string} p.date YYYY-MM-DD
 * @param {number|null} p.sleepHours
 * @param {number|null} p.energy 1–5
 * @param {number|null} p.availableMinutes
 * @param {Array} p.tasks open tasks
 * @param {Array} p.goals active goals
 * @param {object|null} p.phase current campaign phase
 * @param {object} p.limits per-mode maximum objective counts
 * @param {string[]} p.existingTitles objectives already on the day
 */
export function recommend({ mode = 'yard', date, sleepHours = null, energy = null, availableMinutes = null, tasks = [], goals = [], phase = null, limits = {}, existingTitles = [] }) {
  const defaults = { job: 3, yard: 5, off: 7, recovery: 3 };
  let max = num(limits[mode]) ?? defaults[mode] ?? 5;
  const notes = [];
  const sleep = num(sleepHours), en = num(energy), avail = num(availableMinutes);
  const lowRecovery = (sleep !== null && sleep < 5) || (en !== null && en <= 2);
  if (lowRecovery && mode !== 'recovery') { max = Math.max(1, max - 2); notes.push('Low sleep or energy recorded — workload reduced and strenuous training removed.'); }
  if (avail !== null && avail < 30 && mode !== 'recovery') { max = Math.min(max, 2); notes.push('Under 30 minutes available — limited to two objectives.'); }

  const taken = new Set(existingTitles.map((t) => t.toLowerCase().trim()));
  const out = [];
  const push = (s) => { const k = s.title.toLowerCase().trim(); if (taken.has(k) || out.length >= max) return; taken.add(k); out.push(s); };
  const dayIdx = date ? Math.abs(dayDiff('2000-01-01', date)) : 0;

  // 1. Recovery essentials first in recovery mode or when depleted.
  // (Recovery: sleep and food first, then any essential due tasks, then the generic "necessary responsibilities".)
  if (mode === 'recovery') TEMPLATES.recovery.slice(0, 2).forEach((t) => push({ ...t, source: 'mode', reason: 'Recovery day essential' }));
  if (lowRecovery && mode !== 'recovery') push({ title: 'Protect sleep tonight — training is optional', domain: 'physique', source: 'recovery', reason: 'Sleep under 5 h or energy ≤ 2 recorded' });

  // 2. Tasks that are due or overdue.
  const open = tasks.filter((t) => !['completed', 'cancelled', 'na'].includes(t.status));
  const due = open
    .filter((t) => t.dueDate && t.dueDate <= date)
    .filter((t) => mode !== 'recovery' || t.priority === 'essential')
    .sort((a, b) => (PRIORITY_RANK[b.priority] || 2) - (PRIORITY_RANK[a.priority] || 2) || a.dueDate.localeCompare(b.dueDate));
  for (const t of due) push({ title: t.title, domain: t.domain || '', source: 'task', taskId: t.id, reason: t.dueDate < date ? `Task overdue since ${t.dueDate}` : 'Task due today' });
  if (mode === 'recovery' && !due.length) TEMPLATES.recovery.slice(2).forEach((t) => push({ ...t, source: 'mode', reason: 'Recovery day essential' }));

  if (mode !== 'recovery') {
    // 3. Repeatedly deferred tasks: ask for a decision rather than more guilt.
    for (const t of open.filter((t) => (t.deferCount || 0) >= 3).slice(0, 1))
      push({ title: `Decide on “${t.title}”: do it, reschedule, or cancel`, domain: t.domain || 'discipline', source: 'deferred', taskId: t.id, reason: `Deferred ${t.deferCount} times` });

    // 4. Active goals with a target date in the next 30 days (non-job days).
    if (mode !== 'job') {
      const soon = goals
        .filter((g) => g.status === 'active' && g.targetDate && dayDiff(date, g.targetDate) >= 0 && dayDiff(date, g.targetDate) <= 30)
        .sort((a, b) => a.targetDate.localeCompare(b.targetDate));
      for (const g of soon.slice(0, 1)) push({ title: `Move forward on goal: ${g.title}`, domain: g.domain || '', source: 'goal', goalId: g.id, reason: `Target date ${g.targetDate}` });
    }

    // 5. Mode templates — essentials first, then a deterministic rotation for variety.
    const isWeekEnd = date ? new Date(date + 'T12:00:00').getDay() === 0 : false;
    let tpl = TEMPLATES[mode].filter((t) => !(lowRecovery && t.training)).filter((t) => !t.weekly || isWeekEnd);
    const essentials = tpl.filter((t) => t.essential), rest = tpl.filter((t) => !t.essential);
    const rot = rest.length ? dayIdx % rest.length : 0;
    const rotated = rest.slice(rot).concat(rest.slice(0, rot));
    // Training stays near the top on yard/off days when recovered.
    rotated.sort((a, b) => (b.training ? 1 : 0) - (a.training ? 1 : 0));
    [...essentials, ...rotated].forEach((t) => push({ ...t, source: 'mode', reason: `${mode[0].toUpperCase() + mode.slice(1)} day template` }));

    // 6. Phase focus on yard/off days.
    if (phase?.objectives?.length && mode !== 'job') {
      const o = phase.objectives[dayIdx % phase.objectives.length];
      push({ title: `Phase focus: ${o}`, domain: '', source: 'phase', reason: `${phase.name} phase objective` });
    }
  }
  return { suggestions: out, max, notes };
}
