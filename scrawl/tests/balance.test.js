'use strict';
// The pace of a journey: how soon and how many foes come, and whether the land can be crossed.
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness');
const G = load(['core', 'materials', 'world', 'structures', 'sim', 'particles', 'destruction', 'render', 'rig', 'spritegen', 'creature', 'powers', 'enemies', 'pickups', 'items', 'places', 'bosses', 'heaven', 'angel', 'save', 'input', 'game']);

const SEED = 12345;
const fakeR = () => ({ vw: 400, vh: 240, scale: 2, shake: 0, flash: 0, decay() {}, light: { addPoint() {}, addRadial() {} } });
const NOIN = { mx: 0, my: 0, jump: false, jumpPressed: false, down: false, cast: false, castPressed: false, melee: false, meleePressed: false };
const DT = 1 / 30;
function journey(seed) { return new G.Game(fakeR(), { seed: seed || SEED, design: G.PRESETS[0].make(), clock: 0.3 }); }
function watch(game) {
  const o = { spawns: 0, maxNear: 0 };
  game.on((t, d) => { if (t === 'spawn' && d.who && d.who.team === 'enemy' && d.who.boss === undefined) o.spawns++; });
  o.sample = () => {
    const p = game.player;
    const n = game.creatures.filter((c) => c.team === 'enemy' && !c.dead && c.boss === undefined && Math.abs(c.cx - p.cx) < 600).length;
    o.maxNear = Math.max(o.maxNear, n);
  };
  return o;
}
// A place on open ground, far from any altar and any guardian's lair.
function wilds(game) {
  for (let k = 600; k < 6000; k += 100) for (const x of [k, -k]) {
    if (game.gen.lairs.some((L) => Math.abs(L.x - x) < 760)) continue;
    game.placeOnGround(game.player, x, null);
    for (let i = 0; i < 10; i++) game.update(DT, NOIN);
    const alt = [...game.objects.values()].some((ob) => ob.type === 'altar' && Math.abs(ob.x - x) < 500);
    if (!alt) return x;
  }
  throw new Error('no wilds found');
}
function run(game, secs, o) {
  const p = game.player;
  for (let i = 0; i < secs / DT; i++) {
    p.invuln = 1; // the measure is how many come, not whether the player survives them
    game.clock = 0.3; // keep it day
    game.update(DT, NOIN);
    if (o) o.sample();
  }
}

test('a new journey starts calm: nothing comes in the first minute', () => {
  const game = journey(), o = watch(game);
  run(game, 2, o);
  wilds(game); // away from altars, so only the calm start keeps them off
  run(game, 58 - game.time, o);
  assert.strictEqual(o.spawns, 0, 'no foe in the first minute');
});

test('altars are sanctuaries: nothing spawns while you stand beside one', () => {
  const game = journey(), o = watch(game);
  game.played = 600; // well into the journey
  run(game, 90, o);
  assert.strictEqual(o.spawns, 0, 'nothing comes to the Altar of Beginnings');
});

test('away from altars, foes come a few at a time near the start', () => {
  const game = journey(), o = watch(game);
  game.played = 600;
  run(game, 1, o);
  wilds(game);
  run(game, 120, o);
  assert.ok(o.spawns >= 2, `some foes still come (${o.spawns})`);
  assert.ok(o.maxNear <= 3, `at most three near at once by day (${o.maxNear})`);
});

test('trees are scenery: you walk and shoot straight through them; built wood stays solid', () => {
  for (const k of ['TRUNK', 'CHARWOOD', 'LEAVES', 'FROSTLEAF', 'RIB']) {
    assert.ok(G.M[k] !== undefined, `${k} exists`);
    assert.strictEqual(G.STAND[G.M[k]], 0, `${k} does not block`);
  }
  assert.strictEqual(G.STAND[G.M.WOOD], 1, 'tower floors and coffins stay solid');
  // the generator grows trees from them
  const gen = new G.Overworld(SEED), mats = new Set();
  for (const t of gen.treesNear(-4000, 4000)) for (let y = t.base - 60; y <= t.base; y++) for (let x = t.tx - 14; x <= t.tx + 14; x++) { const m = gen.treeAt(t, x, y); if (m) mats.add(G.MATS[m].key); }
  assert.ok(mats.has('TRUNK') && mats.has('LEAVES'), [...mats].join(','));
  assert.ok([...mats].every((k) => !G.STAND[G.M[k]]), 'no blocking matter in trees or ribs: ' + [...mats].join(','));
  // a creature walks through a trunk and its crown
  const { flatGen } = require('./harness');
  const game = new G.Game(fakeR(), { seed: 1, gen: flatGen(G, 100), design: G.PRESETS[0].make(), noDirector: true, spawn: { x: 0, y: 100 } });
  const w = game.world;
  for (let y = 60; y < 100; y++) for (let x = 60; x < 64; x++) w.set(x, y, G.M.TRUNK);
  for (let y = 40; y < 75; y++) for (let x = 45; x < 80; x++) if (w.get(x, y) === 0) w.set(x, y, G.M.LEAVES);
  const p = game.player;
  for (let i = 0; i < 4 / DT; i++) game.update(DT, Object.assign({}, NOIN, { mx: 1 }));
  assert.ok(p.cx > 100, `walked past the tree (x ${Math.round(p.cx)})`);
});

// ---------- the shape of the land ----------
const span = (gen, step, f) => { const out = []; for (let x = -8000; x <= 8000; x += step) out.push(f(x)); return out; };
function runs(flags, minLen) { let n = 0, len = 0; for (const f of flags.concat([false])) { if (f) len++; else { if (len >= minLen) n++; len = 0; } } return n; }

test('the land has relief: mountains and valleys, yet it can be walked', () => {
  const gen = new G.Overworld(SEED);
  const hs = span(gen, 8, (x) => gen.surfaceAt(x));
  assert.ok(Math.max(...hs) - Math.min(...hs) > 400, `height range ${Math.max(...hs) - Math.min(...hs)}`);
  // mountains: summits that stand 120+ px over the land 400 px around them
  let peaks = 0;
  for (let i = 50; i < hs.length - 50; i++) {
    const win = hs.slice(i - 50, i + 51);
    if (hs[i] === Math.min(...win) && win.reduce((a, b) => a + b, 0) / win.length - hs[i] > 120) peaks++;
  }
  assert.ok(peaks >= 3, `mountains (${peaks})`);
  // walkable: steps of more than 3 px from one pixel to the next are rare
  let steep = 0, n = 0;
  for (let x = -6000; x < 6000; x++) { n++; if (Math.abs(gen.surfaceAt(x + 1) - gen.surfaceAt(x)) > 3) steep++; }
  assert.ok(steep / n < 0.003, `steep steps ${(100 * steep / n).toFixed(2)}%`);
  // and the start stays a quiet, flat meadow
  const st = []; for (let x = -80; x <= 80; x++) st.push(gen.surfaceAt(x));
  assert.ok(Math.max(...st) - Math.min(...st) <= 3, 'flat start');
});

test('water gathers in hollows: lakes along the way, none at the start', () => {
  const gen = new G.Overworld(SEED);
  const wet = span(gen, 4, (x) => gen.waterAt(x) !== null);
  assert.ok(runs(wet, 10) >= 3, `lakes (${runs(wet, 10)})`);
  for (let x = -260; x <= 260; x += 4) assert.strictEqual(gen.waterAt(x), null, 'dry start');
  // and the world holds the water in them
  const x = span(gen, 4, (x) => x)[wet.indexOf(true) + 4];
  const w = new G.World(SEED, gen), lvl = gen.waterAt(x), s = gen.surfaceAt(x);
  for (let y = lvl + 1; y < s; y++) assert.ok([G.M.WATER, G.M.ICE].includes(w.get(x, y)), `water at ${x},${y}`);
});

test('caves open onto the surface and lead down', () => {
  const gen = new G.Overworld(SEED);
  let open = 0;
  for (let m = -20; m <= 19; m++) {
    const e = gen.mouth(m);
    if (!e) continue;
    // somewhere in the first 40 px into the hill, the ground is open 12 px down
    let hole = false;
    for (let k = 0; k <= 40 && !hole; k += 2) {
      const x = Math.round(e.ex + e.dir * k), sx = gen.surfaceAt(x);
      let open = true;
      for (let y = sx + 2; y <= sx + 14; y++) if (!gen.isCave(x, y, y - sx)) open = false;
      hole = open;
    }
    const s = gen.surfaceAt(e.ex);
    const deep = gen.isCave(Math.round(e.x1), Math.round(e.y1), Math.round(e.y1) - gen.surfaceAt(Math.round(e.x1)));
    if (hole && deep && e.y1 - gen.surfaceAt(Math.round(e.x1)) >= 60) open++; // its chamber lies 60+ px under the land
  }
  assert.ok(open >= 4, `cave mouths that lead down to a chamber (${open})`);
  for (let x = -300; x <= 300; x += 2) { const s = gen.surfaceAt(x); assert.ok(!gen.isCave(x, s + 4, 4), 'no hole at the start'); }
});

test('lakes are made level: their water stays put once it settles', () => {
  for (const seed of [SEED, 1529289399, 1479904121]) {
    const gen = new G.Overworld(seed), w = new G.World(seed, gen);
    // the lakes within reach of the start, each by a column near its middle
    const lakes = [];
    let run = null;
    for (let x = -4000; x <= 4000; x += 4) {
      const wl = gen.waterAt(x);
      if (wl !== null) { if (!run) run = { x0: x, x1: x }; run.x1 = x; } else if (run) { lakes.push(run); run = null; }
    }
    assert.ok(lakes.length > 0, `seed ${seed} has lakes`);
    for (const L of lakes.filter((q) => q.x0 > -4000)) { // a lake cut by the edge of the scan is not whole
      const mid = Math.round((L.x0 + L.x1) / 2 / 4) * 4, lvl = gen.waterAt(mid);
      const y0 = lvl - 40, y1 = Math.max(...[L.x0, mid, L.x1].map((x) => gen.surfaceAt(x))) + 10;
      for (let i = 0; i < 400; i++) G.Sim.step(w, L.x0 - 150, y0, L.x1 + 150, y1);
      const top = (x) => { let y = lvl - 6; while (y < y1 && !G.isLiquid(w.get(x, y))) y++; return y; };
      assert.ok(top(mid) - lvl <= 3, `seed ${seed}: the lake at ${L.x0}..${L.x1} kept its level (${lvl} → ${top(mid)})`);
    }
  }
});

test('a creature that goes down a cave mouth can walk back out', () => {
  const game = journey();
  const gen = game.gen;
  let tried = 0, out = 0;
  for (let m = -12; m <= 12 && tried < 3; m++) {
    const e = gen.mouth(m);
    if (!e || e.y1 - gen.surfaceAt(Math.round(e.x1)) < 60) continue;
    tried++;
    const p = game.player;
    // stand on the chamber floor at the bottom, then head for the light
    p.x = e.cx; p.y = e.floor - p.bb - 1; p.vx = p.vy = 0;
    for (let i = 0; i < 20 && p.collidesAt(p.X, p.Y); i++) p.y -= 1;
    const toward = Math.sign(e.ex - e.x1);
    for (let i = 0; i < 20 / DT; i++) {
      p.invuln = 1;
      const jump = (i % 40) < 6; // a hop now and then, as a player would
      game.update(DT, Object.assign({}, NOIN, { mx: toward, jump, jumpPressed: jump && i % 40 === 0 }));
      if (p.feet <= gen.surfaceAt(Math.round(p.cx)) + 4 && Math.abs(p.cx - e.cx) > Math.abs(e.ex - e.cx) * 0.8) { out++; break; } // back in the open air
    }
  }
  assert.ok(tried >= 2, 'mouths to try');
  assert.strictEqual(out, tried, `walked out of ${out} of ${tried} cave mouths`);
});

test('no burrowing worm near the start; the first power flies straight', () => {
  const rng = new G.RNG(3);
  const picks = (tier) => { const out = new Set(); for (let i = 0; i < 300; i++) out.add(G.Enemies.pickFoe({ worm: 1, beetle: 1 }, tier, rng)); return out; };
  assert.ok(!picks(1.5).has('worm'), 'worms wait for the second tier');
  assert.ok(picks(3).has('worm'), 'and come farther out');
  for (const seed of [1, 2, 3, 12345]) {
    const game = new G.Game(fakeR(), { seed, design: G.PRESETS[0].make(), noDirector: true });
    assert.strictEqual(game.player.powers[0].traj.kind, 'straight', 'an easy first aim');
  }
});

test('a single common foe near the start takes time to kill a player who stands still', () => {
  const { flatGen } = require('./harness');
  for (const id of ['wolf', 'spider', 'beetle', 'zombie']) {
    const game = new G.Game(fakeR(), { seed: 5, gen: flatGen(G, 200), design: G.PRESETS[0].make(), spawn: { x: 0, y: 200 }, noDirector: true });
    const p = game.player;
    G.Enemies.spawn(game, id, 80, 170, { tier: 1.5, seed: 4 });
    let t = 0;
    while (!p.dead && t < 9) { game.update(1 / 60, NOIN); t += 1 / 60; }
    assert.ok(!p.dead, `a ${id} kills a still player in ${t.toFixed(1)} s`);
  }
});
