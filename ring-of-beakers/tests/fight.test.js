'use strict';
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const { Rng } = RB.core;
const DT = RB.fight.DT;

function standWorld(P) {
  const w = new RB.physics.World();
  w.box(-1e5, 0, 1e5, 500);
  return { w, rag: new RB.creature.Rag(w, P, 0, 0, 1) };
}
function run(w, rag, seconds, each) {
  for (let i = 0; i < seconds / DT; i++) { if (each) each(i * DT); rag.control(DT); w.step(DT); rag.post(); }
}
const finite = (w) => w.ps.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y));

test('every species stands still, then walks about as far as its top speed says', () => {
  const rng = new Rng(9);
  for (const id of RB.species.IDS) {
    const P = RB.pheno.express(RB.species.make(id, rng, { sex: 'M', sport: 0 }));
    const { w, rag } = standWorld(P);
    run(w, rag, 4);
    assert.ok(finite(w), id + ' went non-finite standing');
    assert.strictEqual(rag.state, 'stand', id + ' fell over standing');
    assert.ok(Math.abs(rag.midX()) < P.TL, id + ' drifted ' + rag.midX().toFixed(1));
    assert.ok(Math.abs(rag.pitchErr()) < 0.2, id + ' lost its posture');
    const x0 = rag.midX();
    run(w, rag, 3, () => { rag.vxDes = P.speedMax * 0.7; });
    const walked = rag.midX() - x0, expect = P.speedMax * 0.7 * 3;
    assert.ok(finite(w), id + ' went non-finite walking');
    assert.strictEqual(rag.state, 'stand', id + ' fell over walking');
    assert.ok(walked > expect * 0.8 && walked < expect * 1.2, id + ' walked ' + walked.toFixed(0) + ' of ' + expect.toFixed(0));
  }
});

test('a knocked-down bird gets up again, and a hop lands on its feet', () => {
  const rng = new Rng(2);
  for (const id of ['chicken', 'ostrich', 'penguin', 'heron', 'human']) {
    const P = RB.pheno.express(RB.species.make(id, rng, { sex: 'M', sport: 0 }));
    const { w, rag } = standWorld(P);
    run(w, rag, 0.5);
    rag.knockdown(0.6);
    run(w, rag, 0.3);
    assert.strictEqual(rag.state, 'down');
    run(w, rag, 3);
    assert.ok(finite(w), id + ' went non-finite');
    assert.strictEqual(rag.state, 'stand', id + ' did not get up');
    rag.hop(0, -P.jumpV * 0.8);
    run(w, rag, 3);
    assert.strictEqual(rag.state, 'stand', id + ' did not land');
  }
});

test('a bout is deterministic for a seed and always ends', () => {
  const rng = new Rng(5);
  const mk = (id) => RB.pheno.express(RB.species.make(id, rng, { sex: 'M', sport: 0 }));
  const pairs = [['chicken', 'gamecock', 'pit'], ['goose', 'eagle', 'grain'], ['duck', 'chicken', 'mud'], ['ostrich', 'moa', 'mud'], ['falcon', 'raven', 'wind'],
    ['owl', 'eagle', 'dark'], ['gamecock', 'turkey', 'rounds'], ['human', 'cassowary', 'pit'], ['quail', 'hummingbird', 'wind']];
  for (const [a, b, mode] of pairs) {
    const A = mk(a), B = mk(b);
    const f1 = new RB.fight.Fight({ a: { P: A }, b: { P: B }, mode, seed: 42 }), r1 = f1.run();
    const r2 = new RB.fight.Fight({ a: { P: A }, b: { P: B }, mode, seed: 42 }).run();
    assert.ok(r1, a + ' v ' + b + ' did not end');
    assert.ok(r1.t <= 60.01, 'ran past the time limit');
    assert.deepStrictEqual(r1, r2);
    assert.ok(finite(f1.world), a + ' v ' + b + ' went non-finite');
    assert.ok(['ko', 'fled', 'decision'].includes(r1.how), 'no more ring-outs: ' + r1.how);
    // nobody leaves the pit, whatever the twist
    for (const f of f1.fighters) assert.ok(Math.abs(f.rag.midX()) <= f1.W + 1 && f.rag.midY() < 5, a + ' v ' + b + ' (' + mode + ') left the pit');
  }
});

test('each arena twist does its job', () => {
  const rng = new Rng(8), mk = (id) => RB.pheno.express(RB.species.make(id, rng, { sex: 'M', sport: 0 }));
  // grain gets eaten
  let ate = 0;
  for (let s = 1; s <= 6; s++) { const f = new RB.fight.Fight({ a: { P: mk('chicken') }, b: { P: mk('chicken') }, mode: 'grain', seed: s }); f.run(); ate += f.events.filter((e) => e.type === 'eat').length; }
  assert.ok(ate > 0, 'nobody ate the grain');
  // gusts push a light bird further than a heavy one
  const light = mk('hummingbird'), heavy = mk('ostrich');
  const drift = (P) => { const f = new RB.fight.Fight({ a: { P, auto: false }, b: { P: mk('quail'), auto: false }, mode: 'wind', seed: 3 }); f.brain = (me) => { me.rag.vxDes = 0; }; f.gustOn = true; f.windT = 99; f.gustDir = 1; const x0 = f.fighters[0].rag.midX(); for (let i = 0; i < 120; i++) f.step(); return (f.fighters[0].rag.midX() - x0) / P.TL; };
  // measured in body lengths: a gust sweeps a hummingbird along and barely moves an ostrich
  assert.ok(drift(light) > 2 * drift(heavy) && drift(light) > 0.5, 'light ' + drift(light).toFixed(2) + ' heavy ' + drift(heavy).toFixed(2));
  // an owl sees better in the dark than a chicken
  const f = new RB.fight.Fight({ a: { P: mk('owl') }, b: { P: mk('chicken') }, mode: 'dark', seed: 1 });
  assert.ok(f.sight(f.fighters[0]) > f.sight(f.fighters[1]));
  // mud slows and three rounds are scored
  const m = new RB.fight.Fight({ a: { P: mk('chicken') }, b: { P: mk('chicken') }, mode: 'mud', seed: 1 });
  assert.ok(m.mudW > 0 && m.inMud({ midX: () => 0 }) && !m.inMud({ midX: () => m.W * 0.9 }));
  const r = new RB.fight.Fight({ a: { P: mk('gamecock') }, b: { P: mk('gamecock') }, mode: 'rounds', seed: 4 });
  r.run();
  assert.ok(r.round >= 2 || r.result.how !== 'decision');
  // old saves' falling modes become twists
  assert.strictEqual(new RB.fight.Fight({ a: { P: mk('duck') }, b: { P: mk('duck') }, mode: 'push', seed: 1 }).mode, 'mud');
  assert.strictEqual(new RB.fight.Fight({ a: { P: mk('duck') }, b: { P: mk('duck') }, mode: 'aerial', seed: 1 }).mode, 'wind');
});

test('weapons matter: long spurs and talons beat bare heels', () => {
  const rng = new Rng(8);
  const base = RB.species.SPECIES.chicken.t;
  const armed = Object.assign({}, base, { spur: 1, talon: 1 }), bare = Object.assign({}, base, { spur: 0, talon: 0 });
  let wins = 0;
  const n = 24;
  for (let i = 0; i < n; i++) {
    const A = RB.pheno.express(RB.genome.fromTargets(armed, [], rng, { sex: 'M', variation: 0.3 }));
    const B = RB.pheno.express(RB.genome.fromTargets(bare, [], rng, { sex: 'M', variation: 0.3 }));
    // alternate corners so the side cannot matter
    const r = i % 2 ? new RB.fight.Fight({ a: { P: B }, b: { P: A }, seed: 300 + i }).run() : new RB.fight.Fight({ a: { P: A }, b: { P: B }, seed: 300 + i }).run();
    if ((r.winner === 0) === (i % 2 === 0)) wins++;
  }
  assert.ok(wins >= n * 0.65, 'armed birds won only ' + wins + ' of ' + n);
});

test('corners are fair: mirrored bouts between clones split about evenly', () => {
  const rng = new Rng(12);
  const P = RB.pheno.express(RB.species.make('chicken', rng, { sex: 'M', sport: 0 }));
  let left = 0;
  const n = 40;
  for (let i = 0; i < n; i++) if (new RB.fight.Fight({ a: { P }, b: { P }, seed: 900 + i }).run().winner === 0) left++;
  assert.ok(left >= n * 0.3 && left <= n * 0.7, 'left corner won ' + left + ' of ' + n);
});

test('commands change a fighter and odds come out as a probability', () => {
  const rng = new Rng(3);
  const A = RB.pheno.express(RB.species.make('gamecock', rng, { sex: 'M', sport: 0 })), B = RB.pheno.express(RB.species.make('duck', rng, { sex: 'M', sport: 0 }));
  const f = new RB.fight.Fight({ a: { P: A, auto: false, bond: 1 }, b: { P: B }, seed: 6 });
  assert.strictEqual(f.command(0, 'sic'), true);
  assert.strictEqual(f.command(0, 'sic'), false, 'cooldown should block a repeat');
  f.command(0, 'towel');
  assert.strictEqual(f.result.how, 'towel');
  assert.strictEqual(f.result.winner, 1);
  const p = RB.fight.estimate({ P: A }, { P: B }, 'pit', 8, 1);
  assert.ok(p > 0.5 && p <= 1, 'a gamecock should be favoured over a duck, got ' + p);
});

test('hybrids and people-bird crosses stand and walk too', () => {
  const rng = new Rng(77), ids = RB.species.IDS;
  for (let i = 0; i < 40; i++) {
    const a = rng.pick(ids), b = rng.pick(ids);
    const kid = RB.genome.breed(RB.species.make(a, rng, { sex: 'F', sport: 0 }), RB.species.make(b, rng, { sex: 'M', sport: 0 }), rng);
    const P = RB.pheno.express(kid);
    const { w, rag } = standWorld(P);
    run(w, rag, 3);
    assert.ok(finite(w), a + ' x ' + b + ' went non-finite');
    assert.strictEqual(rag.state, 'stand', a + ' x ' + b + ' fell over standing');
    run(w, rag, 2, () => { rag.vxDes = P.speedMax * 0.6; });
    assert.ok(finite(w) && rag.state === 'stand', a + ' x ' + b + ' fell over walking');
  }
});

test('no bout is decided before it starts: the likelier bird usually wins, but upsets happen', () => {
  // Two gamecocks a little apart (one trained a bit more): over many seeds each wins some, the
  // better one more often. Before luck, small differences like this decided every bout the same way.
  const rng = new Rng(21), T = (k) => ({ muscle: k, reflex: k, lungs: k, courage: k, tough: k });
  let fav = 0, dog = 0, lucky = 0, forms = [];
  for (let p = 0; p < 4; p++) {
    const A = RB.pheno.express(RB.species.make('gamecock', rng, { sex: 'M', sport: 0 }), { train: T(0.15) });
    const B = RB.pheno.express(RB.species.make('gamecock', rng, { sex: 'M', sport: 0 }), { train: T(0.05) });
    const a = RB.economy.winChance(A, B) >= 0.5 ? 0 : 1;
    let w = [0, 0];
    for (let i = 0; i < 20; i++) {
      const f = new RB.fight.Fight({ a: { P: A }, b: { P: B }, seed: 100 + i * 7919 + p * 31 }), r = f.run();
      w[r.winner]++; forms.push(f.fighters[0].form);
      lucky += f.events.filter((e) => e.type === 'hit' && e.lucky).length;
    }
    fav += w[a]; dog += w[1 - a];
    assert.ok(w[0] > 0 && w[1] > 0, 'pair ' + p + ': one bird won all 20 (' + w + ')');
  }
  assert.ok(fav > dog, 'the likelier bird should win more often: ' + fav + ' to ' + dog);
  assert.ok(dog >= 8, 'upsets should happen: ' + dog + ' of 80');
  assert.ok(lucky > 0, 'no lucky shots at all');
  // each bird's day spreads both ways around 1
  assert.ok(forms.some((f) => f > 1.2) && forms.some((f) => f < 0.83), 'form does not spread');
  // and a fixed form is honoured (for checks)
  const P = RB.pheno.express(RB.species.make('chicken', rng, { sex: 'M', sport: 0 }));
  const f = new RB.fight.Fight({ a: { P }, b: { P }, seed: 3, form: [1.5, 0.5] });
  assert.deepStrictEqual(f.fighters.map((x) => x.form), [1.5, 0.5]);
});
