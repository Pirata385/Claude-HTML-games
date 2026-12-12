'use strict';
// Falconry and fishing (field.js): trust built rather than fed, the birds of prey that hunt, their
// drills and the falconer's tent; the new owls and falcons; the Fishing Ranch's trips, race and market;
// and where the new places stand.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const { Rng } = RB.core;
const ST = RB.state, FD = RB.field, SP = RB.species;

const bird = (S, id, o) => ST.addBird(S, SP.make(id, new Rng(RB.core.hashStr(id) + ((o && o.seed) || 0)), { sport: 0, sex: (o && o.sex) || 'F' }),
  Object.assign({ at: 'cage', age: 6, bond: 0.3 }, o || {}));
const wildP = (id, seed) => RB.pheno.express(SP.make(id, new Rng(seed || 3), { sport: 0 }));

test('trust is built, not fed: grain gives none, worms a little and only so much a day, work builds it, hunger loses it', () => {
  const S = ST.create(31), c = S.birds[0];
  c.bond = 0.3; ST.give(S, 'grain', 3); ST.give(S, 'worm', 5);
  ST.feed(S, c, 'grain');
  assert.strictEqual(c.bond, 0.3, 'grain is just food');
  c.fed = false; ST.feed(S, c, 'worm'); ST.feed(S, c, 'worm'); ST.feed(S, c, 'worm');
  assert.ok(Math.abs(c.bond - (0.3 + ST.WORM_TRUST_DAY)) < 1e-9, 'worms give at most ' + ST.WORM_TRUST_DAY + ' a day: ' + c.bond);
  S.day++;
  ST.feed(S, c, 'worm');
  assert.ok(Math.abs(c.bond - (0.3 + ST.WORM_TRUST_DAY + ST.WORM_TRUST)) < 1e-9, 'and again the next day');
  const before = c.bond;
  assert.strictEqual(ST.train(S, c, 'muscle'), '');
  assert.ok(c.bond > before, 'training together builds it');
  // a night gone hungry costs some
  const d = S.birds[1]; d.bond = 0.5; S.feeder = 0; for (const b of S.birds) b.fed = false;
  ST.sleep(S);
  assert.ok(d.bond < 0.5, 'hungry: ' + d.bond);
});

test('four more owls and four more falcons: each is its own kind, lives somewhere, and keeps the sea\'s islands as they were', () => {
  const NEW = ['barnowl', 'snowyowl', 'burrowingowl', 'pygmyowl', 'kestrel', 'gyrfalcon', 'merlin', 'caracara'];
  const r = new Rng(9);
  for (const id of NEW) {
    assert.ok(SP.SPECIES[id], id);
    let pure = 0;
    for (let i = 0; i < 30; i++) { const c = SP.classify(SP.make(id, r, { sport: 0 })); if (c.id === id && c.pure) pure++; }
    assert.ok(pure >= 28, id + ' classifies as itself (' + pure + '/30)');
    const lands = Object.keys(RB.world.FAUNA).filter((b) => RB.world.FAUNA[b].day.concat(RB.world.FAUNA[b].night).some((e) => e[0] === id));
    assert.ok(lands.length, id + ' lives somewhere');
    assert.ok(RB.sea.LATE.includes(id), id + ' is kept out of the islands\' random picks');
    assert.ok(FD.isRaptorP(wildP(id)), id + ' is a hunter');
  }
  assert.ok(RB.world.FAUNA.tundra.day.some((e) => e[0] === 'snowyowl') && RB.world.FAUNA.farm.night.some((e) => e[0] === 'barnowl'));
  // the older owls and falcons are still themselves
  for (const id of ['owl', 'falcon', 'eagle']) { let pure = 0; for (let i = 0; i < 30; i++) { const c = SP.classify(SP.make(id, r, { sport: 0 })); if (c.id === id && c.pure) pure++; } assert.ok(pure >= 28, id); }
});

test('birds of prey hunt for you: who can, what they can take, and what the chance depends on', () => {
  const S = ST.create(32);
  const f = bird(S, 'falcon'), ch = bird(S, 'chicken'), v = bird(S, 'vulture');
  assert.ok(FD.isRaptor(f) && !FD.isRaptor(ch) && !FD.isRaptor(v), 'talons and a hooked bill, and wings that fly');
  assert.ok(FD.isRaptor(bird(S, 'owl')) && FD.isRaptor(bird(S, 'eagle')));
  assert.match(FD.canHunt(S, f), /glove/);
  S.equip.glove = true;
  assert.strictEqual(FD.canHunt(S, f), '');
  assert.match(FD.canHunt(S, ch), /talons/);
  // prey up to three times its weight
  assert.strictEqual(FD.preyWhy(f, wildP('quail')), '');
  assert.match(FD.preyWhy(f, wildP('ostrich')), /too big/);
  assert.match(FD.preyWhy(f, wildP('chicken'), { legend: true }), /Shades/);
  assert.strictEqual(FD.huntChance(S, f, wildP('ostrich')), 0);
  // trust, drills and a hood all help; the hour matters too
  const q = wildP('quail'), p0 = FD.huntChance(S, f, q);
  f.bond = 0.9; const p1 = FD.huntChance(S, f, q);
  f.fal = { speed: 0.4, stamina: 0.4, wits: 0.4 }; const p2 = FD.huntChance(S, f, q);
  f.hat = FD.HOOD; const p3 = FD.huntChance(S, f, q);
  assert.ok(p0 < p1 && p1 < p2 && p2 < p3, [p0, p1, p2, p3].join(' < '));
  assert.ok(p0 > 0.05 && p3 < 0.96);
  const o = bird(S, 'barnowl');
  assert.ok(FD.huntChance(S, o, q, { night: true }) > FD.huntChance(S, o, q, { night: false }), 'an owl hunts best in the dark');
  assert.ok(FD.huntChance(S, f, q, { night: true }) < FD.huntChance(S, f, q, { night: false }), 'a falcon by day');
  // an untrusting bird may bate off the glove; a hooded one never does
  f.hat = null; f.bond = 0.05;
  assert.ok(FD.refuseChance(f) > 0.3);
  f.hat = FD.HOOD;
  assert.strictEqual(FD.refuseChance(f), 0);
  f.hat = null; f.bond = 0.6;
  assert.strictEqual(FD.refuseChance(f), 0, 'once it trusts you, no more');
  // a few flights a day; each builds trust, a catch more
  const n = FD.huntsMax(f);
  assert.ok(n >= 2 && n <= 4);
  const b0 = f.bond;
  for (let i = 0; i < n; i++) FD.flown(S, f, i === 0);
  assert.ok(Math.abs(f.bond - (b0 + 0.03 + 0.01 * (n - 1))) < 1e-9, 'trust: ' + f.bond);
  assert.strictEqual(f.kills, 1);
  assert.match(FD.canHunt(S, f), /flown enough/);
  S.day++;
  assert.strictEqual(FD.canHunt(S, f), '');
});

test('the Flying Field: one drill a day for each bird of prey, up to 40% in each, for a fee', () => {
  const S = ST.create(33), f = bird(S, 'kestrel');
  S.money = 1000;
  assert.match(FD.drill(S, bird(S, 'duck'), 'speed'), /no bird of prey/);
  const h0 = FD.huntStats(f), b0 = f.bond;
  assert.strictEqual(FD.drill(S, f, 'speed'), '');
  assert.strictEqual(S.money, 1000 - FD.DRILL_FEE);
  assert.strictEqual(f.fal.speed, FD.FAL_STEP);
  assert.ok(FD.huntStats(f).speed >= h0.speed && f.bond > b0);
  assert.match(FD.drill(S, f, 'wits'), /for today/);
  for (let d = 0; d < 20; d++) { S.day++; FD.drill(S, f, 'speed'); }
  assert.ok(Math.abs(f.fal.speed - FD.FAL_MAX) < 1e-9);
  S.day++;
  assert.match(FD.drill(S, f, 'speed'), /any better/);
  // a hooded bird takes to it sooner; a sandbox game pays nothing
  const g = bird(S, 'merlin'); g.hat = FD.HOOD; const gb = g.bond; FD.drill(S, g, 'stamina');
  assert.ok(Math.abs(g.bond - gb - 0.05) < 1e-9);
  const SB = ST.create(34, { sandbox: true }), k = bird(SB, 'kestrel'), m = SB.money;
  assert.strictEqual(FD.drill(SB, k, 'wits'), ''); assert.strictEqual(SB.money, m);
});

test('the Falconer\'s Tent sells five birds of prey, new ones every three days, and its gear', () => {
  const S = ST.create(35);
  const a = FD.mewsStock(S);
  assert.strictEqual(a.length, 5);
  for (const e of a) { assert.ok(FD.RAPTOR_KINDS.includes(e.kind)); assert.ok(FD.isRaptorP(e.P)); assert.ok(e.price > 0); }
  assert.deepStrictEqual(FD.mewsStock(S).map((e) => e.name), a.map((e) => e.name), 'the same all day');
  S.mews.sold[a[0].key] = true;
  assert.strictEqual(FD.mewsStock(S).length, 4);
  S.day += 3;
  assert.strictEqual(FD.mewsStock(S).length, 5, 'new stock');
  assert.deepStrictEqual(RB.items.STOCK.mews, ['glove', 'falconhood', 'worm']);
  assert.strictEqual(RB.items.ITEMS.glove.kind, 'equip');
  assert.strictEqual(RB.items.ITEMS.falconhood.kind, 'hat');
  // the hood is worn like any hat, and that is what calms the bird
  const f = bird(S, 'falcon'); ST.give(S, 'falconhood', 1);
  assert.strictEqual(ST.wear(S, f, 'falconhood'), '');
  assert.ok(FD.hooded(f));
});

test('fishing: sea birds and waders fish best; a trip lands fish, takes an hour and builds trust; twice a day', () => {
  const S = ST.create(36);
  const r = (id) => FD.fishRating(wildP(id, 5));
  assert.ok(r('pelican') > 80 && r('heron') > 65 && r('gull') > 50 && r('penguin') > 55);
  assert.ok(r('chicken') < 30 && r('ostrich') < 30 && r('falcon') < 30);
  assert.ok(r('pelican') > r('gull') && r('gull') > r('chicken'));
  const p = bird(S, 'pelican'), t0 = S.time, b0 = p.bond;
  let landed = [];
  for (let i = 0; i < FD.FISH_TRIPS; i++) {
    assert.strictEqual(FD.canFish(S, p), '');
    const trip = FD.fishTrip(S, p, new Rng(40 + i));
    assert.ok(trip.dives.length >= 4 && trip.dives.length <= 8);
    landed = landed.concat(FD.landTrip(S, trip));
  }
  assert.match(FD.canFish(S, p), /twice/);
  assert.ok(landed.length > 0);
  for (const id of new Set(landed)) assert.strictEqual(ST.count(S, id), landed.filter((x) => x === id).length);
  assert.ok(Math.abs(S.time - (t0 + 2 * FD.TRIP_HOURS)) < 1e-9);
  assert.ok(p.bond > b0 && p.fishKg > 0);
  // big fish only for big, good fishers; pearls only for divers
  const rng = new Rng(7), small = [], big = [];
  for (let i = 0; i < 400; i++) { small.push(FD.pickFish(rng, 0.2, 0.6, false)); big.push(FD.pickFish(rng, 6, 0.9, true)); }
  assert.ok(!small.includes('tuna') && !small.includes('snapper') && !small.includes('oyster'));
  assert.ok(big.includes('tuna') && big.includes('oyster'));
  for (const id of Object.keys(FD.FISH)) assert.ok(RB.items.ITEMS[id], id + ' is an item');
});

test('the fishing race: the same regulars all day, the first to five fish wins, one race a day, and the prize', () => {
  const S = ST.create(37), p = bird(S, 'pelican'), c = bird(S, 'chicken');
  const riv = FD.raceRivals(S);
  assert.strictEqual(riv.length, 3);
  assert.deepStrictEqual(FD.raceRivals(S).map((e) => e.c.name), riv.map((e) => e.c.name));
  for (const e of riv) assert.ok(FD.RACE_KINDS.includes(SP.classify(e.c.g).id) || FD.fishRating(RB.pheno.express(e.c.g)) > 40);
  // the same seed, the same race; a different one may go another way
  const a = FD.runRace(FD.makeRace(S, p, 5)), b = FD.runRace(FD.makeRace(S, p, 5));
  assert.deepStrictEqual(a.ranked.map((e) => e.i), b.ranked.map((e) => e.i));
  assert.ok(a.done && a.ranked[0].n === FD.RACE_FISH || a.t >= FD.RACE_TIME);
  assert.deepStrictEqual(a.ranked.map((e) => e.place), [1, 2, 3, 4]);
  // a good fisher wins often, a chicken hardly ever
  let pw = 0, cw = 0;
  for (let i = 1; i <= 150; i++) { if (FD.runRace(FD.makeRace(S, p, i)).ents[0].place === 1) pw++; if (FD.runRace(FD.makeRace(S, c, i)).ents[0].place === 1) cw++; }
  assert.ok(pw > 40 && cw < 5, 'pelican ' + pw + ', chicken ' + cw);
  // settling pays the prize and the catch, once
  let k; for (let i = 1; !k; i++) { const x = FD.runRace(FD.makeRace(S, p, i)); if (x.ents[0].place === 1) k = x; }
  const m0 = S.money, b0 = p.bond, res = FD.settleRace(S, k);
  assert.deepStrictEqual(res, { place: 1, prize: FD.RACE_PRIZE[0] });
  assert.strictEqual(S.money, m0 + FD.RACE_PRIZE[0]);
  assert.ok(p.bond > b0 && p.fishWins === 1);
  assert.ok(FD.racedToday(S));
  S.day++;
  assert.ok(!FD.racedToday(S));
});

test('the Falconer\'s Tent and the Flying Field up in the highlands, the Fishing Ranch on the beach, and their keepers', () => {
  for (const seed of [1, 99, 4242]) {
    const w = RB.world.generate(seed);
    assert.strictEqual(RB.world.biomeAt(w, w.site.mews.x, w.site.mews.y + 70), 'highlands');
    assert.strictEqual(RB.world.biomeAt(w, w.site.flyfield.x, w.site.flyfield.y + 70), 'highlands');
    assert.strictEqual(RB.world.biomeAt(w, w.site.ranch.x, w.site.ranch.y + 70), 'coast');
    assert.ok(RB.world.seaY(w, w.site.ranch.x) - w.site.ranch.y < 1200, 'the ranch is by the sea');
    for (const id of ['mews', 'flyfield', 'ranch']) {
      const s = w.site[id];
      assert.ok(RB.world.onRoad(w, s.x, s.y + 70), 'a road leads to ' + id);
      for (const o of w.sites) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.y - s.y) > 600, id + ' crowds ' + o.id);
    }
    const tib = w.npcs.find((n) => n.site === 'mews'), tai = w.npcs.find((n) => n.site === 'ranch');
    assert.strictEqual(tib.name, 'Old Tibúrcio'); assert.strictEqual(tai.name, 'Seu Tainha');
    assert.ok(tib.hunch && tib.clothes.hat === 'cowl' && tai.clothes.hat === 'fisher');
    assert.ok(RB.pheno.express(tib.g).posture < 0.75, 'bent over');
    assert.ok(!w.npcs.some((n) => n.site === 'flyfield'), 'the field has no keeper of its own: the old man walks over');
  }
});
