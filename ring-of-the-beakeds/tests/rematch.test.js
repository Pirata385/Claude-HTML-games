'use strict';
// The title screen's Belt: locked until a normal game wins the Grand Ring, and the rematches its
// curtains open on (each arena boss a champion of yours beat, both birds kept as they were then).
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const { Rng } = RB.core;
const ST = RB.state, SV = RB.save, EC = RB.economy;

function game(seed, o) {
  const S = ST.create(seed);
  if (o && o.sandbox) S.sandbox = true;
  const c = ST.addBird(S, RB.species.make('gamecock', new Rng(seed + 1), { sport: 0 }), { at: 'home', name: 'Sete Facas' });
  c.train.muscle = 0.4; c.hat = 'cap';
  return { S, c };
}
// What the ring does when a bird of yours beats an arena's boss.
function beatBoss(S, c, arena) {
  const boss = EC.makeBoss(S, arena), lg = EC.leagueOf(S, arena.id);
  lg.boss = true; lg.ever = true; lg.champ = c.id; lg.champName = c.name;
  ST.noteRematch(S, arena, c, boss);
  if (arena.boss.final) S.won = true;
  return boss;
}

test('beating a boss keeps a rematch: both birds as they were, ready to fight again', () => {
  const { S, c } = game(11);
  const arena = EC.ARENAS[0];
  const boss = beatBoss(S, c, arena);
  assert.strictEqual(S.rematch.length, 1);
  const r = S.rematch[0];
  assert.ok(r.arena === arena.id && r.where === arena.name && r.day === S.day);
  assert.ok(r.champ.name === 'Sete Facas' && r.champ.hat === 'cap' && r.champ.train.muscle === 0.4);
  assert.strictEqual(r.boss.name, boss.name);
  // later training does not change the bird that fought that night
  c.train.muscle = 0.9;
  assert.strictEqual(r.champ.train.muscle, 0.4);
  const B = ST.rematchBirds(r);
  assert.ok(B.a.P.hpMax > 0 && B.b.P.hpMax > 0 && B.a.hat === 'cap');
  assert.deepStrictEqual(B.b.P.rate, boss.P.rate, 'the boss comes back just as it was');
  const f = new RB.fight.Fight({ a: B.a, b: B.b, mode: 'pit', seed: 9, timeLimit: 60 });
  f.run();
  assert.ok(f.result, 'the rematch can be fought');
  // one per arena, the latest; kept in the save
  const { c: d } = game(12);
  S.birds.push(d); d.name = 'Pé de Pano';
  beatBoss(S, d, arena);
  assert.strictEqual(S.rematch.length, 1);
  assert.strictEqual(S.rematch[0].champ.name, 'Pé de Pano');
  assert.deepStrictEqual(ST.deserialize(ST.serialize(S)).rematch, S.rematch);
});

test('the legend, when it is the boss you beat, comes back as the legend', () => {
  const { S, c } = game(13);
  const grand = EC.ARENAS.find((a) => a.boss.final);
  ST.noteRematch(S, grand, c, { name: ST.LEGEND_NAME, trainer: 'nobody', legend: true, acc: ST.LEGEND_ACC });
  const r = S.rematch[0];
  assert.ok(r.boss.legend && r.boss.name === ST.LEGEND_NAME);
  assert.deepStrictEqual(r.boss.g, RB.genome.serialize(ST.legendGenome(S)));
  assert.deepStrictEqual(ST.rematchBirds(r).b.acc, ST.LEGEND_ACC);
});

test('an older save finds its rematches in the titles its birds still hold', () => {
  const { S, c } = game(14);
  const [a0, a1] = EC.ARENAS;
  beatBoss(S, c, a0);
  // a title held by a bird that has since left the coop has no one to send back
  const lg = EC.leagueOf(S, a1.id); lg.boss = true; lg.champ = 999999; lg.champName = 'Gone';
  const data = ST.serialize(S);
  delete data.rematch;
  const T = ST.deserialize(data);
  assert.strictEqual(T.rematch.length, 1);
  assert.ok(T.rematch[0].arena === a0.id && T.rematch[0].champ.name === 'Sete Facas' && T.rematch[0].boss.name === EC.makeBoss(S, a0).name);
  assert.deepStrictEqual(ST.create(1).rematch, [], 'a new game starts with none');
});

test('The Belt stays locked until a normal game wins the Grand Ring; the hall keeps only normal games', () => {
  for (let i = 0; i < SV.SLOTS; i++) SV.remove(i);
  assert.strictEqual(SV.settings().titleLook, 'yard', 'The Yard is the title screen to begin with');
  assert.ok(!SV.unlocked('belt'));
  const grand = EC.ARENAS.find((a) => a.boss.final);
  // a sandbox win counts for nothing
  const sb = game(15, { sandbox: true });
  beatBoss(sb.S, sb.c, grand);
  SV.save(0, sb.S); SV.info(0);
  assert.ok(!SV.unlocked('belt'));
  assert.strictEqual(SV.rematches().length, 0);
  // a normal game that beat a boss, not the Grand Ring's yet: the hall has it, the Belt is still locked
  const n = game(16);
  beatBoss(n.S, n.c, EC.ARENAS[0]);
  SV.save(1, n.S); SV.info(1);
  assert.strictEqual(SV.rematches().length, 1);
  assert.ok(!SV.unlocked('belt'));
  // the Grand Ring: unlocked (the ring unlocks it at once; a slot read on the title screen does too)
  beatBoss(n.S, n.c, grand);
  SV.save(1, n.S); SV.info(1);
  assert.ok(SV.unlocked('belt'));
  assert.strictEqual(SV.unlock('belt'), false, 'only the first time is news');
  assert.strictEqual(SV.rematches().length, 2);
  SV.save(1, n.S);
  assert.strictEqual(SV.rematches().length, 2, 'saving again adds nothing twice');
  // the hall outlives the slot
  SV.remove(1);
  assert.strictEqual(SV.rematches().length, 2);
});

test('an old save that already won the Grand Ring unlocks the Belt and fills the hall once it is seen', () => {
  for (let i = 0; i < SV.SLOTS; i++) SV.remove(i);
  const before = SV.rematches().length;
  const { S, c } = game(17);
  beatBoss(S, c, EC.ARENAS.find((a) => a.boss.final));
  const data = ST.serialize(S);
  delete data.rematch;
  SV.storeRotb(3, { raw: JSON.stringify({ meta: { day: S.day, money: S.money, birds: 1, won: true, sandbox: false }, data }) });
  SV.info(3);
  assert.ok(SV.unlocked('belt'));
  assert.strictEqual(SV.rematches().length, before + 1);
});
