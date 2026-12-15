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
const noStart = (S) => { const f = S.birds.find((c) => c.name === FD.STARTER); if (f) ST.removeBird(S, f); return S; };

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

test('birds of prey hunt for you: who can, what they can take by weight class, and what the strike chance depends on', () => {
  const S = ST.create(32);
  const f = bird(S, 'falcon'), ch = bird(S, 'chicken'), v = bird(S, 'vulture');
  assert.ok(FD.isRaptor(f) && !FD.isRaptor(ch) && !FD.isRaptor(v), 'talons and a hooked bill, and wings that fly');
  assert.ok(FD.isRaptor(bird(S, 'owl')) && FD.isRaptor(bird(S, 'eagle')));
  delete S.equip.glove;
  assert.match(FD.canHunt(S, f), /glove/);
  S.equip.glove = true;
  assert.strictEqual(FD.canHunt(S, f), '');
  assert.match(FD.canHunt(S, ch), /talons/);
  // its own weight class or lighter it brings back; one class up it pins; two up only once well trained
  const rc = ST.pheno(f).weightClass, of = (wc) => ({ weightClass: wc, weightKg: 1, focus: 0.5, reflex: 1, canFly: true });
  assert.strictEqual(FD.takeOf(f, of(rc)), 'carry'); assert.strictEqual(FD.takeOf(f, of(rc - 1)), 'carry');
  assert.strictEqual(FD.takeOf(f, of(rc + 1)), 'pin');
  assert.strictEqual(FD.takeOf(f, of(rc + 2)), ''); assert.match(FD.preyWhy(f, of(rc + 2)), /well-trained/);
  assert.strictEqual(FD.takeOf(f, of(rc + 3)), ''); assert.match(FD.preyWhy(f, of(rc + 3)), /too big/);
  f.fal = { fly: 0.2, stamina: 0.2, agility: 0.2, burst: 0.2 };
  assert.ok(FD.wellTrained(f));
  assert.strictEqual(FD.takeOf(f, of(rc + 2)), 'pin'); assert.strictEqual(FD.preyWhy(f, of(rc + 2)), '');
  f.fal = null;
  // Titanweights only Haast's eagle takes; Colossalweights and people are for the heavy net alone
  const big = bird(S, 'harpy'), haast = bird(S, 'haast');
  big.fal = haast.fal = { fly: 0.4, stamina: 0.4, agility: 0.4, burst: 0.4 };
  assert.strictEqual(FD.takeOf(big, of(FD.TITAN)), '', 'not even a big, well-trained harpy');
  assert.match(FD.preyWhy(big, of(FD.TITAN)), /Haast/);
  assert.ok(FD.isHaast(ST.pheno(haast)));
  assert.strictEqual(FD.takeOf(haast, of(FD.TITAN)), ST.pheno(haast).weightClass >= FD.TITAN ? 'carry' : 'pin');
  assert.strictEqual(FD.takeOf(haast, of(FD.COLOSSAL)), '', 'a Colossalweight is net work, even for Haast\'s eagle');
  assert.match(FD.preyWhy(f, of(FD.COLOSSAL)), /heavy net/);
  assert.match(FD.preyWhy(f, Object.assign(of(3), { person: true })), /heavy net/);
  assert.match(FD.preyWhy(f, wildP('chicken'), { legend: true }), /Shades/);
  assert.strictEqual(FD.huntChance(S, f, of(rc + 3)), 0);
  // a heavier bird is harder to strike; trust and drills (agility) help; the hour matters too
  const q = wildP('quail'), p0 = FD.huntChance(S, f, q);
  assert.ok(FD.huntChance(S, f, of(rc + 1)) < FD.huntChance(S, f, of(rc)));
  f.bond = 0.9; const p1 = FD.huntChance(S, f, q);
  f.fal = { fly: 0.4, stamina: 0.4, agility: 0.4, burst: 0.4 }; const p2 = FD.huntChance(S, f, q);
  assert.ok(p0 < p1 && p1 < p2, [p0, p1, p2].join(' < '));
  assert.ok(p0 > 0.05 && p2 < 0.96);
  const o = bird(S, 'barnowl');
  assert.ok(FD.huntChance(S, o, q, { night: true }) > FD.huntChance(S, o, q, { night: false }), 'an owl hunts best in the dark');
  assert.ok(FD.huntChance(S, f, q, { night: true }) < FD.huntChance(S, f, q, { night: false }), 'a falcon by day');
  // an untrusting bird may bate off the glove, but never off the silver glove
  f.bond = 0.05;
  assert.ok(FD.refuseChance(f, S) > 0.3);
  S.equip[FD.SILVER] = true; assert.strictEqual(FD.refuseChance(f, S), 0); delete S.equip[FD.SILVER];
  f.bond = 0.6;
  assert.strictEqual(FD.refuseChance(f, S), 0, 'once it trusts you, no more');
  // a pinned bird waits a few seconds, a little longer for a nimble bird
  assert.ok(FD.pinTime(f) >= FD.PIN_TIME && FD.pinTime(f) < FD.PIN_TIME + 6);
});

test('hunter numbers run alongside the fighting ones: fly speed, stamina, agility, burst, each to a limit set by size', () => {
  const S = ST.create(33), small = bird(S, 'kestrel'), mid = bird(S, 'falcon'), big = bird(S, 'harpy');
  for (const c of [small, mid, big]) { const h = FD.huntStats(c); for (const [k] of FD.HSTATS) assert.ok(h[k] > 0 && h[k] <= h.cap[k], k); }
  const cs = FD.huntStats(small).cap, cb = FD.huntStats(big).cap;
  // small birds of prey: a fly speed limit of 170 to 220, less stamina; big ones: stamina 150 to 180, a little more burst, less agility
  assert.ok(cs.fly >= 170 && cs.fly <= 220, 'small fly ' + cs.fly); assert.ok(FD.huntStats(mid).cap.fly >= 170, 'a falcon is small enough');
  assert.ok(cb.stamina >= 150 && cb.stamina <= 180, 'big stamina ' + cb.stamina);
  assert.ok(cs.stamina < cb.stamina && cb.burst > cs.burst && cb.agility < cs.agility && cb.fly < cs.fly);
  // drills raise them; fully drilled, a bird of prey far outflies any bird it hunts (wild birds fly at about 520)
  const raw = FD.flightOf(mid).speed;
  mid.fal = { fly: FD.FAL_MAX, stamina: FD.FAL_MAX, agility: FD.FAL_MAX, burst: FD.FAL_MAX };
  const full = FD.flightOf(mid);
  assert.ok(raw > 520 && full.speed > 2.3 * 520, raw + ' -> ' + full.speed);
  assert.ok(full.accel > 1500 && full.turn > 3 && full.endurance > 12);
  // the tonic of eternal vigor lifts every limit by a tenth
  const before = FD.huntStats(mid).cap; mid.eternal = 1; mid._P = null; const after = FD.huntStats(mid).cap;
  for (const [k] of FD.HSTATS) assert.ok(Math.abs(after[k] - before[k] * 1.1) <= 1, k);
  // old saves' speed and wits drills count as fly speed and agility
  const old = bird(S, 'merlin'); old.fal = { speed: 0.2, stamina: 0.1, wits: 0.3 };
  assert.deepStrictEqual(FD.falOf(old), { fly: 0.2, stamina: 0.1, agility: 0.3, burst: 0 });
});

test('ten catches a day (misses do not count), more with each glove upgrade, none at all with the silver glove; retired birds hunt on', () => {
  const S = ST.create(39), f = bird(S, 'gyrfalcon');
  assert.strictEqual(FD.gloveLevel(S), 1, 'everyone starts with a plain glove');
  assert.strictEqual(FD.huntsMax(S, f), 10);
  const b0 = f.bond;
  for (let i = 0; i < 5; i++) FD.flown(S, f, false);
  assert.strictEqual(FD.huntsLeft(S, f), 10, 'misses do not use up the day');
  for (let i = 0; i < 10; i++) FD.flown(S, f, true);
  assert.ok(f.bond > b0 && f.kills === 10);
  assert.match(FD.canHunt(S, f), /all its catches/);
  S.up.glove = 2; assert.strictEqual(FD.gloveLevel(S), 3); assert.strictEqual(FD.huntsMax(S, f), 10 + 2 * FD.CATCHES_STEP);
  assert.strictEqual(FD.canHunt(S, f), '');
  S.up.glove = 9; assert.strictEqual(FD.gloveLevel(S), FD.GLOVE_MAX); assert.strictEqual(FD.huntsMax(S, f), 22);
  assert.strictEqual(RB.items.UPGRADES.glove.prices.length, FD.GLOVE_MAX - 1);
  S.equip[FD.SILVER] = true; assert.strictEqual(FD.huntsMax(S, f), Infinity, 'the silver glove has no daily limit');
  delete S.equip[FD.SILVER];
  S.day++;
  assert.strictEqual(FD.huntsToday(S, f), 0, 'a new day');
  // retired, it still hunts, but drills no more, unless it drank the tonic of eternal vigor
  f.age = 999; f._P = null;
  assert.ok(ST.isRetired(f));
  assert.strictEqual(FD.canHunt(S, f), '', 'a retired bird of prey hunts on');
  S.money = 500;
  assert.match(FD.drill(S, f, 'agility'), /retired/);
  f.eternal = 1;
  assert.strictEqual(FD.drill(S, f, 'agility'), '', 'eternal vigor keeps it drilling');
});

test('wind out on the hunt: it tires in flight and comes back with rest, three times as fast hooded; a hooded bird will not fly', () => {
  const S = ST.create(40), f = bird(S, 'falcon');
  S.equip.glove = true; f.hood = { on: false, leather: 2, plume: 4 };
  assert.strictEqual(FD.staminaNow(S, f), 1, 'fresh');
  FD.setStamina(S, f, 0.1);
  assert.match(FD.canHunt(S, f), /out of wind/);
  // rest: a full recovery in STAM_REST seconds, unhooded
  S.time += (FD.STAM_REST / 2) / ST.hourSeconds(S.time);
  assert.ok(Math.abs(FD.staminaNow(S, f) - 0.6) < 0.02, 'half way: ' + FD.staminaNow(S, f));
  assert.strictEqual(FD.canHunt(S, f), '');
  // hooded: three times as fast (what it had so far is settled at the old pace)
  FD.setStamina(S, f, 0.1); FD.setHood(S, f, true);
  assert.ok(FD.hooded(f) && FD.hoodOf(f).leather === 2 && FD.hoodOf(f).plume === 4, 'its own hood keeps its colours');
  S.time += (FD.STAM_HOOD / 2) / ST.hourSeconds(S.time);
  assert.ok(Math.abs(FD.staminaNow(S, f) - 0.6) < 0.02, 'hooded half way: ' + FD.staminaNow(S, f));
  assert.ok(FD.STAM_REST / FD.STAM_HOOD === 60 / 18);
  // a new day: all wind back
  S.day++; assert.strictEqual(FD.staminaNow(S, f), 1);
  // every bird of prey has its own hood, on by default
  const g = bird(S, 'owl'); assert.ok(FD.hooded(g) && !FD.hooded(bird(S, 'chicken')));
});

test('places for birds of prey: the truck\'s hawk box (three) and the house\'s four cages, the first kept for Flecha', () => {
  const S = ST.create(41), fl = S.birds.find((c) => c.name === FD.STARTER);
  assert.strictEqual(fl.at, 'hawk');
  const a = bird(S, 'kestrel', { at: 'home' }), b = bird(S, 'merlin', { at: 'home' }), c = bird(S, 'owl', { at: 'home' }), d = bird(S, 'eagle', { at: 'home' });
  assert.match(ST.move(S, bird(S, 'chicken'), 'hawk'), /bird of prey/);
  assert.strictEqual(ST.move(S, a, 'hawk'), ''); assert.strictEqual(ST.move(S, b, 'hawk'), '');
  assert.match(ST.move(S, c, 'hawk'), /holds 3/, 'three to the hawk box');
  // the house: Flecha's cage is the first; three more for the others
  for (const x of [c, d]) assert.strictEqual(ST.move(S, x, 'house'), '');
  assert.deepStrictEqual([c.house, d.house].sort(), [1, 2]);
  assert.strictEqual(ST.move(S, a, 'house'), ''); assert.strictEqual(a.house, 3);
  assert.match(ST.move(S, bird(S, 'pygmyowl', { at: 'home' }), 'house'), /all taken/);
  assert.strictEqual(ST.move(S, fl, 'house'), ''); assert.strictEqual(fl.house, 0, 'her own cage');
  // they do not count against the coop, nor live in the yard
  assert.ok(!ST.atHome(S).includes(fl) && !ST.atHome(S).includes(c));
  assert.strictEqual(ST.whereOf(S, c), 'In a cage in the house.');
});

test('Flecha is yours for good: never sold, traded, freed, sent to BFC or an island, retired to the roost, put in charge, or lost to hunger', () => {
  const S = ST.create(42), fl = S.birds.find((c) => c.name === FD.STARTER);
  assert.ok(ST.bound(fl));
  assert.match(ST.move(S, fl, 'crate'), /yours for good/);
  assert.strictEqual(ST.setFree(S, fl, 100, 100), null); assert.ok(S.birds.includes(fl));
  const isle = { id: 'x', name: 'X', R: 2400, birds: [] };
  assert.match(ST.toIsle(S, isle, fl), /yours for good/);
  fl.age = 999; fl._P = null; fl.eternal = 0; assert.match(ST.checkIn(S, fl), /yours for good/);
  fl.eternal = 1; fl._P = null;
  const w = RB.world.generate(S.seed), base = w.npcs.find((n) => n.site === 'house3');
  RB.npc.info(S, base.id).gone = true;
  assert.match(ST.installKeeper(S, base, fl), /yours for good/);
  assert.match(RB.stable.tradeWhy(S, fl, { owner: 'x' }), /not for trading/);
  // three hungry nights and she is still there
  S.feeder = 0; for (let i = 0; i < 4; i++) { for (const b of S.birds) b.fed = false; ST.sleep(S); }
  assert.ok(S.birds.includes(fl));
});

test('heavy nets hold people, the legend and Heavy-, Titan- and Colossalweights; older saves lose their plain nets and the shop\'s hoods', () => {
  assert.ok(!ST.netHolds({ weightClass: FD.HEAVY - 1 }), 'lighter birds slip through the gaps');
  for (const wc of [FD.HEAVY, FD.TITAN, FD.COLOSSAL]) assert.ok(ST.netHolds({ weightClass: wc }), wc);
  assert.ok(ST.netHolds({ weightClass: 2, person: true }), 'a person');
  assert.ok(ST.netHolds({ weightClass: 2 }, { legend: true }), 'Shades');
  // Heavy and Titan: the only classes both a net and a bird of prey can take
  const S0 = ST.create(43), hp = bird(S0, 'harpy');
  assert.ok(FD.takeOf(hp, { weightClass: FD.HEAVY }) !== '' && ST.netHolds({ weightClass: FD.HEAVY }));
  assert.ok(!RB.items.ITEMS.net && !RB.items.ITEMS.silvernet && !RB.items.ITEMS.falconhood && RB.items.ITEMS.silverglove && RB.items.ITEMS.bignet);
  // a save from before the nets went: three plain nets, the silver net, no glove and no falcon
  const S = noStart(ST.create(41));
  const o = ST.serialize(S);
  delete o.fieldV; o.inv.net = 3; o.equip = { silvernet: true }; o.league = { backyard: { wins: 3, boss: true } };
  const m0 = o.money;
  const B = ST.deserialize(JSON.parse(JSON.stringify(o)));
  assert.strictEqual(B.inv.net, undefined); assert.strictEqual(B.money, m0 + 90, 'plain nets bought back');
  assert.ok(!B.equip.silvernet && B.equip.silverglove && B.equip.glove);
  const fl = B.birds.filter((c) => c.name === FD.STARTER);
  assert.strictEqual(fl.length, 1, 'a trained falcon arrives'); assert.ok(fl[0].keep && fl[0].at === 'hawk');
  // a save from the first falconry update: the shop's hoods bought back, Flecha in the hawk box, fully drilled
  const T = ST.create(44), t = ST.serialize(T);
  t.fieldV = 1; t.inv.falconhood = 2; const tf = t.birds.find((c) => c.name === FD.STARTER); tf.at = 'cage'; delete tf.keep; tf.fal = { speed: 0.4, stamina: 0.4, wits: 0.4 }; tf.hat = 'falconhood';
  const T2 = ST.deserialize(JSON.parse(JSON.stringify(t))), f2 = T2.birds.find((c) => c.name === FD.STARTER);
  assert.strictEqual(T2.money, t.money + 3 * 80);
  assert.ok(f2.keep && f2.at === 'hawk' && f2.hat === null);
  assert.deepStrictEqual(FD.falOf(f2), { fly: FD.FAL_MAX, stamina: FD.FAL_MAX, agility: FD.FAL_MAX, burst: FD.FAL_MAX });
  // and only once
  const C = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(B))));
  assert.strictEqual(C.birds.filter((c) => c.name === FD.STARTER).length, 1);
});

test('the Flying Field: three drills a day for each bird of prey, in four numbers, up to 40% in each, for a fee', () => {
  const S = ST.create(33), f = bird(S, 'kestrel');
  S.money = 1000;
  assert.match(FD.drill(S, bird(S, 'duck'), 'fly'), /no bird of prey/);
  const h0 = FD.huntStats(f), b0 = f.bond;
  assert.strictEqual(FD.drill(S, f, 'burst'), '');
  assert.strictEqual(S.money, 1000 - FD.DRILL_FEE);
  assert.strictEqual(FD.falOf(f).burst, FD.FAL_STEP);
  assert.ok(FD.huntStats(f).burst > h0.burst && f.bond > b0);
  assert.strictEqual(FD.drillsToday(S, f), 1);
  assert.strictEqual(FD.drill(S, f, 'burst'), '', 'the same drill again');
  assert.strictEqual(FD.drill(S, f, 'agility'), '');
  assert.strictEqual(FD.drillsToday(S, f), 3);
  assert.match(FD.drill(S, f, 'fly'), /3 drills for today/);
  assert.strictEqual(S.money, 1000 - 3 * FD.DRILL_FEE);
  S.day++; assert.strictEqual(FD.drillsToday(S, f), 0);
  // a save from before kept one drill a day, with no count: that one counts
  const o = bird(S, 'merlin'); o.falDay = S.day; assert.strictEqual(FD.drillsToday(S, o), 1);
  for (let d = 0; d < 20; d++) { S.day++; FD.drill(S, f, 'fly'); }
  assert.ok(Math.abs(FD.falOf(f).fly - FD.FAL_MAX) < 1e-9);
  S.day++;
  assert.match(FD.drill(S, f, 'fly'), /any better/);
  assert.deepStrictEqual(FD.DRILLS.map((d) => d[0]), ['fly', 'stamina', 'agility', 'burst']);
  const SB = ST.create(34, { sandbox: true }), k = bird(SB, 'kestrel'), m = SB.money;
  assert.strictEqual(FD.drill(SB, k, 'agility'), ''); assert.strictEqual(SB.money, m);
});

test('the Falconer\'s Tent sells five birds of prey, new ones every three days, and the glove\'s upgrades', () => {
  const S = ST.create(35);
  const a = FD.mewsStock(S);
  assert.strictEqual(a.length, 5);
  for (const e of a) { assert.ok(FD.RAPTOR_KINDS.includes(e.kind)); assert.ok(FD.isRaptorP(e.P)); assert.ok(e.price > 0); }
  assert.deepStrictEqual(FD.mewsStock(S).map((e) => e.name), a.map((e) => e.name), 'the same all day');
  S.mews.sold[a[0].key] = true;
  assert.strictEqual(FD.mewsStock(S).length, 4);
  S.day += 3;
  assert.strictEqual(FD.mewsStock(S).length, 5, 'new stock');
  assert.ok(!RB.items.STOCK.mews.includes('falconhood'), 'no hoods for sale: every bird of prey has its own');
  assert.strictEqual(RB.items.UPGRADES.glove.at, 'mews');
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

test('the fishing race takes a bird from the truck\'s cage or from the boat\'s fishing cabin, not one left at home', () => {
  const S = noStart(ST.create(41)); S.up.boatcabin = 1;
  const inCage = bird(S, 'pelican', { at: 'cage' }), inCabin = bird(S, 'gull', { at: 'home' }), inRoom = bird(S, 'heron', { at: 'home' }), atHome = bird(S, 'penguin', { at: 'home' });
  assert.strictEqual(ST.move(S, inCabin, 'fish'), '');
  assert.strictEqual(ST.move(S, inRoom, 'pool'), '');
  const person = ST.addBird(S, SP.make('human', new Rng(3), { sport: 0 }), { at: 'cage', name: 'Zé' }); person.person = 'h_1'; // a neighbour you netted
  const can = FD.raceEntrants(S);
  assert.ok(can.includes(inCage) && can.includes(inCabin), 'the cage and the cabin');
  assert.ok(!can.includes(inRoom) && !can.includes(atHome), 'not the house nor the yard: they are not along');
  assert.ok(!can.includes(person), 'no people');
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

test('mysterious bones: dug up on the mainland, brushed up at the Bone Quarry, and read at the lab into an egg of some living kind', () => {
  const w = RB.world.generate(12345), WD = RB.world;
  // two of the treasure marks hold bones now (fossils lie only on the islands and at the quarry)
  assert.strictEqual(w.marks.filter((m) => m.loot.id === 'bones').length, 2);
  assert.ok(!w.marks.some((m) => m.loot.type === 'fossil'));
  // the quarry's pit: fossils, bones, relics and plain dust, under the brush
  const q = w.site.quarry, seen = {};
  for (let day = 1; day <= 6; day++) for (let dx = -500; dx <= 500; dx += 40) for (let dy = -500; dy <= 500; dy += 40) {
    const x = q.x + dx, y = q.y + WD.QUARRY_DY + dy;
    if (!WD.inQuarry(w, x, y)) continue;
    const c = WD.cellOf(x, y), l = WD.lootAt(w, c.cx, c.cy, day);
    seen[!l ? 'dust' : l.type === 'fossil' ? 'fossil' : l.id] = 1;
  }
  for (const k of ['fossil', 'bones', 'shard', 'oldspur', 'idol', 'cap', 'dust']) assert.ok(seen[k], k + ' under the dust');
  // reading them
  const S = ST.create(51);
  assert.match(RB.lab.readBones(S).err, /No mysterious bones/);
  ST.give(S, 'bones', 2); S.money = RB.lab.BONES_FEE - 1;
  assert.match(RB.lab.readBones(S).err, /costs/);
  S.money = 1000;
  const eggs = S.eggs.length, res = RB.lab.readBones(S);
  assert.ok(res.id && !res.err);
  assert.strictEqual(S.money, 1000 - RB.lab.BONES_FEE); assert.strictEqual(ST.count(S, 'bones'), 1);
  assert.strictEqual(S.eggs.length, eggs + 1);
  const egg = S.eggs[S.eggs.length - 1];
  assert.ok(egg.bones && egg.momKey === res.id);
  const sp = SP.SPECIES[res.id];
  assert.ok(!sp.extinct && !sp.person && !sp.legend, 'never prehistoric');
  // many readings: all kinds of today
  const kinds = new Set();
  S.sandbox = true;
  for (let i = 0; i < 300; i++) kinds.add(RB.lab.readBones(S).id);
  assert.ok(kinds.size > 30);
  for (const id of kinds) assert.ok(RB.lab.boneKinds().includes(id));
  assert.ok(RB.items.ITEMS.pith && RB.items.ITEMS.pith.ach === 'bones', 'a feat, with a pith helmet for it');
});

test('who hunts by night: the owl and the barn owl (and very big eyes); falcons, Flecha among them, by day, and the day owls mostly', () => {
  for (let seed = 1; seed <= 12; seed++) {
    for (const id of ['owl', 'barnowl']) assert.ok(FD.nightHunter(wildP(id, seed)), id + ' ' + seed);
    for (const id of ['falcon', 'kestrel', 'gyrfalcon', 'merlin', 'eagle']) assert.ok(!FD.nightHunter(wildP(id, seed)), id + ' ' + seed);
  }
  // the snowy, burrowing and pygmy owls hunt by day, unless one is born with very big eyes
  for (const id of ['snowyowl', 'burrowingowl', 'pygmyowl']) { let day = 0; for (let seed = 1; seed <= 12; seed++) if (!FD.nightHunter(wildP(id, seed))) day++; assert.ok(day >= 10, id + ' by day ' + day); }
  for (let seed = 1; seed <= 12; seed++) { const S = ST.create(seed); assert.ok(!FD.nightHunter(ST.pheno(S.birds.find((c) => c.name === FD.STARTER))), 'Flecha ' + seed); }
});

test('each drill is a game: played poorly it adds the drill as it is, played well a bonus on top, once, and never past 40%', () => {
  const S = ST.create(36), f = bird(S, 'kestrel');
  S.money = 1000;
  assert.deepStrictEqual([0, 0.3, 0.49, 0.5, 0.84, 0.85, 1].map(FD.drillGrade), [0, 0, 0, 1, 1, 2, 2]);
  assert.deepStrictEqual(FD.DRILL_GRADES, ['Fair', 'Good', 'Excellent']);
  // poorly: the drill as it is
  FD.drill(S, f, 'fly'); let r = FD.drillBonus(S, f, 'fly', 0.2);
  assert.deepStrictEqual([r.grade, r.bonus], [0, 0]); assert.strictEqual(FD.falOf(f).fly, FD.FAL_STEP);
  // well: a bonus; excellent: a bigger one
  FD.drill(S, f, 'stamina'); r = FD.drillBonus(S, f, 'stamina', 0.6);
  assert.strictEqual(r.grade, 1); assert.ok(Math.abs(FD.falOf(f).stamina - (FD.FAL_STEP + FD.DRILL_BONUS[1])) < 1e-9);
  const b0 = f.bond;
  FD.drill(S, f, 'burst'); r = FD.drillBonus(S, f, 'burst', 0.95);
  assert.strictEqual(r.grade, 2); assert.ok(Math.abs(FD.falOf(f).burst - (FD.FAL_STEP + FD.DRILL_BONUS[2])) < 1e-9);
  assert.ok(FD.DRILL_BONUS[2] > FD.DRILL_BONUS[1] && FD.DRILL_BONUS[1] > 0 && f.bond > b0);
  // only once for each drill, and only for the drill just counted
  const before = FD.falOf(f).burst;
  assert.strictEqual(FD.drillBonus(S, f, 'burst', 1).bonus, 0); assert.strictEqual(FD.falOf(f).burst, before);
  assert.strictEqual(FD.drillBonus(S, f, 'agility', 1).bonus, 0); assert.strictEqual(FD.falOf(f).agility, 0);
  // never past the top
  f.fal = Object.assign(FD.falOf(f), { agility: FD.FAL_MAX - FD.FAL_STEP - 0.01 }); S.day++;
  FD.drill(S, f, 'agility'); r = FD.drillBonus(S, f, 'agility', 1);
  assert.ok(Math.abs(FD.falOf(f).agility - FD.FAL_MAX) < 1e-9 && r.bonus < FD.DRILL_BONUS[2]);
  // the bonus is kept in a save
  const T = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(S))));
  assert.ok(Math.abs(FD.falOf(T.birds.find((c) => c.id === f.id)).burst - FD.falOf(f).burst) < 1e-9);
});

test('the stoop on the hunt: a dive makes sure of prey its own class or lighter, +16% a class up, nothing two up; it costs wind', () => {
  const S = noStart(ST.create(41));
  const f = bird(S, 'falcon', { bond: 0.6 }), P = ST.pheno(f), rc = P.weightClass, q = bird(S, 'quail');
  assert.ok(FD.canStoop(f), 'a falcon can stoop');
  assert.ok(!FD.canStoop(q), 'a quail cannot');
  FD.setStoop(q, true);
  assert.ok(!FD.stooping(q), 'and switching it on does nothing');
  const prey = (dc) => { for (const id of SP.IDS) for (let s = 1; s < 8; s++) { const w = wildP(id, s); if (!w.person && w.weightClass === rc + dc) return w; } return null; };
  const same = prey(0), light = prey(-1), one = prey(1), two = prey(2);
  assert.ok(same && light && one && two, 'prey of every weight');
  for (const w of [same, light]) {
    assert.ok(FD.huntChance(S, f, w, {}) < 1);
    assert.strictEqual(FD.huntChance(S, f, w, { stoop: true }), 1, 'own class or lighter: a sure catch');
  }
  assert.ok(Math.abs(FD.huntChance(S, f, one, { stoop: true }) - Math.min(1, FD.huntChance(S, f, one, {}) + 0.16)) < 1e-9, 'a class up: +16%');
  assert.strictEqual(FD.huntChance(S, f, two, { stoop: true }), FD.huntChance(S, f, two, {}), 'two up: no help');
  // the switch on the bird
  FD.setStoop(f, true);
  assert.ok(FD.stooping(f));
  assert.strictEqual(FD.huntChance(S, f, same), 1);
  const w0 = FD.staminaNow(S, f), st = FD.flightStart(S, f, same, {});
  assert.ok(st.stoop && st.p === 1);
  assert.ok(Math.abs(st.wind - (w0 - FD.STOOP_WIND)) < 1e-9, 'the climb costs wind at once');
  assert.ok(FD.windDrain(f) > 1, 'and it tires faster while it flies');
  // too little wind for a dive: it chases as usual
  FD.setStamina(S, f, FD.STAM_MIN + FD.STOOP_WIND * 0.5);
  const st2 = FD.flightStart(S, f, same, {});
  assert.ok(!st2.stoop && st2.p < 1 && st2.wind === FD.staminaNow(S, f));
  FD.setStoop(f, false);
  assert.strictEqual(FD.windDrain(f), 1);
  assert.ok(FD.flightStart(S, f, same, {}).p < 1);
});
