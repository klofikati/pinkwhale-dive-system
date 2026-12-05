// First-run quick setup in the standalone app (owner, 5 Dec 2026): who are you + light/dark + date format + units,
// all also changeable later in Settings. Run from the repo root: node tests/run_dive_setup.cjs
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '..'), PORT = 8785, BASE = `http://127.0.0.1:${PORT}`;
let pass = 0, fail = 0;
const ok = (c, n, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c || !x ? '' : ' :: ' + x)); c ? pass++ : fail++; };
const units = p => p.evaluate(() => window.PWDCore.logbook.readExisting().then(r => r.settings && r.settings.units));
const ls = (p, k) => p.evaluate(k => localStorage.getItem(k), k);

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 600));
  const browser = await chromium.launch();
  try {
    // S1 fresh install: setup first, pick everything, save
    { const c = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 360, height: 740 } }); c.setDefaultTimeout(15000);
      const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)));
      await p.goto(BASE + '/dive/'); await p.waitForSelector('.dive-setup');
      ok(await p.locator('.dive-setup h1').innerText() === 'Quick setup', 'S1 first launch opens the quick setup');
      ok(await p.locator('.dive-setup h2').count() === 4, 'S1 four short questions: who, light/dark, date format, units');
      ok(await p.locator('[data-setup="role"]').count() === 6, 'S1 role choices match all six options in Diver Space onboarding');
      ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 360, 'S1 fits a 360 px phone');
      await p.click('[data-setup="role"][data-value="certified_diver"]');
      await p.click('[data-setup="theme"][data-value="dark"]');
      ok(await p.locator('html').getAttribute('data-theme') === 'dark', 'S1 dark mode previews at once');
      await p.click('[data-setup="date"][data-value="mdy"]');
      await p.click('[data-setup="units"][data-value="imperial"]');
      ok(await p.locator('[data-setup="units"][data-value="imperial"]').getAttribute('aria-pressed') === 'true', 'S1 choices show as selected');
      await p.click('#dive-setup-save'); await p.waitForSelector('#lb');
      ok(true, 'S1 Save and start opens the logbook');
      await p.waitForTimeout(500);
      ok(await p.locator('#lbwelcome[open]').count() === 0, 'S1 the logbook does not ask for units a second time');
      ok(await ls(p, 'pwc-theme') === 'dark' && await ls(p, 'pwc_date_format') === 'mdy', 'S1 theme and date format saved to the existing keys');
      const u = await units(p);
      ok(u && u.depth === 'ft' && u.press === 'psi' && u.temp === 'F' && u.weight === 'lb', 'S1 imperial units saved to the logbook settings', JSON.stringify(u));
      const onb = JSON.parse(await ls(p, 'pwc_onboarding_v1') || '{}');
      ok(onb.primaryRole === 'certified_diver' && onb.onboardingComplete === true, 'S1 role saved in the same onboarding record /diver/ uses');
      ok(JSON.parse(await ls(p, 'pwc_dive_setup_v1') || '{}').done === true, 'S1 setup marked done');
      await p.reload(); await p.waitForSelector('#lb');
      ok(await p.locator('.dive-setup').count() === 0, 'S1 setup does not come back after it was saved');
      // Settings shows the same values and can rerun the setup
      await p.click('.dive-nav [data-view="settings"]'); await p.waitForSelector('#dive-settings-form');
      await p.waitForFunction(() => document.querySelector('#dive-settings-form [name="depth"]').value === 'ft');
      ok(await p.inputValue('#dive-date-format') === 'mdy', 'S2 Settings shows the date format chosen in setup');
      ok((await p.locator('#dive-role-line').innerText()).includes('Certified diver'), 'S2 Settings shows who you are');
      await p.click('[data-dive-preset="metric"]');
      ok(await p.inputValue('#dive-settings-form [name="depth"]') === 'm' && await p.inputValue('#dive-settings-form [name="weight"]') === 'kg', 'S2 Metric quick choice fills all four units');
      await p.click('.dive-save-settings'); await p.waitForFunction(() => /Saved/.test(document.querySelector('#dive-settings-status').textContent));
      ok((await units(p)).depth === 'm', 'S2 Settings saves units');
      await p.click('#dive-rerun-setup'); await p.waitForSelector('.dive-setup');
      ok(await p.locator('[data-setup="date"][data-value="mdy"]').getAttribute('aria-pressed') === 'true' && (await p.locator('#dive-setup-existing-role').innerText()).includes('Certified diver') && await p.locator('[data-setup="role"]').count() === 0, 'S2 rerun reuses the saved role instead of asking the same question again');
      ok(!errs.length, 'S1/S2 no page errors', errs.join(' | '));
      await c.close(); }

    // S3 a role completed in Diver Space is reused; setup must not ask or overwrite it
    { const c = await browser.newContext({ serviceWorkers: 'block' }); c.setDefaultTimeout(15000);
      await c.addInitScript(() => localStorage.setItem('pwc_onboarding_v1', JSON.stringify({ roles: ['dive_centre'], primaryRole: 'dive_centre', onboardingComplete: true })));
      const p = await c.newPage(); await p.goto(BASE + '/dive/'); await p.waitForSelector('.dive-setup');
      ok(await p.locator('[data-setup="role"]').count() === 0 && (await p.locator('#dive-setup-existing-role').innerText()).includes('Dive centre'), 'S3 an existing Dive Space role is shown without asking again');
      ok(await p.locator('.dive-setup h2').count() === 3, 'S3 only the three missing preferences are asked');
      await p.click('#dive-setup-save'); await p.waitForSelector('#lb');
      const onb = JSON.parse(await ls(p, 'pwc_onboarding_v1'));
      ok(onb.primaryRole === 'dive_centre' && onb.roles.length === 1 && onb.roles[0] === 'dive_centre', 'S3 setup preserves the existing centre role and role list');
      await p.goto(BASE + '/diver/'); await p.waitForTimeout(250);
      ok(await p.locator('#onboarding').evaluate(el => el.classList.contains('hidden')), 'S3 Diver Space does not repeat completed role onboarding');
      await c.close(); }

    // S4 existing diver: skip keeps everything as it was, existing dives untouched
    { const c = await browser.newContext({ serviceWorkers: 'block' }); c.setDefaultTimeout(15000);
      const p = await c.newPage();
      await p.goto(BASE + '/logbook/'); await p.waitForTimeout(600);
      await p.evaluate(async () => { const L = window.PWDCore.logbook; await L.openDB();
        await L.kvPut('kv', 'db', { app: 'pinkwhale-logbook', v: 1, settings: { units: { depth: 'ft', press: 'psi', temp: 'F', weight: 'lb' }, priorDives: 3, changes: 0 }, dives: [{ id: 'old1', n: 4, site: 'Old Reef', date: '2020-01-01', u: { depth: 'ft' }, updated: '2020-01-01T00:00:00Z' }] });
        localStorage.setItem('pwc-theme', 'light'); localStorage.setItem('pwc_date_format', 'ymd'); });
      await p.goto(BASE + '/dive/'); await p.waitForSelector('.dive-setup');
      await p.waitForFunction(() => document.querySelector('[data-setup="units"][data-value="imperial"]').getAttribute('aria-pressed') === 'true');
      ok(true, 'S4 setup pre-selects the units already in the logbook');
      ok(await p.locator('[data-setup="date"][data-value="ymd"]').getAttribute('aria-pressed') === 'true' && await p.locator('[data-setup="theme"][data-value="light"]').getAttribute('aria-pressed') === 'true', 'S4 setup pre-selects the existing look and date format');
      await p.click('#dive-setup-skip'); await p.waitForSelector('#lb');
      const r = await p.evaluate(() => window.PWDCore.logbook.readExisting());
      ok(r.dives.length === 1 && r.dives[0].site === 'Old Reef' && r.settings.units.depth === 'ft' && await ls(p, 'pwc_date_format') === 'ymd', 'S4 Skip changes nothing: dives, units and date format as before');
      ok(await ls(p, 'pwc_onboarding_v1') === null, 'S4 Skip does not invent a role');
      await c.close(); }
  } catch (e) { fail++; console.log('FAIL crashed :: ' + (e && e.stack || e)); }
  await browser.close(); server.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
