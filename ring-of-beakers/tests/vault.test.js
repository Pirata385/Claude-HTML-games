'use strict';
// The secret BFC quest: net the Coronel, take his keys, read the code inside his hat, open the sealed
// door in the BFC basement and take the two mutants behind it (a roast chicken and a nugget bucket),
// each once. They fight without a beak, never breed, and the lab can do nothing with their DNA.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const { Rng } = RB.core;
const ST = RB.state;

function netColonel(S) { // as common.netKeeper does: the Coronel in the truck, a person
  return ST.addBird(S, RB.species.make('chicken', new Rng(1), { sport: 0 }), { at: 'cage', name: 'Coronel Galo', person: 'k_bfc', bond: 0 });
}

test('the Coronel\'s keys, the code in his hat, and the sealed door', () => {
  const S = ST.create(31);
  const code = ST.vaultCode(S);
  assert.match(code, /^[1-9]\d{3}$/, 'four digits');
  assert.strictEqual(ST.vaultCode(ST.create(31)), code, 'the same game, the same code');
  const other = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => ST.vaultCode(ST.create(s))));
  assert.ok(other.size >= 6, 'each game has its own code');
  // nobody else's pockets hold the keys
  assert.match(ST.pickPockets(S, S.birds[0]), /Only the Coronel/);
  assert.strictEqual(ST.tryVaultCode(S, code), 'keys', 'no getting down there without his keys');
  const colonel = netColonel(S);
  assert.ok(ST.isColonel(colonel));
  assert.strictEqual(ST.pickPockets(S, colonel), '');
  assert.ok(ST.vault(S).keys);
  assert.match(ST.pickPockets(S, colonel), /empty/);
  // a wrong code buzzes; the right one opens it for good (kept in a save)
  assert.match(ST.takeMutant(S, 'roast'), /sealed/);
  const wrong = code === '1234' ? '4321' : '1234';
  assert.strictEqual(ST.tryVaultCode(S, wrong), 'wrong');
  assert.ok(!ST.vault(S).open);
  assert.strictEqual(ST.tryVaultCode(S, code), '');
  const back = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(S))));
  assert.deepStrictEqual(back.vault, { keys: true, open: true, roast: 0, nuggets: 0 });
});

test('behind his own counter, the Coronel lets slip every other day that he keeps things under his hat', () => {
  const S = ST.create(31), w = RB.world.generate(S.seed), base = w.npcs.find((n) => n.site === 'bfc'); // as the site scene finds him
  assert.ok(base && base.colonel);
  S.day = 1;
  assert.strictEqual(RB.npc.coronelHint(S, base), '', 'not every day');
  S.day = 2;
  assert.strictEqual(RB.npc.coronelHint(S, base), RB.npc.CORONEL_HINT);
  assert.match(RB.npc.CORONEL_HINT, /under my hat/);
  const st = RB.npc.info(S, base.id);
  st.gen = 1;
  assert.strictEqual(RB.npc.coronelHint(S, base), RB.npc.CORONEL_HINT, 'his son keeps the family secret the same way');
  st.gone = true;
  assert.strictEqual(RB.npc.coronelHint(S, base), '', 'not while he is away in somebody\'s truck');
  st.sub = ST.serBird(S.birds[0]);
  assert.strictEqual(RB.npc.coronelHint(S, base), '', 'nor from whoever minds the counter in his place');
  // nobody else in town says it
  for (const n of w.npcs.filter((x) => !x.colonel)) assert.strictEqual(RB.npc.coronelHint(S, n), '', n.name);
});

test('the two mutants: taken once each, no beak, their own way of fighting, never breed, and the lab cannot touch them', () => {
  const S = ST.create(32);
  S.vault = { keys: true, open: true, roast: 0, nuggets: 0 };
  const roast = ST.takeMutant(S, 'roast'), bucket = ST.takeMutant(S, 'nuggets');
  assert.ok(roast.id && bucket.id && roast.at === 'cage' && bucket.at === 'cage');
  assert.match(ST.takeMutant(S, 'roast'), /took it already/);
  assert.match(ST.takeMutant(S, 'gizzards'), /nothing like that/);
  assert.strictEqual(ST.kind(roast), 'Mutant roast chicken'); assert.strictEqual(ST.kind(bucket), 'Mutant nugget bucket');
  assert.strictEqual(ST.label(bucket), 'Mutant nugget bucket');
  assert.ok(roast.titles.includes('From the BFC vault') && roast.origin === 'vault');
  const P = ST.pheno(roast), Q = ST.pheno(bucket), plain = RB.pheno.express(roast.g, { age: roast.age, train: roast.train, cond: roast.cond });
  for (const X of [P, Q]) assert.ok(X.mutant && !X.hasBeak && X.peckSharp === 0 && X.odd.length, 'nothing to peck with');
  assert.ok(P.species.name === 'Mutant roast chicken' && P.odd.includes('no head'));
  assert.ok(P.kickSharp > plain.kickSharp && P.wingSharp > plain.wingSharp, 'bone kicks and wing slaps');
  assert.ok(Q.hpMax > plain.hpMax * 1.5, 'the bucket is armour');
  // in a bout: never a peck (no beak), the roast slaps with its wings and kicks with its bones
  const weapons = { roast: {}, nuggets: {} };
  for (let seed = 1; seed <= 6; seed++) for (const [k, X] of [['roast', P], ['nuggets', Q]]) {
    const foe = RB.pheno.express(RB.species.make('chicken', new Rng(seed + 100), { sport: 0 }));
    const f = new RB.fight.Fight({ a: { P: X }, b: { P: foe }, seed, timeLimit: 40 });
    f.run();
    for (const e of f.events) if (e.type === 'hit' && e.side === 0) weapons[k][e.weapon] = (weapons[k][e.weapon] || 0) + 1;
  }
  for (const k of ['roast', 'nuggets']) assert.ok(!weapons[k].beak && !weapons[k].peck && Object.keys(weapons[k]).length, k + ': ' + JSON.stringify(weapons[k]));
  // no breeding: not in a nest, not on an island
  const hen = ST.addBird(S, RB.species.make('chicken', new Rng(5), { sex: 'F', sport: 0 }), { at: 'cage' });
  assert.match(ST.move(S, roast, 'nest0'), /cooked/);
  assert.ok(!ST.canBreed(roast) && !ST.canBreed(bucket) && ST.canBreed(hen));
  // the lab: no reading, copying, pooling or redesigning
  S.money = 1e6; S.lab.power = true;
  assert.strictEqual(RB.lab.sequence(S, roast), RB.lab.COOKED);
  assert.strictEqual(RB.lab.chamberCheck([roast, hen, bucket]), RB.lab.COOKED);
  // kept in a save: still mutants, still drawn as such
  const back = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(S))));
  const r2 = back.birds.find((c) => c.id === roast.id);
  assert.strictEqual(r2.mutant, 'roast'); assert.ok(ST.pheno(r2).mutant === 'roast' && ST.pheno(r2).peckSharp === 0);
  assert.deepStrictEqual([back.vault.roast, back.vault.nuggets], [roast.id, bucket.id]);
  // the title screen's champion and the Belt's rematches remember what it is
  roast.wins = 9;
  const ch = RB.save.champOf(S.birds);
  assert.ok(ch.name === roast.name && ch.mutant === 'roast');
});

test('a mutant is drawn as itself, in every pose, and as a silhouette', () => {
  require('../js/birdart.js');
  const S = ST.create(33);
  S.vault = { keys: true, open: true, roast: 0, nuggets: 0 };
  const calls = { fill: 0 };
  const noop = () => {};
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'fill' ? () => { calls.fill++; } : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop), set: (o, k, v) => { o[k] = v; return true; } });
  for (const kind of ST.VAULT_KINDS) {
    const c = ST.takeMutant(S, kind), P = ST.pheno(c);
    for (const time of [0, 0.4, 1.3]) for (const f of [1, -1]) {
      const pose = RB.pose.animPose(P, { x: 0, y: 0, f, time, speed: time ? 120 : 0 });
      calls.fill = 0; RB.art.drawCreature(ctx, P, pose, {});
      assert.ok(calls.fill > 10, kind + ' draws');
      calls.fill = 0; RB.art.drawCreature(ctx, P, pose, { sil: '#000' });
      assert.ok(calls.fill > 5, kind + ' silhouette');
    }
  }
});

test('the Project Eternal Crispy feat gives the roast chicken suit: a full-body piece, the wearer\'s head out of it', () => {
  require('../js/birdart.js');
  const IT = RB.items;
  assert.ok(IT.SLOTS.includes('body') && IT.SLOT_NAMES.body === 'Full body');
  assert.strictEqual(IT.UNLOCKS.vault, 'roastsuit');
  assert.strictEqual(IT.ITEMS.roastsuit.kind, 'body');
  const S = ST.create(33);
  assert.deepStrictEqual(ST.grantUnlocks(S), [], 'not before the feat');
  S.codex.ach.vault = true;
  assert.deepStrictEqual(ST.grantUnlocks(S), ['roastsuit']);
  assert.deepStrictEqual(ST.grantUnlocks(S), [], 'once');
  assert.strictEqual(ST.count(S, 'roastsuit'), 1);
  // the vault's mutants have no body to put it over
  S.vault = { keys: true, open: true, roast: 0, nuggets: 0 };
  for (const kind of ST.VAULT_KINDS) assert.match(ST.wear(S, ST.takeMutant(S, kind), 'roastsuit'), /already|Nothing fits/);
  assert.strictEqual(ST.count(S, 'roastsuit'), 1, 'still in the bag');
  // on a bird it goes in a place of its own, beside a hat, and comes off back into the bag
  const c = S.birds.find((x) => !x.mutant);
  ST.give(S, 'tophat');
  assert.strictEqual(ST.wear(S, c, 'tophat'), '');
  assert.strictEqual(ST.wear(S, c, 'roastsuit'), '');
  assert.strictEqual(ST.wornIn(c, 'body'), 'roastsuit');
  assert.strictEqual(c.hat, 'tophat');
  assert.strictEqual(ST.count(S, 'roastsuit'), 0);
  const back = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(S))));
  assert.strictEqual(ST.wornIn(back.birds.find((x) => x.id === c.id), 'body'), 'roastsuit', 'kept in a save');
  // drawn as the roast chicken (its golden skin), with the bird's own head on top
  const P = ST.pheno(c), seen = new Set();
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') seen.add(v); o[k] = v; return true; } });
  for (const f of [1, -1]) {
    const pose = RB.pose.animPose(P, { x: 0, y: 0, f, time: 0.4, speed: 120 });
    seen.clear(); RB.art.drawCreature(ctx, P, pose, common(c));
    assert.ok(seen.has('#c9772f'), 'the roast\'s skin');
    assert.ok(seen.has(P.css.head), 'and its own head');
    seen.clear(); RB.art.drawCreature(ctx, P, pose, { hat: c.hat });
    assert.ok(!seen.has('#c9772f'), 'without it, just the bird');
    seen.clear(); RB.art.drawCreature(ctx, P, pose, Object.assign(common(c), { sil: '#000000' }));
    assert.ok(!seen.has('#c9772f') && seen.has('#000000'), 'a silhouette in the suit\'s shape, in the silhouette\'s colour');
  }
  assert.strictEqual(ST.unwear(S, c, 'body'), 'roastsuit');
  assert.strictEqual(ST.count(S, 'roastsuit'), 1);
  // endless in a sandbox, like every other piece to wear
  const SB = ST.create(34); SB.sandbox = true;
  assert.strictEqual(ST.count(SB, 'roastsuit'), Infinity);
});
// as common.drawOpts (common.js needs the UI)
function common(c) { return { hat: c.hat || null, clothes: c.clothes || null, acc: c.acc || null }; }
