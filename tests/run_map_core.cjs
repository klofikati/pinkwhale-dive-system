// Shared dive-map storage core tests (Stage 1b).
// Synthetic records only; verifies the legacy pinkwhale-map v1 DB and backup remain compatible.
// Run from repo root: node tests/run_map_core.cjs
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
const PORT = 8775, BASE = `http://127.0.0.1:${PORT}`;
const OUT = path.join(ROOT, 'test-output', 'map-core');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, n, detail) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c || !detail ? '' : ' :: ' + detail)); c ? pass++ : fail++; };
const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==';

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 700));
  const browser = await chromium.launch();
  const context = async () => browser.newContext({ acceptDownloads: true, serviceWorkers: 'block' });
  try {
    // M1 the map page loads the extracted adapter before its application code
    const c1 = await context(), p1 = await c1.newPage(), errors = [];
    p1.on('pageerror', e => errors.push(String(e)));
    await p1.goto(BASE + '/divemap/'); await p1.waitForTimeout(900);
    ok(await p1.evaluate(() => !!(window.PWDCore && window.PWDCore.map && window.PWDCore.map.openDB)), 'M1 map page exposes shared map core');
    ok(!errors.length, 'M1 map page has no JavaScript errors', errors.join('|'));

    // M2 exact legacy schema: same database name, version and stores
    const schema = await p1.evaluate(async () => {
      const M = window.PWDCore.map; await M.openDB();
      const r = await new Promise((resolve, reject) => { const q = indexedDB.open('pinkwhale-map'); q.onsuccess = () => resolve(q.result); q.onerror = () => reject(q.error); });
      const out = { name: r.name, version: r.version, stores: Array.from(r.objectStoreNames).sort() }; r.close(); return out;
    });
    ok(schema.name === 'pinkwhale-map' && schema.version === 1, 'M2 keeps the existing database name and v1 (no migration)', JSON.stringify(schema));
    ok(JSON.stringify(schema.stores) === JSON.stringify(['album','full','kv']), 'M2 keeps the three existing object stores', JSON.stringify(schema.stores));

    // M3 map state, album metadata and original image bytes round-trip through the shared adapter
    const seed = await p1.evaluate(async image => {
      const M = window.PWDCore.map;
      const state = { app: 'pinkwhale-map', v: 1, visits: { reefA: { n: 2 } }, custom: [{ id: 'customA', n: 'Synthetic Reef', la: 10, lo: 20 }], centers: [], rates: {}, changes: 3, lastBackup: null };
      const rec = { id: 'photoA', site: 'customA', date: '2026-12-04', cap: 'Synthetic test photo', tags: ['test'], th: image, added: 1 };
      return { a: await M.put('kv', 'st', state), b: await M.put('album', 'photoA', rec), c: await M.put('full', 'photoA', image) };
    }, jpeg);
    ok(seed.a && seed.b && seed.c, 'M3 adapter writes state, album and full-size photo');
    const read = await p1.evaluate(async () => {
      const M = window.PWDCore.map;
      const state = await M.get('kv', 'st'), album = await M.get('album', 'photoA'), full = await M.get('full', 'photoA');
      return { state, album, full, allAlbum: await M.all('album'), status: M.status() };
    });
    ok(read.state.custom[0].id === 'customA' && read.state.visits.reefA.n === 2, 'M3 state read-back preserves custom sites and visit counts');
    ok(read.album.cap === 'Synthetic test photo' && read.full === jpeg && read.allAlbum.photoA.id === 'photoA', 'M3 album and original photo read back unchanged');
    ok(read.status.database === 'pinkwhale-map' && read.status.version === 1 && !read.status.memoryFallback, 'M3 adapter reports IndexedDB mode and schema');

    // M4 export remains the exact legacy format; restore into a separate browser context
    await p1.reload(); await p1.waitForTimeout(900);
    const [download] = await Promise.all([p1.waitForEvent('download'), p1.click('#dmexp')]);
    const backupPath = path.join(OUT, 'pinkwhale-map-compat.json');
    await download.saveAs(backupPath);
    const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    ok(backup.format === 'pinkwhale-map' && backup.version === 1 && backup.state.custom[0].id === 'customA', 'M4 export keeps format pinkwhale-map v1 and state fields');
    ok(backup.album.photoA.cap === 'Synthetic test photo' && backup.full.photoA === jpeg, 'M4 export includes both album metadata and full image data');

    const c2 = await context(), p2 = await c2.newPage(), dialogs = [];
    p2.on('dialog', async d => { dialogs.push(d.message()); await d.accept(); });
    p2.on('pageerror', e => errors.push(String(e)));
    await p2.goto(BASE + '/divemap/'); await p2.waitForTimeout(800);
    await p2.setInputFiles('#dmrest', backupPath); await p2.waitForTimeout(900);
    const restored = await p2.evaluate(async () => {
      const M = window.PWDCore.map;
      return { state: await M.get('kv', 'st'), album: await M.get('album', 'photoA'), full: await M.get('full', 'photoA') };
    });
    ok(dialogs.some(x => /Add the backup/.test(x)) && dialogs.some(x => /Backup restored/.test(x)), 'M4 legacy restore prompts and completes', dialogs.join(' | '));
    ok(restored.state.custom[0].id === 'customA' && restored.album.cap === 'Synthetic test photo' && restored.full === jpeg, 'M4 restore preserves site, album and full-size photo bytes');
    ok(!errors.length, 'M4 map backup round-trip has no JavaScript errors', errors.join('|'));

    // M5 delete is scoped to the selected record and does not alter the map state
    const deleted = await p2.evaluate(async () => {
      const M = window.PWDCore.map;
      const d = await M.del('album', 'photoA');
      return { d, album: await M.get('album', 'photoA'), full: await M.get('full', 'photoA'), state: await M.get('kv', 'st') };
    });
    ok(deleted.d && deleted.album === undefined && deleted.state.custom[0].id === 'customA', 'M5 delete removes only the selected album record');
    await c1.close(); await c2.close();
  } catch (e) { fail++; console.log('FAIL crashed :: ' + (e && e.stack || e)); }
  await browser.close(); server.kill();
  console.log(`\\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();