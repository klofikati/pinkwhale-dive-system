// Shared date/unit helper tests. Conversion constants match the legacy logbook behavior.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '..'), PORT = 8777, BASE = `http://127.0.0.1:${PORT}`;
let pass = 0, fail = 0;
function ok(condition, name, detail) { console.log((condition ? 'PASS ' : 'FAIL ') + name + (condition || !detail ? '' : ' :: ' + detail)); condition ? pass++ : fail++; }
(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 500));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(); await page.goto(BASE + '/logbook/');
    const v = await page.evaluate(() => {
      const F = window.PWDCore.formats;
      return { ftToM: F.toMeters(100, 'ft'), mToM: F.toMeters(100, 'm'),
        psiToBar: F.toBar(2000, 'psi'), barToBar: F.toBar(200, 'bar'),
        barToPsi: F.toPsi(200, 'bar'), psiToPsi: F.toPsi(2000, 'psi'),
        feetFromM: F.toFeet(30.48, 'm'), feetKeep: F.toFeet(100, 'ft'),
        today: F.todayISO(new Date('2026-12-05T12:00:00Z')) };
    });
    ok(Math.abs(v.ftToM - 30.48) < 1e-9 && v.mToM === 100, 'F1 depth conversion preserves metric/imperial behavior');
    ok(Math.abs(v.psiToBar - 137.895) < 0.01 && v.barToBar === 200, 'F1 pressure conversion preserves psi/bar behavior');
    ok(Math.abs(v.barToPsi - 2900.76) < 0.02 && v.psiToPsi === 2000, 'F1 reverse pressure conversion is consistent');
    ok(Math.abs(v.feetFromM - 100) < 1e-9 && v.feetKeep === 100, 'F1 reverse depth conversion is consistent');
    ok(/^\d{4}-\d{2}-\d{2}$/.test(v.today), 'F2 date helper returns an ISO calendar date', v.today);
    ok(await page.evaluate(() => typeof window.PWDCore.formats.todayISO === 'function'), 'F2 logbook loads shared format helpers');
    const d = await page.evaluate(() => { const F = window.PWDCore.formats;
      const r = { dmy: F.formatDate('2024-11-20', 'dmy'), mdy: F.formatDate('2024-11-20', 'mdy'), ymd: F.formatDate('2024-11-20', 'ymd'),
        junk: F.formatDate('20 Nov 2024', 'dmy'), empty: F.formatDate(null), html: F.formatDate('<b>x</b>', 'dmy') };
      localStorage.setItem('pwc_date_format', 'mdy'); r.fromSetting = F.formatDate('2024-11-20');
      localStorage.setItem('pwc_date_format', 'bogus'); r.badSetting = F.formatDate('2024-11-20'); localStorage.removeItem('pwc_date_format');
      return r; });
    ok(d.dmy === '20/11/2024' && d.mdy === '11/20/2024' && d.ymd === '2024-11-20', 'F3 formatDate matches /diver/dates.js for dmy, mdy, ymd', JSON.stringify(d));
    ok(d.fromSetting === '11/20/2024' && d.badSetting === '20/11/2024', 'F3 formatDate reads pwc_date_format, unknown values fall back to day-first');
    ok(d.junk === '20 Nov 2024' && d.empty === '' && d.html === '<b>x</b>', 'F3 non-ISO input is returned unchanged (callers escape it)');
    const map = await browser.newPage(); await map.goto(BASE + '/divemap/');
    ok(await map.evaluate(() => typeof window.PWDCore.formats.todayISO === 'function'), 'F2 map loads shared format helpers');
  } catch (error) { fail++; console.log('FAIL crashed :: ' + (error && error.stack || error)); }
  await browser.close(); server.kill();
  console.log(`\\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();