'use strict';
// Legends and fixes: Shades the Brahma (spawn, catch, the Grand Ring), Furacão and his blessing, the
// silver hackle gene, and mucking out only after a lost bout.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const { Rng } = RB.core;
const ST = RB.state, EC = RB.economy, GN = RB.genome;

test('mucking out comes only after a bout goes against you and leaves less than $15, not from spending', () => {
  const S = ST.create(3);
  S.money = 0; // spent it all at the shops
  assert.ok(!S.mustMuck, 'spending it all sends nobody anywhere');
  S.money = 20; EC.afterLoss(S); assert.ok(!S.mustMuck, '$20 after a loss is enough');
  S.money = 14; EC.afterLoss(S); assert.ok(S.mustMuck, 'a loss that leaves $14: off to the henhouse');
  const T = ST.create(4); T.money = 10;
  EC.settleBet(T, { side: 0, amount: 30, mult: 1 }, 1);
  assert.ok(T.mustMuck, 'a lost bet counts as a bout gone wrong');
  const U = ST.create(5); U.money = 10;
  EC.settleBet(U, { side: 0, amount: 30, mult: 1 }, 0);
  assert.ok(!U.mustMuck, 'a won bet does not');
});

test('the silver hackle is a recessive gene: the Brahma has it, a cross does not show it, the next generation can', () => {
  const r = new Rng(11), br = RB.species.make('brahma', r, { sex: 'M', sport: 0 }), hen = RB.species.make('chicken', r, { sex: 'F', sport: 0 });
  assert.ok(GN.switchOn(br, 'hackle') && RB.pheno.express(br).hackle);
  assert.ok(!GN.switchOn(hen, 'hackle'));
  const f1 = GN.breed(hen, br, r);
  assert.ok(!GN.switchOn(f1, 'hackle'), 'one copy is not enough');
  let shows = 0;
  for (let i = 0; i < 60; i++) { const a = GN.breed(hen, br, r), b = GN.breed(hen, br, r); a.sex = 'F'; b.sex = 'M'; if (GN.switchOn(GN.breed(a, b, r), 'hackle')) shows++; }
  assert.ok(shows > 0 && shows < 30, 'about one in four grandchildren: ' + shows + '/60');
  // random birds of every kind almost never spell it by chance
  let chance = 0;
  for (const id of RB.species.IDS) if (id !== 'brahma' && GN.switchOn(RB.species.make(id, r, { sport: 0 }), 'hackle')) chance++;
  assert.strictEqual(chance, 0);
});

test('the Brahma is a legend: never in the wild, the shops, the islands or the arenas but as Shades', () => {
  const w = RB.world.generate(7);
  for (let d = 1; d <= 6; d++) assert.ok(!RB.world.population(w, d).some((e) => e.sp === 'brahma'));
  for (const list of EC.speciesByClass()) assert.ok(!list.includes('brahma'));
  const r = new Rng(3);
  for (let i = 0; i < 40; i++) assert.notStrictEqual(RB.pheno.express(RB.npc.exotic(r).g || RB.npc.exotic(r)).species.id, 'brahma');
});

test('Shades turns up on the mainland about one day in thirty, and once netted he is yours for good', () => {
  const S = ST.create(7), w = RB.world.generate(7);
  let days = 0;
  for (let d = 1; d <= 600; d++) { S.day = d; const at = ST.legendToday(S, w); if (at) { days++; assert.ok(RB.world.inMain(at.x, at.y), 'only on the mainland'); assert.notStrictEqual(RB.world.biomeAt(w, at.x, at.y), 'water'); } }
  assert.ok(days >= 8 && days <= 40, 'out on ' + days + ' days of 600');
  const c = ST.catchLegend(S);
  assert.strictEqual(c.name, 'Shades'); assert.strictEqual(ST.kind(c), 'Brahma');
  assert.deepStrictEqual(c.acc, { face: 'roundshades', feet: 'suedes' });
  assert.ok(RB.pheno.express(c.g).hackle && RB.genome.switchOn(c.g, 'fluff'), 'silver cape and feathered feet, like the photo');
  for (let d = 601; d <= 900; d++) { S.day = d; assert.strictEqual(ST.legendToday(S, w), null, 'never again'); }
  assert.ok(RB.items.ITEMS.roundshades && RB.items.ITEMS.suedes, 'his own shades and sneakers');
});

test('Shades claims the Grand Ring when your champion there leaves; while he holds it he does not roam', () => {
  const S = ST.create(9), w = RB.world.generate(9), A = EC.ARENA.grand;
  const c = ST.addBird(S, RB.species.make('gamecock', new Rng(1), { sport: 0 }), { at: 'home', name: 'Campeão' });
  const lg = EC.leagueOf(S, 'grand'); lg.boss = true; lg.champ = c.id; lg.champName = c.name;
  c.age = ST.pheno(c).lifespan + 1; c._P = null; // retired
  const lines = [];
  for (let i = 0; i < 3; i++) lines.push(...[].concat(ST.sleep(S).lines || []));
  assert.ok(lg.gen === 1 && !lg.boss, 'a new champion took the title');
  assert.ok(lines.some((l) => /Shades, the legendary Brahma/.test(l)), lines.join(' | '));
  const boss = EC.makeBoss(S, A);
  assert.strictEqual(boss.name, 'Shades'); assert.deepStrictEqual(boss.acc, { face: 'roundshades', feet: 'suedes' }); assert.strictEqual(boss.P.species.id, 'brahma');
  assert.ok(ST.legendHoldsGrand(S));
  for (let d = S.day, end = S.day + 200; d < end; d++) { S.day = d; assert.strictEqual(ST.legendToday(S, w), null); }
  // had you netted him first, someone else would have claimed it
  const T = ST.create(9); T.legend = { caught: 1 }; T.league.grand = { gen: 1, boss: false };
  assert.notStrictEqual(EC.bossOf(T, A).bird, 'Shades');
});

test('Furacão comes on about one night in sixteen, blesses the weakest bird for good, and only once a night', () => {
  const S = ST.create(7);
  for (const c of S.birds) c.age = 8;
  let nights = 0;
  for (let d = 1; d <= 800; d++) { S.day = d; if (ST.furacaoTonight(S)) nights++; }
  assert.ok(nights > 25 && nights < 85, nights + ' nights of 800');
  S.day = 3;
  const weak = ST.addBird(S, RB.species.make('quail', new Rng(2), { sport: 0 }), { at: 'home', name: 'Fraca' }); weak.age = 10;
  const person = ST.addBird(S, RB.npc.personGenome(new Rng(4), 'M'), { at: 'home', person: 'h_x' }); person.age = 30;
  assert.strictEqual(ST.furacaoPick(S), weak, 'the weakest bird (never a person)');
  const before = Object.assign({}, ST.pheno(weak).rate);
  ST.bless(S, weak);
  const P = ST.pheno(weak);
  assert.ok(P.blessed && weak.train.muscle === ST.TRAIN_MAX && weak.titles.includes('Blessed by Furacão'));
  for (const k of ['power', 'speed', 'tough', 'stamina', 'guts']) assert.ok(P.rate[k] >= before[k], k);
  assert.ok(P.rate.power > before.power * 1.2 && P.rate.tough > before.tough, 'big gains');
  assert.ok(!ST.furacaoTonight(S), 'once a night');
  assert.notStrictEqual(ST.furacaoPick(S), weak, 'never the same bird twice');
  // the blessing survives a save
  const back = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(S))));
  assert.ok(ST.pheno(back.birds.find((b) => b.id === weak.id)).blessed);
  // in the ring: now and then a thunder strike
  const foe = RB.pheno.express(RB.species.make('quail', new Rng(8), { sport: 0 }));
  let thunder = 0;
  for (let i = 0; i < 8; i++) { const f = new RB.fight.Fight({ a: { P }, b: { P: foe }, seed: 40 + i }); f.run(); thunder += f.events.filter((e) => e.type === 'hit' && e.thunder && e.side === 0).length; }
  assert.ok(thunder > 0, 'thunder strikes: ' + thunder);
});

test('the dev menu: ten taps on the settings title unlock it in a sandbox game, and it hands out anything', () => {
  const D = RB.dev, S = ST.create(7, { sandbox: true });
  let r;
  for (let i = 0; i < 9; i++) r = D.tap(S, 1000 + i * 300);
  assert.ok(!D.on(S) && r === 'left:1');
  assert.strictEqual(D.tap(S, 1000 + 9 * 300), 'unlocked'); assert.ok(D.on(S));
  // taps too far apart start over
  const T = ST.create(7, { sandbox: true });
  for (let i = 0; i < 10; i++) D.tap(T, i * 2000);
  assert.ok(!D.on(T));
  // never in a normal game
  const N = ST.create(8);
  for (let i = 0; i < 10; i++) r = D.tap(N, i * 100);
  assert.ok(r === 'sandbox' && !D.on(N));
  // birds: every kind, plus Shades, Furacão and the five mainland bosses
  assert.strictEqual(D.specials().length, 7);
  for (const [id] of D.specials().concat(D.kinds().slice(0, 6))) {
    const c = D.addBird(S, id);
    assert.ok(c && S.birds.includes(c) && c.at === 'home', id);
  }
  assert.ok(ST.pheno(S.birds.find((c) => c.name === 'Furacão')).blessed, 'Furacão comes with his own blessing');
  assert.deepStrictEqual(S.birds.find((c) => c.name === 'Shades').acc, { face: 'roundshades', feet: 'suedes' });
  assert.ok(!ST.legendCaught(S), 'a dev copy of Shades leaves the legend free to roam');
  const boss = S.birds.find((c) => c.name === EC.ARENA.grand.boss.bird);
  assert.strictEqual(RB.genome.hash(boss.g), RB.genome.hash(EC.originalBoss(S, EC.ARENA.grand).g));
  // money, events, tests
  const m = S.money; D.money(S, 10000); assert.strictEqual(S.money, m + 10000); D.money(S, 0); assert.strictEqual(S.money, 0);
  D.furacao(S); assert.ok(S.furacaoNow && (S.time >= 19 || S.time < 6));
  const w = RB.world.generate(7);
  assert.strictEqual(D.shades(S, 5800, 4600), ''); assert.deepStrictEqual(ST.legendToday(S, w), { x: 5800, y: 4600 });
  assert.strictEqual(D.grandChanges(S).bird, 'Shades');
  D.maxTraining(S); assert.ok(S.birds.filter((c) => !c.person).every((c) => c.train.muscle === ST.TRAIN_MAX));
  assert.ok(D.bouts(S, 2).wins.reduce((a, b) => a + b) === 2);
});
