# ASCEND

**A personal development operating system: private, offline-first, and installable on iPhone.**

ASCEND is a progressive web app with no build step. It is plain HTML, CSS, and JavaScript ES modules. All records live in your browser's IndexedDB on your device. It has no accounts, no tracking, no API keys, and it makes no network calls with your data.

Version: **0.2.1**. Database schema: **2**.

---

## ⚠️ Privacy first

GitHub Pages serves your repository publicly. **This repository contains no personal data, and it must stay that way.**

- Your personal starting data is in a **separate file**, `ascend-private-profile-wyatt.json`. **Do not upload it to GitHub.** Keep it in iCloud Drive or Files.
- Backups (`ascend-backup-*.json`) contain everything you've recorded. **Never commit them.** The included `.gitignore` blocks these names.

---

## Deploy from iPhone (GitHub Pages)

The deployment package is **flat, with no folders**. Every file sits at the top level of the repository.

1. Unzip `ASCEND-v0.2.1.zip` in the Files app.
2. In your GitHub repository, tap **Add file → Upload files**, select **all the files** from the unzipped folder, and commit. The required files are: `index.html`, `ascend.js`, `ascend.css`, `boot.js`, `service-worker.js`, `manifest.webmanifest`, `icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and `apple-touch-icon.png`. The docs are optional.
3. Go to **Settings → Pages**, set **Deploy from a branch** to **main / (root)**, then wait about a minute.
4. Open `https://<username>.github.io/<repo>/` in Safari, then tap **Share → Add to Home Screen**.
5. On first launch, tap **Import my private profile**.

If something is missing, ASCEND shows a **"didn't start"** screen after about 7 seconds instead of loading forever. That screen lists exactly which file is missing.

## Updating to a new version

1. Upload the new files over the old ones, with the same names and folders. Delete any files the changelog says to remove.
2. Open ASCEND. A banner says **"Update available."** Tap **Reload**.
3. **Your records are untouched.** The service worker only caches app files and never touches IndexedDB. Database changes run as non-destructive migrations.

Export a backup before every update anyway.

## Backups (do this weekly)

iOS can clear website storage. For example, this can happen when the app goes unused for weeks or space runs low. **Deleting the Home Screen app deletes its data.**

- **More → Data & Backup → Export full backup**. On iPhone, this opens the share sheet. Choose **Save to Files**.
- **Restore** has two modes:
  - **Merge** adds missing records and keeps the newest version of any duplicates. It deletes nothing.
  - **Replace** requires typing `REPLACE`. It saves an automatic safety snapshot first.
- The backup format is versioned JSON. It includes the export date, app version, schema version, per-store record counts, and a SHA-256 integrity hash.
- Other exports: transactions, work hours, and measurements as CSV. The journal exports as Markdown.

## What's in v0.1.0

See `CHANGELOG.md` for the full list. In short: the Command Center, adaptive operating modes, deterministic daily suggestions, seven domain pages, goals with acknowledgment, campaigns and phases, a journal, tasks and commitments, work hours with weekly overtime, accounts and transactions with a land tracker, an equipment and troubleshooting database, learning sessions, a knowledge vault, relationship records, settings, offline support, and backup and restore.

## Known limitations (v0.1.0)

- **Not yet built:** workouts and the exercise library, nutrition, sleep, and recovery logs (sleep is captured on Today), progress photos, CDL academy content, paycheck tracker, projections calculator, course and lesson content and spaced repetition, weekly, monthly, and annual review screens, achievements browser, notifications, PIN lock, and gamification. Domain pages say so plainly instead of showing fake screens.
- Goal current values are updated manually. They are not auto-linked to logs yet. The Wealth screen computes land progress live, separately.
- Earnings are **estimates** of gross pay. They are not paychecks. Set your real pay periods and paydays in Settings → Pay schedule. Until you do, ASCEND uses a default schedule and labels it as such.
- The payroll **workweek start defaults to Monday**. Confirm it with payroll and change it in Settings.
- Data is per device and per browser. Nothing syncs.
- Safari doesn't allow ASCEND to set an app badge or schedule background backups. The focus timer can't notify you when it ends.

## Testing performed

| Kind | What |
|---|---|
| Automated unit tests (Node) | Date math, goal progress for every type, completion denominators, balances and transfers, cashflow and refunds, land/reserve, paid hours (overnight), per-workweek overtime, deterministic recommendations by mode, low sleep, and recovery |
| Automated browser tests (headless Chrome, 390×844) | 54 checks: onboarding and profile import, all routes render without `undefined`/`NaN`, no horizontal scroll, mode switching changes suggestions, goal revision and acknowledgment, transfer excluded from spending, overtime ($960 for 56 h), HTML escaping, persistence after reload, service worker, offline reload and lazy modules, export, erase, replace restore (exact count), merge (no duplicates), profile re-import (no duplicates), light theme |
| **Not yet tested on a real iPhone** | Home Screen install, standalone mode, iOS share sheet for backups, iOS keyboard behaviour. Please check these after deploying. |

## Architecture

```
index.html, manifest.webmanifest, service-worker.js
(source tree — the deploy package bundles it into ascend.js / ascend.css)
css/       themes.css · base.css · components.css
js/        app.js (shell) · router.js · db.js (IndexedDB + migrations) · state.js
           calc.js (pure maths) · recommendations.js (pure rules) · metrics.js
           logs.js (schema-driven records) · backup.js · ui.js · seed.js
js/modules/  one lazily loaded file per screen
assets/icons/
```

- **Database:** IndexedDB, 46 stores, with versioned migrations that only ever add data. `localStorage` holds the theme only.
- **Offline:** the service worker precaches the app shell (cache-first). Caches are versioned and old ones are deleted on activate. Updates are user-confirmed.
- **Security:** a strict Content-Security-Policy, no third-party scripts, and every interpolated value is HTML-escaped. Markdown is escaped before formatting.
- **Future XENO integration:** the pure `calc`/`recommendations` modules and the schema-driven stores are the intended integration surface. Nothing is transmitted without explicit, scoped consent (not implemented in v0.1).
