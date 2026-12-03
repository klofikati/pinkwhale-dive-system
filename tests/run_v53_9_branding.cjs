const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const assert = (condition, message) => { if (!condition) throw new Error(message); console.log('PASS ' + message); };

(async () => {
  const root = path.resolve(__dirname, '..');
  const port = 8769;
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '-d', path.join(root, 'site')], { stdio: 'ignore' });
  let browser;
  try {
    await new Promise(resolve => setTimeout(resolve, 600));
    browser = await chromium.launch();
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.goto(`http://127.0.0.1:${port}/diver/`);
    await page.waitForSelector('#pwBrandTab');
    await page.click('#pwBrandTab');
    assert(await page.locator('#panel-appearance').isVisible(), 'appearance panel opens');
    await page.selectOption('#pwMode', 'dark');
    await page.check('#pwCustom');
    await page.fill('#pwName', 'Independent Instructor');
    await page.fill('#pwAccent', '#008f9c');
    await page.fill('#pwAccent2', '#e34c91');
    await page.click('#pwSave');
    assert(await page.locator('html').getAttribute('data-pw-mode') === 'dark', 'dark mode applies');
    assert(await page.locator('.brand').innerText().then(x => x.includes('Independent Instructor')), 'personal brand name appears in header');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pwc_diver_brand_v1')));
    assert(stored.custom === true && stored.name === 'Independent Instructor', 'personal branding persists locally');
    assert(stored.accent === '#008f9c', 'custom colour persists locally');
    await page.reload();
    assert(await page.locator('html').getAttribute('data-pw-mode') === 'dark', 'theme survives reload');
    await page.click('#pwBrandTab');
    assert(await page.locator('#pwName').inputValue() === 'Independent Instructor', 'brand settings survive reload');
    await page.click('#pwDefaults');
    assert(await page.locator('html').getAttribute('data-pw-mode') !== 'dark', 'restore defaults returns to device theme');
    assert((await page.evaluate(() => localStorage.getItem('pwc_diver_brand_v1'))).includes('"custom":false'), 'restore defaults clears personal customisation');
    assert(errors.length === 0, 'no browser JavaScript errors: ' + errors.join('; '));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch(error => { console.error(error); process.exit(1); });
