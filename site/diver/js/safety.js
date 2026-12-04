/* V6: safety copy of the existing logbook and map (from Claude's M1).
   Reads the old databases read-only, keeps full copies in the new "pwc-diver" database,
   and downloads backup files in the exact logbook and map formats. Never writes to the old databases. */
import { esc, fmtDateTime, stamp, saveJson, toast } from './core/ui.js';
import { scan, takeSnapshot, listSnapshots, getSnapshot } from './core/snapshot.js';
import { logbookBackupFile, mapBackupFile } from './core/legacy.js';
import { openDiverDB } from './core/db.js';

const card = document.getElementById('safetyCard');

async function render() {
  if (!card) return;
  let dbOk = true;
  try { await openDiverDB(); } catch (e) { dbOk = false; }
  const { lb, mp } = await scan();
  const snaps = dbOk ? await listSnapshots() : [];
  const hasData = lb.exists || mp.exists;

  let h = '<div class="card-title"><h3>Safety copy of your logbook and map</h3></div>';
  if (!dbOk) {
    h += '<p class="muted">This browser is not allowing extra storage (private or incognito mode?). Your logbook is still safe. Use “Download backup files” instead.</p>';
  }
  if (!hasData) {
    h += '<p class="muted">No logbook or map data on this device yet. Nothing to copy.</p>';
    card.innerHTML = h;
    return;
  }
  h += `<p class="muted">Found <b>${lb.counts.dives}</b> dives, <b>${lb.counts.photos}</b> logbook photos, <b>${mp.counts.sitesVisited}</b> map sites dived and <b>${mp.counts.albumPhotos}</b> album photos on this device.
    The Diver Profile never changes your logbook or map. A safety copy keeps a full extra copy on this phone; a backup file keeps one somewhere else (email it to yourself or save it to Google Drive).</p>`;
  if (snaps.length) {
    h += '<div class="detail-list">' + snaps.map(x =>
      `<div><span>${fmtDateTime(x.at)} · ${esc(x.counts.dives)} dives, ${esc(x.counts.photos + x.counts.albumPhotos)} photos</span><b><button class="text-btn" type="button" data-dl="${esc(x.id)}">Download</button></b></div>`).join('') + '</div>';
  }
  h += `<div class="button-row" style="margin-top:12px">
      <button class="primary" type="button" id="safetySnap"${dbOk ? '' : ' disabled'}>${snaps.length ? 'Make a new safety copy' : 'Make a safety copy'}</button>
      <button class="secondary" type="button" id="safetyBackup">Download backup files</button></div>
    <p class="hint">Backup files use the same format as the logbook and map, so you can restore them there on any phone. The newest 3 safety copies are kept.</p>`;
  card.innerHTML = h;

  const snapBtn = card.querySelector('#safetySnap');
  if (snapBtn) snapBtn.onclick = async () => {
    snapBtn.disabled = true; snapBtn.textContent = 'Saving…';
    try {
      const s = await takeSnapshot(snaps.length ? 'manual' : 'first-run');
      try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* ignore */ }
      toast(`Safety copy saved: ${s.counts.dives} dives.`);
    } catch (e) {
      toast('Could not save the copy. Download backup files instead.');
    }
    render();
  };

  card.querySelector('#safetyBackup').onclick = async () => {
    if (lb.exists) await saveJson(logbookBackupFile(lb), `pinkwhale-logbook-${stamp()}.json`, 'My dive logbook backup');
    if (mp.exists) setTimeout(() => saveJson(mapBackupFile(mp), `pinkwhale-map-${stamp()}.json`, 'My dive map backup'), 800);
  };

  card.querySelectorAll('[data-dl]').forEach(b => {
    b.onclick = async () => {
      const s = await getSnapshot(b.dataset.dl);
      if (!s) return;
      const day = (s.at || '').slice(0, 10);
      if (s.logbook) await saveJson({ format: 'pinkwhale-logbook', version: 1, source: 'diver-safety-copy', exported: s.at, settings: (s.logbook.db && s.logbook.db.settings) || {}, dives: (s.logbook.db && s.logbook.db.dives) || [], photos: s.logbook.photos || {} }, `pinkwhale-logbook-SAFETY-COPY-from-${day}.json`, 'Logbook safety copy');
      if (s.map) setTimeout(() => saveJson({ format: 'pinkwhale-map', version: 1, exported: s.at, state: s.map.st || {}, album: s.map.album || {}, full: s.map.full || {} }, `pinkwhale-map-copy-${day}.json`, 'Map safety copy'), 800);
    };
  });
}

render().catch(e => {
  if (card) card.innerHTML = '<div class="card-title"><h3>Safety copy of your logbook and map</h3></div><p class="muted">Could not check this device. Your logbook is not affected. Use “Download my backup” in the logbook instead.</p>';
  console.warn('Pinkwhale safety copy:', e);
});
