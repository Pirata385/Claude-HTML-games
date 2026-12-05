// Browser smoke test: loads the game, forms a planet, zooms through every scale, runs at MAX,
// forces life, triggers every cataclysm, saves and reloads. Fails on any console error.
// Usage: node tests/smoke.js [outDir]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const out = process.argv[2] || path.join(__dirname, 'shots');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('file://' + path.join(__dirname, '..', 'index.html') + '?seed=smoke-1');
  await page.click('#btnStart');
  await page.waitForFunction(() => window.PR.state.world, null, { timeout: 30000 });
  const shot = async (name) => page.screenshot({ path: path.join(out, name + '.png') });
  const zoom = async (z) => { await page.evaluate((z) => { PR.cam.z = z; PR.ui.syncZoom(); }, z); await page.waitForTimeout(700); };
  await page.waitForTimeout(800); await shot('0-system');
  await zoom(0.8); await shot('1-globe');
  await zoom(1.05); await shot('2-map');
  await page.click('.speeds button[data-speed="Infinity"]');
  await page.waitForTimeout(3000);
  // force abiogenesis at the most promising place and let life spread
  await page.evaluate(() => { const w = PR.state.world; w.forceLife = true; w._abioAcc = 1e9; });
  await page.waitForTimeout(6000);
  const info = await page.evaluate(() => { const w = PR.state.world; return { age: w.age, demes: w.life.demes.length, rate: PR.state.effRate, T: w.meanT }; });
  console.log('after MAX run:', JSON.stringify(info));
  await zoom(1.6); await shot('3-map-zoom');
  await page.evaluate(() => { const w = PR.state.world; const d = w.life.demes[0]; if (d) PR.main.focusDeme(d); });
  await zoom(2.9); await shot('4-microbes');
  await zoom(2.2); await shot('5-organisms');
  await zoom(3.5); await shot('6-molecules');
  for (const tab of ['inspect', 'life', 'planet', 'elements', 'events']) { await page.click(`.tabs button[data-tab="${tab}"]`); await page.waitForTimeout(300); }
  await shot('7-events-tab');
  await zoom(0.85);
  for (const type of Object.keys(await page.evaluate(() => PR.events.TYPES))) {
    await page.evaluate((type) => { const T = PR.events.TYPES[type]; const p = {}; for (const q of T.params) p[q.key] = q.value; PR.main.trigger(type, 2000, p); }, type);
    await page.waitForTimeout(400);
  }
  await shot('8-after-events');
  await zoom(1.1); await shot('9-map-after');
  const saved = await page.evaluate(() => PR.save.save(PR.state.world));
  const reloaded = await page.evaluate(() => { const w = PR.save.load(); if (w) PR.main.startWorld(w); return !!w && w.life.demes.length; });
  console.log('saved', saved, 'reloaded demes', reloaded);
  await page.waitForTimeout(1000);
  const fps = await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
  console.log('fps at MAX', fps);
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
