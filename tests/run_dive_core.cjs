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
// Test-only fault injection: on pages opened with ?pwdAbort=1, every readonly cursor on the logbook "photos" store aborts its transaction.
const abortReads = c => c.addInitScript(() => {
  if (!/[?&]pwdAbort=1/.test(location.search)) return;
  const orig = IDBObjectStore.prototype.openCursor;
  IDBObjectStore.prototype.openCursor = function () {
    const req = orig.apply(this, arguments);
    const t = this.transaction;
    if (this.name === 'photos' && t.db.name === 'pinkwhale-logbook' && t.mode === 'readonly') setTimeout(() => { try { t.abort(); } catch (e) {} }, 0);
    return req;
  };
});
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

    // C5 an aborted logbook read is reported as a failure by every consumer, never as an empty or valid logbook (ChatGPT review on PR #22)
    { const c = await ctxOf(); await abortReads(c); const p = await c.newPage();
      await p.goto(BASE + '/logbook/'); await p.waitForTimeout(800); await closeDialogs(p);
      await p.evaluate(async ph => { const L = window.PWDCore.logbook; await L.openDB();
        const db = (await L.kvGet('kv', 'db')) || { app: 'pinkwhale-logbook', v: 1, settings: { units: { depth: 'm', press: 'bar', temp: 'C', weight: 'kg' }, priorDives: 0, priorHours: 0, changes: 0 }, dives: [] };
        db.dives.push({ id: 'ab1', n: 1, date: '2026-12-02', site: 'Abort Reef', lat: '11.0012', lon: '21.0034', dtype: 'Scuba', maxd: '12', btime: '40', updated: new Date().toISOString() });
        await L.kvPut('kv', 'db', db); await L.setDivePhotos('ab1', ph); }, [JPEG(1), JPEG(2)]);

      const q = await c.newPage(); await q.goto(BASE + '/logbook/?pwdAbort=1'); await q.waitForTimeout(500);
      const r = await q.evaluate(() => window.PWDCore.logbook.readExisting());
      ok(!!r.error, 'C5 core readExisting returns an error when the read aborts', JSON.stringify({ e: r.error, n: r.dives.length }));
      await q.close();

      const m = await c.newPage(); const merrs = errsOf(m);
      await m.goto(BASE + '/divemap/?pwdAbort=1&site=' + encodeURIComponent('L11.00,21.00')); await m.waitForTimeout(1500);
      ok(await m.isVisible('#dmlogerr'), 'C5 map shows "logbook could not be read" instead of an empty logbook');
      ok((await m.$$eval('#dmpanel .dmph img', a => a.length)) === 0, 'C5 map shows no partial logbook photos');
      ok(!merrs.length, 'C5 map no page errors', merrs.join('|'));
      const m2 = await c.newPage(); await m2.goto(BASE + '/divemap/?site=' + encodeURIComponent('L11.00,21.00')); await m2.waitForTimeout(1500);
      ok(!(await m2.isVisible('#dmlogerr')) && (await m2.$$eval('#dmpanel .dmph img', a => a.length)) === 2, 'C5 control: normal read shows both photos and no warning');
      await m.close(); await m2.close();

      const d = await c.newPage();
      await d.goto(BASE + '/diver/?pwdAbort=1'); await d.waitForTimeout(1800);
      const legacy = await d.evaluate(() => import('/diver/js/core/legacy.js').then(mod => mod.readLogbook()).then(x => ({ resolved: true, dives: x.dives.length, raw: !!x.raw }), e => ({ rejected: String(e) })));
      ok(!!legacy.rejected && /Logbook read failed/.test(legacy.rejected), 'C5 safety-copy reader rejects instead of returning a partial snapshot', JSON.stringify(legacy));
      const fbAbort = await d.evaluate(() => { const keep = window.PWDCore; window.PWDCore = undefined;
        return import('/diver/js/core/legacy.js').then(mod => mod.readLogbook()).then(x => ({ resolved: true, dives: x.dives.length }), e => ({ rejected: String(e) })).finally(() => { window.PWDCore = keep; }); });
      ok(!!fbAbort.rejected && /Logbook read failed/.test(fbAbort.rejected), 'C5 fallback reader (core not loaded) also rejects on an aborted read', JSON.stringify(fbAbort));
      ok((await d.textContent('#safetyCard')).includes('Could not check this device'), 'C5 safety card says it could not check (no partial copy offered)');
      ok((await d.textContent('#logbookConnectionText')).includes('Could not safely read'), 'C5 diver profile shows read-failed state');
      await d.close();
      const f = await c.newPage(); await f.goto(BASE + '/diver/'); await f.waitForTimeout(1200);
      const fbOk = await f.evaluate(() => { const keep = window.PWDCore; window.PWDCore = undefined;
        return import('/diver/js/core/legacy.js').then(mod => mod.readLogbook()).then(x => ({ dives: x.dives.length, photos: x.counts.photos, raw: !!x.raw, error: x.error }), e => ({ rejected: String(e) })).finally(() => { window.PWDCore = keep; }); });
      ok(fbOk.dives === 1 && fbOk.photos === 2 && fbOk.raw && !fbOk.error, 'C5 fallback reader (core not loaded) reads a healthy logbook read-only', JSON.stringify(fbOk));
      ok(await f.evaluate(async () => (await indexedDB.databases()).some(x => x.name === 'pinkwhale-logbook' && x.version === 1)), 'C5 logbook database still version 1 after both readers');
      await f.close(); await c.close(); }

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
