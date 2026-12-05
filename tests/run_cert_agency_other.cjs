// "Other" agency with a typed name (owner request, 5 Dec 2026, PR #29).
// Stored as agency:"Other" + agencyOther:"<name>" in pwc_diver_profile_v1; listed agencies are unchanged.
// Run from the repo root: node tests/run_cert_agency_other.cjs
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '..'), PORT = 8783, BASE = `http://127.0.0.1:${PORT}`;
let pass = 0, fail = 0;
const ok = (c, n, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c || !x ? '' : ' :: ' + x)); c ? pass++ : fail++; };
const certs = p => p.evaluate(() => (JSON.parse(localStorage.getItem('pwc_diver_profile_v1') || '{}').certifications || []));

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 600));
  const browser = await chromium.launch();
  try {
    const c = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    c.setDefaultTimeout(15000);
    await c.addInitScript(() => { try { if (!localStorage.getItem('pwc_dive_setup_v1')) localStorage.setItem('pwc_dive_setup_v1', JSON.stringify({ done: true, how: 'test' })); } catch (e) {} }); // first-run setup has its own test (run_dive_setup.cjs)
    await c.addInitScript(() => { if (!localStorage.getItem('pwc_onboarding_v1')) localStorage.setItem('pwc_onboarding_v1', JSON.stringify({ onboardingComplete: true, primaryRole: 'certified_diver', roles: ['certified_diver'] })); });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
    p.on('dialog', d => d.accept().catch(() => {}));
    await p.goto(BASE + '/diver/'); await p.waitForTimeout(800);
    // a legacy record whose agency is not in the list (must not be lost when edited)
    await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('pwc_diver_profile_v1')); d.certifications = [{ id: 'legacy1', agency: 'IANTD', qualification: 'Normoxic Trimix', status: 'self' }]; localStorage.setItem('pwc_diver_profile_v1', JSON.stringify(d)); });
    await p.reload(); await p.waitForTimeout(800);
    await p.click('.tab[data-tab="certifications"]');
    ok(await p.locator('#certList').innerText().then(t => t.includes('IANTD')), 'A1 unlisted legacy agency still shown');

    await p.click('#addCert');
    ok(await p.locator('#agencyOtherWrap').isHidden(), 'A2 agency name box hidden until "Other" is picked');
    await p.selectOption('#certForm select[name="agency"]', 'Other');
    ok(await p.locator('#agencyOtherWrap').isVisible(), 'A2 picking "Other" shows a box to type the agency');
    await p.fill('#certForm [name="agencyOther"]', '  GUE  ');
    await p.fill('#certForm [name="qualification"]', 'Fundamentals');
    await p.click('#certForm button[type="submit"]'); await p.waitForTimeout(600);
    let list = await certs(p); let gue = list.find(x => x.qualification === 'Fundamentals');
    ok(gue && gue.agency === 'Other' && gue.agencyOther === 'GUE', 'A3 stored as agency "Other" + agencyOther "GUE" (trimmed)', JSON.stringify(gue));
    ok(await p.locator('#certList').innerText().then(t => t.includes('GUE')), 'A3 list shows the typed agency name');

    // editing the legacy record keeps its agency name
    await p.click('[data-edit-cert="legacy1"]');
    ok(await p.inputValue('#certForm select[name="agency"]') === 'Other' && await p.inputValue('#certForm [name="agencyOther"]') === 'IANTD' && await p.locator('#agencyOtherWrap').isVisible(), 'A4 editing an unlisted agency opens as "Other" + its name (was lost before)');
    await p.click('#certForm button[type="submit"]'); await p.waitForTimeout(600);
    list = await certs(p); const leg = list.find(x => x.id === 'legacy1');
    ok(leg && leg.agency === 'Other' && leg.agencyOther === 'IANTD' && leg.qualification === 'Normoxic Trimix', 'A4 saved without losing the agency name', JSON.stringify(leg));

    // switching to a listed agency removes the typed name
    await p.click('[data-edit-cert="' + gue.id + '"]');
    await p.selectOption('#certForm select[name="agency"]', 'PADI');
    ok(await p.locator('#agencyOtherWrap').isHidden(), 'A5 box hides again for a listed agency');
    await p.click('#certForm button[type="submit"]'); await p.waitForTimeout(600);
    list = await certs(p); const padi = list.find(x => x.id === gue.id);
    ok(padi && padi.agency === 'PADI' && !('agencyOther' in padi), 'A5 listed agency stores no agencyOther', JSON.stringify(padi));

    // standalone app shows the typed name too
    await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('pwc_diver_profile_v1')); d.certifications.push({ id: 'x2', agency: 'Other', agencyOther: '<i>ANDI</i>', qualification: 'SafeAir User', status: 'self' }); localStorage.setItem('pwc_diver_profile_v1', JSON.stringify(d)); });
    const q = await c.newPage(); await q.goto(BASE + '/dive/'); await q.waitForTimeout(500);
    await q.$eval('.dive-nav [data-view="profile"]', el => el.click()); await q.waitForSelector('.dive-cert-list');
    const t = await q.locator('.dive-cert-list').innerText();
    ok(t.includes('IANTD') && t.includes('<i>ANDI</i>') && await q.locator('.dive-cert-agency i').count() === 0, 'A6 /dive/ profile shows typed agency names, escaped');
    ok(!errs.length, 'A7 no page errors', errs.join(' | '));
    await c.close();
  } catch (e) { fail++; console.log('FAIL crashed :: ' + (e && e.stack || e)); }
  await browser.close(); server.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
