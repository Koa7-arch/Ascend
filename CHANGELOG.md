# Changelog

## 0.2.2 — 2026-12-28 · Pay schedule based on paydays

There are no database changes in this version, so the database is still schema 2.

### Added
- **New schedule type: "Twice a month — periods end X days before payday."** You set the two payday days and how many days before each payday its period ends. Weekend paydays can move to Monday or to the Friday before.
  - Checked against real pay history: Oct 9–25 → paid Nov 2, Oct 26–Nov 8 → Nov 16, Nov 9–24 → Dec 1, Nov 25–Dec 8 → Dec 15. All four match with paydays on the 1st and 15th, periods ending 7 days before each payday, and weekend paydays moved to Monday.

### Changed
- That schedule (paydays on the 1st and 15th, periods ending 7 days before, weekend paydays moved to Monday) is now the default when no schedule has been saved.
- Bank holidays are still not adjusted. For example, the payday for Dec 9–25 is shown as Jan 1.

## 0.2.1 — 2026-12-17 · Editable pay schedule

There are no database changes in this version, so the database is still schema 2.

### Added
- **Pay schedule** (Settings → Pay schedule, or Career → Upcoming paydays → Edit schedule):
  - **Twice a month:** you set the day the first period ends, and the payday for each period (day, plus the same or next month).
  - **Every 2 weeks / every week:** counted from the start date of any real pay period, paid a set number of days after the period ends.
  - **Monthly:** paid on a set day.
  - **If payday falls on a weekend:** keep the date, move it to the Friday before, or move it to the Monday after.
  - Days that don't exist in a month (for example the 31st in February) use the last day of that month.
- **Upcoming paydays** on the Career page: the next three paydays, each with its period, hours logged so far and estimated gross, and whether the period is still open.

### Changed
- The "By pay period" table now uses your schedule and shows each period's payday.
- Overtime is still counted per payroll workweek, never per pay period.

## 0.2.0 — 2026-12-14 · Daily Operating System: habits, focus, discipline

**Database schema 1 → 2.** This upgrade happens automatically and keeps every record you already have. It adds a `focusSessions` store and indexes on `habitLogs`.

### Added
- **Habits** (More → Habits, or the Habits section on Today):
  - *Build* habits you mark done, and *reduce* habits you log as held or slipped.
  - Daily, or a set number of times per week.
  - **Mode-aware:** each habit applies only on the operating modes you choose. Recovery days and days a habit isn't scheduled never break a streak.
  - Tap "–" to mark a habit not applicable for one day. That day is left out of the rate.
  - Reduce habits only count the days you log. Days you don't log stay unknown and are never treated as a slip.
  - A 14-day history strip (✓ done · ✕ slipped · – not scheduled or skipped · not logged), the 30-day rate, the current streak, and weekly progress. A "How rates are calculated" panel explains each number.
  - Archive keeps a habit's history. Deleting a habit asks for confirmation.
  - Optional starter habits you can add with one tap. Nothing is added automatically.
- **Focus timer** (More → Focus, Today → Focus, or quick capture):
  - Presets of 15, 25, 45, 60 or 90 minutes, or a custom length.
  - Pause, note distractions, and link the session to a task.
  - The timer keeps correct time when you leave the app or lock your phone, and a reload doesn't lose it.
  - When you save, you can mark the linked task done or also log the session as learning. ASCEND then suggests a break.
  - Session history you can edit or delete.
- **Discipline analytics:**
  - The Discipline domain page shows this week's habit rate, focus minutes, task completion, active and completed commitments, and repeatedly deferred tasks with a nudge to decide on them.
  - It also shows **how consistent you are in each operating mode** over the last 30 days, and your optional entertainment time.
  - The Progress page has a new Discipline section with per-habit rates.
- **Optional entertainment / screen time** field on Today. You enter it by hand; ASCEND never reads Screen Time.
- **Dashboard cards** for Today's habits and Focus. For existing users, they're added automatically without changing your card order.
- **Quick capture** has new buttons for Focus, Habits and Commitment.
- **CSV exports** for focus sessions and habit logs.

### Changed
- Checking off an objective that came from a task now completes that task too. Unchecking it reopens the task.
- Tasks record the time they were completed, which the analytics use.

## 0.1.1 — 2026-12-14 · Deployment fix

### Changed
- **Flat deployment package.** The app is now bundled into `ascend.js` and `ascend.css`, and every file sits at the repository root. This fixes the endless "Loading ASCEND…" screen caused by the folder structure being lost when uploading from iPhone.
- JavaScript is compiled for Safari 14 and newer, and the CSS includes fallbacks for older iOS versions.

### Added
- **Startup watchdog (`boot.js`).** If the app hasn't started after about 7 seconds, a diagnostic screen replaces the loading message. It checks each file, lists the load errors, and offers a "Clear cached app files and reload" button. That button never touches your records.

### Remove from your repository
- The old `css/`, `js/` and `assets/` folders are no longer used. Delete them, or leave them; they're harmless.

No database changes (schema 1).

## 0.1.0 — 2026-12-12 · Foundation

First release. Database schema version 1. No migration is needed from earlier versions, because none exist.

### Added
- **App shell:** a mobile-first dark UI with an optional light theme, five-tab bottom navigation, a quick-capture button with 12 record types, safe-area support, and a user-confirmed update banner.
- **Onboarding:** import a private profile, restore a backup, or start blank. The public code contains no personal data.
- **Command Center:** the campaign day and phase, the mode, today's objectives (completable inline), priority tasks, domain grid, upcoming milestones, finance, physique, learning, this week, accomplishments, and journal. The cards can be reordered and hidden. It shows a backup reminder.
- **Operating modes:** Job, Yard, Off, and Recovery. You can change the mode at any time with a reason, see the mode history, and plan the next 14 days in advance.
- **Daily objectives:** a deterministic recommendation engine. It considers the mode, sleep, energy, available time, due and repeatedly deferred tasks, goal target dates, and the campaign phase, and gives a reason for each suggestion. Per-mode limits are 3/5/7/3 and can be changed. You can accept, dismiss, edit, defer to tomorrow, cancel, or mark an objective N/A.
- **Daily review and optional mental check-in.**
- **Seven domains:** each has goals, baselines (the original is preserved, and corrections and current status keep revision history), and notes. Each domain also has its own section:
  - *Physique*: measurements and a weight trend chart, plus a nutrition reference with an allergy reminder.
  - *Mental*: thought-record and decision templates, plus check-in history.
  - *Discipline*: task stats and commitments.
  - *Career*: work hours with per-workweek overtime, estimated gross by week, period, and YTD, an equipment database, a troubleshooting journal, and an evidence-based competency tracker.
  - *Wealth*: accounts with computed balances, transactions (income, expense, refund, transfer, adjustment), reconciliation, budget, a land tracker (reserve-protected, with unknown costs excluded rather than guessed), and liquid-asset milestones.
  - *Intelligence*: learning sessions and a knowledge vault.
  - *Relationships*: people with upcoming dates, actions, and a communication reflection.
- **Goals:** 7 types, with progress computed from real start and target values. Qualitative goals never get a percentage. Goals support milestones, full revision history, and an achievement acknowledgment that shows the starting point before you set a higher objective.
- **Campaigns:** editable campaigns and phases, phase reviews, active and archived states.
- **Journal:** 13 categories, Markdown, tags, favourites, debounced search, and Markdown export.
- **Tasks:** six statuses. Cancelled and N/A tasks are excluded from completion.
- **Progress:** date ranges, execution rate with its formula explained, mode distribution, sleep, weight, work hours, wealth, learning, relationships, and goals by domain. There is no combined life score.
- **Data:** versioned JSON backup with a SHA-256 integrity hash, restore preview, merge or replace, an automatic safety snapshot, CSV exports, a persistent-storage request, a usage estimate, and erase-all.
- **PWA:** manifest, icons, and an offline service worker.
