// Standalone Dive PWA shell, same-origin data reuse, privacy and offline checks.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PORT = 8781, BASE = `http://127.0.0.1:${PORT}`;
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'logbook-1-dive.json'), 'utf8'));
let pass = 0, fail = 0;
function ok(condition, name, detail) {
  console.log((condition ? 'PASS ' : 'FAIL ') + name + (condition || !detail ? '' : ' :: ' + detail));
  condition ? pass++ : fail++;
}
async function seedLogbook(page) {
  const db = { app: 'pinkwhale-logbook', v: 1, settings: { ...fixture.settings, welcomed: true }, dives: fixture.dives };
  await page.evaluate(async ({ db, photos }) => {
    await new Promise((resolve, reject) => {
      const r = indexedDB.open('pinkwhale-logbook', 1);
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv');
        if (!r.result.objectStoreNames.contains('photos')) r.result.createObjectStore('photos');
      };
      r.onerror = () => reject(r.error);
      r.onsuccess = () => {
        const t = r.result.transaction(['kv', 'photos'], 'readwrite');
        t.objectStore('kv').put(db, 'db');
        Object.keys(photos || {}).forEach(k => t.objectStore('photos').put(photos[k], k));
        t.oncomplete = () => { r.result.close(); resolve(); };
        t.onerror = () => reject(t.error);
      };
    });
  }, { db, photos: fixture.photos });
}
(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 500));
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'allow' });
    context.setDefaultTimeout(20000);
    const page = await context.newPage();
    const googleRequests = [];
    page.on('request', req => {
      if (/googleapis\.com|google\.com|gstatic\.com|fonts\.googleapis\.com|translate\.google\.com/i.test(req.url())) googleRequests.push(req.url());
    });

    await page.goto(BASE + '/');
    await seedLogbook(page);
    await page.evaluate(() => {
      localStorage.setItem('pwc_diver_profile_v1', JSON.stringify({ meta: { diverId: 'PWC-TEST-001' }, personal: { preferredName: 'Test', firstName: 'Test', lastName: 'Diver' }, certifications: [{ id: 'cert-padi', agency: 'PADI', qualification: 'Open Water Diver', status: 'self', issueDate: '2022-06-01' }, { id: 'cert-ssi', agency: 'SSI', qualification: 'Advanced Adventurer', status: 'pending', centre: 'Blue Reef' }] }));
      localStorage.setItem('pwc_date_format', 'mdy');
    });
    await page.evaluate(async () => {
      await caches.open('pwds-old-test');
      await caches.open('pwc-keep-test');
      await caches.open('foreign-keep-test');
    });
    googleRequests.length = 0;

    await page.goto(BASE + '/dive/');
    await page.waitForSelector('#lb');
    await page.waitForFunction(() => document.querySelector('#lblist')?.textContent.includes("Mary's Place"));
    ok(await page.title() === 'Pinkwhale Dive', 'D1 standalone app has its own title');
    ok(await page.locator('.dive-brand').innerText().then(t => t.includes('Pinkwhale') && t.includes('Dive')), 'D1 standalone brand appears');
    ok(await page.locator('.dive-nav [data-view]').count() === 4, 'D1 bottom navigation has Log, Map, Profile and Settings');
    ok(await page.locator('.top').count() === 0 && await page.locator('body > footer').count() === 0, 'D1 PWC website header and footer are not embedded');
    ok(await page.locator('#lblist').innerText().then(t => t.includes("Mary's Place")), 'D2 existing local logbook appears in the standalone app');
    ok(await page.locator('#lbnew').count() === 1, 'D2 mounted logbook controls are active');

    const manifest = await page.evaluate(async () => {
      const link = document.querySelector('link[rel="manifest"]');
      const r = await fetch(link.href);
      return r.ok ? r.json() : null;
    });
    ok(!!manifest && manifest.id === '/dive/' && manifest.scope === '/dive/' && manifest.start_url === '/dive/', 'D3 manifest id, scope and start URL are isolated to /dive/');
    ok(!!manifest && manifest.name === 'Pinkwhale Dive' && manifest.icons.some(i => i.sizes === '512x512'), 'D3 manifest has its own app name and high-resolution icon');
    ok(!!manifest && manifest.shortcuts?.some(x => x.url === '/dive/?view=map'), 'D3 manifest includes a map shortcut');

    await page.click('.dive-nav [data-view="map"]');
    await page.waitForSelector('#pm');
    ok(await page.locator('#pm').count() === 1 && await page.locator('#dmadd').count() === 1, 'D4 map screen mounts inside the standalone shell');
    ok(await page.locator('#dm #dmdlg').count() === 1, 'D4 map dialog is included inside the mounted screen root');
    await page.click('.dive-nav [data-view="profile"]');
    ok(await page.locator('.dive-placeholder h1').innerText() === 'My diver profile', 'D4 profile tab opens');
    ok(await page.locator('.dive-profile-summary b').nth(0).innerText() === 'Test Diver', 'D4 profile reads the existing local display name');
    ok(await page.locator('.dive-profile-summary b').nth(1).innerText() === 'PWC-TEST-001', 'D4 profile reads the existing Diver ID');
    ok(await page.locator('.dive-profile-summary b').nth(2).innerText() === '2', 'D4 profile reads the existing qualification count across agencies');
    ok(await page.locator('.dive-cert-card').count() === 2, 'D4 profile lists qualifications from multiple agencies');
    ok(await page.locator('.dive-cert-card').nth(0).innerText().then(t => t.includes('PADI') && t.includes('Open Water Diver') && t.includes('Self-declared · not verified')), 'D4 PADI qualification is displayed without implying verification');
    ok(await page.locator('.dive-cert-card').nth(1).innerText().then(t => t.includes('SSI') && t.includes('Advanced Adventurer') && t.includes('Evidence added · awaiting review')), 'D4 SSI qualification retains its pending-review status');
    await page.click('.dive-nav [data-view="settings"]');
    ok(await page.locator('.dive-placeholder h1').innerText() === 'Settings', 'D4 settings tab opens');
    await page.waitForSelector('#dive-settings-form');
    await page.waitForFunction(() => document.querySelector('#dive-date-format')?.value === 'mdy');
    ok(await page.locator('#dive-date-format').inputValue() === 'mdy', 'D4 settings reads the existing date-format key');
    ok(await page.locator('#dive-settings-form [name="depth"]').inputValue() === 'm', 'D4 settings reads existing metric logbook units');
    await page.click('[data-dive-theme="dark"]');
    ok(await page.evaluate(() => localStorage.getItem('pwc-theme')) === 'dark' && await page.locator('html').getAttribute('data-theme') === 'dark', 'D4 appearance setting reuses the existing PWC theme key');
    await page.click('[data-dive-theme="auto"]');
    ok(await page.evaluate(() => localStorage.getItem('pwc-theme')) === 'auto', 'D4 system appearance selection persists to the existing key');
    await page.selectOption('#dive-date-format', 'ymd');
    await page.selectOption('#dive-settings-form [name="depth"]', 'ft');
    await page.selectOption('#dive-settings-form [name="press"]', 'psi');
    await page.selectOption('#dive-settings-form [name="temp"]', 'F');
    await page.selectOption('#dive-settings-form [name="weight"]', 'lb');
    await page.click('#dive-settings-form button[type="submit"]');
    await page.waitForFunction(() => document.getElementById('dive-settings-status')?.textContent.includes('Saved'));
    const settingsSaved = await page.evaluate(async () => {
      await PWDCore.logbook.openDB();
      const db = await PWDCore.logbook.kvGet('kv', 'db');
      return { date: localStorage.getItem('pwc_date_format'), units: db && db.settings && db.settings.units, dives: db && db.dives && db.dives.length };
    });
    ok(settingsSaved.date === 'ymd', 'D4 date format writes the existing date-format key');
    ok(settingsSaved.units && settingsSaved.units.depth === 'ft' && settingsSaved.units.press === 'psi' && settingsSaved.units.temp === 'F' && settingsSaved.units.weight === 'lb', 'D4 unit settings update the existing logbook DB settings');
    ok(settingsSaved.dives === 1, 'D4 saving central units preserves all existing dives');

    await page.click('.dive-nav [data-view="log"]');
    await page.waitForSelector('#lb');
    await page.waitForFunction(() => document.querySelector('#lblist')?.textContent.includes("Mary's Place"));
    ok(await page.locator('#lblist').innerText().then(t => t.includes("Mary's Place")), 'D5 switching screens preserves the same local logbook');
    await page.waitForFunction(() => navigator.serviceWorker.getRegistration('/dive/').then(r => !!r && !!r.active));
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const sw = await page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration('/dive/');
      const keys = await caches.keys();
      return { scope: r && r.scope, script: r && r.active && r.active.scriptURL, keys };
    });
    ok(!!sw.scope && sw.scope.endsWith('/dive/'), 'D6 Dive PWA service worker has the /dive/ scope');
    ok(!!sw.script && sw.script.endsWith('/dive/sw.js'), 'D6 dedicated Dive service worker controls the app');
    ok(sw.keys.some(k => k.startsWith('pwds-')) && !sw.keys.includes('pwds-old-test'), 'D6 Dive worker creates its own cache and cleans only old pwds caches');
    ok(sw.keys.includes('pwc-keep-test') && sw.keys.includes('foreign-keep-test'), 'D6 Dive worker preserves PWC and foreign caches');

    ok(googleRequests.length === 0, 'D7 standalone app makes no Google or Translate requests', googleRequests.join(', '));

    // Ensure the dedicated worker controls the next launch, then prove offline navigation + template fetch.
    await page.reload();
    await page.waitForSelector('#lb');
    await page.waitForFunction(() => !!navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL.endsWith('/dive/sw.js'));
    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector('#lb');
    await page.waitForFunction(() => document.querySelector('#lblist')?.textContent.includes("Mary's Place"));
    ok(await page.locator('#lblist').innerText().then(t => t.includes("Mary's Place")), 'D8 app shell and existing dives load offline');
    await page.click('.dive-nav [data-view="map"]');
    await page.waitForSelector('#pm');
    ok(await page.locator('#pm').count() === 1, 'D8 map screen mounts offline from cached template and modules');
    await context.setOffline(false);

    await context.close();
  } catch (error) {
    fail++;
    console.log('FAIL crashed :: ' + (error && error.stack || error));
  }
  await browser.close();
  server.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
