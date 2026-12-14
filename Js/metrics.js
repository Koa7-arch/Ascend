// ASCEND — derived metrics from real records. Unknown stays unknown.
import * as db from './db.js';
import { getSettings } from './state.js';
import { accountBalances, cashflow, monthBounds, landProgress, ymd, monthOf, workBreakdown, aggregateDays, payPeriodKey, weekStartOf, addDays, completion, num, round2 } from './calc.js';

export async function financeSummary(today = ymd()) {
  const [accounts, txs, settings, fgoals] = await Promise.all([db.getAll('financialAccounts'), db.getAll('transactions'), getSettings(), db.getAll('financialGoals')]);
  const active = accounts.filter((a) => !a.archived);
  const { balances, excluded } = accountBalances(accounts, txs);
  let liquid = null, assets = 0, liabilities = 0;
  for (const a of active) {
    const b = balances[a.id];
    if (a.kind === 'liability') liabilities += b; else assets += b;
    if (a.liquid && a.kind !== 'liability') liquid = round2((liquid ?? 0) + b);
  }
  const [from, to] = monthBounds(monthOf(today));
  const month = cashflow(txs, from, to);
  const land = fgoals.find((g) => g.kind === 'land') || null;
  const landTarget = land ? sumComponents(land) : null;
  const reserve = num(settings.finance?.minimumReserve);
  const lp = landProgress({ liquid, reserve, target: landTarget, allocated: settings.finance?.landAllocated });
  return {
    accounts: active, balances, excluded, liquid, assets: round2(assets), liabilities: round2(liabilities),
    netWorth: active.length ? round2(assets - liabilities) : null, month, budget: num(settings.finance?.monthlyBudget),
    reserve, land, landTarget, landProgress: lp, txCount: txs.length,
    milestones: fgoals.find((g) => g.kind === 'liquidMilestones')?.milestones || [],
  };
}
/** Target = sum of known cost components. Unknown components are listed, not guessed. */
export function sumComponents(land) {
  const comps = land.components || [];
  const known = comps.filter((c) => num(c.amount) !== null);
  if (!known.length) return num(land.targetAmount);
  return round2(known.reduce((a, c) => a + num(c.amount), 0));
}

export async function workSummary(today = ymd()) {
  const [logs, s] = await Promise.all([db.getAll('workLogs'), getSettings()]);
  const br = workBreakdown(logs, { workweekStart: s.workweekStart, threshold: s.pay?.overtimeThreshold, regularRate: s.pay?.regularRate, overtimeRate: s.pay?.overtimeRate });
  const periods = aggregateDays(br.days, payPeriodKey).sort((a, b) => b.key.localeCompare(a.key));
  const months = aggregateDays(br.days, (d) => d.slice(0, 7)).sort((a, b) => b.key.localeCompare(a.key));
  const ytd = aggregateDays(br.days.filter((d) => d.date.slice(0, 4) === today.slice(0, 4)), () => 'ytd')[0] || null;
  const thisWeek = br.weeks.find((w) => w.weekStart === weekStartOf(today, s.workweekStart)) || null;
  return { ...br, periods, months, ytd, thisWeek, settings: s, missingRates: s.pay?.regularRate == null || s.pay?.overtimeRate == null };
}

export async function physiqueSummary() {
  const [ms, baselines] = await Promise.all([db.getAll('measurements'), db.byIndex('baselines', 'domain', 'physique')]);
  const weights = ms.filter((m) => num(m.weight) !== null).sort((a, b) => a.date.localeCompare(b.date));
  const latest = weights[weights.length - 1] || null;
  const baseW = baselines.find((b) => b.key === 'weight');
  const baseVal = baseW ? num(baseW.value) : weights[0] ? num(weights[0].weight) : null;
  return { weights, latest, baseline: baseVal, baselineEstimated: baseW?.estimated, change: latest && baseVal !== null ? round2(num(latest.weight) - baseVal) : null };
}

export async function learningSummary(today = ymd(), weekStart = 1) {
  const sessions = await db.getAll('learningSessions');
  const ws = weekStartOf(today, weekStart);
  const week = sessions.filter((s) => s.date >= ws && s.date <= addDays(ws, 6));
  return { total: sessions.length, weekMinutes: week.reduce((a, s) => a + (num(s.minutes) ?? 0), 0), weekCount: week.length, sessions };
}

export async function daysInRange(from, to) {
  return db.range('dailyRecords', 'date', from, to);
}
export function objectiveStats(days) {
  const all = days.flatMap((d) => d.objectives || []);
  const modes = {};
  for (const d of days) { const m = d.mode || d.plannedMode; if (m) modes[m] = (modes[m] || 0) + 1; }
  return { ...completion(all), modes, days: days.length };
}
