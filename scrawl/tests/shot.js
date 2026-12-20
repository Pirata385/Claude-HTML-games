// Screenshot helper: node tests/shot.js <url-query> <out.png> [waitMs] [js-to-eval]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [q = '', out = '/tmp/shot.png', wait = '1500', js = ''] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto('file://' + path.join(__dirname, '..', 'index.html') + q);
  await page.waitForTimeout(+wait);
  if (js) { await page.evaluate(js); await page.waitForTimeout(800); }
  await page.screenshot({ path: out });
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors');
  await browser.close();
})();
