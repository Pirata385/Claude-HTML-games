// Smoke test in a real browser (Playwright + Chromium): node scrawl/tests/smoke.js [shots-dir]
// Draws a preset creature in the Workshop and begins a journey, walks, casts one power of
// every payload, digs, opens every screen, visits a cave, wakes a guardian and the angel.
// Fails on any console error or a frame rate under 50 fps; saves screenshots as it goes.
'use strict';
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');

const OUT = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'scrawl-smoke'));
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
const failures = [];
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failures.push(what); };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = (name) => page.screenshot({ path: path.join(OUT, name + '.png') });
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  async function fps(ms) {
    return ev((ms) => new Promise((done) => {
      let n = 0;
      const t0 = performance.now();
      (function f() { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else done((n * 1000) / (performance.now() - t0)); })();
    }), ms);
  }

  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await wait(1200);
  check(await ev(() => G.App.state === 'title'), 'the title screen opens');
  await shot('01-title');

  // the title has a fullscreen button that goes in and back out
  const fsBtn = '.title [data-a="fullscreen"]';
  check(await page.isVisible(fsBtn), 'the title has a Fullscreen button');
  if (await page.isVisible(fsBtn)) {
    await page.click(fsBtn);
    await wait(400);
    check(await ev(() => !!document.fullscreenElement), 'Fullscreen enters full screen');
    check(/exit/i.test(await page.textContent(fsBtn)), 'the button then offers to leave it');
    await page.click(fsBtn);
    await wait(400);
    check(await ev(() => !document.fullscreenElement), 'and leaves it again');
  }

  // a new journey: the slot picker, the Workshop with a preset, then Begin
  await page.click('.title [data-a="new"]');
  await page.click('.slots [data-slot="0"] [data-a="new"]');
  await wait(500);
  check(await ev(() => G.App.state === 'workshop' && G.Editor.isOpen), 'the Creature Workshop opens');
  await page.selectOption('.ws-presets', '1');
  await wait(900);
  await shot('02-workshop');
  await page.click('[data-a="done"]');
  await wait(1500);
  check(await ev(() => G.App.state === 'play' && !!G.App.game.player), 'the journey begins');

  // walk, jump, dig
  await page.mouse.move(900, 300);
  await page.keyboard.down('KeyD'); await wait(1400);
  await page.keyboard.down('Space'); await wait(300); await page.keyboard.up('Space');
  await wait(800); await page.keyboard.up('KeyD');
  const moved = await ev(() => G.App.game.player.cx);
  check(moved > 40, 'the creature walks');
  await shot('03-surface');
  const dug = await ev(() => {
    const g = G.App.game, p = g.player, w = g.world;
    const x = Math.round(p.cx + 30);
    let y = Math.round(p.cy);
    while (y < p.cy + 300 && !G.STAND[w.get(x, y)]) y++; // the ground below
    y += 5;
    let before = 0; for (let yy = y - 8; yy <= y + 8; yy++) for (let xx = x - 8; xx <= x + 8; xx++) if (G.STAND[w.get(xx, yy)]) before++;
    G.Destroy.explode(w, g.particles, x, y, 8, 50);
    let after = 0; for (let yy = y - 8; yy <= y + 8; yy++) for (let xx = x - 8; xx <= x + 8; xx++) if (G.STAND[w.get(xx, yy)]) after++;
    return [before, after];
  });
  check(dug[1] < dug[0] * 0.5, `the earth breaks pixel by pixel (${dug[0]} → ${dug[1]} solid cells)`);

  // one power of every payload, cast in turn
  const pays = await ev(() => Object.keys(G.PAYLOADS));
  for (const k of pays) {
    await ev((k) => {
      const g = G.App.game, p = g.player;
      p.mana = p.maxMana = 9999; p.invuln = 2;
      p.powers[0] = G.Powers.generate(new G.RNG(k.length * 77), 'rare', { payload: k });
      p.slot = 0; p.cooldown = 0;
      G.Powers.cast(g, p, p.powers[0], { pressed: true, held: false });
    }, k);
    await wait(260);
  }
  await wait(600);
  check(true, `cast ${pays.length} payloads: ${pays.join(', ')}`);
  await shot('04-powers');
  const fSurface = await fps(2500);
  check(fSurface > 50, `surface frame rate ${fSurface.toFixed(1)} fps`);

  // every screen opens and closes from its key
  for (const [key, tab] of [['KeyI', 'inventory'], ['Tab', 'grimoire'], ['KeyM', 'map'], ['KeyC', 'codex']]) {
    await page.keyboard.press(key);
    await wait(500);
    check(await ev((t) => G.Screens.tab === t, tab), `the ${tab} opens`);
    await shot('05-' + tab);
    await page.keyboard.press(key);
    await wait(300);
    check(await ev(() => G.App.state === 'play'), `the ${tab} closes`);
  }
  await page.keyboard.press('Escape');
  await wait(300);
  check(await page.isVisible('.panel [data-a="fullscreen"]'), 'the pause menu has a Fullscreen button');
  await page.click('[data-a="settings"]');
  await wait(300);
  check(await ev(() => !!document.querySelector('.settings')), 'settings open from the pause menu');
  await shot('06-settings');
  await page.click('.panel [data-a="close"]');
  await wait(200);
  await page.click('[data-a="resume"]');
  await wait(300);
  check(await ev(() => G.App.state === 'play'), 'back to play');
  check(await ev(() => !!G.Audio.ctx), 'sound started after the first gesture');

  // with the touch controls showing, a mouse still casts through their stick zones
  await ev(() => {
    G.Settings.set('touch', 'on');
    window.__casts = 0;
    G.App.game.on((t, d) => { if (t === 'cast' && d.who === G.App.game.player) window.__casts++; });
    G.App.game.player.mana = 9999;
  });
  await wait(200);
  check(await ev(() => !G.Touch.el.hidden), 'the touch controls show when asked');
  await page.mouse.move(200, 620); await page.mouse.down(); await wait(300); await page.mouse.up();
  await wait(100);
  check(await ev(() => window.__casts > 0), 'a mouse casts through the touch controls');
  await ev(() => G.Settings.set('touch', 'auto'));
  await wait(100);

  // a cave
  const cave = await ev(() => {
    const g = G.App.game, p = g.player, w = g.world;
    for (let x = 60; x < 3000; x += 7) {
      const s = Math.round(g.gen.surfaceAt(x));
      for (let y = s + 120; y < s + 400; y++) if (w.get(x, y) === 0 && w.get(x, y - 24) === 0 && G.STAND[w.get(x, y + 1)]) { g.placeOnGround(p, x, y + 1); g.cam.x = p.cx; g.cam.y = p.cy; return [x, y]; }
    }
    return null;
  });
  check(!!cave, 'found a cave below');
  await wait(1500);
  await shot('07-cave');

  // a guardian, woken by walking into its lair
  const lair = await ev(() => {
    const g = G.App.game, L = g.gen.lairs[0], p = g.player;
    for (let a = -4; a <= 4; a++) for (let b = -3; b <= 3; b++) g.world.chunk((L.x >> 6) + a, (Math.round(L.cy) >> 6) + b);
    const o = [...g.objects.values()].find((v) => v.type === 'lair' && v.boss === 0);
    if (!o) return null;
    p.invuln = 9999;
    p.x += o.x - 60 - p.cx; p.y += o.floorY - 3 - p.feet; p.vx = p.vy = 0;
    return o.boss;
  });
  check(lair === 0, 'reached the first lair');
  await wait(3500);
  check(await ev(() => !!G.App.game.bossFight), 'the guardian wakes');
  await shot('08-guardian');
  const fBoss = await fps(2000);
  check(fBoss > 50, `guardian fight frame rate ${fBoss.toFixed(1)} fps`);

  // the seven keys, the beam, Heaven and the angel
  await ev(() => {
    const g = G.App.game, p = g.player;
    if (g.bossFight) { for (const c of g.bossFight.bodies) c.dead = true; g.bossFight = null; }
    p.keys = [0, 1, 2, 3, 4, 5, 6];
    for (let i = 0; i < 7; i++) g.defeated.add(i);
    const o = [...g.objects.values()].find((v) => v.name === 'Altar of Beginnings');
    p.x += o.x - p.cx; p.y += o.y - 4 - p.feet; p.vx = p.vy = 0;
  });
  await wait(4500);
  check(await ev(() => G.App.game.inHeaven && G.App.game.ascended), 'the beam lifts you into Heaven');
  await shot('09-heaven');
  await ev(() => { const g = G.App.game, p = g.player; g.placeOnGround(p, -60, G.Heaven.floorAt(-60)); });
  await wait(4000);
  check(await ev(() => !!(G.App.game.bossFight && G.App.game.bossFight.angel)), 'the angel appears');
  await shot('10-angel');
  const fAngel = await fps(2000);
  check(fAngel > 50, `angel fight frame rate ${fAngel.toFixed(1)} fps`);

  check(errors.length === 0, 'no console errors' + (errors.length ? ':\n  ' + errors.join('\n  ') : ''));
  await browser.close();
  console.log(`\nscreenshots: ${OUT}`);
  console.log(failures.length ? `${failures.length} check(s) failed` : 'smoke test passed');
  process.exit(failures.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
