// Shared Dive UI primitive compatibility tests.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '..'), PORT = 8778, BASE = `http://127.0.0.1:${PORT}`;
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
    for (const route of ['/logbook/', '/divemap/']) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(BASE + route);
      const values = await page.evaluate(() => ({
        helper: typeof window.PWDUI?.escapeHtml,
        escaped: window.PWDUI?.escapeHtml('<script>&"\''),
        nullValue: window.PWDUI?.escapeHtml(null),
        localFunctionUsesShared: [...document.scripts].some(s => s.textContent.includes('function esc(s){return window.PWDUI.escapeHtml(s)}'))
      }));
      ok(values.helper === 'function', route + ' loads shared UI module');
      ok(values.escaped === '&lt;script&gt;&amp;&quot;&#39;', route + ' safely escapes HTML-sensitive characters', values.escaped);
      ok(values.nullValue === '', route + ' handles null values');
      ok(values.localFunctionUsesShared, route + ' delegates its legacy escape helper to shared UI');
      ok(errors.length === 0, route + ' has no JavaScript errors', errors.join('; '));
      await page.close();
    }
  } catch (error) { fail++; console.log('FAIL crashed :: ' + (error && error.stack || error)); }
  await browser.close(); server.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
