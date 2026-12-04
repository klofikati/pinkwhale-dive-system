// Shared dive core tests (issue #20, Stage 0 + Stage 1a).
// One reader/writer for "pinkwhale-logbook" in /shared/dive-core/logbook-store.js, used by /logbook/, /divemap/, /diver/.
// Serves ./site on localhost with synthetic data only. Run from the repo root: node tests/run_dive_core.cjs
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const PORT = 8773, BASE = `http://127.0.0.1:${PORT}`;
const JPEG = n => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'fixtures', 'photos', 'p' + n + '.jpg')).toString('base64');
let pass = 0, fail = 0;
const ok = (c, n, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c || !x ? '' : ' :: ' + x)); c ? pass++ : fail++; };
const seedOnboarding = c => c.addInitScript(() => { try { if (!localStorage.getItem('pwc_onboarding_v1')) localStorage.setItem('pwc_onboarding_v1', JSON.stringify({ onboardingComplete: true, primaryRole: 'certified_diver', roles: ['certified_diver'] })); } catch (e) {} });
const dbNames = p => p.evaluate(async () => (await indexedDB.databases()).map(d => d.name));
const errsOf = p => { const e = []; p.on('pageerror', x => e.push(String(x))); return e; };
const closeDialogs = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 700));
  const browser = await chromium.launch();
  const ctxOf = async o => { const c = await browser.newContext({ serviceWorkers: 'block', ...(o || {}) }); c.setDefaultTimeout(15000); await seedOnboarding(c); return c; };
  try {
    // C1 every page loads the core first, with no errors
    { const c = await ctxOf();
      for (const u of ['/logbook/', '/divemap/', '/diver/']) {
        const p = await c.newPage(); const errs = errsOf(p);
        await p.goto(BASE + u); await p.waitForTimeout(900);
        ok(await p.evaluate(() => !!(window.PWDCore && window.PWDCore.logbook && window.PWDCore.logbook.readExisting)), `C1 ${u} has the shared core`);
        ok(!errs.length, `C1 ${u} no page errors`, errs.join('|')); await p.close();
      }
      await c.close(); }

    // C2 readers never create the logbook database (the map used to create an empty one)
    { const c = await ctxOf(); const p = await c.newPage();
      await p.goto(BASE + '/divemap/'); await p.waitForTimeout(1200);
      await p.goto(BASE + '/diver/'); await p.waitForTimeout(1200);
      const r = await p.evaluate(() => window.PWDCore.logbook.readExisting());
      ok(!(await dbNames(p)).includes('pinkwhale-logbook'), 'C2 map + diver visits do not create pinkwhale-logbook', (await dbNames(p)).join(','));
      ok(r.exists === false && r.missing === true && r.dives.length === 0, 'C2 readExisting reports a missing logbook');
      await c.close(); }

    // C3 one dive with 3 photos, written by the logbook page through the core, seen identically by map and diver profile
    { const c = await ctxOf(); const p = await c.newPage(); const errs = errsOf(p);
      await p.goto(BASE + '/logbook/'); await p.waitForTimeout(800); await closeDialogs(p);
      const photos = [JPEG(1), JPEG(2), JPEG(3)];
      const res = await p.evaluate(async ph => {
        const L = window.PWDCore.logbook;
        await L.openDB();
        const db = (await L.kvGet('kv', 'db')) || { app: 'pinkwhale-logbook', v: 1, settings: { units: { depth: 'm', press: 'bar', temp: 'C', weight: 'kg' }, priorDives: 4, priorHours: 0, changes: 0 }, dives: [] };
        db.dives.push({ id: 'core1', n: 5, date: '2026-12-01', site: 'Core Test Reef', loc: 'Testland', lat: '10.0012', lon: '20.0034', dtype: 'Scuba', maxd: '18', btime: '45', u: db.settings.units, updated: new Date().toISOString() });
        const okDb = await L.kvPut('kv', 'db', db);
        const okPh = await L.setDivePhotos('core1', ph);
        return { okDb, okPh, back: (await L.getDivePhotos('core1')).length };
      }, photos);
      ok(res.okDb === true && res.okPh.ok === true && res.back === 3, 'C3 core writes dive + 3 photos with verified read-back', JSON.stringify(res));
      const r = await p.evaluate(() => window.PWDCore.logbook.readExisting());
      ok(r.exists && r.dives.length === 1 && r.counts.photos === 3 && r.photoSets.core1.length === 3, 'C3 readExisting sees 1 dive, 3 photos grouped');
      ok(r.photos.core1 && r.photos['core1|1'] && r.photos['core1|2'], 'C3 store layout unchanged: cover + "id|n" keys');
      await p.reload(); await p.waitForTimeout(900); await closeDialogs(p);
      ok((await p.textContent('#lblist')).includes('Core Test Reef'), 'C3 logbook page lists the dive', (await p.textContent('#lblist')).slice(0, 200));

      const m = await c.newPage(); const merrs = errsOf(m);
      await m.goto(BASE + '/divemap/?site=' + encodeURIComponent('L10.00,20.00')); await m.waitForTimeout(1500);
      const n = await m.$$eval('#dmpanel .dmph img', a => a.length);
      ok(n === 3, 'C3 map shows all 3 logbook photos for the dive (was only the cover)', 'got ' + n);
      ok(!merrs.length, 'C3 map no page errors', merrs.join('|'));

      const d = await c.newPage(); const derrs = errsOf(d);
      await d.goto(BASE + '/diver/'); await d.waitForTimeout(1500);
      ok((await d.textContent('#statDives')).trim() === '5', 'C3 diver profile counts prior 4 + 1 logged dive', await d.textContent('#statDives'));
      ok((await d.textContent('#logbookSyncStatus')).includes('1 dive records'), 'C3 diver profile read-only connection');
      ok(!derrs.length && !errs.length, 'C3 no page errors', derrs.concat(errs).join('|'));
      await c.close(); }

    // C4 root service worker deletes only its own old versions, never other caches on the origin
    { const c = await browser.newContext({ serviceWorkers: 'allow' }); const p = await c.newPage();
      await p.goto(BASE + '/offline/');
      await p.evaluate(async () => { for (const k of ['pwds-test-app', 'pwc-tiles', 'pwc-20000101-old', 'other-cache']) { const ch = await caches.open(k); await ch.put('/__x', new Response('x')); } });
      await p.evaluate(() => navigator.serviceWorker.register('/sw.js'));
      await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(1500);
      const keys = await p.evaluate(() => caches.keys());
      ok(keys.includes('pwds-test-app') && keys.includes('pwc-tiles') && keys.includes('other-cache'), 'C4 /dive/ app cache, tiles and foreign caches kept', keys.join(','));
      ok(!keys.includes('pwc-20000101-old'), 'C4 old site cache version removed', keys.join(','));
      await c.close(); }
  } catch (e) { fail++; console.log('FAIL crashed :: ' + (e && e.stack || e)); }
  await browser.close(); server.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
