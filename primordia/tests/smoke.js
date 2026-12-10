// Browser smoke test: loads the game, forms a planet, zooms through every scale, runs at MAX until
// the young planet cools and life can be forced, watches the first cells at real time and at one
// hour per second, opens every tab, triggers every cataclysm, saves and reloads, and measures the
// frame rate. Fails on any console error.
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
  const zoom = async (z, wait = 700) => { await page.evaluate((z) => { PR.cam.z = z; PR.ui.syncZoom(); }, z); await page.waitForTimeout(wait); };
  const fps = () => page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
  const start = await page.evaluate(() => { const w = PR.state.world; return { age: w.age, T: w.meanT, CO2: w.atm.CO2, S: w.planet.Sstart, hz: w.star.hz }; });
  console.log('young planet:', JSON.stringify(start));
  await page.waitForTimeout(800); await shot('0-system');
  await zoom(0.8, 1000); await shot('1-globe');
  await zoom(1.05); await shot('2-map');
  await page.click('.speeds button[data-speed="max"]');
  // run until the planet has cooled and something can live, then force the first protocell
  let life = false;
  for (let k = 0; k < 90 && !life; k++) {
    await page.waitForTimeout(1000);
    life = await page.evaluate(() => { const w = PR.state.world; if (w.meanT < 345) { w.forceLife = true; w._abioAcc = 1e9; } return w.life.demes.length > 0; });
  }
  await page.waitForTimeout(4000);
  const info = await page.evaluate(() => { const w = PR.state.world; return { age: w.age, demes: w.life.demes.length, rate: PR.state.effRate, T: w.meanT, CO2: w.atm.CO2 }; });
  console.log('after MAX run:', JSON.stringify(info));
  await zoom(1.6); await page.waitForTimeout(1500); await shot('3-map-zoom');
  await zoom(1.9); await page.waitForTimeout(1500); await shot('3b-map-closer');
  // watch the first cells: real time, then one hour per second
  await page.click('.speeds button[data-speed="1s"]');
  await page.evaluate(() => { PR.main.watchFirstLife(); PR.ui.setSpeed(1 / 31557600); });
  await page.waitForTimeout(2500); await shot('4-cells-realtime');
  const fpsLife = await fps();
  const agents = await page.evaluate(() => PR.state.mw.agents.filter((a) => a.stage === 'alive').length);
  await page.click('.speeds button[data-speed="1h"]');
  await page.waitForTimeout(3000); await shot('4b-cells-1h');
  // click an individual and track it
  const tracked = await page.evaluate(() => { const h = PR.state.hits.find((x) => x.agent && x.r > 6) || PR.state.hits[0]; if (!h) return false; PR.state.selAgent = h.agent; PR.state.selDeme = PR.state.world.life.demes.find((d) => d.id === h.agent.demeId); PR.main.track(h.agent); PR.ui.show('inspect'); return true; });
  await page.waitForTimeout(1500); await shot('4c-tracking');
  await zoom(2.5); await shot('5-organisms');
  await zoom(3.5); await shot('6-molecules');
  // pausing must freeze the atoms too
  await page.click('.speeds button[data-speed="pause"]');
  const atoms0 = await page.evaluate(() => PR.state.box.atoms.slice(0, 20).map((a) => a.x + ',' + a.y).join(';'));
  await page.waitForTimeout(800);
  const atoms1 = await page.evaluate(() => PR.state.box.atoms.slice(0, 20).map((a) => a.x + ',' + a.y).join(';'));
  if (atoms0 !== atoms1) errors.push('atoms kept moving while paused');
  console.log('atoms frozen while paused:', atoms0 === atoms1);
  await page.click('.speeds button[data-speed="max"]');
  for (const tab of ['inspect', 'life', 'planet', 'elements', 'events']) { await page.click(`.tabs button[data-tab="${tab}"]`); await page.waitForTimeout(300); }
  await page.click('.tabs button[data-tab="planet"]'); await page.waitForTimeout(300); await shot('7-planet-tab');
  await page.click('.tabs button[data-tab="events"]');
  await zoom(0.85);
  for (const type of Object.keys(await page.evaluate(() => PR.events.TYPES))) {
    await page.evaluate((type) => { const T = PR.events.TYPES[type]; const p = {}; for (const q of T.params) p[q.key] = q.value; PR.main.trigger(type, 2000, p); }, type);
    await page.waitForTimeout(400);
  }
  await shot('8-after-events');
  await zoom(1.1); await shot('9-map-after');
  // day and night at slow speed
  await page.click('.speeds button[data-speed="1h"]'); await zoom(0.8, 1500); await shot('10-globe-daynight');
  await page.click('.speeds button[data-speed="max"]');
  const saved = await page.evaluate(() => PR.save.save(PR.state.world));
  const reloaded = await page.evaluate(async () => { const w = await PR.save.load(); if (w) PR.main.startWorld(w); return !!w && w.life.demes.length; });
  console.log('saved', saved, 'reloaded demes', reloaded);
  await page.waitForTimeout(1000);
  const fpsMax = await fps();
  console.log('life:', life, '· agents in view', agents, '· tracked', tracked, '· fps life scale', fpsLife, '· fps at MAX', fpsMax);
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
