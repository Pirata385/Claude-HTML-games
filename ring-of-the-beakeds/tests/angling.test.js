'use strict';
// Fishing, reworked (angling.js): the Great Cormorant, the fishing numbers, lake and sea catches, the
// boat and its cabin.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
require('../js/birdart.js');
const { Rng } = RB.core;

// a stand-in for a canvas context that notes every colour set on it
function recorder() {
  const seen = new Set();
  const ctx = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}),
    set: (o, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') seen.add(v); o[k] = v; return true; },
  });
  return { ctx, seen };
}

test('both cormorants have a cormorant\'s bill: long, straight and hooked at the tip, bigger than their genes alone make it, pale below, with bare skin at its base', () => {
  const SP = RB.species.SPECIES, G = RB.genome;
  for (const id of ['cormorant', 'greatcormorant']) {
    for (let s = 1; s <= 6; s++) {
      const g = RB.species.make(id, new Rng(s), { sport: 0, sex: s % 2 ? 'M' : 'F' });
      const P = RB.pheno.express(g);
      assert.strictEqual(P.billKind, 'cormorant', id + ' seed ' + s);
      const look = SP[id].look; delete SP[id].look; // the same genes, drawn as any other bird
      let P0; try { P0 = RB.pheno.express(g); } finally { SP[id].look = look; }
      assert.strictEqual(P0.billKind, null);
      assert.ok(Math.abs(P.BL - P0.BL * 1.3) < 1e-9 && Math.abs(P.BD - P0.BD * 1.25) < 1e-9, id + ': a longer, deeper bill');
      assert.ok(Math.abs(P.peckReach - (P0.peckReach + P.BL - P0.BL)) < 1e-9, 'and it reaches that much further');
    }
    // drawn: the paler lower half and the bare skin at the base, in their own colours
    const P = RB.pheno.express(RB.species.make(id, new Rng(3), { sport: 0, sex: 'M' }));
    const { ctx, seen } = recorder();
    ctx.olPass = false;
    RB.art.drawCreature(ctx, P, RB.pose.animPose(P, { x: 0, y: 0, f: 1, time: 0, speed: 0 }), {});
    for (const k of ['billLow', 'gape', 'beak']) assert.ok(P.css[k] && seen.has(P.css[k]), id + ': ' + k + ' is drawn');
    // a bill shape from the genes (a spoon, say) stays what it is
    const g = RB.species.make(id, new Rng(5), { sport: 0 });
    G.setGeneBases(g, G.TRAITS.billShape.genes[0], G.shapeBases('spoon'), 'both');
    const Q = RB.pheno.express(g);
    assert.strictEqual(Q.shape, 'spoon');
    assert.strictEqual(Q.billKind, null, id + ': a spoon bill is no cormorant\'s bill');
  }
});

test('the Great Cormorant: a kind of its own beside the old Cormorant, with its white cheek, yellow gape, green eye and bronze scaled wings, by lakes and the coast', () => {
  const SP = RB.species.SPECIES;
  assert.ok(SP.greatcormorant && SP.cormorant, 'both kinds');
  assert.strictEqual(SP.greatcormorant.name, 'Great Cormorant');
  for (let s = 1; s <= 10; s++) {
    const P = RB.pheno.express(RB.species.make('greatcormorant', new Rng(s), { sport: 0, sex: s % 2 ? 'M' : 'F' }));
    assert.strictEqual(P.species.id, 'greatcormorant', 'seed ' + s);
    assert.ok(P.species.pure, 'seed ' + s + ' is pure');
    assert.ok(P.canFly && P.web >= 0.8, 'a flying diver with webbed feet');
    const old = RB.pheno.express(RB.species.make('cormorant', new Rng(s), { sport: 0 }));
    assert.strictEqual(old.species.id, 'cormorant', 'the old one is still itself');
    assert.ok(!old.look.cheek && !old.look.scales, 'and keeps its plain face: no white cheek, no scaled wings');
  }
  // drawn: the cheek, the gape, the iris and the edges of its wing feathers in their own colours
  const P = RB.pheno.express(RB.species.make('greatcormorant', new Rng(3), { sport: 0, sex: 'M' }));
  const { ctx, seen } = recorder();
  ctx.olPass = false; // (a real canvas has none outside the outline pass)
  RB.art.drawCreature(ctx, P, RB.pose.animPose(P, { x: 0, y: 0, f: 1, time: 0, speed: 0 }), {});
  for (const k of ['cheek', 'gape', 'iris', 'scale']) assert.ok(seen.has(P.css[k]), k + ' is drawn');
  // where it lives: lakes (wetland) and the coast; and kept out of the sea's old random picks
  const F = RB.world.FAUNA, lives = Object.keys(F).filter((b) => F[b].day.some((e) => e[0] === 'greatcormorant'));
  assert.ok(lives.includes('coast') && lives.includes('wetland'), lives.join());
  assert.ok(RB.sea.LATE.includes('greatcormorant'));
});

// ---- the fishing numbers (angling.js)
const ST = RB.state;
const fisherOf = (S, id, o) => ST.addBird(S, RB.species.make(id, new Rng(RB.core.hashStr(id) + ((o && o.seed) || 0)), { sport: 0, sex: 'M' }), Object.assign({ at: 'cage', age: 6, bond: 0.5 }, o || {}));
const FISHERS = ['gull', 'pelican', 'cormorant', 'penguin', 'puffin', 'booby', 'skimmer', 'heron', 'albatross', 'duck', 'goose', 'swan', 'flamingo', 'spoonbill', 'shoebill', 'kookaburra', 'auk', 'frigatebird', 'tropicbird'];

test('fishing numbers: precision, capacity and depth 1-100, quantity 1-12; many small fish or fewer big ones; pelicans and penguins bring the most', () => {
  const S = ST.create(51), A = RB.angling, rows = [];
  for (const id of FISHERS) {
    const c = fisherOf(S, id), P = ST.pheno(c);
    if (!A.isFisher(P)) continue;
    const s = A.stats(c, S);
    for (const k of ['precision', 'capacity', 'depth']) assert.ok(Number.isInteger(s[k]) && s[k] >= 1 && s[k] <= 100, id + ' ' + k + ' ' + s[k]);
    assert.ok(Number.isInteger(s.quantity) && s.quantity >= 1 && s.quantity <= 12, id + ' quantity ' + s.quantity);
    rows.push({ id, s });
  }
  assert.ok(rows.length >= 12, 'most water birds fish');
  assert.ok(!A.isFisher(ST.pheno(fisherOf(S, 'quail'))) && !A.isFisher(ST.pheno(fisherOf(S, 'falcon'))), 'a quail or a falcon does not');
  // quantity and capacity pull against each other
  const q = rows.map((r) => r.s.quantity), cap = rows.map((r) => r.s.capacity), m = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const mq = m(q), mc = m(cap), cov = m(q.map((v, i) => (v - mq) * (cap[i] - mc)));
  assert.ok(cov < 0, 'quantity and capacity go opposite ways');
  const by = (id) => rows.find((r) => r.id === id).s, sorted = q.slice().sort((a, b) => a - b), median = sorted[sorted.length >> 1];
  for (const id of ['pelican', 'penguin']) assert.ok(by(id).quantity >= 8 && by(id).quantity > median, id + ' brings many: ' + by(id).quantity);
  // the penguin goes deepest of the lot, a heron wades in the shallows
  assert.ok(by('penguin').depth > by('heron').depth + 30);
});

test('the Great Cormorant: poor until it trusts you, the best of all at full trust; it swallows the big fish without a collar', () => {
  const S = ST.create(52), A = RB.angling;
  const gc = fisherOf(S, 'greatcormorant', { bond: 0.1 }), P = ST.pheno(gc);
  assert.ok(A.isFisher(P) && A.isGreat(P));
  const others = FISHERS.map((id) => fisherOf(S, id)).filter((c) => A.isFisher(ST.pheno(c)));
  const avg = (ids) => ids.reduce((s, id) => s + A.score(A.stats(fisherOf(S, id), S)), 0) / ids.length;
  assert.ok(A.score(A.stats(gc, S)) < avg(['cormorant', 'booby']), 'at low trust, worse than the other sea birds');
  for (let b = 0; b <= 1.0001; b += 0.1) { gc.bond = b; assert.ok(A.stats(gc, S).quantity <= 6, 'one to six fish'); }
  gc.bond = 1;
  const top = A.score(A.stats(gc, S));
  for (const c of others) assert.ok(top > A.score(A.stats(c, S)), 'at full trust above the ' + ST.pheno(c).species.name);
  // what it eats on a trip to a school of big fish (catfish) and of small ones (minnows)
  const big = { fish: 'catfish', depth: 0.5, n: 99 }, small = { fish: 'minnow', depth: 0.1, n: 99 };
  const sizeOf = (id) => A.FISH[id].size;
  let r = new Rng(4), ate = 0, brought = 0;
  gc.bond = 0.6; gc.collar = false;
  for (let i = 0; i < 30; i++) { const t = A.trip(S, gc, big, r); ate += t.eaten.length; brought += t.fish.length; }
  assert.ok(ate > 0 && brought === 0, 'no collar: it swallows every big fish (' + ate + ' eaten, ' + brought + ' brought)');
  gc.collar = true; ate = 0; brought = 0;
  for (let i = 0; i < 30; i++) { const t = A.trip(S, gc, big, r); ate += t.eaten.length; brought += t.fish.length; }
  assert.ok(ate === 0 && brought > 0, 'with the collar it brings them');
  gc.collar = false; gc.bond = 1; ate = 0; brought = 0;
  for (let i = 0; i < 30; i++) {
    const t = A.trip(S, gc, big, r); assert.strictEqual(t.eaten.length, 0, 'full trust: no big fish eaten'); brought += t.fish.length;
    const u = A.trip(S, gc, small, r); assert.ok(u.eaten.every((id) => sizeOf(id) === 1) && u.eaten.length <= 1, 'only a small fish, its share');
  }
  assert.ok(brought > 30, 'and it brings plenty');
});

test('a fishing trip: too deep or too big comes back empty; a bite never lets a fish go; a retired bird stops unless it had the tonic', () => {
  const S = ST.create(53), A = RB.angling;
  const heron = fisherOf(S, 'heron'), goose = fisherOf(S, 'goose'), gull = fisherOf(S, 'gull');
  const deep = { fish: 'arapaima', depth: 0.95, n: 9 };
  const t = A.trip(S, heron, deep, new Rng(1));
  assert.ok(!t.fish.length && t.why, 'out of its depth: ' + t.why);
  assert.ok(RB.moves.has(ST.pheno(goose), 'bite') && !RB.moves.has(ST.pheno(gull), 'bite'));
  const school = { fish: 'tilapia', depth: 0.2, n: 999 }, r = new Rng(7);
  let gooseLost = 0, gullLost = 0;
  for (let i = 0; i < 60; i++) { gooseLost += A.trip(S, goose, school, r).escaped; gullLost += A.trip(S, gull, school, r).escaped; }
  assert.strictEqual(gooseLost, 0, 'a bite holds on');
  assert.ok(gullLost > 0, 'others lose one now and then');
  // retired
  assert.strictEqual(A.canFish(S, gull), '');
  gull.age = ST.pheno(gull).lifespan + 1;
  assert.ok(ST.isRetired(gull) && A.canFish(S, gull), 'retired: ' + A.canFish(S, gull));
  gull.eternal = 1;
  assert.strictEqual(A.canFish(S, gull), '', 'the tonic of eternal vigor keeps it fishing');
  assert.ok(A.canFish(S, fisherOf(S, 'quail')), 'a quail is no fisher');
  // the catch's worth: fish sell at the ranch
  for (const id of Object.keys(A.FISH)) assert.ok(RB.items.ITEMS[id] && RB.items.ITEMS[id].kind === 'fish' && RB.items.ITEMS[id].price > 0, id);
  assert.ok(RB.items.ITEMS.collar && RB.items.ITEMS.collar.price > 0, 'the fishing collar is for sale');
});

test('the boat from the start, on lakes only; the sea opens as before; an old save with the speedboat kit keeps the sea', () => {
  const N = ST.create(61);
  assert.ok(ST.hasBoat(N), 'the boat comes with the truck');
  assert.ok(!ST.openSea(N), 'lakes yes, sea no');
  assert.ok(!RB.items.UPGRADES.boat, 'the speedboat kit is no longer sold');
  N.won = true; assert.ok(!ST.openSea(N), 'not while the debt is owed');
  N.debt = 0; assert.ok(ST.openSea(N), 'the Grand Ring won and the bank paid');
  // an old save that bought the kit, from before the boat upgrades
  const O = ST.create(63); O.up.boat = 1;
  const raw = JSON.parse(JSON.stringify(ST.serialize(O)));
  for (const k of ['boatcabin', 'boathold', 'boatspeed']) delete raw.up[k];
  const old = ST.deserialize(raw);
  assert.ok(ST.openSea(old) && ST.hasBoat(old), 'what the kit gave stays');
  assert.deepStrictEqual([old.up.boatcabin, old.up.boathold, old.up.boatspeed], [0, 0, 0]);
  // the upgrades: at Biu's Garage, three levels each, once the sea is open
  for (const id of ['boatcabin', 'boathold', 'boatspeed']) {
    const u = RB.items.UPGRADES[id];
    assert.ok(u && u.at === 'garage' && u.prices.length === 3, id);
    assert.ok(!ST.upgradeOpen(ST.create(65), id) && ST.upgradeOpen(N, id), id + ' waits for the sea');
  }
  assert.ok(ST.upgradeOpen(ST.create(65), 'engine'), 'the rest are sold as before');
});

test('boat upgrades: cabin 1/2/3/6 birds, hold 50/100/250/500 fish, speed x1/2/2.25/2.5', () => {
  const S = ST.create(67);
  for (let l = 0; l <= 3; l++) {
    S.up.boatcabin = l; S.up.boathold = l; S.up.boatspeed = l;
    assert.strictEqual(ST.cabinCap(S), [1, 2, 3, 6][l]);
    assert.strictEqual(ST.holdCap(S), [50, 100, 250, 500][l]);
    assert.strictEqual(ST.boatSpeed(S), [1, 2, 2.25, 2.5][l]);
  }
  S.up.boathold = 0; S.inv.tilapia = 30; S.inv.sardine = 15; S.inv.grain = 40;
  assert.strictEqual(ST.fishCount(S), 45, 'fish only');
  assert.strictEqual(ST.holdRoom(S), 5);
});

test('the fishing cabin: fishers only, as many as it holds, and in no other list while there', () => {
  const S = ST.create(69); S.up.boatcabin = 0;
  const gull = fisherOf(S, 'gull'), heron = fisherOf(S, 'heron', { at: 'home' }), quail = fisherOf(S, 'quail');
  assert.strictEqual(ST.move(S, gull, 'fish'), '');
  assert.strictEqual(gull.at, 'fish');
  assert.ok(ST.move(S, heron, 'fish'), 'the cabin holds one to start');
  assert.strictEqual(heron.at, 'home');
  S.up.boatcabin = 1;
  assert.strictEqual(ST.move(S, heron, 'fish'), '');
  assert.ok(ST.move(S, quail, 'fish'), 'a quail is no fisher');
  for (const c of [gull, heron]) {
    assert.ok(!ST.atHome(S).includes(c) && !ST.at(S, 'cage').includes(c) && !ST.at(S, 'hawk').includes(c), c.name);
    assert.ok(!ST.furacaoCandidates(S).includes(c), c.name);
    assert.match(ST.whereOf(S, c), /fishing cabin/);
  }
  const back = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(S))));
  assert.strictEqual(ST.at(back, 'fish').length, 2, 'they stay aboard through a save');
  assert.strictEqual(ST.move(S, gull, 'cage'), '');
  assert.deepStrictEqual(ST.at(S, 'fish'), [heron]);
  assert.strictEqual(ST.move(S, gull, 'home'), '');
  assert.strictEqual(S.birds.length, back.birds.length, 'nobody lost');
});

test('the fishing room in the house: fishers only, four of them, and in no other list while there', () => {
  const S = ST.create(71); S.up.boatcabin = 0;
  assert.strictEqual(ST.FISH_ROOM, 4);
  const four = ['gull', 'heron', 'pelican', 'penguin'].map((id) => fisherOf(S, id, { at: 'home' }));
  for (const c of four) assert.strictEqual(ST.move(S, c, 'pool'), '', c.name);
  assert.match(ST.move(S, fisherOf(S, 'cormorant', { at: 'home' }), 'pool'), /fishing room/, 'four at most');
  assert.ok(ST.move(S, fisherOf(S, 'quail', { at: 'home' }), 'pool'), 'a quail is no fisher');
  assert.ok(ST.move(S, fisherOf(S, 'falcon', { at: 'home' }), 'pool'), 'nor a falcon');
  for (const c of four) {
    assert.strictEqual(c.at, 'pool');
    assert.ok(!ST.atHome(S).includes(c) && !ST.at(S, 'cage').includes(c) && !ST.at(S, 'fish').includes(c), c.name);
    assert.ok(!ST.furacaoCandidates(S).includes(c), c.name);
    assert.match(ST.whereOf(S, c), /fishing room/);
  }
  const back = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(S))));
  assert.strictEqual(ST.at(back, 'pool').length, 4, 'they stay in the room through a save');
  // from the room to the boat's cabin and back
  assert.strictEqual(ST.move(S, four[0], 'fish'), '');
  assert.strictEqual(ST.move(S, four[0], 'pool'), '');
  assert.strictEqual(ST.move(S, four[1], 'home'), '');
  assert.strictEqual(ST.at(S, 'pool').length, 3);
});

test('the Fishing Ranch sells the collar, fish bait, chum and a fish finder, and each one changes the water from the boat', () => {
  const A = RB.angling, IT = RB.items.ITEMS;
  assert.deepStrictEqual(RB.items.STOCK.ranch, ['collar', 'bait', 'chum', 'finder']);
  for (const id of RB.items.STOCK.ranch) assert.ok(IT[id] && IT[id].price > 0 && IT[id].kind === 'tool' && IT[id].desc, id);
  // bait: for an hour the schools swim in three times as fast, and two more at a time
  const plain = A.water('lake', {}), baited = A.water('lake', { bait: true });
  assert.deepStrictEqual(plain, { count: 6, respawn: 25 });
  assert.strictEqual(A.water('sea', {}).count, 7);
  assert.ok(Math.abs(baited.respawn * A.BAIT.faster - plain.respawn) < 1e-9 && A.BAIT.faster === 3);
  assert.strictEqual(baited.count, plain.count + A.BAIT.more); assert.strictEqual(A.BAIT.more, 2);
  // chum: for an hour the schools that swim in are half as big again (the same fish, the same places)
  const lake = (o) => A.schools('lake', new Rng(9), 40, null, o), a = lake({}), b = lake({ chum: true });
  assert.deepStrictEqual(b.map((q) => q.fish), a.map((q) => q.fish));
  b.forEach((q, i) => assert.strictEqual(q.n, Math.ceil(a[i].n * A.CHUM.bigger)));
  assert.strictEqual(A.CHUM.bigger, 1.5);
  assert.ok(A.BAIT.hours === 1 && A.CHUM.hours === 1);
  // the fish finder: the big fish (size 3 and 4) turn up twice as often, against the small ones
  const big = (o) => A.schools('sea', new Rng(11), 500, null, o).filter((q) => A.FISH[q.fish].size >= 3).length;
  const odds = (k) => k / (500 - k), lift = odds(big({ finder: true })) / odds(big({}));
  assert.ok(lift > 1.5 && lift < 2.6, 'big against small: x' + lift.toFixed(2));
  // scattering bait or chum takes one from the bag; with none, it says where to get some
  const S = ST.create(73);
  assert.match(A.scatter(S, 'bait'), /Fishing Ranch/);
  ST.give(S, 'bait', 2); ST.give(S, 'chum', 1);
  assert.strictEqual(A.scatter(S, 'bait'), ''); assert.strictEqual(ST.count(S, 'bait'), 1);
  assert.strictEqual(A.scatter(S, 'chum'), ''); assert.strictEqual(ST.count(S, 'chum'), 0);
  assert.ok(A.scatter(S, 'collar'), 'only bait and chum are scattered');
});

test('the water: lake schools are lake fish and sea schools sea fish, each at its depth band; the same seed, the same water', () => {
  const A = RB.angling;
  const lake = A.schools('lake', new Rng(5), 8), sea = A.schools('sea', new Rng(5), 8);
  assert.strictEqual(lake.length, 8);
  for (const s of lake) assert.ok(A.LAKE_FISH[s.fish] && s.n >= 1 && s.depth > 0 && s.depth <= 1 && s.x >= 0 && s.x <= 1, JSON.stringify(s));
  for (const s of sea) assert.ok(A.SEA_FISH[s.fish], s.fish);
  assert.deepStrictEqual(A.schools('lake', new Rng(5), 8), lake);
  assert.deepStrictEqual(A.BANDS.map((b) => b[0]), ['Shallows', 'Middle', 'Deep water']);
  assert.strictEqual(A.bandOf(0.1), 0); assert.strictEqual(A.bandOf(0.5), 1); assert.strictEqual(A.bandOf(0.95), 2);
  // small fish swim in big schools, the huge ones alone or in twos
  const many = A.schools('lake', new Rng(9), 60);
  const by = (sz) => many.filter((s) => A.FISH[s.fish].size === sz).map((s) => s.n);
  assert.ok(Math.min(...by(1)) > Math.max(...by(4)), 'minnows outnumber arapaimas');
});

test('landing a catch: into the hold as far as it has room, the rest go back; a little trust, at most so much a day', () => {
  const S = ST.create(71), A = RB.angling, gull = fisherOf(S, 'gull', { at: 'fish' });
  S.inv.tilapia = ST.holdCap(S) - 2;
  const b0 = gull.bond;
  const r = A.land(S, gull, { fish: ['carp', 'carp', 'carp', 'minnow', 'minnow'], eaten: [], escaped: 0 });
  assert.deepStrictEqual(r.kept, ['carp', 'carp']);
  assert.strictEqual(r.over, 3);
  assert.strictEqual(ST.fishCount(S), ST.holdCap(S), 'the hold is full');
  assert.strictEqual(S.inv.carp, 2);
  assert.ok(gull.bond > b0, 'fishing together builds trust');
  for (let i = 0; i < 20; i++) A.land(S, gull, { fish: ['minnow'], eaten: [], escaped: 0 });
  assert.ok(gull.bond - b0 <= A.FISH_TRUST_DAY + 1e-9, 'at most ' + A.FISH_TRUST_DAY + ' a day');
  S.day++;
  const b1 = gull.bond; A.land(S, gull, { fish: [], eaten: [], escaped: 0 });
  assert.ok(gull.bond > b1, 'a new day, more trust to earn');
});

test('the fishing collar: on a great cormorant only, from the bag and back; the card counts the trips of the day', () => {
  const S = ST.create(73), A = RB.angling;
  const gc = fisherOf(S, 'greatcormorant', { at: 'fish' }), gull = fisherOf(S, 'gull', { at: 'fish' });
  assert.ok(A.setCollar(S, gc, true), 'none in the bag');
  ST.give(S, 'collar', 1);
  assert.ok(A.setCollar(S, gull, true), 'only a great cormorant wears one');
  assert.strictEqual(A.setCollar(S, gc, true), '');
  assert.ok(gc.collar && !ST.count(S, 'collar'), 'on its neck, out of the bag');
  assert.strictEqual(A.setCollar(S, gc, false), '');
  assert.ok(!gc.collar && ST.count(S, 'collar') === 1, 'back in the bag');
  // trips today
  assert.strictEqual(A.tripsToday(S, gull), 0);
  A.land(S, gull, { fish: ['minnow'], eaten: [], escaped: 0 }); A.land(S, gull, { fish: [], eaten: [], escaped: 0 });
  assert.strictEqual(A.tripsToday(S, gull), 2);
  S.day++;
  assert.strictEqual(A.tripsToday(S, gull), 0, 'a new day');
});
