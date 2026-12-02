// M0/M1 browser tests. Serves ./site on localhost and drives Chromium.
// Run: node tests/run_m1.cjs
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FX = f => path.join(__dirname, 'fixtures', f);
const SHOTS = path.join(ROOT, 'test-output');
fs.mkdirSync(SHOTS, { recursive: true });
const PORT = 8765, BASE = `http://localhost:${PORT}`;

let pass = 0, fail = 0;
const results = [];
function ok(cond, name, extra) {
  if (cond) { pass++; results.push('PASS ' + name); } else { fail++; results.push('FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}

// Read an IndexedDB database raw inside the page (does not create it).
const readDbInPage = async (page, name) => page.evaluate(async (name) => {
  const list = indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : null;
  if (list && !list.includes(name)) return { exists: false };
  return await new Promise(res => {
    const r = indexedDB.open(name);
    r.onsuccess = () => {
      const db = r.result, out = { exists: true, version: db.version, stores: Array.from(db.objectStoreNames), data: {} };
      const names = out.stores;
      if (!names.length) { db.close(); res(out); return; }
      const t = db.transaction(names);
      names.forEach(s => { out.data[s] = {}; const c = t.objectStore(s).openCursor(); c.onsuccess = () => { const k = c.result; if (k) { out.data[s][k.key] = k.value; k.continue(); } }; });
      t.oncomplete = () => { db.close(); res(out); };
    };
    r.onerror = () => res({ exists: false, error: String(r.error) });
  });
}, name);

const dbNames = page => page.evaluate(async () => (await indexedDB.databases()).map(d => d.name).sort());

function autoAccept(page) {
  if (page._aa) return; page._aa = true;
  page.on('dialog', d => d.accept().catch(() => {}));
}

async function restoreLogbook(page, fixture) {
  autoAccept(page);
  await page.goto(BASE + '/logbook/');
  await page.waitForTimeout(400);
  await page.setInputFiles('#lbfile', fixture);
  await page.waitForSelector('#lbmerge', { state: 'visible', timeout: 5000 });
  await page.click('#lbmerge');
  await page.waitForTimeout(800);
}

async function restoreMap(page, fixture) {
  autoAccept(page);
  await page.goto(BASE + '/divemap/');
  await page.waitForTimeout(800);
  await page.setInputFiles('#dmrest', fixture);
  await page.waitForTimeout(1200);
}

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch();
  const newCtx = (o) => browser.newContext({ acceptDownloads: true, serviceWorkers: 'block', ...(o || {}) });

  try {
    // T1: a brand-new visitor opens /diver/ first. Nothing may be created in the old databases.
    {
      const ctx = await newCtx(); const page = await ctx.newPage();
      const errs = []; page.on('pageerror', e => errs.push(String(e)));
      await page.goto(BASE + '/diver/');
      await page.waitForSelector('text=Your data on this device');
      ok(await page.isVisible('text=No dives, map visits or profile were found'), 'T1 empty device shows "nothing found"');
      const names = await dbNames(page);
      ok(!names.includes('pinkwhale-logbook') && !names.includes('pinkwhale-map'), 'T1 old databases NOT created by /diver/', names.join(','));
      // then the logbook still works from scratch
      await restoreLogbook(page, FX('logbook-1-dive.json'));
      const lb = await readDbInPage(page, 'pinkwhale-logbook');
      ok(lb.exists && lb.data.kv && lb.data.kv.db && lb.data.kv.db.dives.length === 1, 'T1 logbook works normally afterwards');
      ok(!errs.length, 'T1 no page errors', errs.join(' | '));
      await ctx.close();
    }

    // T2: each logbook fixture: restore in logbook, open /diver/, check counts, snapshot, old data unchanged, backup round-trip
    for (const fx of ['logbook-1-dive.json', 'logbook-500-dives-photos.json', 'logbook-freediving.json', 'logbook-imperial.json']) {
      const src = JSON.parse(fs.readFileSync(FX(fx), 'utf8'));
      const ctx = await newCtx(); const page = await ctx.newPage();
      const errs = []; page.on('pageerror', e => errs.push(String(e)));
      await restoreLogbook(page, FX(fx));
      const before = await readDbInPage(page, 'pinkwhale-logbook');
      ok(before.data.kv.db.dives.length === src.dives.length, `T2 ${fx}: logbook restored ${src.dives.length} dives`);

      await page.goto(BASE + '/diver/');
      await page.waitForSelector('.dvstats');
      const shown = await page.$$eval('.dvstats b', bs => bs.map(b => b.textContent));
      ok(shown[0] === String(src.dives.length), `T2 ${fx}: dive count shown (${shown[0]})`);
      ok(shown[2] === String(Object.keys(src.photos).length), `T2 ${fx}: photo count shown (${shown[2]})`);

      await page.click('#dvsnap');
      await page.waitForSelector('.dvsnaps li');
      const diver = await readDbInPage(page, 'pwc-diver');
      const snaps = Object.values(diver.data.snapshots || {});
      ok(snaps.length === 1 && snaps[0].counts.dives === src.dives.length && snaps[0].logbook.db.dives.length === src.dives.length, `T2 ${fx}: safety copy holds all dives`);
      ok(snaps[0] && snaps[0].checksums && /^[0-9a-f]{64}$/.test(snaps[0].checksums.logbook || ''), `T2 ${fx}: safety copy has checksum`);
      ok(snaps[0] && Object.keys(snaps[0].logbook.photos).length === Object.keys(src.photos).length, `T2 ${fx}: safety copy holds all photos`);

      const after = await readDbInPage(page, 'pinkwhale-logbook');
      ok(JSON.stringify(after) === JSON.stringify(before), `T2 ${fx}: old logbook database byte-for-byte unchanged`);
      ok(after.version === 1, `T2 ${fx}: logbook database still version 1`);

      // backup file download in logbook format
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#dvbk')]);
      const file = path.join(SHOTS, 'dl-' + fx);
      await dl.saveAs(file);
      const back = JSON.parse(fs.readFileSync(file, 'utf8'));
      ok(back.format === 'pinkwhale-logbook' && back.version === 1, `T2 ${fx}: backup file has logbook format`);
      ok(JSON.stringify(back.dives) === JSON.stringify(before.data.kv.db.dives) && JSON.stringify(back.photos) === JSON.stringify(before.data.photos), `T2 ${fx}: backup file identical to logbook data`);

      // restore that file on a "new phone"
      const ctx2 = await newCtx(); const p2 = await ctx2.newPage();
      await restoreLogbook(p2, file);
      const fresh = await readDbInPage(p2, 'pinkwhale-logbook');
      ok(JSON.stringify(fresh.data.kv.db.dives) === JSON.stringify(before.data.kv.db.dives) && JSON.stringify(fresh.data.photos) === JSON.stringify(before.data.photos), `T2 ${fx}: backup restores fully in the logbook on another device`);
      await ctx2.close();

      // logbook page still shows dives
      await page.goto(BASE + '/logbook/');
      await page.waitForTimeout(600);
      const lbText = await page.textContent('body');
      ok(lbText.includes(src.dives.length ? (src.dives[0].site || 'Dive') : ''), `T2 ${fx}: logbook page still lists the dives`);
      ok(!errs.length, `T2 ${fx}: no page errors`, errs.join(' | '));
      await ctx.close();
    }

    // T3: map data + prototype profile
    {
      const ctx = await newCtx(); const page = await ctx.newPage();
      const errs = []; page.on('pageerror', e => errs.push(String(e)));
      await restoreLogbook(page, FX('logbook-imperial.json'));
      await restoreMap(page, FX('map-state.json'));
      await page.evaluate(p => localStorage.setItem('pwc_diver_profile_v1', p), fs.readFileSync(FX('prototype-profile.json'), 'utf8'));
      const mapBefore = await readDbInPage(page, 'pinkwhale-map');
      ok(mapBefore.exists && mapBefore.data.kv.st.custom.length === 1, 'T3 map restored with its own import');
      await page.goto(BASE + '/diver/');
      await page.waitForSelector('.dvstats');
      const shown = await page.$$eval('.dvstats b', bs => bs.map(b => b.textContent));
      ok(shown[3] === '2' && shown[4] === '1' && shown[5] === '2', 'T3 map counts shown (2 sites dived, 1 own site, 2 album photos)', shown.join(','));
      ok(await page.isVisible('text=An earlier test profile was found'), 'T3 earlier prototype profile detected');
      await page.click('#dvsnap'); await page.waitForSelector('.dvsnaps li');
      const mapAfter = await readDbInPage(page, 'pinkwhale-map');
      ok(JSON.stringify(mapAfter) === JSON.stringify(mapBefore), 'T3 old map database byte-for-byte unchanged');
      ok(await page.evaluate(() => localStorage.getItem('pwc_diver_profile_v1') !== null), 'T3 prototype profile left in place');
      // two downloads: logbook + map
      const dls = [];
      page.on('download', d => dls.push(d));
      await page.click('#dvbk'); await page.waitForTimeout(2000);
      const names = dls.map(d => d.suggestedFilename()).sort();
      ok(names.length === 2 && names[0].startsWith('pinkwhale-logbook-') && names[1].startsWith('pinkwhale-map-'), 'T3 both backup files offered', names.join(','));
      const mf = path.join(SHOTS, 'dl-map.json'); await dls.find(d => d.suggestedFilename().startsWith('pinkwhale-map')).saveAs(mf);
      const ctx2 = await newCtx(); const p2 = await ctx2.newPage();
      await restoreMap(p2, mf);
      const m2 = await readDbInPage(p2, 'pinkwhale-map');
      ok(m2.exists && JSON.stringify(m2.data.kv.st.visits) === JSON.stringify(mapBefore.data.kv.st.visits) && Object.keys(m2.data.album).length === 2, 'T3 map backup restores in the map on another device');
      await ctx2.close();
      // snapshots: max 3 kept
      for (let i = 0; i < 3; i++) { await page.click('#dvsnap'); await page.waitForTimeout(500); }
      ok((await page.$$('.dvsnaps li')).length === 3, 'T3 only the newest 3 safety copies are kept');
      // map page still works and shows the dives from the logbook
      await page.goto(BASE + '/divemap/'); await page.waitForTimeout(1200);
      ok(!errs.length, 'T3 no page errors', errs.join(' | '));
      await ctx.close();
    }

    // T4: screen sizes, no sideways scrolling, light and dark
    for (const w of [360, 390, 768, 1280]) {
      for (const theme of ['light', 'dark']) {
        const ctx = await newCtx({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 }); const page = await ctx.newPage();
        await restoreLogbook(page, FX('logbook-500-dives-photos.json'));
        await page.evaluate(t => localStorage.setItem('pwc-theme', t), theme);
        await page.goto(BASE + '/diver/'); await page.waitForSelector('.dvstats');
        await page.click('#dvsnap'); await page.waitForSelector('.dvsnaps li'); await page.waitForTimeout(3800);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        ok(over <= 0, `T4 ${w}px ${theme}: no sideways scroll`, 'overflow ' + over);
        await page.screenshot({ path: path.join(SHOTS, `diver-${w}-${theme}.png`), fullPage: true });
        await ctx.close();
      }
    }

    // T5: offline after first visit (service worker on)
    {
      const ctx = await browser.newContext({ serviceWorkers: 'allow' }); const page = await ctx.newPage();
      await page.goto(BASE + '/diver/'); await page.waitForSelector('text=Your data on this device');
      await page.evaluate(async () => { await navigator.serviceWorker.ready; });
      await page.waitForTimeout(1500);
      await page.reload(); await page.waitForTimeout(800);
      await ctx.setOffline(true);
      await page.reload();
      const okOffline = await page.waitForSelector('text=Your data on this device', { timeout: 6000 }).then(() => true).catch(() => false);
      ok(okOffline, 'T5 Diver App opens offline');
      await page.goto(BASE + '/logbook/').catch(() => {});
      ok(await page.isVisible('text=Dive Logbook').catch(() => false), 'T5 logbook still opens offline');
      await ctx.close();
    }
  } catch (e) {
    fail++; results.push('FAIL test crashed :: ' + (e && e.stack || e));
  } finally {
    await browser.close();
    server.kill();
  }
  console.log(results.join('\n'));
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
