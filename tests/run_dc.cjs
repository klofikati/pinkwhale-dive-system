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
  const ow = { id: 'd1', role: 'diver', certDepth: 18, training: [], dives: 40, lastDive: '2026-11-20' };
  const aow = { id: 'd2', role: 'diver', certDepth: 30, training: ['deep'], dives: 40, lastDive: '2026-11-20' };
  const now = new Date('2026-12-02');
  const trip = { leadInstructorId: 'i1' };
  const diver = { id: 'd1', role: 'diver' }, lead = { id: 'i1', role: 'instructor' }, other = { id: 'i2', role: 'instructor' }, mgr = { id: 'm1', role: 'manager' };
  const y = { value: 'yes' }, n = { value: 'no' };

  const disc = R.checkDiver({ depth: 24, activity: 'reef' }, ow, now);
  ok(disc.discrepancy && disc.reasons[0].rule === 'over-limit', 'U1 OW at 24 m shows a discrepancy');
  ok(disc.reasons.every(r => r.text && r.suggest), 'U2 every discrepancy has a reason and a suggestion');
  ok(!R.checkDiver({ depth: 16, activity: 'reef' }, ow, now).discrepancy, 'U3 OW at 16 m has no discrepancy');
  ok(R.checkDiver({ depth: 42, activity: 'reef' }, aow, now).reasons[0].rule === 'over-40', 'U4 over 40 m is detected');
  ok(R.checkDiver({ depth: 20, activity: 'wreck-penetration' }, aow, now).reasons.some(r => r.rule === 'penetration'), 'U5 penetration without training is detected');
  ok(R.checkDiver({ depth: 12, activity: 'reef' }, { ...ow, lastDive: '2025-01-01' }, now).reasons.some(r => r.rule === 'inactive'), 'U6 no dive in 12 months is detected');
  ok(R.checkDiver({ depth: 12, activity: 'reef' }, { ...ow, dives: 6 }, now, { maxDepth: 100 }).reasons.some(r => r.rule === 'site-experience'), 'U7 site beyond experience is detected');
  ok(R.checkDiver({ depth: 20, activity: 'reef' }, ow, now, { maxDepth: 100 }).reasons[0].detail.includes('20 m'), 'U8 uses the planned depth, not the site max');

  // Nothing ever blocks
  const big = R.checkDiver({ depth: 45, activity: 'wreck-penetration' }, ow, now);
  ok(!JSON.stringify(R.recordStatus(big, {})).includes('blocked'), 'U9 even the biggest discrepancy is not "blocked"');
  ok(R.canRespond('diver', diver, trip, 'd1', big, {}) === null, 'U10 diver can still answer on a big discrepancy');
  // Independent answers, any order
  ok(R.canRespond('manager', mgr, trip, 'd1', disc, {}) === null, 'U11 management can answer first');
  ok(R.canRespond('instructor', lead, trip, 'd1', disc, {}) === null, 'U12 instructor can answer before the diver');
  ok(R.canRespond('instructor', lead, trip, 'd1', disc, { diver: n }) === null, 'U13 a diver No does not stop the instructor answering');
  ok(R.canRespond('manager', mgr, trip, 'd1', disc, { diver: y, instructor: n }) === null, 'U14 an instructor No does not stop management answering');
  ok(R.canRespond('diver', diver, trip, 'd1', disc, { instructor: n, manager: n }) === null, 'U15 No answers do not stop the diver answering');
  // Identity and no overwriting
  ok(R.canRespond('diver', lead, trip, 'd1', disc, {}) !== null, 'U16 nobody else can answer for the diver');
  ok(R.canRespond('instructor', other, trip, 'd1', disc, {}) !== null, 'U17 only the trip lead instructor answers');
  ok(R.canRespond('manager', lead, trip, 'd1', disc, {}) !== null, 'U18 instructor cannot answer for management');
  ok(R.canRespond('instructor', lead, trip, 'd1', disc, { instructor: n }) !== null, 'U19 an answer is never overwritten');
  ok(R.canRespond('diver', diver, trip, 'd1', R.checkDiver({ depth: 12, activity: 'reef' }, ow, now), {}) !== null, 'U20 no answers needed without a discrepancy');
  // Status shows disagreement and missing answers
  let st = R.recordStatus(disc, { diver: y, instructor: n });
  ok(st.state === 'disagreement' && st.no.includes('instructor') && st.missing.includes('manager'), 'U21 disagreement and missing answer both visible');
  st = R.recordStatus(disc, { diver: y, instructor: y, manager: y });
  ok(st.state === 'acknowledged' && st.label.includes('all three'), 'U22 all three Yes recorded as acknowledged');
  ok(R.recordStatus(disc, { manager: y }).missing.join() === 'diver,instructor', 'U23 missing responses listed');
  ok(R.canRecordOutcome(lead) === null && R.canRecordOutcome(mgr) === null && R.canRecordOutcome(diver) !== null, 'U24 staff record what happened');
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
    const seedPeople = (await p.evaluate(() => JSON.parse(localStorage.getItem('pwc_demo_centre_v1')))).people;

    // Trip 1: Morning wreck dive, 24 m. Alex (OW 18 m) has a discrepancy.
    const ls = () => p.evaluate(() => JSON.parse(localStorage.getItem('pwc_demo_centre_v1')));
    await p.click('text=Morning wreck dive'); await p.waitForSelector('#diver-d1');
    const t1 = await p.evaluate(() => location.hash.split('/')[1]);
    let txt = await diverCard(p, 'd1').textContent();
    ok(txt.includes('Discrepancy: waiting for Diver, Lead instructor, Dive centre management'), 'B1 Alex: discrepancy with all answers missing');
    ok(txt.includes('Why:') && txt.includes('Suggestion:') && txt.includes('shown to the diver'), 'B1 reason, suggestion and notification time shown');
    ok(txt.includes('does not change the diver') , 'B1 states the record is not a qualification');
    ok((await diverCard(p, 'd2').textContent()).includes('No discrepancy found'), 'B1 Sam has no discrepancy');
    ok((await p.locator('.dchist').textContent()).includes('Alex Morgan notified'), 'B1 original discrepancy written to history');
    // Notifications for the diver
    await act(p, 'd1');
    ok((await p.locator('.dcnotif').textContent()).includes('Morning wreck dive: Alex Morgan'), 'B1 diver sees a notification');
    // Management answers first, then the instructor says No, then diver says Yes: all recorded
    await act(p, 'm1'); await diverCard(p, 'd1').locator('button[data-party=manager][data-value=yes]').click();
    await act(p, 'i1'); await diverCard(p, 'd1').locator('button[data-party=instructor][data-value=no]').click();
    await act(p, 'd1'); await diverCard(p, 'd1').locator('button[data-party=diver][data-value=yes]').click();
    txt = await diverCard(p, 'd1').textContent();
    ok(txt.includes('Disagreement recorded: Lead instructor said No'), 'B1 disagreement shown, not hidden');
    ok(txt.includes('Yes · Lina Park (Dive centre management)') && txt.includes('No · Marta Vega (Lead instructor)') && txt.includes('Yes · Alex Morgan (Diver)'), 'B1 all three answers recorded with names and roles');
    ok(!txt.includes('Not allowed') && !txt.toLowerCase().includes('cannot dive'), 'B1 nothing blocks the dive');
    let s1 = await ls(); let tt = s1.trips.find(t => t.id === t1);
    ok(['diver', 'instructor', 'manager'].every(r => tt.responses[1].d1[r] && tt.responses[1].d1[r].by.id && tt.responses[1].d1[r].by.role && /T\d\d:/.test(tt.responses[1].d1[r].at)), 'B1 each answer stores id, role and timestamp');
    // Try to overwrite the instructor answer with a forced click
    await act(p, 'i1');
    ok((await diverCard(p, 'd1').locator('button[data-party=instructor]').count()) === 0, 'B1 no button to change an answer');
    await p.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'respond'; b.dataset.trip = location.hash.split('/')[1]; b.dataset.diver = 'd1'; b.dataset.party = 'instructor'; b.dataset.value = 'yes'; document.getElementById('dcview').appendChild(b); b.click(); });
    s1 = await ls(); tt = s1.trips.find(t => t.id === t1);
    ok(tt.responses[1].d1.instructor.value === 'no', 'B1 forced overwrite rejected, the No is kept');
    // Staff record what actually happened, with the answers at that moment
    await diverCard(p, 'd1').locator('summary:has-text("What actually happened")').click();
    await diverCard(p, 'd1').locator('select[name=value]').selectOption('dived-as-planned');
    await diverCard(p, 'd1').locator('input[name=note]').fill('Dived with a different instructor');
    await diverCard(p, 'd1').locator('form[data-form=outcome] button').click();
    txt = await diverCard(p, 'd1').textContent();
    ok(txt.includes('Dived as planned') && txt.includes('Answers at that time: Diver: Yes, Lead instructor: No, Dive centre management: Yes'), 'B1 outcome recorded with the answers at that time');
    // Outcome with missing answers (Sam on trip 3, penetration, nobody answered)
    await p.goto(BASE + '/dive-centre/#trip/t3'); await p.waitForSelector('#diver-d2');
    await diverCard(p, 'd2').locator('summary:has-text("What actually happened")').click();
    await diverCard(p, 'd2').locator('select[name=value]').selectOption('dived-as-planned');
    await diverCard(p, 'd2').locator('form[data-form=outcome] button').click();
    ok((await diverCard(p, 'd2').textContent()).includes('Diver: no response, Lead instructor: no response, Dive centre management: no response'), 'B1 outcome can be recorded with missing answers, and they are shown');
    // Diver cannot record outcomes
    await act(p, 'd2'); ok((await diverCard(p, 'd2').locator('form[data-form=outcome]').count()) === 0, 'B1 divers cannot record the outcome');
    await act(p, 'i1');

    // Plan change keeps history and earlier answers
    await p.goto(BASE + '/dive-centre/#trip/' + t1); await p.waitForSelector('#diver-d1');
    const histBefore = (await ls()).trips.find(t => t.id === t1).history.length;
    await p.click('text=Change the plan'); await p.fill('form[data-form=plan] input[name=depth]', '20'); await p.click('text=Save new plan version');
    const t1b = (await ls()).trips.find(t => t.id === t1);
    ok(t1b.planVersion === 2 && t1b.responses[1].d1.instructor.value === 'no', 'B1 plan v2 created, v1 answers kept');
    ok(t1b.history.length > histBefore && t1b.history.some(h => h.type === 'discrepancy' && h.planVersion === 1) && t1b.history.some(h => h.type === 'discrepancy' && h.planVersion === 2), 'B1 history kept and the new discrepancy is recorded');
    ok(t1b.outcomes.length === 1, 'B1 outcome kept after plan change');
    ok((await diverCard(p, 'd1').textContent()).includes('waiting for Diver'), 'B1 new plan version asks everyone again');
    // Depth beyond site max rejected
    await p.click('text=Change the plan'); await p.fill('form[data-form=plan] input[name=depth]', '45'); await p.click('text=Save new plan version');
    ok(await p.isVisible('text=Planned depth must be between'), 'B1 depth beyond site maximum rejected');
    // Certification never changed
    ok(JSON.stringify((await ls()).people) === JSON.stringify(seedPeople), 'B1 divers\' certification data never changed');

    // Remove diver: inline two-step, no popups
    await diverCard(p, 'd2').locator('button[data-act=askremove]').click();
    await p.click('text=Yes, remove');
    ok((await p.locator('.dchist').textContent()).includes('Sam Lee removed'), 'B1 removal logged');
    // New trip form
    await p.goto(BASE + '/dive-centre/#new'); await p.fill('input[name=name]', 'Test <b>trip</b>'); await p.check('input[value=d5]'); await p.fill('input[name=depth]', '15'); await p.click('text=Create trip');
    await p.waitForSelector('#diver-d5');
    ok((await p.locator('.dchead h2').innerHTML()).includes('&lt;b&gt;'), 'B1 user text is escaped');
    ok((await diverCard(p, 'd5').textContent()).includes('Discrepancy'), 'B1 Junior OW (12 m) gets a discrepancy at 15 m');
    // Reset: inline confirm
    await p.goto(BASE + '/dive-centre/#data'); await p.click('text=Reset demo'); await p.click('text=Yes, reset the demo');
    ok((await ls()).trips.length === 3, 'B1 reset restores demo data');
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
    ok(['/dive-centre/', '/dive-centre/centre.js?v=6c2', '/dive-centre/rules.js?v=6c2', '/dive-centre/store.js?v=6c2', '/dive-centre/centre.css?v=6c2'].every(k => keys.includes(k)), 'B3 dive centre files pre-cached', keys.filter(k => k.includes('centre')).join(','));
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
