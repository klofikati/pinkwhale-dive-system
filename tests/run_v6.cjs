// V6 browser tests. Serves ./site on localhost and drives Chromium.
// Run from the repo root: node tests/run_v6.cjs
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FX = f => path.join(__dirname, 'fixtures', f);
const OUT = path.join(ROOT, 'test-output');
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8768, BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0; const results = [];
const ok = (c, n, x) => { console.log((c?'PASS ':'FAIL ')+n+(c||!x?'':' :: '+x)); if (c) { pass++; results.push('PASS ' + n); } else { fail++; results.push('FAIL ' + n + (x ? ' :: ' + x : '')); } };

const readDb = (page, name) => page.evaluate(async (name) => {
  const list = (await indexedDB.databases()).map(d => d.name);
  if (!list.includes(name)) return { exists: false };
  return await new Promise(res => {
    const r = indexedDB.open(name);
    r.onsuccess = () => {
      const db = r.result, out = { exists: true, version: db.version, data: {} }, names = Array.from(db.objectStoreNames);
      if (!names.length) { db.close(); res(out); return; }
      const t = db.transaction(names);
      names.forEach(s => { out.data[s] = {}; const c = t.objectStore(s).openCursor(); c.onsuccess = () => { const k = c.result; if (k) { out.data[s][k.key] = k.value; k.continue(); } }; });
      t.oncomplete = () => { db.close(); res(out); };
    };
  });
}, name);

function auto(page) { if (page._aa) return; page._aa = true; page.on('dialog', d => d.accept().catch(() => {})); }
async function enterDiver(page) { await page.goto(BASE + '/diver/'); const first = page.locator('[data-role=certified_diver]'); if (await first.count()) await first.click(); await page.waitForTimeout(250); }
async function restoreLogbook(page, f) { auto(page); await page.goto(BASE + '/logbook/'); await page.waitForTimeout(400); await page.setInputFiles('#lbfile', f); await page.waitForSelector('#lbmerge'); await page.click('#lbmerge'); await page.waitForTimeout(800); }
async function restoreMap(page, f) { auto(page); await page.goto(BASE + '/divemap/'); await page.waitForTimeout(800); await page.setInputFiles('#dmrest', f); await page.waitForTimeout(1200); }
const errsOf = page => { const e = []; page.on('pageerror', x => e.push(String(x))); return e; };

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch();
  const ctxOf = async o => { const c = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block', ...(o || {}) }); c.setDefaultTimeout(15000); return c; };
  try {
    // T0 role-first onboarding paths
    { const c = await ctxOf(); const p = await c.newPage(); const errs = errsOf(p);
      await p.goto(BASE + '/diver/');
      ok(await p.isVisible('[data-role=non_diver]') && await p.isVisible('[data-role=aspiring_diver]') && await p.isVisible('[data-role=certified_diver]') && await p.isVisible('[data-role=professional]') && await p.isVisible('[data-role=dive_centre]') && await p.isVisible('[data-role=association]'), 'T0 six role choices shown first');
      await p.click('[data-role=non_diver]'); await p.click('[data-goal=community]'); await p.fill('#basicForm [name=displayName]', 'Ocean Friend'); await p.click('[data-next]');
      const basic = await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_onboarding_v1')));
      ok(basic.primaryRole === 'non_diver' && basic.basic.displayName === 'Ocean Friend', 'T0 non-diver can create a lightweight community profile');
      ok(await p.isVisible('#role-home') && (await p.textContent('#role-home')).includes('community'), 'T0 non-diver receives community home, not diver dashboard');
      await p.click('#switchRole'); await p.click('[data-role=certified_diver]');
      const switched = await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_onboarding_v1')));
      ok(switched.primaryRole === 'certified_diver' && switched.roles.includes('non_diver') && await p.isVisible('#diverIdentityId'), 'T0 user can add/switch roles without losing previous role');
      ok(!errs.length, 'T0 non-diver onboarding no page errors', errs.join('|')); await c.close(); }
    { const c = await ctxOf(); const p = await c.newPage(); const errs = errsOf(p);
      await p.goto(BASE + '/diver/'); await p.click('[data-role=dive_centre]');
      await p.fill('#centreForm [name=name]', 'Test Reef Centre'); await p.fill('#centreForm [name=country]', 'Thailand'); await p.fill('#centreForm [name=region]', 'Koh Phi Phi');
      for (const value of ['PADI','SDI']) await p.locator(`#centreForm input[name=associations][value=${value}]`).evaluate(el => { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); });
      for (const selector of ['#centreForm input[name=departments][value="Scuba diving"]','#centreForm input[name=services][value="Food / drinks"]']) await p.locator(selector).evaluate(el => { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); }); await p.selectOption('#centreForm [name=responsibility_tanks]', 'dedicated'); await p.selectOption('#centreForm [name=responsibility_equipment]', 'instructors'); await p.selectOption('#centreForm [name=responsibility_food]', 'shared'); await p.click('[data-next]');
      const centre = await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_onboarding_v1')));
      ok(centre.centre.name === 'Test Reef Centre' && centre.centre.associations.length === 2 && centre.centre.departments.includes('Scuba diving') && centre.centre.services.includes('Food / drinks') && centre.centre.responsibilities.tanks === 'dedicated' && centre.centre.responsibilities.equipment === 'instructors' && centre.centre.responsibilities.food === 'shared', 'T0 centre can configure services and route each responsibility to different teams');
      await p.waitForSelector('#centreOps', {timeout:5000});
      await p.click('[data-tab=team]'); await p.click('[data-show=staff]');
      await p.fill('[data-form=staff] [name=name]', 'Rin'); await p.fill('[data-form=staff] [name=team]', 'Equipment team'); await p.fill('[data-form=staff] [name=role]', 'Equipment technician'); await p.locator('[data-form=staff] button').click();
      await p.click('[data-tab=trips]'); await p.click('[data-show=trip]');
      await p.fill('[data-form=trip] [name=customer]', 'Test Diver'); await p.fill('[data-form=trip] [name=name]', 'Morning reef booking'); await p.fill('[data-form=trip] [name=date]', '2026-12-10'); await p.fill('[data-form=trip] [name=equipment]', 'BCD M, wetsuit S'); await p.fill('[data-form=trip] [name=tanks]', '12L aluminium, Nitrox request'); await p.locator('[data-form=trip] button').click();
      const ops = await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_centre_ops_v1')));
      const booking = ops.trips[0];
      ok(booking.bookingStatus === 'pending_confirmation' && booking.customer === 'Test Diver' && booking.equipment === 'BCD M, wetsuit S' && booking.tanks === '12L aluminium, Nitrox request', 'T0 booking captures customer, equipment and tank requirements');
      ok(booking.tasks.some(t => /Equipment/.test(t.title)) && booking.tasks.some(t => /Tank/.test(t.title)) && booking.tasks.some(t => /Instructor/.test(t.title)) && booking.tasks.some(t => /paperwork/i.test(t.title)), 'T0 new booking generates equipment, tank, instructor and paperwork tasks');
      const equip = booking.tasks.find(t => /Equipment/.test(t.title));
      await p.selectOption('[data-assignee="'+booking.id+'|'+equip.id+'"]', 'Rin');
      const assigned = await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_centre_ops_v1')));
      ok(assigned.trips[0].tasks.find(t => /Equipment/.test(t.title))?.status === 'assigned', 'T0 assigning a team member moves a pending task to assigned');
      await p.click('[data-confirm="'+booking.id+'"]');
      const confirmed = await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_centre_ops_v1')));
      ok(confirmed.trips[0].bookingStatus === 'confirmed', 'T0 centre can confirm a booking separately from preparation task completion');
      ok(!errs.length, 'T0 centre onboarding no page errors', errs.join('|')); await c.close(); }
    { const c = await ctxOf(); const p = await c.newPage(); const errs = errsOf(p);
      await p.goto(BASE + '/diver/'); await p.click('[data-role=association]');
      await p.fill('#associationForm [name=name]', 'PADI'); await p.fill('#associationForm [name=region]', 'Southeast Asia'); await p.selectOption('#associationForm [name=scope]', 'regional'); await p.click('[data-next]');
      const assoc = await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_onboarding_v1')));
      ok(assoc.association.name === 'PADI' && assoc.association.scope === 'regional' && assoc.association.region === 'Southeast Asia', 'T0 association profile stores regional scope under parent organisation name');
      ok(!errs.length, 'T0 association onboarding no page errors', errs.join('|')); await c.close(); }

    // T1 empty device
    { const c = await ctxOf(); const p = await c.newPage(); const errs = errsOf(p);
      await enterDiver(p); await p.waitForTimeout(1200);
      const names = (await p.evaluate(async () => (await indexedDB.databases()).map(d => d.name)));
      ok(!names.includes('pinkwhale-logbook') && !names.includes('pinkwhale-map'), 'T1 old databases not created', names.join(','));
      ok(await p.isVisible('text=No logbook or map data on this device yet'), 'T1 safety card says nothing to copy');
      ok(await p.evaluate(() => !!document.querySelector('meta[name=robots][content=noindex]')), 'T1 noindex present');
      await restoreLogbook(p, FX('logbook-1-dive.json'));
      ok((await readDb(p, 'pinkwhale-logbook')).data.kv.db.dives.length === 1, 'T1 logbook still works afterwards');
      ok(!errs.length, 'T1 no page errors', errs.join('|')); await c.close(); }

    // T2 logbook fixtures
    for (const fx of ['logbook-500-dives-photos.json', 'logbook-freediving.json', 'logbook-imperial.json']) {
      const src = JSON.parse(fs.readFileSync(FX(fx), 'utf8'));
      const c = await ctxOf(); const p = await c.newPage(); const errs = errsOf(p);
      await restoreLogbook(p, FX(fx));
      const before = await readDb(p, 'pinkwhale-logbook');
      await enterDiver(p); await p.waitForSelector('#safetySnap');
      ok((await p.textContent('#statDives')) === String(src.dives.length + src.settings.priorDives), `T2 ${fx}: total dives shown`);
      ok((await p.textContent('#safetyCard')).includes(`Found ${src.dives.length} dives`), `T2 ${fx}: safety card counts dives`);
      await p.click('#safetySnap'); await p.waitForSelector('#safetyCard [data-dl]');
      const snaps = Object.values((await readDb(p, 'pwc-diver')).data.snapshots || {});
      ok(snaps.length === 1 && snaps[0].logbook.db.dives.length === src.dives.length && Object.keys(snaps[0].logbook.photos).length === Object.keys(src.photos).length, `T2 ${fx}: safety copy complete`);
      const after = await readDb(p, 'pinkwhale-logbook');
      ok(JSON.stringify(after) === JSON.stringify(before) && after.version === 1, `T2 ${fx}: old logbook unchanged, still v1`);
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#safetyBackup')]);
      const f = path.join(OUT, 'v6-' + fx); await dl.saveAs(f);
      const c2 = await ctxOf(); const p2 = await c2.newPage(); await restoreLogbook(p2, f);
      const fresh = await readDb(p2, 'pinkwhale-logbook');
      ok(JSON.stringify(fresh.data.kv.db.dives) === JSON.stringify(before.data.kv.db.dives) && JSON.stringify(fresh.data.photos) === JSON.stringify(before.data.photos), `T2 ${fx}: backup restores fully on another device`);
      await c2.close();
      ok(!errs.length, `T2 ${fx}: no page errors`, errs.join('|')); await c.close();
    }

    // T3 map data unchanged and backed up
    { const c = await ctxOf(); const p = await c.newPage(); const errs = errsOf(p);
      await restoreMap(p, FX('map-state.json'));
      const before = await readDb(p, 'pinkwhale-map');
      await enterDiver(p); await p.waitForSelector('#safetySnap'); await p.click('#safetySnap'); await p.waitForSelector('#safetyCard [data-dl]');
      ok(JSON.stringify(await readDb(p, 'pinkwhale-map')) === JSON.stringify(before), 'T3 map unchanged');
      const dls = []; p.on('download', d => dls.push(d)); await p.click('#safetyBackup'); await p.waitForTimeout(2000);
      ok(dls.some(d => d.suggestedFilename().startsWith('pinkwhale-map-')), 'T3 map backup file offered');
      ok(!errs.length, 'T3 no page errors', errs.join('|')); await c.close(); }

    // T4 profile behaviour
    { const c = await ctxOf(); const p = await c.newPage(); const errs = errsOf(p); auto(p);
      const old = JSON.stringify({ personal: { firstName: 'Old' }, certifications: [{ id: 'a', agency: 'PADI', qualification: 'Open Water Diver', status: 'verified' }], sharing: {} });
      await p.goto(BASE + '/'); await p.evaluate(v => localStorage.setItem('pwc_diver_profile_v1', v), old);
      await enterDiver(p); await p.waitForTimeout(800);
      ok(await p.evaluate(v => localStorage.getItem('pwc_diver_profile_v1_original') === v, old), 'T4 original old profile kept before conversion');
      const conv = await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_diver_profile_v1')));
      ok(conv.personal.firstName === 'Old' && conv.certifications[0].status === 'self', 'T4 converted profile keeps data; "verified" becomes self-declared');
      await p.click('[data-tab=health]');
      await p.check('#healthForm input[name=hasAllergies][value=yes]');
      await p.check('#healthForm input[name=allergies][value="Nuts / peanuts"]');
      await p.fill('#healthForm [name=allergyNotes]', 'Severe allergy; avoid cross-contact');
      await p.click('#healthForm button[type=submit]');
      await p.selectOption('#insuranceForm [name=status]', 'yes');
      await p.selectOption('#insuranceForm [name=type]', 'Diving accident');
      await p.fill('#insuranceForm [name=provider]', 'Test insurer');
      await p.click('#insuranceForm button[type=submit]');
      await p.selectOption('#uiLanguage', 'de');
      await p.reload(); await p.waitForTimeout(300);
      const healthSaved = await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_diver_profile_v1')));
      ok(healthSaved.health.hasAllergies === 'yes' && healthSaved.health.allergies.includes('Nuts / peanuts') && healthSaved.health.allergyNotes.includes('cross-contact'), 'T4 allergy profile saves and reloads');
      ok(healthSaved.insurance.status === 'yes' && healthSaved.insurance.type === 'Diving accident', 'T4 insurance status and type save');
      ok(healthSaved.preferences.language === 'de' && await p.inputValue('#uiLanguage') === 'de', 'T4 language preference persists');
      await p.click('[data-tab=sharing]');
      ok((await p.$$eval('#panel-sharing input[type=checkbox]', xs => xs.filter(x => x.checked).length)) === 0, 'T4 sharing all OFF by default');
      ok(!(await p.$$eval('#certForm [name=status] option', os => os.map(o => o.value))).includes('verified'), 'T4 diver cannot choose verified');
      await p.click('[data-tab=personal]'); await p.fill('#personalForm [name=firstName]', 'Ati'); await p.click('#personalForm button[type=submit]');
      await p.reload(); await p.waitForTimeout(500);
      ok((await p.inputValue('#personalForm [name=firstName]')) === 'Ati', 'T4 profile saves and reloads');
      const id1 = await p.textContent('#diverIdentityId'); await p.reload(); await p.waitForTimeout(400);
      ok(id1 === await p.textContent('#diverIdentityId') && /^PWC-/.test(id1), 'T4 Diver ID stable');
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exportTop')]);
      ok(/^pinkwhale-diver-profile-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()), 'T4 profile backup has dated file name', dl.suggestedFilename());
      ok(!errs.length, 'T4 no page errors', errs.join('|')); await c.close(); }

    // T5 widths, every tab, no sideways scroll
    for (const w of [360, 390, 768, 1280]) {
      const c = await ctxOf({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 }); const p = await c.newPage();
      await restoreLogbook(p, FX('logbook-imperial.json'));
      await enterDiver(p); await p.waitForSelector('#safetySnap');
      let worst = 0;
      for (const t of ['overview', 'personal', 'health', 'certifications', 'experience', 'equipment', 'documents', 'sharing']) {
        await p.click(`[data-tab=${t}]`);
        worst = Math.max(worst, await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth));
      }
      ok(worst <= 0, `T5 ${w}px: no sideways scroll on any tab`, 'overflow ' + worst);
      await p.click('[data-tab=overview]'); await p.screenshot({ path: path.join(OUT, `v6-${w}.png`), fullPage: true });
      await c.close();
    }

    // T6 offline
    { const c = await browser.newContext({ serviceWorkers: 'allow' }); const p = await c.newPage();
      await enterDiver(p); await p.evaluate(async () => { await navigator.serviceWorker.ready; }); await p.waitForTimeout(1500);
      await p.reload(); await p.waitForTimeout(800); await c.setOffline(true); await p.reload();
      ok(await p.waitForSelector('#safetyCard .card-title', { timeout: 6000 }).then(() => true).catch(() => false), 'T6 Diver page and safety card work offline');
      await c.close(); }
  } catch (e) { fail++; results.push('FAIL crashed :: ' + (e && e.stack || e)); }
  finally { await browser.close(); srv.kill(); }
  console.log(results.join('\\n')); console.log(`\\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
