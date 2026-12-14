# ASCEND

**A personal development operating system: private, offline-first, and installable on iPhone.**

ASCEND is a progressive web app with no build step. It is plain HTML, CSS, and JavaScript ES modules. All records live in your browser's IndexedDB on your device. It has no accounts, no tracking, no API keys, and it makes no network calls with your data.

Version: **0.1.0**. Database schema: **1**.

---

## ⚠️ Privacy first

GitHub Pages serves your repository publicly. **This repository contains no personal data, and it must stay that way.**

- Your personal starting data is in a **separate file**, `ascend-private-profile-wyatt.json`. **Do not upload it to GitHub.** Keep it in iCloud Drive or Files.
- Backups (`ascend-backup-*.json`) contain everything you've recorded. **Never commit them.** The included `.gitignore` blocks these names.

---

## Deploy from iPhone (GitHub Pages)

1. Unzip `ASCEND-v0.1.0.zip` in the Files app. You'll get an `ASCEND` folder.
2. On github.com (Safari, "Request Desktop Website" helps), create a new repository, for example `ascend`. It must be **Public** to use GitHub Pages on a free plan.
3. In the repo, tap **Add file → Upload files**, then select **everything inside** the `ASCEND` folder: `index.html`, `manifest.webmanifest`, `service-worker.js`, `README.md`, `CHANGELOG.md`, `VERSION`, `.gitignore`, and the `css`, `js`, `assets` folders. Keep the folder structure. **Commit.**
   - If Safari won't upload folders, use the free **Working Copy** app, or upload folder by folder. Use "Create new file" with a path like `js/modules/home.js` when needed.
4. Go to **Settings → Pages → Build and deployment → Source: Deploy from a branch**, then choose **main / (root)** and **Save**.
5. Wait about a minute, then open `https://<your-username>.github.io/ascend/`.
6. In Safari, tap **Share → Add to Home Screen**. Open ASCEND from the Home Screen icon.
7. On first launch, tap **Import my private profile** and pick `ascend-private-profile-wyatt.json` from Files.

All paths are relative, so the app works from any repository name.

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

- **Not yet built:** habits, focus timer, workouts and the exercise library, nutrition, sleep, and recovery logs (sleep is captured on Today), progress photos, CDL academy content, paycheck tracker, projections calculator, course and lesson content and spaced repetition, weekly, monthly, and annual review screens, achievements browser, notifications, PIN lock, and gamification. Domain pages say so plainly instead of showing fake screens.
- Goal current values are updated manually. They are not auto-linked to logs yet. The Wealth screen computes land progress live, separately.
- Earnings are **estimates** of gross pay. They are not paychecks. Pay-period mapping (1st–15th / 16th–end) may differ from your employer's.
- The payroll **workweek start defaults to Monday**. Confirm it with payroll and change it in Settings.
- Data is per device and per browser. Nothing syncs.
- Safari doesn't allow ASCEND to set an app badge or schedule background backups.

## Testing performed

| Kind | What |
|---|---|
| Automated unit tests (Node) | Date math, goal progress for every type, completion denominators, balances and transfers, cashflow and refunds, land/reserve, paid hours (overnight), per-workweek overtime, deterministic recommendations by mode, low sleep, and recovery |
| Automated browser tests (headless Chrome, 390×844) | 54 checks: onboarding and profile import, all routes render without `undefined`/`NaN`, no horizontal scroll, mode switching changes suggestions, goal revision and acknowledgment, transfer excluded from spending, overtime ($960 for 56 h), HTML escaping, persistence after reload, service worker, offline reload and lazy modules, export, erase, replace restore (exact count), merge (no duplicates), profile re-import (no duplicates), light theme |
| **Not yet tested on a real iPhone** | Home Screen install, standalone mode, iOS share sheet for backups, iOS keyboard behaviour. Please check these after deploying. |

## Architecture

```
index.html, manifest.webmanifest, service-worker.js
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
