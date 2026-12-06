// Stage 5d data safety in the standalone app: backup status, browser storage keep-data state, iPhone "bring your logbook in".
// Read-only feature: these checks also prove that opening Settings writes nothing. Run from the repo root: node tests/run_dive_safety.cjs
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '..'), PORT = 8786, BASE = `http://127.0.0.1:${PORT}`;
let pass = 0, fail = 0;
const ok = (c, n, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c || !x ? '' : ' :: ' + x)); c ? pass++ : fail++; };
const JPEG = n => 'data:image/jpeg;base64,/9j/' + 'A'.repeat(20 + n);
const DAY = 864e5;

const setupDone = c => c.addInitScript(() => { try { if (!localStorage.getItem('pwc_dive_setup_v1')) localStorage.setItem('pwc_dive_setup_v1', JSON.stringify({ done: true, how: 'test' })); } catch (e) {} });
// Test-only fault injection (same as run_dive_core C5): with ?pwdAbort=1 every readonly cursor on the logbook photos store aborts.
const abortReads = c => c.addInitScript(() => {
  if (!/[?&]pwdAbort=1/.test(location.search)) return;
  const orig = IDBObjectStore.prototype.openCursor;
  IDBObjectStore.prototype.openCursor = function () {
    const req = orig.apply(this, arguments), t = this.transaction;
    if (this.name === 'photos' && t.db.name === 'pinkwhale-logbook' && t.mode === 'readonly') setTimeout(() => { try { t.abort(); } catch (e) {} }, 0);
    return req;
  };
});
const seed = (p, settings, nDives, photos) => p.evaluate(async ({ settings, nDives, photos }) => {
  const dives = Array.from({ length: nDives }, (_, i) => ({ id: 'sd' + i, n: i + 1, date: '2026-11-0' + (i + 1), site: 'Site ' + (i + 1), u: { depth: 'm', press: 'bar', temp: 'C', weight: 'kg' } }));
  await new Promise((resolve, reject) => {
    const r = indexedDB.open('pinkwhale-logbook', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('photos'); };
    r.onerror = () => reject(r.error);
    r.onsuccess = () => { const t = r.result.transaction(['kv', 'photos'], 'readwrite');
      t.objectStore('kv').put({ app: 'pinkwhale-logbook', v: 1, settings: Object.assign({ units: { depth: 'm', press: 'bar', temp: 'C', weight: 'kg' }, welcomed: true, changes: 0, lastBackup: null }, settings), dives }, 'db');
      Object.keys(photos || {}).forEach(k => t.objectStore('photos').put(photos[k], k));
      t.oncomplete = () => { r.result.close(); resolve(); }; t.onerror = () => reject(t.error); };
  });
}, { settings, nDives, photos });
const rawDb = p => p.evaluate(() => window.PWDCore.logbook.readExisting().then(r => JSON.stringify(r.raw)));
const openSettings = async (p, q) => { await p.goto(BASE + '/dive/?view=settings' + (q || '')); await p.waitForSelector('#dive-safety'); await p.waitForFunction(() => document.querySelector('#dive-safety-backup').getAttribute('data-level') !== 'checking'); };
const level = p => p.getAttribute('#dive-safety-backup', 'data-level');
const text = p => p.innerText('#dive-safety-backup');

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 600));
  const browser = await chromium.launch();
  try {
    // B1 empty device: says so, offers restore, creates no database just by looking
    { const c = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 360, height: 740 } }); c.setDefaultTimeout(15000); await setupDone(c);
      const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
      await openSettings(p);
      ok(await level(p) === 'empty' && /No dives on this device yet/.test(await text(p)), 'B1 empty device says no dives yet and points to restore', await text(p));
      ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 360, 'B1 data safety section fits a 360 px phone');
      const pl = await p.getAttribute('#dive-safety-persist', 'data-level');
      ok(['ok', 'due', 'unknown'].includes(pl) && (await p.innerText('#dive-safety-persist')).length > 20, 'B1 browser keep-data state is shown', pl);
      const btnHidden = await p.locator('#dive-persist').isHidden();
      ok(pl === 'ok' ? btnHidden : true, 'B1 "ask to keep" button hidden when the browser already keeps the data');
      if (!btnHidden) { await p.click('#dive-persist'); await p.waitForTimeout(400); ok(['ok', 'due'].includes(await p.getAttribute('#dive-safety-persist', 'data-level')), 'B1 asking the browser updates the line (granted or politely refused)'); }
      else ok(true, 'B1 (button not shown in this browser, nothing to click)');
      ok(/MB|GB/.test(await p.innerText('#dive-safety-usage')), 'B1 storage use is shown', await p.innerText('#dive-safety-usage'));
      ok(await p.innerText('#dive-backup-now') === 'Open logbook backup' && await p.innerText('#dive-restore-now') === 'Open logbook restore', 'B1 buttons say they open the logbook (owner review)');
      ok(/Tap it there to save or choose your backup file/.test(await p.innerText('#dive-safety')), 'B1 helper text says one more tap is needed in the logbook');
      await p.click('#dive-restore-now'); await p.waitForSelector('#lb #lbimp');
      await p.waitForFunction(() => document.querySelector('#lbimp').classList.contains('lbpulse'), null, { timeout: 4000 }).catch(() => {});
      ok(await p.evaluate(() => document.querySelector('#lbimp').classList.contains('lbpulse')), 'B1 "Open logbook restore" opens the logbook with Restore highlighted');
      ok(await p.evaluate(() => location.pathname + location.search) === '/dive/', 'B1 the do= link is cleaned up after use');
      ok(!errs.length, 'B1 no page errors', errs.join(' | '));
      await c.close(); }

    // B2 old backup (45 days) -> due; B3 recent but 6 changes -> due; B4 today -> ok; B5 never -> due. Settings writes nothing.
    const cases = [
      ['B2', { lastBackup: new Date(Date.now() - 45 * DAY).toISOString(), changes: 2 }, 3, { sd0: JPEG(1) }, 'due', /3 dives and 1 photo\. Last backup 45 days ago, 2 changes since then\./],
      ['B3', { lastBackup: new Date(Date.now() - 3 * DAY).toISOString(), changes: 6 }, 2, {}, 'due', /2 dives\. Last backup 3 days ago, 6 changes since then\./],
      ['B4', { lastBackup: new Date().toISOString(), changes: 0 }, 1, {}, 'ok', /^1 dive\. Last backup today\.$/],
      ['B5', { lastBackup: null, changes: 4 }, 2, { sd0: JPEG(1), 'sd0|1': JPEG(2) }, 'due', /2 dives and 2 photos on this device and no backup yet/],
    ];
    for (const [id, s, n, ph, want, re] of cases) {
      const c = await browser.newContext({ serviceWorkers: 'block' }); c.setDefaultTimeout(15000); await setupDone(c);
      const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
      await p.goto(BASE + '/app/'); await seed(p, s, n, ph);
      await p.goto(BASE + '/dive/?view=settings'); await p.waitForFunction(() => window.PWDCore && PWDCore.logbook);
      const before = await rawDb(p);
      await openSettings(p);
      ok(await level(p) === want && re.test(await text(p)), id + ' backup status ' + want, await level(p) + ' :: ' + await text(p));
      await p.waitForTimeout(300);
      ok(await rawDb(p) === before, id + ' opening Settings changed nothing in the logbook');
      if (id === 'B5') {
        // B6 "Open logbook backup" opens the logbook with Back up highlighted, no welcome dialog
        await p.click('#dive-backup-now'); await p.waitForSelector('#lb #lbexp');
        await p.waitForFunction(() => document.querySelector('#lbexp').classList.contains('lbpulse'), null, { timeout: 4000 }).catch(() => {});
        ok(await p.evaluate(() => document.querySelector('#lbexp').classList.contains('lbpulse')), 'B6 "Open logbook backup" opens the logbook with Back up highlighted');
        ok(await p.locator('#lbwelcome[open]').count() === 0, 'B6 no welcome dialog in the way');
      }
      ok(!errs.length, id + ' no page errors', errs.join(' | '));
      await c.close();
    }

    // B7 read error: shows "could not read", never "no dives"
    { const c = await browser.newContext({ serviceWorkers: 'block' }); c.setDefaultTimeout(15000); await setupDone(c); await abortReads(c);
      const p = await c.newPage();
      await p.goto(BASE + '/app/'); await seed(p, { lastBackup: null }, 2, { sd0: JPEG(1) });
      await openSettings(p, '&pwdAbort=1');
      ok(await level(p) === 'error' && /Could not read the logbook/.test(await text(p)) && !/No dives/.test(await text(p)), 'B7 a failed read says "could not read", not "no dives"', await text(p));
      await c.close(); }

    // B10 persistent storage granted: wording must not sound like a guarantee or a backup (owner review on PR #31)
    { const c = await browser.newContext({ serviceWorkers: 'block' }); c.setDefaultTimeout(15000); await setupDone(c);
      await c.addInitScript(() => { try { navigator.storage.persisted = () => Promise.resolve(true); } catch (e) {} });
      const p = await c.newPage(); await openSettings(p);
      await p.waitForFunction(() => document.querySelector('#dive-safety-persist').getAttribute('data-level') === 'ok');
      const t = await p.innerText('#dive-safety-persist');
      ok(/persistent storage/.test(t) && /automatic cleanup/.test(t) && /It is not a backup/.test(t) && !/even when/.test(t), 'B10 granted message says it helps against automatic cleanup and is not a backup', t);
      ok(await p.locator('#dive-persist').isHidden(), 'B10 no "ask" button once granted');
      await c.close(); }

    // B8 iPhone Home Screen app with empty storage: explains and offers restore; B9 same with dives: no warning
    for (const withDives of [false, true]) {
      const c = await browser.newContext({ serviceWorkers: 'block', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', viewport: { width: 390, height: 800 } });
      c.setDefaultTimeout(15000); await setupDone(c);
      await c.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
      const p = await c.newPage();
      if (withDives) { await p.goto(BASE + '/app/'); await seed(p, { lastBackup: null }, 1, {}); }
      await p.goto(BASE + '/dive/'); await p.waitForSelector('#lb'); await p.waitForTimeout(500);
      if (!withDives) {
        ok(await p.isVisible('#dive-ios-warning') && /keeps its own storage, separate from Safari/.test(await p.innerText('#dive-ios-warning')), 'B8 iPhone Home Screen app with no logbook explains the separate storage');
        await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); // the logbook's own first-visit units dialog (setup was skipped in this test)
        await p.click('#dive-ios-restore'); await p.waitForTimeout(1000);
        ok(await p.evaluate(() => document.querySelector('#lbimp') && document.querySelector('#lbimp').classList.contains('lbpulse')), 'B8 its button opens the logbook with Restore highlighted');
      } else ok(await p.isHidden('#dive-ios-warning'), 'B9 no iPhone warning when the logbook has dives');
      await c.close();
    }
  } catch (e) { ok(false, 'crashed', String(e && e.stack || e)); }
  finally { await browser.close(); server.kill(); }
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
