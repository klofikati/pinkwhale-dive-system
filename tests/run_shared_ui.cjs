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
      const values = await page.evaluate((route) => ({
        helper: typeof window.PWDUI?.escapeHtml,
        scopeHelper: typeof window.PWDUI?.createScope,
        mountLogbook: typeof window.PWDUI?.mountLogbook,
        mountMap: typeof window.PWDUI?.mountMap,
        escaped: window.PWDUI?.escapeHtml('<script>&"\''),
        nullValue: window.PWDUI?.escapeHtml(null),
        logbookScreenModule: [...document.scripts].some(s => s.src.includes('/shared/dive-ui/logbook-screen.js?v=2')),
        mapScreenModule: [...document.scripts].some(s => s.src.includes('/shared/dive-ui/map-screen.js?v=2'))
      }));
      ok(values.helper === 'function', route + ' loads shared UI module');
      ok(values.escaped === '&lt;script&gt;&amp;&quot;&#39;', route + ' safely escapes HTML-sensitive characters', values.escaped);
      ok(values.nullValue === '', route + ' handles null values');
      ok(values.scopeHelper === 'function', route + ' loads the shared screen-scope helper');
      const scopeResult = await page.evaluate(() => {
        const root = document.createElement('div'), child = document.createElement('button');
        root.id = 'scope-test-root'; child.id = 'scope-test-button'; root.appendChild(child); document.body.appendChild(root);
        const scope = window.PWDUI.createScope(root);
        let calls = 0;
        const handler = () => calls++;
        scope.listen(child, 'click', handler);
        const found = scope.byId('scope-test-button') === child && scope.byId('scope-test-root') === root;
        child.click();
        scope.destroy();
        child.click();
        const afterDestroy = scope.byId('scope-test-button');
        root.remove();
        return { found, calls, afterDestroy: afterDestroy === null };
      });
      ok(scopeResult.found, route + ' scope finds elements only within its root');
      ok(scopeResult.calls === 1 && scopeResult.afterDestroy, route + ' scope removes listeners on destroy');
      if (route === '/logbook/') {
        ok(values.logbookScreenModule, route + ' loads the extracted screen module');
        ok(values.mountLogbook === 'function', route + ' exposes mountLogbook(root)');
        const mountResult = await page.evaluate(() => {
          const active = window.PWDUI.activeLogbook;
          if (!active || typeof active.destroy !== 'function') return { active: false };
          active.destroy();
          const event = new Event('beforeinstallprompt', { cancelable: true });
          window.dispatchEvent(event);
          const listenerRemoved = !event.defaultPrevented && active.isDestroyed();
          const next = window.PWDUI.mountLogbook(document.getElementById('lb'));
          const remountWorks = !!next && !next.isDestroyed();
          next.destroy();
          return { active: true, listenerRemoved, remountWorks, remountDestroyed: next.isDestroyed() };
        });
        ok(mountResult.active, route + ' auto-mounts the existing page root');
        ok(mountResult.listenerRemoved, route + ' unmount removes global install listener');
        ok(mountResult.remountWorks && mountResult.remountDestroyed, route + ' supports mount and unmount on the same root');
      }
      else {
        ok(values.mapScreenModule, route + ' loads the extracted screen module');
        ok(values.mountMap === 'function', route + ' exposes mountMap(root)');
        const mountResult = await page.evaluate(() => {
          const active = window.PWDUI.activeMap;
          if (!active || typeof active.destroy !== 'function') return { active: false };
          active.destroy();
          const destroyed = active.isDestroyed();
          const next = window.PWDUI.mountMap(document.getElementById('dm'));
          const remountWorks = !!next && !next.isDestroyed();
          next.destroy();
          return { active: true, destroyed, remountWorks, remountDestroyed: next.isDestroyed() };
        });
        ok(mountResult.active, route + ' auto-mounts the existing map root');
        ok(mountResult.destroyed, route + ' exposes map unmount state');
        ok(mountResult.remountWorks && mountResult.remountDestroyed, route + ' supports map mount and unmount on the same root');
      }
      const baseline = await page.evaluate(() => {
        const ids = route => route.map(id => !!document.getElementById(id));
        return {
          title: document.querySelector('.hero h1')?.textContent?.trim() || '',
          logbook: ids(['lb', 'lbnew', 'lbq', 'lblist', 'lbtoolopen', 'lbtooldlg', 'lbdlg']),
          map: ids(['dm', 'dmadd', 'dmaddc', 'dmq', 'pm', 'pmlayer', 'dmpanel', 'dmgrid', 'dmexp', 'dmrest', 'dmdlg']),\n          mapDialogInRoot: !!document.getElementById('dm')?.querySelector('#dmdlg')
        };
      });
      if (route === '/logbook/') {
        ok(baseline.title === 'Dive Logbook', 'logbook visual baseline retains page title');
        ok(baseline.logbook.every(Boolean), 'logbook baseline retains primary controls and dialogs', JSON.stringify(baseline.logbook));
      } else {
        ok(baseline.title === 'Dive Map & Photos', 'map visual baseline retains page title');
        ok(baseline.map.every(Boolean), 'map baseline retains map, search, album and backup controls', JSON.stringify(baseline.map));\n        ok(baseline.mapDialogInRoot, 'map dialog is contained by the mount root');
      }
      ok(errors.length === 0, route + ' has no JavaScript errors', errors.join('; '));
      await page.close();
    }
  } catch (error) { fail++; console.log('FAIL crashed :: ' + (error && error.stack || error)); }
  await browser.close(); server.kill();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
