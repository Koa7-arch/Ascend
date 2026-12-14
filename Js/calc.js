// ASCEND — pure calculation helpers. No DOM, no database. Unit-testable in Node.

/* ---------- Dates (calendar dates stored as 'YYYY-MM-DD', local) ---------- */
export const pad = (n) => String(n).padStart(2, '0');
export function ymd(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function isYmd(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
export function parseYmd(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
/** b − a in whole days, DST-safe. */
export function dayDiff(a, b) {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 864e5);
}
export function addDays(s, n) {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}
/** First day of the week containing s. startDay: 0=Sun … 6=Sat. */
export function weekStartOf(s, startDay = 1) {
  const d = parseYmd(s);
  const diff = (d.getDay() - startDay + 7) % 7;
  d.setDate(d.getDate() - diff);
  return ymd(d);
}
export function monthOf(s) { return s.slice(0, 7); }
export function inRange(s, from, to) { return (!from || s >= from) && (!to || s <= to); }

/* ---------- Numbers ---------- */
/** Parse to number; '', null, undefined, NaN → null (unknown — never 0). */
export function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[$,\s]/g, ''));
  return Number.isFinite(n) ? n : null;
}
export const round2 = (n) => Math.round(n * 100) / 100;
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export function sum(arr, f = (x) => x) { return arr.reduce((a, x) => a + (num(f(x)) ?? 0), 0); }

/* ---------- Campaign ---------- */
export function campaignDay(campaign, today) {
  if (!campaign?.startDate) return null;
  const d = dayDiff(campaign.startDate, today) + 1;
  const total = campaign.endDate ? dayDiff(campaign.startDate, campaign.endDate) + 1 : null;
  return { day: d, total, before: d < 1, after: total != null && d > total };
}
export function currentPhase(phases, today) {
  return (phases || []).find((p) => inRange(today, p.startDate, p.endDate)) || null;
}

/* ---------- Goals ---------- */
export const GOAL_TYPES = {
  increase: 'Numerical increase',
  decrease: 'Numerical decrease',
  binary: 'Binary completion',
  frequency: 'Frequency',
  duration: 'Duration',
  milestone: 'Milestone-based',
  qualitative: 'Qualitative development',
};
/**
 * Progress for a goal. Returns { pct: number|null, label }.
 * pct is null whenever progress cannot honestly be computed.
 */
export function goalProgress(g) {
  if (!g) return { pct: null, label: 'Unknown' };
  const t = g.type || 'increase';
  if (t === 'qualitative') return { pct: null, label: 'Qualitative — no percentage' };
  if (t === 'binary') return g.status === 'completed' ? { pct: 100, label: 'Complete' } : { pct: 0, label: 'Not complete' };
  if (t === 'milestone') {
    const ms = g.milestones || [];
    if (!ms.length) return { pct: null, label: 'No milestones defined' };
    const done = ms.filter((m) => m.done).length;
    return { pct: Math.round((done / ms.length) * 100), label: `${done}/${ms.length} milestones` };
  }
  const s = num(g.startValue), c = num(g.currentValue), tg = num(g.targetValue);
  if (s === null || tg === null) return { pct: null, label: 'Needs start and target values' };
  if (c === null) return { pct: null, label: 'Current value not recorded' };
  if (tg === s) return { pct: c === tg ? 100 : null, label: c === tg ? 'Target reached' : 'Start equals target' };
  const pct = clamp(((c - s) / (tg - s)) * 100, 0, 100);
  return { pct: Math.round(pct * 10) / 10, label: `${fmtPlain(c)} of ${fmtPlain(tg)}${g.unit ? ' ' + g.unit : ''}` };
}
function fmtPlain(n) { return Number.isInteger(n) ? String(n) : String(round2(n)); }
export function goalReached(g) {
  const t = g.type;
  if (['increase', 'frequency', 'duration'].includes(t)) { const c = num(g.currentValue), tg = num(g.targetValue); return c !== null && tg !== null && c >= tg; }
  if (t === 'decrease') { const c = num(g.currentValue), tg = num(g.targetValue); return c !== null && tg !== null && c <= tg; }
  if (t === 'milestone') return (g.milestones || []).length > 0 && g.milestones.every((m) => m.done);
  return false;
}

/* ---------- Completion / consistency ---------- */
export const APPLICABLE_EXCLUDED = ['cancelled', 'na'];
/** Completion over applicable items only. Cancelled and N/A are excluded from the denominator. */
export function completion(items) {
  const applicable = items.filter((i) => !APPLICABLE_EXCLUDED.includes(i.status));
  const done = applicable.filter((i) => i.status === 'completed').length;
  return { done, applicable: applicable.length, excluded: items.length - applicable.length, pct: applicable.length ? Math.round((done / applicable.length) * 100) : null };
}

/* ---------- Finance ---------- */
export const TX_TYPES = { income: 'Income', expense: 'Expense', refund: 'Refund', transfer: 'Transfer', adjustment: 'Balance adjustment' };
/**
 * Balance per account. Opening balance applies as of openingDate; transactions dated
 * before openingDate are reported in `excluded` rather than silently applied.
 */
export function accountBalances(accounts, txs) {
  const bal = {}, open = {};
  for (const a of accounts) { bal[a.id] = num(a.openingBalance) ?? 0; open[a.id] = a.openingDate || '0000-00-00'; }
  const excluded = [];
  const apply = (acct, amt, tx) => {
    if (!(acct in bal)) return;
    if (tx.date < open[acct]) { excluded.push(tx.id); return; }
    bal[acct] = round2(bal[acct] + amt);
  };
  for (const t of txs) {
    const amt = num(t.amount);
    if (amt === null) continue;
    switch (t.type) {
      case 'income': case 'refund': apply(t.account, Math.abs(amt), t); break;
      case 'expense': apply(t.account, -Math.abs(amt), t); break;
      case 'transfer': apply(t.account, -Math.abs(amt), t); apply(t.toAccount, Math.abs(amt), t); break;
      case 'adjustment': apply(t.account, amt, t); break; // signed
    }
  }
  return { balances: bal, excluded: [...new Set(excluded)] };
}
/** Income/expense summary. Transfers and adjustments never count. Refunds reduce expenses. */
export function cashflow(txs, from, to) {
  let income = 0, expenses = 0;
  const byCategory = {};
  for (const t of txs) {
    if (!inRange(t.date, from, to)) continue;
    const a = Math.abs(num(t.amount) ?? 0);
    if (t.type === 'income') income += a;
    else if (t.type === 'expense') { expenses += a; byCategory[t.category || 'Uncategorized'] = (byCategory[t.category || 'Uncategorized'] || 0) + a; }
    else if (t.type === 'refund') { expenses -= a; byCategory[t.category || 'Uncategorized'] = (byCategory[t.category || 'Uncategorized'] || 0) - a; }
  }
  income = round2(income); expenses = round2(expenses);
  const savings = round2(income - expenses);
  return { income, expenses, savings, savingsRate: income > 0 ? savings / income : null, byCategory };
}
export function monthBounds(month) {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return [`${month}-01`, `${month}-${pad(last)}`];
}
/** Land funding: potential capital = liquid − protected reserve (never negative). */
export function landProgress({ liquid, reserve, target, allocated }) {
  const L = num(liquid), R = num(reserve) ?? 0, T = num(target), A = num(allocated);
  const potential = L === null ? null : round2(Math.max(0, L - R));
  return {
    potential,
    potentialPct: potential !== null && T ? (potential / T) * 100 : null,
    allocated: A,
    allocatedPct: A !== null && T ? (A / T) * 100 : null,
    remaining: potential !== null && T ? round2(Math.max(0, T - potential)) : null,
  };
}

/* ---------- Work hours & pay ---------- */
export function minutesOf(hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}
/** Paid hours for a log: explicit paidHours wins; else end − start (overnight-safe) − breaks. */
export function paidHours(log) {
  const explicit = num(log.paidHours);
  if (explicit !== null) return explicit;
  const s = minutesOf(log.start), e = minutesOf(log.end);
  if (s === null || e === null) return null;
  let mins = e - s;
  if (mins <= 0) mins += 24 * 60;
  mins -= num(log.breakMinutes) ?? 0;
  return mins > 0 ? round2(mins / 60) : 0;
}
/**
 * Overtime is computed per configured workweek (hours over threshold within a week),
 * never per pay period.
 */
export function workBreakdown(logs, { workweekStart = 1, threshold = 40, regularRate = null, overtimeRate = null } = {}) {
  const sorted = [...logs].filter((l) => isYmd(l.date)).sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')));
  const weeks = new Map(), days = [];
  const R = num(regularRate), O = num(overtimeRate), TH = num(threshold) ?? 40;
  for (const l of sorted) {
    const h = paidHours(l);
    if (h === null) { days.push({ id: l.id, date: l.date, hours: null, regular: null, overtime: null, gross: null }); continue; }
    const wk = weekStartOf(l.date, workweekStart);
    const w = weeks.get(wk) || { weekStart: wk, hours: 0, regular: 0, overtime: 0, gross: null };
    const regAvail = Math.max(0, TH - w.regular);
    const reg = Math.min(h, regAvail), ot = round2(h - reg);
    w.hours = round2(w.hours + h); w.regular = round2(w.regular + reg); w.overtime = round2(w.overtime + ot);
    weeks.set(wk, w);
    const gross = R !== null && O !== null ? round2(reg * R + ot * O) : null;
    days.push({ id: l.id, date: l.date, hours: h, regular: round2(reg), overtime: ot, gross });
  }
  for (const w of weeks.values()) w.gross = R !== null && O !== null ? round2(w.regular * R + w.overtime * O) : null;
  return { weeks: [...weeks.values()], days };
}
/** Semi-monthly earning period of a date: 1st–15th or 16th–end of month. */
export function payPeriodKey(date) {
  const d = Number(date.slice(8, 10));
  return `${date.slice(0, 7)}-${d <= 15 ? 'A' : 'B'}`;
}
export function payPeriodLabel(key) {
  const [y, m, half] = key.split('-');
  const last = new Date(Number(y), Number(m), 0).getDate();
  return half === 'A' ? `${y}-${m}-01 → ${y}-${m}-15` : `${y}-${m}-16 → ${y}-${m}-${last}`;
}
export function aggregateDays(days, keyFn) {
  const out = {};
  for (const d of days) {
    if (d.hours === null) continue;
    const k = keyFn(d.date);
    const a = out[k] || (out[k] = { key: k, hours: 0, regular: 0, overtime: 0, gross: 0, grossKnown: true });
    a.hours = round2(a.hours + d.hours); a.regular = round2(a.regular + d.regular); a.overtime = round2(a.overtime + d.overtime);
    if (d.gross === null) a.grossKnown = false; else a.gross = round2(a.gross + d.gross);
  }
  return Object.values(out).map((a) => ({ ...a, gross: a.grossKnown ? a.gross : null }));
}

