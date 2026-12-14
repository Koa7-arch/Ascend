import { html, setHTML, on, pickFile, toast, confirmDialog } from '../ui.js';
import { seedGeneric } from '../state.js';
import { inspectProfile, importProfile, inspectBackup, replaceWithBackup } from '../backup.js';
import * as db from '../db.js';

export async function render(root) {
  setHTML(root, html`<div class="onboard">
    <img class="logo" src="./assets/icons/icon.svg" alt="">
    <h1>ASCEND</h1>
    <p class="muted">Personal Development Operating System</p>
    <div class="notice" style="margin:18px 0">Everything you enter stays on this device in your browser’s storage. Nothing is sent anywhere. Browser storage can be cleared by iOS or by you, so export backups regularly.</div>
    <div class="stack">
      <button class="btn primary block" data-act="profile">Import my private profile</button>
      <button class="btn block" data-act="restore">Restore a full backup</button>
      <button class="btn ghost block" data-act="blank">Start with a blank system</button>
    </div>
    <p class="dim" style="font-size:.8rem;margin-top:18px">You can import your private profile later from More → Data &amp; Backup.</p>
  </div>`);
  on(root, 'click', '[data-act]', async (e, b) => {
    const act = b.dataset.act;
    self.ascendBusy = true; // no live re-render of half-imported data
    try {
      if (act === 'blank') { await seedGeneric(); toast('ASCEND is ready'); location.hash = '#/home'; dispatchEvent(new Event('ascend:rerender')); return; }
      const f = await pickFile();
      if (!f) return;
      let obj; try { obj = JSON.parse(f.text); } catch { toast('That file is not valid JSON.'); return; }
      if (act === 'profile') {
        const info = inspectProfile(obj);
        if (!info.ok) { toast(info.errors[0]); return; }
        await seedGeneric({ withCampaign: false });
        const res = await importProfile(obj, { applySettings: true });
        if (!(await db.getAll('campaigns')).length) await seedGeneric({ withCampaign: true });
        toast(`Profile imported: ${res.added} records`);
      } else {
        const info = await inspectBackup(obj);
        if (!info.ok) { toast(info.errors[0]); return; }
        const total = Object.values(info.counts).reduce((a, x) => a + x, 0);
        if (!(await confirmDialog(`Restore ${total} records from “${f.name}”?${info.warnings.length ? ' Warning: ' + info.warnings.join(' ') : ''}`, { okLabel: 'Restore' }))) return;
        await replaceWithBackup(obj);
        if (!(await db.get('meta', 'seeded'))) await seedGeneric();
        toast('Backup restored');
      }
      location.hash = '#/home';
      dispatchEvent(new Event('ascend:rerender'));
    } catch (err) { console.error(err); toast('Import failed: ' + err.message); } finally { self.ascendBusy = false; }
  });
}
