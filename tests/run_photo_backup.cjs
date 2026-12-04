// Logbook photo backup / restore regression tests (photo-backup bug, Dec 2026).
// Serves ./site on localhost and drives Chromium with synthetic dives and photos only.
// Run from the repo root: node tests/run_photo_backup.cjs
const { chromium, devices } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FX = f => path.join(__dirname, 'fixtures', f);
const PH = i => FX('photos/p' + i + '.jpg');
const OUT = path.join(ROOT, 'test-output', 'photo-backup');
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8771, BASE = `http://localhost:${PORT}`;
const LEGACY_HTML = fs.readFileSync(FX('logbook-page-before-photo-fix.html'), 'utf8');
let pass = 0, fail = 0;
const ok = (c, n, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c || !x ? '' : ' :: ' + x)); c ? pass++ : fail++; };

const photosIn = page => page.evaluate(() => new Promise(res => {
  const r = indexedDB.open('pinkwhale-logbook');
  r.onsuccess = () => { const out = {}, t = r.result.transaction('photos'), c = t.objectStore('photos').openCursor();
    c.onsuccess = () => { const k = c.result; if (k) { out[k.key] = k.value; k.continue(); } };
    t.oncomplete = () => { r.result.close(); res(out); }; };
}));
const divesIn = page => page.evaluate(() => new Promise(res => {
  const r = indexedDB.open('pinkwhale-logbook');
  r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('db'); g.onsuccess = () => { r.result.close(); res((g.result || {}).dives || []); }; };
}));
const closeDialogs = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));

async function openLogbook(ctx, url) {
  const p = await ctx.newPage(); p.errs = []; p.dlgs = [];
  p.on('pageerror', e => p.errs.push(String(e)));
  p.on('dialog', d => { p.dlgs.push(d.message()); d.accept().catch(() => {}); });
  await p.goto(BASE + (url || '/logbook/')); await p.waitForTimeout(700); await closeDialogs(p);
  return p;
}
async function newDive(p, site, photos) {
  await closeDialogs(p);
  await p.click('text=+ New dive'); await p.waitForSelector('#lbphoto', { state: 'attached' });
  await p.fill('input[name=site]', site);
  if (photos.length) { await p.setInputFiles('#lbphoto', photos.map(PH)); await p.waitForFunction(n => document.querySelectorAll('#lbphwrap img').length === n, photos.length); }
  await p.click('#lbsave'); await p.waitForSelector('#svok'); await p.click('#svok');
}
async function exportFile(p, name) {
  await closeDialogs(p);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => document.getElementById('lbexp').click())]);
  const f = path.join(OUT, name); await dl.saveAs(f); await p.waitForSelector('#lbinfo[open]');
  return { file: f, json: JSON.parse(fs.readFileSync(f, 'utf8')), summary: await p.textContent('#lbinfo') };
}
async function restore(p, file, mode) {
  await closeDialogs(p);
  await p.setInputFiles('#lbfile', file); await p.waitForSelector('#lbmerge');
  const preview = await p.textContent('#lbimpform');
  await p.click(mode === 'replace' ? '#lbrepl' : '#lbmerge');
  await p.waitForSelector('#lbimpok', { timeout: 20000 });
  return { preview, report: await p.textContent('#lbimpform') };
}
const writeJson = (name, o) => { const f = path.join(OUT, name); fs.writeFileSync(f, JSON.stringify(o)); return f; };
const dataUrl = i => 'data:image/jpeg;base64,' + fs.readFileSync(PH(i)).toString('base64');

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch();
  const ctxOf = async o => { const c = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block', ...(o || {}) });
    c.setDefaultTimeout(15000);
    await c.route('**/legacy-logbook/', r => r.fulfill({ contentType: 'text/html', body: LEGACY_HTML }));
    await c.route(/translate\.google|fonts\.g/, r => r.abort());
    return c; };
  try {
    // P1 laptop -> phone round trip with several photos per dive
    const lap = await ctxOf(); const L = await openLogbook(lap);
    await newDive(L, 'Two photos', [1, 2]);
    await newDive(L, 'One photo', [3]);
    await newDive(L, 'Three photos', [4, 5, 1]);
    await newDive(L, 'No photo', []);
    const lapPh = await photosIn(L), lapDives = await divesIn(L);
    ok(Object.keys(lapPh).length === 6, 'P1 laptop stores 6 photos for 4 dives', Object.keys(lapPh).join(','));
    const two = lapDives.find(d => d.site === 'Two photos'), three = lapDives.find(d => d.site === 'Three photos');
    ok(lapPh[two.id] && lapPh[two.id + '|1'] && !lapPh[two.id + '|2'], 'P1 second photo added without replacing the first');
    const ex = await exportFile(L, 'laptop.json');
    ok(ex.json.counts && ex.json.counts.photos === 6 && ex.json.counts.dives === 4, 'P1 export counts 4 dives / 6 photos');
    ok(Object.keys(ex.json.photos).length === 6 && Object.keys(ex.json.photos).every(k => ex.json.photos[k] === lapPh[k]), 'P1 export holds every photo byte-for-byte');
    ok(/4 dives/.test(ex.summary) && /6 photos/.test(ex.summary) && /on 3 dives/.test(ex.summary), 'P1 export summary shows dives, photos and size', ex.summary);
    ok(!L.errs.length, 'P1 laptop: no page errors', L.errs.join('|'));

    const phone = await ctxOf({ ...devices['Pixel 7'] }); const P = await openLogbook(phone);
    const r1 = await restore(P, ex.file);
    ok(/4 dives/.test(r1.preview) && /6 photos/.test(r1.preview), 'P1 restore preview shows photo count', r1.preview);
    ok(/Backup restored/.test(r1.report) && /6 restored and checked/.test(r1.report), 'P1 restore report counts photos', r1.report);
    const phPh = await photosIn(P);
    ok(Object.keys(lapPh).every(k => phPh[k] === lapPh[k]) && Object.keys(phPh).length === 6, 'P1 phone photos identical to laptop (keys + bytes)');
    await P.reload(); await P.waitForTimeout(900); await closeDialogs(P);
    await P.click(`.lbdive[data-id="${three.id}"]`); await P.waitForSelector('#lbvph img');
    ok((await P.$$eval('#lbvph img', a => a.length)) === 3 && /3 photos/.test(await P.textContent('#lbvph')), 'P1 phone shows all 3 photos of a dive after reload');
    ok((await P.$$eval('#lblist img.th:not([hidden])', a => a.length)) === 3, 'P1 list thumbnails for the 3 dives with photos');

    // P2 duplicate restore: no duplicates, nothing lost
    await closeDialogs(P);
    const r2 = await restore(P, ex.file);
    ok((await divesIn(P)).length === 4 && Object.keys(await photosIn(P)).length === 6, 'P2 restoring the same file twice adds no duplicates');
    ok(/0 restored/.test(r2.report) && /6 already on this device/.test(r2.report), 'P2 report says photos already here', r2.report);

    // P3 remove one photo of three; the other two stay
    await closeDialogs(L);
    await L.click(`.lbdive[data-id="${three.id}"]`); await L.waitForSelector('#lbview [data-v=edit]'); await L.click('#lbview [data-v=edit]');
    await L.waitForFunction(() => document.querySelectorAll('#lbphwrap img').length === 3);
    await L.click('#lbphwrap [data-phrm="1"]'); await L.click('#lbsave'); await L.waitForSelector('#svok'); await L.click('#svok');
    const afterRm = await photosIn(L);
    ok(afterRm[three.id] === lapPh[three.id] && afterRm[three.id + '|1'] === lapPh[three.id + '|2'] && !afterRm[three.id + '|2'], 'P3 removing photo 2 keeps photos 1 and 3 in order');
    ok(afterRm[two.id] === lapPh[two.id], 'P3 other dives untouched');

    // P4 merge an OLDER backup: the device keeps its newer dive and photo, gains the file's photo, loses nothing
    const now = new Date().toISOString(), old = '2026-01-01T00:00:00.000Z';
    const dev = { format: 'pinkwhale-logbook', version: 1, settings: {}, dives: [{ id: 'mergeX', n: 1, date: '2026-12-01', site: 'Here newer', updated: now }], photos: { mergeX: dataUrl(1) } };
    const fil = { format: 'pinkwhale-logbook', version: 1, settings: {}, dives: [{ id: 'mergeX', n: 1, date: '2026-12-01', site: 'File older', updated: old }], photos: { mergeX: dataUrl(2) } };
    const m = await ctxOf(); const M = await openLogbook(m);
    await restore(M, writeJson('m-dev.json', dev)); await restore(M, writeJson('m-file.json', fil));
    const mp = await photosIn(M), md = await divesIn(M);
    ok(md[0].site === 'Here newer', 'P4 newer dive details on the device win');
    ok(mp.mergeX === dataUrl(1) && mp['mergeX|1'] === dataUrl(2), 'P4 device photo NOT overwritten by older file photo; file photo added after it');

    // P5 legacy one-photo backup (existing 500-dive fixture) restores fully
    const legacy = JSON.parse(fs.readFileSync(FX('logbook-500-dives-photos.json'), 'utf8'));
    const g = await ctxOf(); const G = await openLogbook(g);
    const r5 = await restore(G, FX('logbook-500-dives-photos.json'));
    const gp = await photosIn(G);
    ok(Object.keys(legacy.photos).every(k => gp[k] === legacy.photos[k]) && Object.keys(gp).length === Object.keys(legacy.photos).length, 'P5 legacy backup: every photo restored byte-for-byte');
    ok(new RegExp(Object.keys(legacy.photos).length + ' restored and checked').test(r5.report), 'P5 legacy report counts photos', r5.report);

    // P6 damaged file: bad photo entry + wrong count + safety-copy flag are shown, good photos still restore
    const bad = { format: 'pinkwhale-logbook', version: 1, source: 'diver-safety-copy', exported: '2026-11-30T10:00:00Z', counts: { dives: 2, photos: 3 }, settings: {},
      dives: [{ id: 'b1', n: 1, date: '2026-11-01', site: 'Good' }, { id: 'b2', n: 2, date: '2026-11-02', site: 'Bad' }],
      photos: { b1: dataUrl(3), b2: 'not-an-image', 'b1|1': 12345 } };
    const d6 = await ctxOf(); const D = await openLogbook(d6);
    const r6 = await restore(D, writeJson('damaged.json', bad));
    ok(/2 photo entries are damaged/.test(r6.preview), 'P6 preview warns about damaged photos', r6.preview);
    ok(/says it holds 3 photos, but only 1/.test(r6.preview), 'P6 preview warns about missing photos');
    ok(/older safety copy/.test(r6.preview), 'P6 preview flags an older safety copy');
    ok(/1 restored and checked/.test(r6.report) && /2 damaged photo entries/.test(r6.report), 'P6 report shows restored and skipped', r6.report);
    ok((await photosIn(D)).b1 === dataUrl(3), 'P6 good photo restored');

    // P7 storage failure during restore is reported, never shown as success
    const f7 = await ctxOf(); const F = await openLogbook(f7);
    await F.evaluate(() => { const orig = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, k) { if (this.name === 'photos') throw new DOMException('Simulated full storage', 'QuotaExceededError'); return orig.call(this, v, k); }; });
    const r7 = await restore(F, ex.file);
    ok(!/Backup restored/.test(r7.report) && /could NOT be saved/.test(r7.report) && /QuotaExceededError/.test(r7.report), 'P7 failed photo writes are reported', r7.report);
    ok((await divesIn(F)).length === 4, 'P7 dives are still saved');

    // P8 compatibility with the page before this fix (same device, same database)
    const c8 = await ctxOf(); const N = await openLogbook(c8);
    await restore(N, ex.file);
    const O = await openLogbook(c8, '/legacy-logbook/');
    ok((await O.$$eval('#lblist img.th:not([hidden])', a => a.length)) === 3, 'P8 old page still shows a cover photo for each dive');
    const [odl] = await Promise.all([O.waitForEvent('download'), O.evaluate(() => document.getElementById('lbexp').click())]);
    const of = path.join(OUT, 'old-page-export.json'); await odl.saveAs(of);
    const oj = JSON.parse(fs.readFileSync(of, 'utf8'));
    ok(Object.keys(oj.photos).length === 6, 'P8 old page backs up all 6 photos (extra photos kept as extra keys)');
    const c8b = await ctxOf(); const N2 = await openLogbook(c8b);
    await restore(N2, of);
    const n2 = await photosIn(N2);
    ok(Object.keys(lapPh).every(k => n2[k] === lapPh[k]), 'P8 old-page backup restores every photo in the new page');
    ok(!P.errs.length && !N.errs.length && !N2.errs.length && !M.errs.length && !D.errs.length && !G.errs.length, 'P8 no page errors', [P, N, N2, M, D, G].map(x => x.errs.join('|')).join('|'));
    // P9 Replace: the device ends up with exactly the file's dives and photos
    const r9 = await restore(M, ex.file, 'replace');
    const p9 = await photosIn(M);
    ok((await divesIn(M)).length === 4 && Object.keys(p9).length === 6 && !p9.mergeX && Object.keys(lapPh).every(k => p9[k] === lapPh[k]), 'P9 Replace leaves exactly the backup\'s dives and photos', r9.report);
    // P10 a real asynchronous IndexedDB request error (ConstraintError event) is reported as a failure
    const c10 = await ctxOf(); const E = await openLogbook(c10);
    await E.evaluate(() => { const orig = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, k) {
      if (this.name !== 'photos') return orig.call(this, v, k);
      this.add(v, k); return this.add(v, k); }; }); // 2nd add fires a ConstraintError request error event
    const r10 = await restore(E, ex.file);
    ok(!/Backup restored/.test(r10.report) && /could NOT be saved/.test(r10.report) && /ConstraintError/.test(r10.report), 'P10 async IndexedDB request error is reported, not shown as success', r10.report);

    // P11 Replace stops visibly when the old photos cannot be removed, and changes nothing
    const c11 = await ctxOf(); const Q = await openLogbook(c11);
    await restore(Q, writeJson('m-dev.json', dev));
    const before11 = { d: await divesIn(Q), p: await photosIn(Q) };
    await Q.evaluate(() => { IDBObjectStore.prototype.clear = function () { this.add('x', 'clash'); return this.add('x', 'clash'); }; });
    const r11 = await restore(Q, ex.file, 'replace');
    const after11 = { d: await divesIn(Q), p: await photosIn(Q) };
    ok(/Restore NOT finished/.test(r11.report) && /Replace stopped/.test(r11.report), 'P11 Replace reports that old photos could not be removed', r11.report);
    ok(JSON.stringify(after11) === JSON.stringify(before11), 'P11 nothing on the device was changed');
    // P12 Merge: if reading a dive's existing photos fails, nothing is written for it and the device photos stay
    const c12 = await ctxOf(); const Z = await openLogbook(c12);
    const zDev = { format: 'pinkwhale-logbook', version: 1, settings: {}, dives: [{ id: 'readX', n: 1, date: '2026-12-01', site: 'Device', updated: old }], photos: { readX: dataUrl(1), 'readX|1': dataUrl(2) } };
    const zFile = { format: 'pinkwhale-logbook', version: 1, settings: {}, dives: [{ id: 'readX', n: 1, date: '2026-12-01', site: 'File newer', updated: now }], photos: { readX: dataUrl(3) } };
    await restore(Z, writeJson('z-dev.json', zDev));
    const z0 = await photosIn(Z);
    await Z.evaluate(() => { const orig = IDBObjectStore.prototype.openCursor; IDBObjectStore.prototype.openCursor = function (q) {
      const r = orig.apply(this, arguments); if (this.name === 'photos' && q instanceof IDBKeyRange) this.transaction.abort(); return r; }; });
    const r12 = await restore(Z, writeJson('z-file.json', zFile));
    await Z.evaluate(() => location.reload()); await Z.waitForTimeout(900);
    ok(JSON.stringify(await photosIn(Z)) === JSON.stringify(z0), 'P12 device photos byte-for-byte unchanged when the read fails during Merge');
    ok(!/Backup restored/.test(r12.report) && /could not be read/.test(r12.report), 'P12 failed read is reported', r12.report);
    // P13 Replace: if the new logbook record fails to save (after the photo clear would succeed), nothing is lost
    const c13 = await ctxOf(); const K = await openLogbook(c13);
    await restore(K, writeJson('m-dev.json', dev));
    const before13 = { d: await divesIn(K), p: await photosIn(K) };
    await K.evaluate(() => { const orig = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, k) {
      if (this.name === 'kv') { this.add(v, 'db'); return this.add(v, 'db'); } // async ConstraintError on the kv write
      return orig.call(this, v, k); }; });
    const r13 = await restore(K, ex.file, 'replace');
    await K.evaluate(() => location.reload()); await K.waitForTimeout(900);
    const after13 = { d: await divesIn(K), p: await photosIn(K) };
    ok(/Restore NOT finished/.test(r13.report) && /new logbook could not be saved/.test(r13.report), 'P13 Replace reports the failed logbook save', r13.report);
    ok(JSON.stringify(after13) === JSON.stringify(before13), 'P13 original dives and every original photo byte-for-byte intact');
    ok((await K.$$eval('#lblist .lbdive', a => a.length)) === 1, 'P13 page shows the original logbook after reload');
  } catch (e) { ok(false, 'unexpected error', e && e.stack); }
  finally { await browser.close(); srv.kill(); }
  console.log(`\n${pass} passed, ${fail} failed`);
  fs.writeFileSync(path.join(OUT, 'results.txt'), `${pass} passed, ${fail} failed\n`);
  process.exit(fail ? 1 : 0);
})();
