// Shared backup envelope compatibility tests. Synthetic records only.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '..'), PORT = 8776, BASE = `http://127.0.0.1:${PORT}`;
let pass = 0, fail = 0;
function ok(condition, name, detail) { console.log((condition ? 'PASS ' : 'FAIL ') + name + (condition || !detail ? '' : ' :: ' + detail)); condition ? pass++ : fail++; }
(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '-d', path.join(ROOT, 'site')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 500));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(BASE + '/divemap/');
    const result = await page.evaluate(() => {
      const B = window.PWDCore.backupFormats;
      const map = B.makeMap({ app: 'pinkwhale-map', v: 1, custom: [{ id: 'reef1' }], visits: { reef1: { n: 4 } } },
        { photo1: { id: 'photo1', cap: 'legacy caption' } }, { photo1: 'data:image/jpeg;base64,AAAA' }, '2026-12-05T00:00:00.000Z');
      const logbook = B.makeLogbook({ exported: '2026-12-05T00:00:00.000Z', counts: { dives: 1, photos: 1 },
        settings: { name: 'Synthetic diver' }, dives: [{ id: 'dive1', updated: '2026-12-04' }],
        photos: { dive1: 'data:image/jpeg;base64,BBBB' } });
      return {
        mapKeys: Object.keys(map).sort(), mapValid: B.isMap(map),
        mapFormat: map.format, mapVersion: map.version, mapCustom: map.state.custom[0].id,
        mapPhoto: map.full.photo1,
        logKeys: Object.keys(logbook).sort(), logValid: B.isLogbook(logbook),
        logFormat: logbook.format, logVersion: logbook.version, logLayout: logbook.photoLayout,
        logDive: logbook.dives[0].id, logPhoto: logbook.photos.dive1,
        rejects: !B.isMap({ format: 'pinkwhale-map', version: 1 }) &&
          !B.isLogbook({ format: 'pinkwhale-logbook', dives: {} })
      };
    });
    ok(result.mapValid && result.mapFormat === 'pinkwhale-map' && result.mapVersion === 1, 'B1 legacy map backup envelope remains accepted');
    ok(JSON.stringify(result.mapKeys) === JSON.stringify(['album','exported','format','full','state','version']), 'B1 map backup keys remain unchanged', JSON.stringify(result.mapKeys));
    ok(result.mapCustom === 'reef1' && result.mapPhoto === 'data:image/jpeg;base64,AAAA', 'B1 map state, album and full photo data remain unchanged');
    ok(result.logValid && result.logFormat === 'pinkwhale-logbook' && result.logVersion === 1 && result.logLayout === 'multi-1', 'B2 legacy logbook backup envelope remains accepted');
    ok(JSON.stringify(result.logKeys) === JSON.stringify(['counts','dives','exported','format','photoLayout','photos','settings','version']), 'B2 logbook backup keys remain unchanged', JSON.stringify(result.logKeys));
    ok(result.logDive === 'dive1' && result.logPhoto === 'data:image/jpeg;base64,BBBB', 'B2 logbook dive and photo data remain unchanged');
    ok(result.rejects, 'B3 malformed map and logbook files are rejected');
    const mapScripts = await page.evaluate(() => !!window.PWDCore.map && !!window.PWDCore.backupFormats);
    ok(mapScripts, 'B3 map page loads shared map and backup cores');
    const logPage = await browser.newPage(); await logPage.goto(BASE + '/logbook/');
    ok(await logPage.evaluate(() => !!window.PWDCore.logbook && !!window.PWDCore.backupFormats), 'B3 logbook page loads shared logbook and backup cores');
  } catch (error) { fail++; console.log('FAIL crashed :: ' + (error && error.stack || error)); }
  await browser.close(); server.kill();
  console.log(`\\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();