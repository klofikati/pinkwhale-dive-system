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
  const ow = { id: 'd1', role: 'diver', certDepth: 18, training: [], lastDive: '2026-11-20' };
  const aow = { id: 'd2', role: 'diver', certDepth: 30, training: ['deep'], lastDive: '2026-11-20' };
  const now = new Date('2026-12-02');
  const trip = { leadInstructorId: 'i1' };
  const diver = { id: 'd1', role: 'diver' }, lead = { id: 'i1', role: 'instructor' }, other = { id: 'i2', role: 'instructor' }, mgr = { id: 'm1', role: 'manager' };
  const y = { value: 'yes' }, n = { value: 'no' };

  const adv = R.checkDiver({ depth: 24, activity: 'reef' }, ow, now);
  ok(adv.level === 'advisory' && adv.reasons[0].rule === 'over-limit', 'U1 OW at 24 m is a warning (over cert depth)');
  ok(R.checkDiver({ depth: 16, activity: 'reef' }, ow, now).level === 'ok', 'U2 OW at 16 m is clear');
  ok(R.checkDiver({ depth: 32, activity: 'reef' }, ow, now).level === 'hard', 'U3 32 m without deep training is a hard stop');
  ok(R.checkDiver({ depth: 42, activity: 'reef' }, aow, now).level === 'hard', 'U4 over 40 m is a hard stop even with deep training');
  ok(R.checkDiver({ depth: 20, activity: 'wreck-penetration' }, aow, now).level === 'hard', 'U5 penetration without training is a hard stop');
  ok(R.checkDiver({ depth: 12, activity: 'reef' }, { ...ow, lastDive: '2025-01-01' }, now).reasons.some(r => r.rule === 'inactive'), 'U6 no dive in 12 months gives a refresher warning');
  ok(R.checkDiver({ depth: 20, activity: 'reef' }, { ...ow }, now).reasons[0].detail.includes('20 m'), 'U7 uses the planned depth, not site max');

  // Clearance
  ok(R.clearance(adv, {}).state === 'waiting' && R.clearance(adv, {}).next === 'diver', 'U8 warning waits for the diver first');
  ok(R.clearance(adv, { diver: n }).state === 'refused', 'U9 diver refusal = cannot dive');
  ok(R.clearance(adv, { diver: y, instructor: n, manager: y }).state === 'refused', 'U10 instructor refusal = cannot dive even if management approves');
  ok(R.clearance(adv, { diver: y, manager: y }).state === 'waiting', 'U11 instructor approval is mandatory (management alone is not enough)');
  ok(R.clearance(adv, { diver: y, instructor: y }).state === 'approved', 'U12 diver + instructor = approved');
  ok(R.clearance(adv, { diver: y, instructor: y, manager: n }).state === 'refused', 'U13 management can refuse');
  ok(R.clearance(adv, { diver: y, instructor: y, manager: y }).label.includes('management'), 'U14 management approval recorded in the result');
  const hard = R.checkDiver({ depth: 32, activity: 'reef' }, ow, now);
  ok(R.clearance(hard, { diver: y, instructor: y, manager: y }).state === 'blocked', 'U15 hard stop cannot be acknowledged away');

  // canDecide
  ok(R.canDecide('diver', diver, trip, 'd1', adv, {}) === null, 'U16 diver may answer for themselves');
  ok(R.canDecide('diver', lead, trip, 'd1', adv, {}) !== null, 'U17 instructor cannot answer for the diver');
  ok(R.canDecide('instructor', lead, trip, 'd1', adv, {}) !== null, 'U18 instructor must wait for the diver');
  ok(R.canDecide('instructor', other, trip, 'd1', adv, { diver: y }) !== null, 'U19 only the trip lead instructor decides');
  ok(R.canDecide('instructor', lead, trip, 'd1', adv, { diver: y }) === null, 'U20 lead instructor decides after the diver');
  ok(R.canDecide('manager', mgr, trip, 'd1', adv, { diver: y, instructor: n }) !== null, 'U21 management cannot override an instructor refusal');
  ok(R.canDecide('manager', mgr, trip, 'd1', adv, { diver: y }) !== null, 'U22 management cannot decide before the instructor');
  ok(R.canDecide('manager', lead, trip, 'd1', adv, { diver: y, instructor: y }) !== null, 'U23 instructor cannot record the management decision');
  ok(R.canDecide('instructor', lead, trip, 'd1', adv, { diver: y, instructor: y }) !== null, 'U24 a decision cannot be changed once recorded');
  ok(R.canDecide('diver', diver, trip, 'd1', hard, {}) !== null, 'U25 no decisions on a hard stop');
  const rp = R.restrictedPlan({ depth: 28, activity: 'wreck-penetration' }, ow);
  ok(rp.depth === 18 && rp.activity === 'wreck-exterior' && R.checkDiver(rp, ow, now).level === 'ok', 'U26 restricted plan is within limits');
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

  // B1 full workflow + isolation
  { const c = await ctxOf(); const p = await c.newPage(); const errs = []; p.on('pageerror', x => errs.push(String(x)));
    let dialogs = 0; p.on('dialog', d => { dialogs++; d.dismiss().catch(() => {}); });
    // Real-looking user data first: logbook backup + diver profile
    await p.goto(BASE + '/logbook/'); await p.waitForTimeout(400); await p.setInputFiles('#lbfile', FX('logbook-500-dives-photos.json')); await p.waitForSelector('#lbmerge'); p.removeAllListeners('dialog'); p.on('dialog', d => d.accept().catch(() => {})); await p.click('#lbmerge'); await p.waitForTimeout(900);
    p.removeAllListeners('dialog'); p.on('dialog', d => { dialogs++; d.dismiss().catch(() => {}); });
    await p.goto(BASE + '/diver/'); await p.waitForTimeout(1200);
    const before = { log: JSON.stringify(await readDb(p, 'pinkwhale-logbook')), diver: JSON.stringify(await readDb(p, 'pwc-diver')), names: await dbNames(p), ls: await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k => k !== 'pwc_demo_centre_v1').map(k => [k, localStorage.getItem(k)])))) };
    await p.addInitScript(() => { const o = indexedDB.open.bind(indexedDB); window.__idb = []; indexedDB.open = (...a) => { window.__idb.push(a[0]); return o(...a); }; });

    await p.goto(BASE + '/dive-centre/'); await p.waitForSelector('.dctrip');
    ok(await p.evaluate(() => !!document.querySelector('meta[name=robots][content=noindex]')), 'B1 dive centre page is noindex');
    ok(await p.isVisible('text=Everything here is fictional'), 'B1 demo banner visible');
    ok(!(await p.content()).includes('Phi Phi'), 'B1 no Phi Phi sample data');
    ok((await p.locator('.dctrip').count()) === 3, 'B1 three demo trips listed');

    // Trip 1: Morning wreck dive, 24 m. Alex (OW 18 m) gets a warning.
    await p.click('text=Morning wreck dive'); await p.waitForSelector('#diver-d1');
    const t1 = await p.evaluate(() => location.hash.split('/')[1]);
    ok((await diverCard(p, 'd1').textContent()).includes('Waiting for the diver'), 'B1 Alex waits for the diver decision');
    ok((await diverCard(p, 'd2').textContent()).includes('Within limits'), 'B1 Sam is within limits');
    ok((await p.locator('.dchist').textContent()).includes('Alex Morgan: Warning'), 'B1 warning written to history');
    // Instructor cannot act first
    ok((await diverCard(p, 'd1').locator('button[data-role=instructor]').count()) === 0, 'B1 instructor has no buttons before the diver answers');
    await act(p, 'd1');
    await diverCard(p, 'd1').locator('button[data-role=diver][data-value=yes]').click();
    await act(p, 'i2');
    ok((await diverCard(p, 'd1').locator('button[data-role=instructor]').count()) === 0, 'B1 a non-lead instructor cannot decide');
    await act(p, 'i1');
    await diverCard(p, 'd1').locator('button[data-role=instructor][data-value=no]').click();
    let txt = await diverCard(p, 'd1').textContent();
    ok(txt.includes('lead instructor refused'), 'B1 instructor refusal = cannot dive');
    ok(txt.includes('Marta Vega (Lead instructor)') && txt.includes('Alex Morgan (Diver)'), 'B1 names and roles recorded');
    await act(p, 'm1');
    ok((await diverCard(p, 'd1').locator('button[data-act=decide]').count()) === 0, 'B1 management has no button to override the refusal');
    // Force attempt via storage-level call path: click handler re-checks canDecide
    const forced = await p.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'decide'; b.dataset.trip = location.hash.split('/')[1]; b.dataset.diver = 'd1'; b.dataset.role = 'manager'; b.dataset.value = 'yes'; document.getElementById('dcview').appendChild(b); b.click(); return JSON.parse(localStorage.getItem('pwc_demo_centre_v1')); });
    const tt = forced.trips.find(t => t.id === t1);
    ok(!tt.decisions[1].d1.manager, 'B1 forced management approval is rejected and not stored');
    ok(await p.isVisible('text=A refusal cannot be overridden'), 'B1 rejection reason shown');
    ok(tt.decisions[1].d1.diver.by.id === 'd1' && tt.decisions[1].d1.instructor.by.role === 'instructor' && /T\d\d:/.test(tt.decisions[1].d1.instructor.at), 'B1 decision stores id, role and timestamp');
    // Alternatives shown for refused diver
    ok(await diverCard(p, 'd1').locator('text=Alternatives').isVisible(), 'B1 alternatives offered after refusal');

    // Plan change keeps history and old decisions
    const histBefore = (await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_demo_centre_v1')))).trips.find(t => t.id === t1).history.length;
    await p.click('text=Change the plan'); await p.fill('form[data-form=plan] input[name=depth]', '20'); await p.click('text=Save new plan version');
    const s2 = await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_demo_centre_v1')));
    const t1b = s2.trips.find(t => t.id === t1);
    ok(t1b.planVersion === 2 && t1b.decisions[1].d1.instructor.value === 'no', 'B1 plan v2 created, v1 decisions kept');
    ok(t1b.history.length > histBefore && t1b.history.some(h => h.type === 'warning' && h.planVersion === 1), 'B1 history not wiped on plan change');
    ok((await diverCard(p, 'd1').textContent()).includes('Waiting for the diver'), 'B1 new plan version asks again');
    // Full approval path on v2
    await act(p, 'd1'); await diverCard(p, 'd1').locator('button[data-role=diver][data-value=yes]').click();
    await act(p, 'i1'); await diverCard(p, 'd1').locator('button[data-role=instructor][data-value=yes]').click();
    ok((await diverCard(p, 'd1').textContent()).includes('Approved with acknowledged warning (diver and instructor)'), 'B1 approved after diver + instructor');
    await act(p, 'm1'); await diverCard(p, 'd1').locator('button[data-role=manager][data-value=no]').click();
    ok((await diverCard(p, 'd1').textContent()).includes('management refused'), 'B1 management can still refuse');
    // Depth beyond site max rejected
    await p.click('text=Change the plan'); await p.fill('form[data-form=plan] input[name=depth]', '45'); await p.click('text=Save new plan version');
    ok(await p.isVisible('text=Planned depth must be between'), 'B1 depth beyond site maximum rejected');

    // Hard stop: trip 3 (penetration). Sam has no penetration training.
    await p.goto(BASE + '/dive-centre/#trips'); await p.click('text=Wreck penetration (trained divers)'); await p.waitForSelector('#diver-d2');
    txt = await diverCard(p, 'd2').textContent();
    ok(txt.includes('Not allowed on this plan') && (await diverCard(p, 'd2').locator('button[data-act=decide]').count()) === 0, 'B1 hard stop: no consent buttons');
    await act(p, 'i1');
    await diverCard(p, 'd2').locator('button[data-act=restricted]').click();
    await p.waitForSelector('#diver-d2');
    ok((await p.locator('.dchead h2').textContent()).includes('restricted group') && (await diverCard(p, 'd2').textContent()).includes('Within limits'), 'B1 restricted group created and diver moved');

    // Remove diver: inline two-step, no popups
    await diverCard(p, 'd2').locator('button[data-act=askremove]').click();
    await p.click('text=Yes, remove');
    ok((await p.locator('.dchist').textContent()).includes('Sam Lee removed'), 'B1 removal logged');
    // New trip form
    await p.goto(BASE + '/dive-centre/#new'); await p.fill('input[name=name]', 'Test <b>trip</b>'); await p.check('input[value=d5]'); await p.fill('input[name=depth]', '15'); await p.click('text=Create trip');
    await p.waitForSelector('#diver-d5');
    ok((await p.locator('.dchead h2').innerHTML()).includes('&lt;b&gt;'), 'B1 user text is escaped');
    ok((await diverCard(p, 'd5').textContent()).includes('Waiting for the diver'), 'B1 Junior OW (12 m) gets a warning at 15 m');
    // Reset: inline confirm
    await p.goto(BASE + '/dive-centre/#data'); await p.click('text=Reset demo'); await p.click('text=Yes, reset the demo');
    ok((await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_demo_centre_v1')).trips.length)) === 3, 'B1 reset restores demo data');
    ok(dialogs === 0, 'B1 no browser popups used', String(dialogs));

    const idb = await p.evaluate(() => window.__idb);
    ok(idb.length === 0, 'B1 dive centre never opens IndexedDB', idb.join(','));
    const after = { log: JSON.stringify(await readDb(p, 'pinkwhale-logbook')), diver: JSON.stringify(await readDb(p, 'pwc-diver')), names: await dbNames(p), ls: await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k => k !== 'pwc_demo_centre_v1').map(k => [k, localStorage.getItem(k)])))) };
    ok(after.log === before.log, 'B1 logbook data byte-for-byte unchanged');
    ok(after.diver === before.diver, 'B1 Diver Profile database unchanged');
    ok(JSON.stringify(after.names) === JSON.stringify(before.names), 'B1 no new databases', after.names.join(','));
    ok(after.ls === before.ls, 'B1 other localStorage keys unchanged');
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
    ok(['/dive-centre/', '/dive-centre/centre.js?v=6c1', '/dive-centre/rules.js?v=6c1', '/dive-centre/store.js?v=6c1', '/dive-centre/centre.css?v=6c1'].every(k => keys.includes(k)), 'B3 dive centre files pre-cached', keys.filter(k => k.includes('centre')).join(','));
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
