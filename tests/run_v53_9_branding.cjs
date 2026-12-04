const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
// V53.10 port of the V53.9 branding test (controls renamed pwb* when ported onto V53.6).
const assert = (condition, message) => { if (!condition) throw new Error(message); console.log('PASS ' + message); };

const seedOnboarding = c => c.addInitScript(() => { try { if (!localStorage.getItem('pwc_onboarding_v1')) localStorage.setItem('pwc_onboarding_v1', JSON.stringify({ onboardingComplete: true, primaryRole: 'certified_diver', roles: ['certified_diver'] })); } catch (e) {} }); // V53.x shows a role screen first; these tests cover the app behind it
(async () => {
  const root = path.resolve(__dirname, '..');
  const port = 8769;
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '-d', path.join(root, 'site')], { stdio: 'ignore' });
  let browser;
  try {
    await new Promise(resolve => setTimeout(resolve, 600));
    browser = await chromium.launch();
    const context = await browser.newContext();
    await seedOnboarding(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.goto(`http://127.0.0.1:${port}/diver/`);
    await page.waitForSelector('#pwBrandTab');
    await page.click('#pwBrandTab');
    assert(await page.locator('#panel-appearance').isVisible(), 'appearance panel opens');
    await page.selectOption('#pwbMode', 'dark');
    assert(await page.locator('html').getAttribute('data-theme') === 'dark', 'dark mode applies (site-wide pwc-theme)');
    await page.check('#pwbCustom');
    await page.fill('#pwbNameIn', 'Independent Instructor');
    await page.fill('#pwbA', '#008f9c');
    await page.fill('#pwbB', '#e34c91');
    await page.click('#pwbSave');
    assert(await page.locator('.topbar .brand').innerText().then(x => x.includes('Independent Instructor')), 'personal brand name appears in header');
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pwc_diver_brand_v1')));
    assert(stored.custom === true && stored.name === 'Independent Instructor', 'personal branding persists locally');
    assert(stored.accent === '#008f9c', 'custom colour persists locally');
    assert(await page.evaluate(() => localStorage.getItem('pwc-theme')) === 'dark', 'theme stored in the shared site setting');
    await page.reload();
    assert(await page.locator('html').getAttribute('data-theme') === 'dark', 'theme survives reload');
    await page.click('#pwBrandTab');
    assert(await page.locator('#pwbNameIn').inputValue() === 'Independent Instructor', 'brand settings survive reload');
    await page.click('#pwbReset');
    assert((await page.evaluate(() => localStorage.getItem('pwc_diver_brand_v1'))).includes('"custom":false'), 'restore defaults clears personal customisation');
    assert(await page.locator('.topbar .brand').innerText().then(x => !x.includes('Independent Instructor')), 'header back to Pinkwhale after reset');
    assert(errors.length === 0, 'no browser JavaScript errors: ' + errors.join('; '));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch(error => { console.error(error); process.exit(1); });
