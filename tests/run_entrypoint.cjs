// Public navigation and app-discovery entry-point checks for the standalone Dive System.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '..'), PORT = 8782, BASE = `http://127.0.0.1:${PORT}`;
let pass = 0, fail = 0;
function ok(condition, name, detail) {
  console.log((condition ? 'PASS ' : 'FAIL ') + name + (condition || !detail ? '' : ' :: ' + detail));
  condition ? pass++ : fail++;
}
(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 500));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(BASE + '/');
    const nav = page.locator('.appbar');
    ok(await nav.locator('a[href="/dive/"]').innerText().then(t => t.trim() === 'Dive System'), 'E1 bottom app navigation opens the standalone Dive System');
    ok(await nav.locator('a[href="/logbook/"]').count() === 0 && await nav.locator('a[href="/divemap/"]').count() === 0, 'E1 old individual logbook/map links are consolidated into one entry');

    await page.locator('#appstamp').evaluate(el => el.click());
    ok(await page.locator('#appmenu').evaluate(el => el.classList.contains('open')), 'E2 home app menu opens');
    ok(await page.locator('#appmenu a[href="/dive/"]').innerText() === 'Open the Dive System', 'E2 home app menu highlights the new Dive System');
    ok(await page.locator('#appmenu a[href="/logbook/"]').innerText() === 'Classic logbook' && await page.locator('#appmenu a[href="/divemap/"]').innerText() === 'Classic dive map', 'E2 legacy direct links remain available and clearly labelled');

    await page.goto(BASE + '/app/');
    ok(await page.locator('#dive-system h2').innerText() === 'New: Pinkwhale Dive', 'E3 Get the App page introduces the standalone Dive System');
    ok(await page.locator('#dive-system a[href="/dive/"]').innerText() === 'Open the Dive System', 'E3 installation guide links to the correct same-origin PWA');
    ok((await page.locator('#dive-system').innerText()).includes('Install separately'), 'E3 explains that Dive System installs separately from the Club app');
    ok(errors.length === 0, 'E4 entry pages have no JavaScript errors', errors.join('; '));
  } catch (error) {
    fail++;
    console.log('FAIL crashed :: ' + (error && error.stack || error));
  }
  await browser.close();
  server.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
