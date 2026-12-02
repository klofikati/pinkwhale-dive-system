/* M1 screen: "Your data on this device". Reads the old logbook and map, shows what was found,
   and makes the safety copy before the Diver App stores anything of its own. */
import { esc, fmtDate, fmtDateTime, fmtBytes, stamp, saveJson, toast } from '../core/ui.js';
import { scan, takeSnapshot, listSnapshots, getSnapshot } from '../core/snapshot.js';
import { logbookBackupFile, mapBackupFile } from '../core/legacy.js';
import { openDiverDB } from '../core/db.js';

function lastDive(dives) {
  let best = '';
  dives.forEach(d => { if (d && d.date && d.date > best) best = d.date; });
  return best;
}

function daysSince(iso) {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return isNaN(t) ? null : Math.floor((Date.now() - t) / 864e5);
}

async function storageInfo() {
  const out = { usage: null, quota: null, persisted: null };
  try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); out.usage = e.usage; out.quota = e.quota; } } catch (e) { /* ignore */ }
  try { if (navigator.storage && navigator.storage.persisted) out.persisted = await navigator.storage.persisted(); } catch (e) { /* ignore */ }
  return out;
}

function stat(n, label) { return `<div><b>${esc(n)}</b><span>${esc(label)}</span></div>`; }

export async function render(el) {
  el.innerHTML = '<p class="dvmute">Looking for your dives on this device…</p>';

  let dbOk = true;
  try { await openDiverDB(); } catch (e) { dbOk = false; }

  const [{ lb, mp, proto }, st] = await Promise.all([scan(), storageInfo()]);
  const snaps = dbOk ? await listSnapshots() : [];
  const s = lb.settings || {};
  const prior = Number(s.priorDives) || 0;
  const last = lastDive(lb.dives);
  const bk = daysSince(s.lastBackup);
  const nothing = !lb.counts.dives && !prior && !mp.counts.sitesVisited && !mp.counts.customSites && !mp.counts.albumPhotos && !proto.exists;

  let h = '';

  if (!dbOk) {
    h += `<div class="dvwarn"><b>This browser is not letting the Diver App save anything.</b> This often happens in private or incognito mode. Your logbook is still safe. Open this page in a normal browser window to use the Diver App.</div>`;
  }

  h += `<section class="dvcard"><h2>Your data on this device</h2>`;
  if (nothing) {
    h += `<p>No dives, map visits or profile were found in this browser yet.</p>
      <p class="dvmute">If you logged dives before on another phone or browser, or cleared your browser data, restore them in the <a href="/logbook/?do=restore">logbook</a> from your backup file.</p>`;
  } else {
    h += `<div class="dvstats">
      ${stat(lb.counts.dives, 'Dives in the logbook')}
      ${stat(prior, 'Earlier dives (not logged)')}
      ${stat(lb.counts.photos, 'Logbook photos')}
      ${stat(mp.counts.sitesVisited, 'Map sites dived')}
      ${stat(mp.counts.customSites, 'Your own map sites')}
      ${stat(mp.counts.albumPhotos, 'Album photos')}
    </div>`;
    const lines = [];
    if (last) lines.push(`Last logged dive: <b>${fmtDate(last)}</b>`);
    if (s.name) lines.push(`Name in logbook: <b>${esc(s.name)}</b>`);
    if (s.cert) lines.push(`Certification in logbook: <b>${esc(s.cert)}</b>${s.certNo ? ' (' + esc(s.certNo) + ')' : ''}`);
    if (lb.counts.dives) lines.push(bk === null ? '<span class="dvhot">The logbook has never been backed up.</span>' : `Last logbook backup: ${bk === 0 ? 'today' : bk + ' days ago'}`);
    if (proto.exists) lines.push('An earlier test profile was found. It will be offered for import in the next update.');
    if (lines.length) h += '<ul class="dvlist">' + lines.map(l => '<li>' + l + '</li>').join('') + '</ul>';
  }
  h += `<p class="dvbtns"><a class="dvb" href="/logbook/">Open logbook</a><a class="dvb sky" href="/divemap/">Open dive map</a></p></section>`;

  // Safety copy
  h += `<section class="dvcard" id="dvsafety"><h2>Safety copy</h2>`;
  if (!snaps.length) {
    h += `<p>Before the Diver App saves anything, it keeps a full copy of your logbook and map on this device. Your logbook and map themselves are never changed by the Diver App.</p>`;
  } else {
    h += `<p>Copies kept on this device (the newest 3):</p><ul class="dvsnaps">` + snaps.map(x =>
      `<li><div><b>${fmtDateTime(x.at)}</b><br><span class="dvmute">${esc(x.counts.dives)} dives, ${esc(x.counts.photos)} logbook photos, ${esc(x.counts.albumPhotos)} album photos</span></div>
       <button type="button" class="dvb sm grey" data-dl="${esc(x.id)}">Download</button></li>`).join('') + '</ul>';
  }
  h += `<p class="dvbtns">
      <button type="button" class="dvb pink" id="dvsnap"${dbOk ? '' : ' disabled'}>${snaps.length ? 'Make a new safety copy' : 'Make the safety copy'}</button>
      <button type="button" class="dvb" id="dvbk"${(lb.exists || mp.exists) ? '' : ' disabled'}>Download backup files</button></p>
    <p class="dvmute">Backup files are saved in the same format as the logbook and map, so you can restore them there on any phone. A copy on this phone does not help if the phone is lost: keep a backup file somewhere else too (email to yourself, Google Drive).</p>
  </section>`;

  // Storage
  h += `<section class="dvcard"><h2>Storage on this device</h2><ul class="dvlist">
      <li>Space used by this site: <b>${fmtBytes(st.usage)}</b>${st.quota ? ' of about ' + fmtBytes(st.quota) : ''}</li>
      <li>Protected from automatic clean-up: <b>${st.persisted === null ? 'unknown' : (st.persisted ? 'yes' : 'not yet')}</b></li>
    </ul><p class="dvmute">Everything stays in this browser on this device. Nothing is uploaded.</p></section>`;

  // Coming next
  h += `<section class="dvcard"><h2>Coming next</h2><ol class="dvlist">
      <li>Your diver profile and emergency contact</li><li>Certifications from every agency, with card photos</li>
      <li>Diving history and statistics</li><li>Equipment and gear sets</li><li>Personal documents</li>
      <li>Privacy and your shareable diver card</li><li>One-tap full backup</li></ol></section>`;

  el.innerHTML = h;

  const btn = el.querySelector('#dvsnap');
  if (btn) btn.onclick = async () => {
    btn.disabled = true; btn.textContent = 'Saving the copy…';
    try {
      const snap = await takeSnapshot(snaps.length ? 'manual' : 'first-run');
      try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* ignore */ }
      toast(`Safety copy saved: ${snap.counts.dives} dives.`);
    } catch (e) {
      toast('Could not save the copy: ' + (e && e.message ? e.message : e));
    }
    render(el);
  };

  const bkb = el.querySelector('#dvbk');
  if (bkb) bkb.onclick = async () => {
    if (lb.exists) await saveJson(logbookBackupFile(lb), `pinkwhale-logbook-${stamp()}.json`, 'My dive logbook backup');
    if (mp.exists) setTimeout(() => saveJson(mapBackupFile(mp), `pinkwhale-map-${stamp()}.json`, 'My dive map backup'), 800);
  };

  el.querySelectorAll('[data-dl]').forEach(b => {
    b.onclick = async () => {
      const snap = await getSnapshot(b.dataset.dl);
      if (!snap) return;
      const day = (snap.at || '').slice(0, 10);
      if (snap.logbook) await saveJson({ format: 'pinkwhale-logbook', version: 1, exported: snap.at, settings: (snap.logbook.db && snap.logbook.db.settings) || {}, dives: (snap.logbook.db && snap.logbook.db.dives) || [], photos: snap.logbook.photos || {} }, `pinkwhale-logbook-copy-${day}.json`, 'Logbook safety copy');
      if (snap.map) setTimeout(() => saveJson({ format: 'pinkwhale-map', version: 1, exported: snap.at, state: snap.map.st || {}, album: snap.map.album || {}, full: snap.map.full || {} }, `pinkwhale-map-copy-${day}.json`, 'Map safety copy'), 800);
    };
  });
}
