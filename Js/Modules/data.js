import * as db from '../db.js';
import { html, setHTML, on, icon, sheet, toast, confirmDialog, formDialog, saveFile, pickFile, toCSV, fmtDate } from '../ui.js';
import { buildBackup, inspectBackup, mergeBackup, replaceWithBackup, inspectProfile, importProfile } from '../backup.js';
import { saveSettings, getSettings, seedGeneric } from '../state.js';
import { ymd, paidHours } from '../calc.js';
import { journalToMarkdown } from './journal.js';

async function storageInfo() {
  const out = { persisted: null, usage: null, quota: null };
  try { if (navigator.storage?.persisted) out.persisted = await navigator.storage.persisted(); } catch { /* unsupported */ }
  try { if (navigator.storage?.estimate) { const e = await navigator.storage.estimate(); out.usage = e.usage; out.quota = e.quota; } } catch { /* unsupported */ }
  return out;
}
const mb = (b) => (b == null ? '—' : `${(b / 1048576).toFixed(1)} MB`);

export async function render(root) {
  const draw = async () => {
    const [s, info, snap, total] = await Promise.all([getSettings(), storageInfo(), db.loadSafetySnapshot().catch(() => null), Promise.all(db.STORES.map((x) => db.count(x))).then((a) => a.reduce((p, c) => p + c, 0))]);
    setHTML(root, html`<h1>Data & Backup</h1>
      <div class="notice warn">Your data lives only in this browser on this device. iOS can clear website storage (for example after weeks unused or when space is low), and deleting the Home Screen app deletes its data. <b>Export backups regularly</b> and keep them in Files or iCloud Drive.</div>
      <div class="card" style="margin-top:12px">
        <div class="grid-2"><div><div class="stat sm num">${total}</div><small>Records stored</small></div><div><div class="stat sm">${s.lastBackupAt ? fmtDate(s.lastBackupAt) : 'Never'}</div><small>Last backup</small></div></div>
        <button class="btn primary block" style="margin-top:12px" data-act="export">${icon('download')} Export full backup</button>
        <button class="btn block" style="margin-top:8px" data-act="restore">${icon('upload')} Restore from backup</button>
      </div>

      <div class="section-title"><h2>Private profile</h2></div>
      <div class="card"><p class="muted" style="margin-top:0">Load your personal starting data (baselines, goals, campaign, finances). Existing records are never overwritten — matching items are skipped.</p>
        <button class="btn block" data-act="profile">Import private profile</button>
        <p class="dim" style="font-size:.8rem;margin:8px 0 0">Never upload your profile file or backups to a public GitHub repository.</p></div>

      <div class="section-title"><h2>Exports</h2></div>
      <div class="grid-2">
        <button class="btn" data-csv="transactions">Transactions CSV</button><button class="btn" data-csv="workLogs">Work hours CSV</button>
        <button class="btn" data-csv="measurements">Measurements CSV</button><button class="btn" data-act="journal">Journal (.md)</button>
      </div>

      <div class="section-title"><h2>Storage</h2></div>
      <div class="card">
        <p style="margin-top:0">Persistent storage: <b>${info.persisted === null ? 'Unknown / unsupported' : info.persisted ? 'Granted' : 'Not granted'}</b><br><span class="muted" style="font-size:.85rem">Usage ${mb(info.usage)} of ~${mb(info.quota)} available</span></p>
        ${info.persisted === false ? html`<button class="btn block" data-act="persist">Request persistent storage</button><p class="dim" style="font-size:.78rem;margin:6px 0 0">The browser decides whether to grant this. It reduces — but doesn’t eliminate — the chance of automatic clearing.</p>` : ''}
      </div>

      ${snap ? html`<div class="section-title"><h2>Safety snapshot</h2></div><div class="card"><p class="muted" style="margin-top:0">Automatic snapshot taken before the last destructive restore: ${new Date(snap.savedAt).toLocaleString()} (${snap.backup?.totalRecords ?? '?'} records).</p>
        <div class="row"><button class="btn grow" data-act="snap-export">Export it</button><button class="btn grow" data-act="snap-restore">Restore it</button></div></div>` : ''}

      <div class="section-title"><h2>Danger zone</h2></div>
      <button class="btn danger block" data-act="erase">Erase all ASCEND data on this device</button>`);
  };

  const doExport = async (obj, name) => {
    const r = await saveFile(name, JSON.stringify(obj, null, 1));
    if (r !== 'cancelled') { await saveSettings({ lastBackupAt: new Date().toISOString() }); toast(r === 'shared' ? 'Backup ready — save it to Files' : 'Backup downloaded'); }
    return r;
  };

  const restoreFlow = async (obj, label) => {
    const info = await inspectBackup(obj);
    if (!info.ok) { await confirmDialog(info.errors.join(' '), { title: 'Cannot restore', okLabel: 'OK' }); return; }
    const total = Object.values(info.counts).reduce((a, x) => a + x, 0);
    const nonEmpty = Object.entries(info.counts).filter(([, n]) => n > 0);
    const s = sheet({
      title: 'Restore preview',
      body: html`<p><b>${label}</b><br><span class="muted">Exported ${obj.exportedAt ? new Date(obj.exportedAt).toLocaleString() : 'unknown'} · app v${obj.appVersion || '?'} · schema ${obj.schemaVersion ?? '?'}</span></p>
        ${info.warnings.map((w) => html`<div class="notice warn" style="margin-bottom:8px">${w}</div>`)}
        <p>${total} records:</p><div class="scroll-x"><table class="table"><tbody>${nonEmpty.map(([k, n]) => html`<tr><td>${k}</td><td class="r num">${n}</td></tr>`)}</tbody></table></div>
        <h3 style="margin-top:14px">Merge</h3><p class="muted" style="font-size:.88rem">Adds records you don’t have; where both exist, keeps the more recently modified version. Nothing is deleted.</p>
        <h3>Replace</h3><p class="muted" style="font-size:.88rem">Deletes everything currently in ASCEND and restores this backup exactly. A safety snapshot of your current data is saved first.</p>`,
      foot: html`<button class="btn" data-m>Merge</button><button class="btn danger" data-r>Replace…</button>`,
    });
    s.el.querySelector('[data-m]').onclick = async () => { s.close(); const r = await mergeBackup(obj); toast(`Merged: ${r.added} added, ${r.updated} updated, ${r.kept} kept`); dispatchEvent(new Event('ascend:rerender')); };
    s.el.querySelector('[data-r]').onclick = async () => {
      s.close();
      const ok = await formDialog({ title: 'Replace all data?', intro: 'This permanently removes your current ASCEND records on this device and restores the backup. A safety snapshot is kept in Data & Backup.', fields: [{ name: 'c', label: 'Type REPLACE to confirm', type: 'text', required: true, validate: (v) => (v === 'REPLACE' ? '' : 'Type REPLACE exactly') }], submitLabel: 'Replace' });
      if (!ok || ok === 'delete') return;
      const r = await replaceWithBackup(obj);
      if (!(await db.get('meta', 'seeded'))) await seedGeneric({ withCampaign: false });
      toast(`Restored ${r.restored} records`); dispatchEvent(new Event('ascend:rerender'));
    };
  };

  on(root, 'click', '[data-act]', async (e, b) => {
    const act = b.dataset.act;
    try {
      if (act === 'export') { await doExport(await buildBackup(), `ascend-backup-${ymd()}.json`); draw(); }
      if (act === 'restore') {
        const f = await pickFile(); if (!f) return;
        let obj; try { obj = JSON.parse(f.text); } catch { toast('That file is not valid JSON — it may be corrupted.'); return; }
        await restoreFlow(obj, f.name);
      }
      if (act === 'profile') {
        const f = await pickFile(); if (!f) return;
        let obj; try { obj = JSON.parse(f.text); } catch { toast('That file is not valid JSON.'); return; }
        const info = inspectProfile(obj);
        if (!info.ok) { toast(info.errors[0]); return; }
        const v = await formDialog({ title: 'Import private profile', intro: `Contains: ${Object.entries(info.counts).map(([k, n]) => `${n} ${k}`).join(', ')}${info.hasProfile ? ', profile' : ''}. Records you already have are skipped.`, fields: [{ name: 'applySettings', label: 'Also apply settings from the profile (pay rates, budget, reserve, nutrition, modes)', type: 'checkbox' }], values: { applySettings: !(await db.get('meta', 'profileImport')) }, submitLabel: 'Import' });
        if (!v || v === 'delete') return;
        const r = await importProfile(obj, { applySettings: v.applySettings });
        toast(`Imported ${r.added}, skipped ${r.skipped} existing`); draw();
      }
      if (act === 'journal') { const all = await db.getAll('journalEntries'); if (!all.length) return toast('Journal is empty'); await saveFile(`ascend-journal-${ymd()}.md`, journalToMarkdown(all), 'text/markdown'); }
      if (act === 'persist') { const g = await navigator.storage.persist(); toast(g ? 'Persistent storage granted' : 'The browser declined — keep exporting backups'); draw(); }
      if (act === 'snap-export') { const sn = await db.loadSafetySnapshot(); await saveFile(`ascend-safety-snapshot-${ymd()}.json`, JSON.stringify(sn.backup, null, 1)); }
      if (act === 'snap-restore') { const sn = await db.loadSafetySnapshot(); await restoreFlow(sn.backup, 'Safety snapshot'); }
      if (act === 'erase') {
        const ok = await formDialog({ title: 'Erase everything?', intro: 'This deletes every ASCEND record on this device. Export a backup first if you might want it later.', fields: [{ name: 'c', label: 'Type ERASE to confirm', type: 'text', required: true, validate: (v) => (v === 'ERASE' ? '' : 'Type ERASE exactly') }], submitLabel: 'Erase' });
        if (!ok || ok === 'delete') return;
        await db.saveSafetySnapshot(await buildBackup());
        for (const st of db.STORES) await db.clearStore(st);
        toast('All data erased. A safety snapshot was kept.');
        location.hash = '#/home'; dispatchEvent(new Event('ascend:rerender'));
      }
    } catch (err) { console.error(err); toast('Failed: ' + err.message); }
  });

  on(root, 'click', '[data-csv]', async (e, b) => {
    const k = b.dataset.csv;
    const rows = (await db.getAll(k)).sort((a, x) => (a.date || '').localeCompare(x.date || ''));
    if (!rows.length) return toast('Nothing to export');
    const accts = Object.fromEntries((await db.getAll('financialAccounts')).map((a) => [a.id, a.name]));
    const cols = {
      transactions: [{ label: 'date', key: 'date' }, { label: 'type', key: 'type' }, { label: 'amount', key: 'amount' }, { label: 'account', get: (r) => accts[r.account] || r.account }, { label: 'to_account', get: (r) => accts[r.toAccount] || r.toAccount || '' }, { label: 'category', key: 'category' }, { label: 'description', key: 'description' }, { label: 'notes', key: 'notes' }],
      workLogs: [{ label: 'date', key: 'date' }, { label: 'type', key: 'workType' }, { label: 'start', key: 'start' }, { label: 'end', key: 'end' }, { label: 'break_minutes', key: 'breakMinutes' }, { label: 'paid_hours', get: (r) => paidHours(r) }, { label: 'travel_hours', key: 'travelHours' }, { label: 'location', key: 'location' }, { label: 'notes', key: 'notes' }],
      measurements: ['date', 'weight', 'estimated', 'chest', 'shoulders', 'waist', 'upperArm', 'forearm', 'thigh', 'calf', 'bodyFat', 'conditions', 'notes'].map((c) => ({ label: c, key: c })),
    }[k];
    await saveFile(`ascend-${k}-${ymd()}.csv`, toCSV(rows, cols), 'text/csv');
  });
  await draw();
}
