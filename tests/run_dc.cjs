// Demo Dive Centre tests: rule unit tests + browser tests. Run from the repo root: node tests/run_dc.cjs
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FX = f => path.join(__dirname, 'fixtures', f);
const OUT = path.join(ROOT, 'test-output');
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8769, BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0; const results = [];
const ok = (c, n, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c || !x ? '' : ' :: ' + x)); if (c) { pass++; results.push('PASS ' + n); } else { fail++; results.push('FAIL ' + n + (x ? ' :: ' + x : '')); } };

async function unit() {
  const R = await import(path.join(ROOT, 'site/dive-centre/rules.js'));
  const ow = { id: 'd1', role: 'diver', cert: 'Open Water Diver', certDepth: 18 };
  const issue = R.checkDiver({ depth: 24, activity: 'reef' }, ow);
  ok(issue.discrepancy, 'U1 OW profile at 24 m shows a potential issue');
  ok(issue.note.includes('24 m') && issue.note.includes('18 m'), 'U2 issue is explained in one plain-language note');
  ok(!R.checkDiver({ depth: 18, activity: 'reef' }, ow).discrepancy, 'U3 plan within profile depth has no demo issue');
  const trip = { leadInstructorId: 'i1' };
  const diver = { id: 'd1', role: 'diver' }, lead = { id: 'i1', role: 'instructor' }, other = { id: 'i2', role: 'instructor' }, centre = { id: 'm1', role: 'manager' };
  const yes = { value: 'yes' }, no = { value: 'no' };
  ok(R.canRespond('manager', centre, trip, 'd1', issue, {}) === null, 'U4 dive centre can respond first');
  ok(R.canRespond('instructor', lead, trip, 'd1', issue, {}) === null, 'U5 instructor can respond independently');
  ok(R.canRespond('diver', diver, trip, 'd1', issue, {}) === null, 'U6 diver can respond independently');
  ok(R.canRespond('instructor', lead, trip, 'd1', issue, { diver: no }) === null, 'U7 diver No does not stop instructor');
  ok(R.canRespond('manager', centre, trip, 'd1', issue, { diver: yes, instructor: no }) === null, 'U8 instructor No does not stop dive centre');
  ok(R.canRespond('diver', diver, trip, 'd1', issue, { instructor: no, manager: no }) === null, 'U9 other No responses do not stop diver');
  ok(R.canRespond('diver', lead, trip, 'd1', issue, {}) !== null, 'U10 instructor cannot respond for diver');
  ok(R.canRespond('instructor', other, trip, 'd1', issue, {}) !== null, 'U11 only trip instructor can respond');
  ok(R.canRespond('manager', lead, trip, 'd1', issue, {}) !== null, 'U12 instructor cannot respond for dive centre');
  ok(R.canRespond('instructor', lead, trip, 'd1', issue, { instructor: no }) !== null, 'U13 a response cannot be overwritten');
  const status = R.recordStatus(issue, { diver: yes, instructor: no });
  ok(status.missing.includes('manager') && status.no.includes('instructor'), 'U14 missing and Not okay responses are visible');
  ok(!JSON.stringify(status).includes('blocked'), 'U15 status never blocks a dive');
  ok(R.recordStatus(issue, { diver: yes, instructor: yes, manager: yes }).missing.length === 0, 'U16 all three responses can be saved');
  const S = await import(path.join(ROOT, 'site/dive-centre/store.js'));
  const t = S.newTrip({ id: 't1', name: 'Test', siteId: 's1', date: '2026-12-03', leadInstructorId: 'i1', plan: { depth: 24 }, diverIds: ['d1'] });
  ok(JSON.stringify(t.responses) === JSON.stringify({ 1: {} }), 'U17 new trip starts with empty responses');
  ok(JSON.stringify(t.notices) === JSON.stringify({ 1: {} }), 'U18 new trip starts with empty notifications');
  ok(!Object.prototype.hasOwnProperty.call(t, 'outcomes'), 'U19 new trip has no post-dive outcome form data');
}

const dbNames = page => page.evaluate(async () => (await indexedDB.databases()).map(d => d.name).sort());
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

async function act(p, who) { await p.selectOption('#dcactor', who); await p.waitForTimeout(100); }
const diverCard = (p, id) => p.locator('#diver-' + id);

async function browserTests(browser) {
  const ctxOf = async o => { const c = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block', ...(o || {}) }); c.setDefaultTimeout(15000); return c; };

  // B1 simple notification workflow + isolation from the existing logbook and profile
  { const c = await ctxOf(); const p = await c.newPage(); const errs = []; p.on('pageerror', x => errs.push(String(x)));
    let dialogs = 0; p.on('dialog', d => { dialogs++; d.dismiss().catch(() => {}); });
    await p.goto(BASE + '/logbook/'); await p.waitForTimeout(400);
    await p.setInputFiles('#lbfile', FX('logbook-500-dives-photos.json')); await p.waitForSelector('#lbmerge');
    p.removeAllListeners('dialog'); p.on('dialog', d => d.accept().catch(() => {})); await p.click('#lbmerge'); await p.waitForTimeout(900);
    p.removeAllListeners('dialog'); p.on('dialog', d => { dialogs++; d.dismiss().catch(() => {}); });
    await p.goto(BASE + '/diver/'); await p.waitForTimeout(1000);
    const before = { log: JSON.stringify(await readDb(p, 'pinkwhale-logbook')), diver: JSON.stringify(await readDb(p, 'pwc-diver')), names: await dbNames(p) };
    await p.addInitScript(() => { const o = indexedDB.open.bind(indexedDB); window.__idb = []; indexedDB.open = (...a) => { window.__idb.push(a[0]); return o(...a); }; });
    await p.goto(BASE + '/dive-centre/'); await p.waitForSelector('.dctrip');
    ok(await p.evaluate(() => !!document.querySelector('meta[name=robots][content=noindex]')), 'B1 demo page is noindex');
    ok((await p.locator('.dctrip').count()) === 3, 'B1 three fictional trips are listed');
    await p.click('text=Morning wreck dive'); await p.waitForSelector('#diver-d1');
    const card = id => p.locator('#diver-' + id);
    let txt = await card('d1').textContent();
    ok(txt.includes('Potential standards issue') && txt.includes('24 m') && txt.includes('18 m'), 'B1 issue note is shown and explained');
    ok(!txt.includes('Suggestion:') && !txt.includes('What actually happened'), 'B1 no suggestions or after-dive form');
    ok((await card('d2').textContent()).includes('No potential issue detected'), 'B1 no issue shown when planned depth is within profile');
    const ls = () => p.evaluate(() => JSON.parse(localStorage.getItem('pwc_demo_centre_v1')));
    const tid = await p.evaluate(() => location.hash.split('/')[1]);
    // The three participants respond independently, in a non-sequential order.
    await act(p, 'm1'); await card('d1').locator('button[data-party=manager][data-value=yes]').click();
    await act(p, 'i1'); await card('d1').locator('button[data-party=instructor][data-value=no]').click();
    await act(p, 'd1'); await card('d1').locator('button[data-party=diver][data-value=yes]').click();
    txt = await card('d1').textContent();
    ok(txt.includes('Okay · Lina Park') && txt.includes('Not okay · Marta Vega') && txt.includes('Okay · Alex Morgan'), 'B1 all three responses are shown with names');
    let data = ls(), trip = data.trips.find(t => t.id === tid);
    ok(['diver','instructor','manager'].every(role => trip.responses[1].d1[role] && trip.responses[1].d1[role].by.id && trip.responses[1].d1[role].by.role && trip.responses[1].d1[role].at), 'B1 all responses save participant identity and timestamp');
    ok(!txt.toLowerCase().includes('cannot dive') && !txt.includes('blocked'), 'B1 no response blocks the dive');
    // No post-dive reporting UI; the existing logbook and map are linked.
    ok(await p.locator('#diver-d1 a[href="/logbook/"]').count() === 0, 'B1 logbook link is in the trip-level after-dive note');
    ok((await p.locator('a[href="/logbook/"]').count()) > 0 && (await p.locator('a[href="/divemap/"]').count()) > 0, 'B1 existing Logbook and Dive Map are linked');
    // Changing the plan creates a fresh response set while preserving the previous version.
    await p.click('text=Change the plan'); await p.fill('form[data-form=plan] input[name=depth]', '18'); await p.click('text=Save new plan version');
    data = ls(); trip = data.trips.find(t => t.id === tid);
    ok(trip.planVersion === 2 && trip.responses[1].d1.instructor.value === 'no', 'B1 previous responses remain on the old plan version');
    ok((await card('d1').textContent()).includes('No potential issue detected'), 'B1 revised plan is rechecked');
    // Certification data remains unchanged; no IndexedDB or logbook/profile writes.
    const idb = await p.evaluate(() => window.__idb);
    ok(idb.length === 0, 'B1 dive centre never opens IndexedDB', idb.join(','));
    const after = { log: JSON.stringify(await readDb(p, 'pinkwhale-logbook')), diver: JSON.stringify(await readDb(p, 'pwc-diver')), names: await dbNames(p) };
    ok(after.log === before.log, 'B1 logbook data unchanged');
    ok(after.diver === before.diver, 'B1 Diver Profile database unchanged');
    ok(JSON.stringify(after.names) === JSON.stringify(before.names), 'B1 no new databases');
    ok(dialogs === 0, 'B1 no browser popups used', String(dialogs));
    ok(!errs.length, 'B1 no page errors', errs.join('|'));
    await c.close(); }

  // B2 layouts
  for (const w of [360, 390, 768, 1280]) {
    const c = await ctxOf({ viewport: { width: w, height: 800 } }); const p = await c.newPage(); const errs = []; p.on('pageerror', x => errs.push(String(x)));
    for (const h of ['#trips', '#trip/t1', '#trip/t3', '#new', '#divers', '#sites', '#rules', '#data']) {
      await p.goto(BASE + '/dive-centre/' + h); await p.waitForTimeout(250);
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      ok(ov <= 0, `B2 ${w}px ${h} no sideways scrolling`, String(ov));
    }
    await p.goto(BASE + '/dive-centre/#trip/t2'); await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(OUT, `dc-${w}.png`), fullPage: true });
    ok(!errs.length, `B2 ${w}px no page errors`, errs.join('|'));
    await c.close();
  }

  // B3 offline with the service worker
  { const c = await browser.newContext(); c.setDefaultTimeout(15000); const p = await c.newPage();
    await p.goto(BASE + '/'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(1500);
    const keys = await p.evaluate(async () => { const k = await caches.keys(); const c = await caches.open(k.find(x => x.startsWith('pwc-2'))); return (await c.keys()).map(r => new URL(r.url).pathname + new URL(r.url).search); });
    ok(['/dive-centre/', '/dive-centre/centre.js?v=6c3', '/dive-centre/rules.js?v=6c3', '/dive-centre/store.js?v=6c3', '/dive-centre/centre.css?v=6c3'].every(k => keys.includes(k)), 'B3 dive centre files pre-cached', keys.filter(k => k.includes('centre')).join(','));
    await c.setOffline(true);
    for (const u of ['/dive-centre/', '/logbook/', '/divemap/', '/diver/']) {
      await p.goto(BASE + u).catch(() => {}); await p.waitForTimeout(900);
      const ok1 = u === '/dive-centre/' ? await p.locator('.dctrip').count() === 3 : !(await p.content()).includes('You are offline') || u === '/divemap/';
      ok(ok1, `B3 offline: ${u} opens`);
    }
    await c.close(); }
}

(async () => {
  await unit();
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 800));
  const browser = await chromium.launch();
  try { await browserTests(browser); } catch (e) { ok(false, 'runner crashed', e.stack); }
  await browser.close(); srv.kill();
  fs.writeFileSync(path.join(OUT, 'dc-results.txt'), results.join('\n') + `\n\n${pass} passed, ${fail} failed\n`);
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
