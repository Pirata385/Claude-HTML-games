// Wildmire headless tests: node tests/run.js
'use strict';
const path = require('path');
globalThis.WM = {};
for (const f of ['rng', 'biomes', 'cycle', 'world', 'genome', 'physics', 'ai', 'ecosystem']) require(path.join(__dirname, '..', 'js', f + '.js'));
const WM = globalThis.WM;
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) { passes++; console.log('  ok   ' + msg); } else { fails++; console.log('  FAIL ' + msg); } };

console.log('RNG');
{
  const a = WM.RNG(42), b = WM.RNG(42);
  let same = true; for (let i = 0; i < 100; i++) if (a() !== b()) same = false;
  ok(same, 'same seed gives the same sequence');
  const c = WM.RNG(43); ok(WM.RNG(42)() !== c(), 'different seeds differ');
}

console.log('World');
const SEED = 20261203;
const w1 = new WM.World(SEED), w2 = new WM.World(SEED);
{
  let same = w1.tiles.length === w2.tiles.length;
  for (let i = 0; same && i < w1.tiles.length; i++) if (w1.tiles[i] !== w2.tiles[i]) same = false;
  ok(same, 'world generation is deterministic');
  ok(w1.plants.length === w2.plants.length && w1.dens.length === w2.dens.length, 'plants and dens are deterministic');
  for (let b = 0; b < WM.BIOMES.length; b++) {
    const plants = w1.plants.filter((p) => p.biome === b).length;
    ok(plants >= 25, WM.BIOMES[b].name + ' has food plants (' + plants + ')');
    const want = b === 0 ? 'water' : 'land';
    const land = w1.dens.filter((d) => d.biome === b && d.type === want).length;
    ok(land >= 6, WM.BIOMES[b].name + ' has ' + want + ' dens (' + land + ')');
  }
  // walker reachability: standable cells connected by walking, short jumps, falls, climbing and swimming
  const { T, SOLID, CLIMB } = WM, W = w1.W, H = w1.H;
  const pass = (x, y) => { const t = w1.get(x, y); return !SOLID[t]; };
  const stand = (x, y) => pass(x, y) && pass(x, y - 1) && (SOLID[w1.get(x, y + 1)] || w1.get(x, y + 1) === T.PLAT || CLIMB[w1.get(x, y)] || w1.get(x, y) === T.WATER);
  const seen = new Uint8Array(W * H);
  const sx = Math.floor(WM.BIOME_W * 1.5), start = { tx: sx, ty: w1.top[sx] - 1 };
  const q = [[start.tx, start.ty]]; seen[start.ty * W + start.tx] = 1;
  const reached = new Set();
  while (q.length) {
    const [x, y] = q.pop();
    reached.add(w1.colBiome[x]);
    const tryAdd = (nx, ny) => { if (nx < 0 || nx >= W || ny < 1 || ny >= H) return; const i = ny * W + nx; if (seen[i] || !stand(nx, ny)) return; seen[i] = 1; q.push([nx, ny]); };
    for (const dx of [-1, 1]) {
      for (let dy = -3; dy <= 0; dy++) if (pass(x, y + dy - 1)) tryAdd(x + dx, y + dy);
      for (let dy = 1; dy < H; dy++) { if (!pass(x + dx, y + dy - 1)) break; if (stand(x + dx, y + dy)) { tryAdd(x + dx, y + dy); break; } }
      if (pass(x + dx, y) && !stand(x + dx, y)) for (let j = 2; j <= 4; j++) for (let dy = -2; dy <= 2; dy++) if (stand(x + dx * j, y + dy)) tryAdd(x + dx * j, y + dy);
    }
    if (CLIMB[w1.get(x, y)] || w1.get(x, y) === T.WATER) { tryAdd(x, y - 1); tryAdd(x, y + 1); }
  }
  ok(reached.size === WM.BIOMES.length, 'a walker from the wetlands can reach every biome (' + reached.size + ')');
  const walk3 = w1.walkReach(3, true), open = w1.openReach();
  ok(w1.dens.every((d) => (d.type === 'land' ? walk3 : open)[d.ty * W + d.tx]), 'no den is sealed off from the surface');
}

console.log('Species and food web');
const species = WM.generateSpecies(SEED);
{
  const s2 = WM.generateSpecies(SEED);
  ok(JSON.stringify(species.map((s) => s.name)) === JSON.stringify(s2.map((s) => s.name)), 'species are deterministic');
  ok(species.length >= 20, 'at least 20 species (' + species.length + ')');
  ok(new Set(species.map((s) => s.name)).size === species.length, 'names are unique');
  const carn = species.filter((s) => s.diet === 'meat');
  ok(carn.every((s) => s.prey.length > 0), 'every carnivore has prey');
  ok(species.filter((s) => s.role === 'apex').length >= 3, 'apex predators exist');
  for (let b = 0; b < WM.BIOMES.length; b++) {
    const here = species.filter((s) => s.biomes.includes(b));
    ok(here.some((s) => s.diet === 'plant') && here.some((s) => s.diet === 'meat' || s.diet === 'omni'), WM.BIOMES[b].name + ' has grazers and hunters');
  }
  const fams = new Set(species.map((s) => s.family)), orders = new Set(species.map((s) => s.order));
  ok(fams.size >= 14, 'many families (' + fams.size + ')');
  ok(orders.size >= 4, 'several orders (' + [...orders].join(', ') + ')');
  const sizes = species.map((s) => s.size);
  ok(Math.max(...sizes) / Math.min(...sizes) >= 4, 'sizes span a wide range (' + Math.min(...sizes).toFixed(1) + '–' + Math.max(...sizes).toFixed(1) + ')');
  const apexFam = species.filter((s) => s.role === 'apex').map((s) => s.family);
  ok(new Set(apexFam).size === apexFam.length, 'apex predators come from different families');
  {
    const sim0 = new WM.Sim(w1, species, SEED);
    const stuck = species.filter((sp) => !sp.aquatic && !sp.fly && w1.dens.filter((d) => d.type === 'land' && sp.biomes.includes(d.biome) && sim0.denAllowed(sp, d)).length < 3);
    ok(!stuck.length, 'every land species has dens it can leave and use (' + stuck.map((s) => s.name).join(', ') + ')');
    const big = species.filter((sp) => sp.size >= 4.5 || !(sp.climb || sp.fly));
    ok(big.every((sp) => w1.dens.every((d) => !sim0.denAllowed(sp, d) || w1.regionAt(d.x, d.y - 4) !== 'ruin')), 'big and non-climbing species never get a den in the ruins');
  }
  ok(WM.CYCLE_LEN === 1440, 'a day/night cycle is 12 + 12 minutes');
  ok(species.filter((s) => s.tier === 1).every((s) => s.predators.length > 0 || s.defense === 'poison'), 'every grazer/forager is hunted by someone (or is poisonous)');
}

console.log('Ecosystem (headless)');
{
  const sim = new WM.Sim(w1, species, SEED);
  sim.populate();
  const n0 = sim.alive().length;
  ok(n0 > 150, 'initial population ' + n0);
  const cycles = +(process.env.CYCLES || 3), dt = 1 / 20;
  const t0 = Date.now();
  // a "cycle" here is one metabolic day (12 min); the full day/night cycle is 24 min
  const steps = Math.round(cycles * WM.BIO_DAY / dt);
  const deathCauses = {};
  let lastEvt = 0, eats = 0, kills = 0, births = 0, sleeps = 0;
  for (let i = 0; i < steps; i++) {
    sim.step(dt);
    for (; lastEvt < sim.events.length; lastEvt++) {}
    if (i % 200 === 0) for (const c of sim.creatures) if (c.sleeping) sleeps++;
    if (i % Math.round(WM.BIO_DAY / dt / 2) === 0) {
      const byRole = {};
      for (const c of sim.creatures) if (!c.dead) byRole[c.sp.role] = (byRole[c.sp.role] || 0) + 1;
      console.log('    t=' + Math.round(sim.time) + 's ' + JSON.stringify(byRole) + ' births=' + sim.stats.births + ' kills=' + sim.stats.kills);
    }
    sim.events.length = 0; lastEvt = 0;
  }
  console.log('    simulated ' + cycles + ' cycles in ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
  const alive = sim.alive();
  const extinct = species.filter((s) => sim.counts[s.id] === 0).map((s) => s.name);
  ok(alive.length > n0 * 0.5 && alive.length < n0 * 2.2, 'population stays bounded (' + alive.length + ')');
  ok(sim.stats.kills > 10, 'predation happens (' + sim.stats.kills + ' kills)');
  ok(sim.stats.births > 10, 'reproduction happens (' + sim.stats.births + ' births)');
  ok(sleeps > 0, 'creatures sleep');
  ok(extinct.length <= 3, 'few extinctions (' + extinct.join(', ') + ')');
  ok(species.every((s) => sim.counts[s.id] <= sim.cap(s) + s.litter[1]), 'no species exceeds its cap');
}

console.log('\n' + passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
