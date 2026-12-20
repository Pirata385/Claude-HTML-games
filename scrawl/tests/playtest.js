// A playtest with no cheats: node scrawl/tests/playtest.js [seconds] [direction 1|-1] [out-dir]
// It starts a journey through the menus like a player, then plays with the keyboard and the
// mouse only: walks one way, jumps when blocked, and shoots at foes that come near. It only
// reads the game state (to aim and to take notes), never changes it. Prints what it saw.
'use strict';
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');

const SECS = +(process.argv[2] || 120);
const DIR = +(process.argv[3] || 1) >= 0 ? 1 : -1;
const OUT = path.resolve(process.argv[4] || path.join(os.tmpdir(), 'scrawl-playtest'));
const URL = 'file://' + path.join(__dirname, '..', 'index.html');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const wait = (ms) => page.waitForTimeout(ms);

  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await wait(1000);
  await page.click('.title [data-a="new"]');
  await page.click('.slots [data-slot="0"] [data-a="new"]');
  await wait(400);
  await page.click('[data-a="done"]'); // the Workshop's first preset, as a new player would
  await wait(1200);

  // notes taken by listening, not by touching
  await page.evaluate(() => {
    const g = G.App.game;
    window.__log = { spawns: [], hurt: 0, kills: 0, deaths: 0, casts: 0, dealt: 0, hits: 0, foeHp: [], byType: {}, early: [] };
    g.on((t, d) => {
      const L = window.__log, p = G.App.game.player;
      if (t === 'spawn' && d.who && d.who.team === 'enemy') { L.spawns.push(+G.App.game.time.toFixed(1)); if (G.App.game.time < 60) L.early.push(d.who.kind + (d.who.nestKey ? '(nest)' : '')); }
      if (t === 'hurt' && d.who === p) { L.hurt += d.dmg || 0; const k = (d.o && (d.o.type || (d.o.env ? 'env' : null))) || 'blow'; const src = d.o && d.o.source && d.o.source.kind ? d.o.source.kind : k; L.byType[src] = Math.round((L.byType[src] || 0) + (d.dmg || 0)); }
      if (t === 'hurt' && d.who && d.who.team === 'enemy' && d.o && d.o.source === p) { L.dealt += d.dmg || 0; L.hits++; }
      if (t === 'spawn' && d.who && d.who.team === 'enemy' && L.foeHp.length < 12) L.foeHp.push(Math.round(d.who.maxHp));
      if (t === 'death' && d.who && d.who !== p && d.who.team === 'enemy') L.kills++;
      if (t === 'death' && d.who === p) L.deaths++;
      if (t === 'cast' && d.who === p) L.casts++;
    });
  });
  const look = () => page.evaluate(() => {
    const g = G.App.game, p = g.player, w = g.world;
    const foes = g.creatures.filter((c) => c.team === 'enemy' && !c.dead && !c.hidden).map((c) => ({ d: Math.hypot(c.cx - p.cx, c.cy - p.cy), s: g.toScreen(c.cx, c.cy) }));
    const ahead = Math.round(p.cx + Math.sign(p.f || 1) * ((p.br - p.bl) / 2 + 2));
    let block = null;
    for (let y = Math.round(p.y + p.bt); y <= Math.round(p.y + p.bb); y++) { const m = w.get(ahead, y); if (G.STAND[m]) { block = G.MATS[m].key; break; } }
    return { seed: g.seed, feet: Math.round(p.feet), stepH: p.stepH, jump: p.stats.jump, x: p.cx, y: p.cy, hp: p.hp, max: p.maxHp, dead: p.dead, foes, near: foes.filter((f) => f.d < 600).length, block, t: g.time, under: p.cy > g.gen.surfaceAt(Math.round(p.cx)) + 40, water: !!p.swimming };
  });

  const key = DIR > 0 ? 'KeyD' : 'KeyA', back = DIR > 0 ? 'KeyA' : 'KeyD';
  await page.keyboard.down(key);
  const t0 = Date.now();
  let lastX = null, lastMove = Date.now(), stuck = 0, stuckBy = {}, maxNear = 0, nearSum = 0, samples = 0, firstFoe = null, shooting = false;
  const xs = [], ys = [], stuckAt = [];
  let lastSpot = null, sameSpot = 0, blasts = 0, backtracks = 0;
  let shot = 0;
  while (Date.now() - t0 < SECS * 1000) {
    const s = await look();
    samples++; nearSum += s.near; maxNear = Math.max(maxNear, s.near);
    if (s.near && firstFoe === null) firstFoe = +s.t.toFixed(1);
    xs.push(s.x); ys.push(s.y);
    // fight: aim at the nearest foe on screen and hold the cast button
    const target = s.foes.filter((f) => f.d < 300).sort((a, b) => a.d - b.d)[0];
    if (target && !s.dead) {
      await page.mouse.move(target.s.x, target.s.y);
      if (!shooting) { await page.mouse.down(); shooting = true; }
    } else {
      if (shooting) { await page.mouse.up(); shooting = false; }
      await page.mouse.move(640 + DIR * 300, 330);
    }
    // move: jump when the feet have not got anywhere for a while
    if (lastX === null || Math.abs(s.x - lastX) > 3) { lastX = s.x; lastMove = Date.now(); }
    else if (Date.now() - lastMove > 700 && !s.dead && s.under && sameSpot >= 2) {
      // stuck down a cave: walk back up to the light, then go on, hopping over the hole
      backtracks++;
      await page.keyboard.up(key); await page.keyboard.down(back);
      for (let k = 0; k < 60; k++) {
        await page.keyboard.down('Space'); await wait(150); await page.keyboard.up('Space'); await wait(100);
        const q = await look();
        if (!q.under) break;
      }
      await page.keyboard.up(back); await page.keyboard.down(key);
      await page.keyboard.down('Space'); await wait(700); await page.keyboard.up('Space');
      sameSpot = 0; lastMove = Date.now(); lastX = null;
    } else if (Date.now() - lastMove > 700 && !s.dead) {
      stuck++;
      stuckBy[s.block || 'nothing'] = (stuckBy[s.block || 'nothing'] || 0) + 1;
      const spot = Math.round(s.x / 20) * 20;
      if (!stuckAt.some((q) => q[0] === spot)) stuckAt.push([spot, s.feet, s.block || '-']);
      sameSpot = spot === lastSpot ? sameSpot + 1 : 0; lastSpot = spot;
      if (sameSpot >= 3 && !s.dead) {
        // a player would blast the way open with the explosive power in slot 1
        blasts++;
        await page.keyboard.press('Digit1');
        const at = await page.evaluate((dir) => { const g = G.App.game, p = g.player; return g.toScreen(p.cx + dir * 22, p.cy + 4); }, DIR);
        await page.mouse.move(at.x, at.y); await page.mouse.down(); await wait(500); await page.mouse.up();
        sameSpot = 0;
      }
      await page.keyboard.down('Space'); await wait(450); await page.keyboard.up('Space');
      lastMove = Date.now();
    }
    if (shot < 2 && Date.now() - t0 > (shot + 1) * (SECS * 1000) / 3) {
      shot++;
      const buf = await page.screenshot();
      fs.writeFileSync(path.join(OUT, `play-${shot}.png`), buf);
    }
    await wait(120);
  }
  await page.keyboard.up(key);
  if (shooting) await page.mouse.up();
  const log = await page.evaluate(() => window.__log);
  const end = await look();
  const fps = await page.evaluate(() => G.App.fps);
  const report = {
    seconds: SECS, direction: DIR > 0 ? 'east' : 'west',
    travelled: Math.round(Math.abs(end.x - xs[0])), heightRange: Math.round(Math.max(...ys) - Math.min(...ys)),
    firstFoeAt: firstFoe, spawnsFirstMinute: log.spawns.filter((t) => t < 60).length, earlySpawns: log.early, damageBy: log.byType, spawnsTotal: log.spawns.length,
    maxFoesNear: maxNear, avgFoesNear: +(nearSum / samples).toFixed(2),
    kills: log.kills, hitsOnFoes: log.hits, damageDealt: Math.round(log.dealt), foeMaxHp: log.foeHp, damageTaken: Math.round(log.hurt), deaths: log.deaths, casts: log.casts,
    seed: end.seed, body: { stepH: end.stepH, jump: end.jump }, stuckAt: stuckAt.slice(0, 12),
    stuckEpisodes: stuck, blastsToPass: blasts, climbedOutOfCaves: backtracks, stuckBy, endedUnderground: end.under, fps: Math.round(fps), errors: errors.length,
  };
  console.log(JSON.stringify(report, null, 1));
  if (errors.length) console.log(errors.slice(0, 5).join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
