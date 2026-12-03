'use strict';
// The yard: legs that never stretch (thrown, celebrating, getting up), the electronic incubator, the finds
// your birds turn up, keeping a wild visitor your bird beat, and yard birds walking past the truck bed.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const { Rng } = RB.core;
const ST = RB.state, DT = RB.fight.DT;

const stretch = (rag) => Math.max(...rag.legs.map((l) => Math.hypot(rag.ax(l) - l.foot.x, rag.ay(l) - l.foot.y) / rag.P.LL));
const drawnStretch = (rag) => Math.max(...rag.getPose().legs.map((l) => Math.hypot(l.ax - l.fx, l.ay - l.fy) / rag.P.LL));

test('a bird thrown across the yard keeps its legs, gets up only once it has landed, and does not shoot skywards', () => {
  for (const id of ['chicken', 'gamecock', 'heron', 'ostrich', 'flamingo']) {
    const P = RB.pheno.express(RB.species.make(id, new Rng(4), { sport: 0 }));
    const w = new RB.physics.World(); w.box(-4000, 0, 4000, 600);
    const rag = new RB.creature.Rag(w, P, 0, 0, 1);
    const step = () => { rag.control(DT); w.step(DT); rag.post(); };
    for (let i = 0; i < 60; i++) step();
    // picked up and carried high (as in the coop), then let go with a fling
    rag.knockdown(1e6); rag.C.im = 0;
    for (let i = 0; i < 40; i++) { const C = rag.C, ny = C.y + (-200 - i * 8 - C.y) * 0.35; C.vy = (ny - C.y) / DT; C.y = ny; step(); }
    rag.C.im = 1 / rag.C.m; rag.C.vx = 300; rag.C.vy = -700; rag.stateT = 0; rag.downDur = 0.8;
    let worst = 0, drawn = 0, riseY = null, top = 0;
    for (let i = 0; i < 600; i++) {
      const was = rag.state; step();
      worst = Math.max(worst, stretch(rag)); drawn = Math.max(drawn, drawnStretch(rag));
      if (was === 'down' && rag.state === 'rise') riseY = Math.max(rag.H.y, rag.C.y);
      if (riseY !== null) top = Math.min(top, rag.midY());
    }
    assert.ok(worst <= 1.08, id + ': legs stretched to ' + worst.toFixed(2) + 'x');
    assert.ok(drawn <= 1.0001, id + ': drawn legs ' + drawn.toFixed(2) + 'x');
    assert.ok(riseY !== null && riseY > -P.LL - P.TD, id + ': got up from the ground, not from mid-air (' + riseY + ')');
    assert.ok(top > -RB.pose.standHeight(P) - P.TD * 2, id + ': no leap after getting up (' + top.toFixed(0) + ')');
    assert.strictEqual(rag.state, 'stand');
  }
});

test('legs stay their length in bouts and in the winner\'s victory hops (a kick cut short brings its leg home)', () => {
  const ids = Object.keys(RB.species.SPECIES).filter((i) => i !== 'human');
  let worst = 0;
  for (let i = 0; i < 24; i++) {
    const r = new Rng(100 + i), f = new RB.fight.Fight({ a: { P: RB.pheno.express(RB.species.make(r.pick(ids), r, { sport: 0 })) }, b: { P: RB.pheno.express(RB.species.make(r.pick(ids), r, { sport: 0 })) }, seed: i });
    for (let k = 0; k < 20000 && !f.done; k++) { f.step(); for (const F of f.fighters) worst = Math.max(worst, drawnStretch(F.rag)); }
  }
  assert.ok(worst <= 1.0001, 'drawn legs at most their length: ' + worst.toFixed(3));
  // endAct puts a kicking leg back under the body
  const P = RB.pheno.express(RB.species.make('gamecock', new Rng(2), { sport: 0 })), w = new RB.physics.World(); w.box(-4000, 0, 4000, 600);
  const rag = new RB.creature.Rag(w, P, 0, 0, 1);
  rag.legs[0].kick = true; rag.act = { type: 'kick', phase: 2 };
  rag.endAct();
  assert.ok(rag.legs.every((l) => !l.kick));
});

test('the electronic incubator: 2, 4 then 6 eggs, about six hours each, and at once when fully upgraded', () => {
  const IT = RB.items.UPGRADES.eincub;
  assert.strictEqual(IT.at, 'feed'); assert.strictEqual(IT.prices.length, 4, 'bought, then three upgrades');
  const S = ST.create(5); S.time = 9;
  const egg = () => ST.mysteryEgg(S, new Rng(S.nextId));
  const e1 = egg();
  assert.match(ST.incubate(S, e1), /no incubator/);
  S.up.eincub = 1;
  assert.strictEqual(ST.incCap(S), 2);
  assert.strictEqual(ST.incubate(S, e1), ''); assert.strictEqual(ST.incubate(S, egg()), '');
  const extra = egg(); assert.match(ST.incubate(S, extra), /full/);
  S.eggs.splice(S.eggs.indexOf(extra), 1);
  S.up.eincub = 2; assert.strictEqual(ST.incCap(S), 4);
  S.up.eincub = 3; assert.strictEqual(ST.incCap(S), 6); assert.ok(!ST.incInstant(S));
  // the clock: nothing at five hours, both at six
  const n0 = S.birds.length;
  S.time = 14; assert.strictEqual(ST.hatchIncubator(S).length, 0);
  S.time = 15; const out = ST.hatchIncubator(S);
  assert.strictEqual(out.length, 2); assert.strictEqual(S.birds.length, n0 + 2);
  assert.ok(out[0].chick.age === 0 && out[0].chick.origin === 'born' && /mystery egg hatched/.test(out[0].line));
  // a nest egg can go in too, and the night counts the hours: it hatches by morning
  const nest = { id: S.nextId++, g: RB.species.make('duck', new Rng(3), { sport: 0 }), nest: 0, hatch: S.day + 2, mom: 'Duck', dad: 'Duck', momKey: 'duck', dadKey: 'duck', col: '#fff', spot: '#ccc' };
  S.eggs.push(nest); S.time = 23;
  assert.strictEqual(ST.incubate(S, nest), '');
  const back = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(S))));
  assert.deepStrictEqual(back.eggs.map((e) => [e.nest, e.ready]), [['inc', S.day * 24 + 29]], 'kept in a save');
  for (const c of back.birds) c.fed = true;
  const rep = ST.sleep(back);
  assert.ok(rep.lines.some((l) => /hatched in the incubator/.test(l)), rep.lines.join(' | '));
  assert.strictEqual(ST.inIncubator(back).length, 0, 'out of the incubator');
  // fully upgraded: straight out
  S.up.eincub = 4; assert.ok(ST.incInstant(S));
  const e9 = egg(); ST.incubate(S, e9);
  assert.strictEqual(ST.hatchIncubator(S).length, 1);
  // a full coop keeps the egg waiting
  const T = ST.create(6); T.up.eincub = 4;
  while (ST.atHome(T).length < ST.coopCap(T)) ST.addBird(T, RB.species.make('quail', new Rng(T.nextId), { sport: 0 }));
  const w = ST.mysteryEgg(T, new Rng(1)); ST.incubate(T, w);
  const held = ST.hatchIncubator(T);
  assert.ok(held.length === 0 && held.full && T.eggs.includes(w));
  // a sandbox has it fully upgraded from the start
  assert.strictEqual(ST.create(1, { sandbox: true }).up.eincub, 4);
});

test('finds: an item, clothes, money or a mystery egg, each really given; the egg goes to the incubator if it can', () => {
  const S = ST.create(8), r = new Rng(77), seen = {};
  for (let i = 0; i < 300; i++) {
    const money = S.money, inv = JSON.stringify(S.inv), eggs = S.eggs.length, p = ST.curioPrize(S, r);
    seen[p.kind] = (seen[p.kind] || 0) + 1;
    if (p.kind === 'money') assert.strictEqual(S.money, money + p.amount);
    else if (p.kind === 'egg') { assert.strictEqual(S.eggs.length, eggs + 1); assert.ok(p.egg.mystery && p.egg.nest === -1, 'no incubator: the basket'); }
    else { assert.notStrictEqual(JSON.stringify(S.inv), inv, p.kind + ' ' + p.id); assert.ok(p.text); }
    if (p.kind === 'clothes') assert.ok(['hat', 'face', 'neck', 'back', 'feet', 'tail'].includes(RB.items.ITEMS[p.id].kind));
  }
  for (const k of ['item', 'clothes', 'money', 'egg']) assert.ok(seen[k] > 15, k + ': ' + seen[k]);
  // mystery eggs: never a person, never a legend; all sorts of birds
  const kinds = new Set(S.eggs.map((e) => e.momKey));
  assert.ok(!kinds.has('human') && !kinds.has('brahma') && kinds.size > 8, [...kinds].join(','));
  // with an incubator, the egg goes straight in
  S.up.eincub = 1; S.eggs.length = 0;
  const p = ST.curioPrize(S, r, 'egg');
  assert.ok(p.inc && p.egg.nest === 'inc');
  // a sandbox already has endless clothes and feed: its finds are money or eggs (or loot)
  const Z = ST.create(9, { sandbox: true });
  for (let i = 0; i < 40; i++) { const q = ST.curioPrize(Z, r, 'clothes'); assert.ok(q.kind === 'money' || q.kind === 'egg', q.kind); }
});

test('a wild visitor your bird beat can stay: in the coop, or in the truck when the coop is full', () => {
  const S = ST.create(4), champ = S.birds[0], g = RB.species.make('duck', new Rng(5), { sport: 0 });
  const c = ST.keepVisitor(S, g, champ);
  assert.ok(S.birds.includes(c) && c.at === 'home' && c.origin === 'wild' && S.stats.caught === 1);
  assert.ok(c.log.some((n) => /lost a fight to Capitao/.test(n.t)) && champ.log.some((n) => /saw off a wild duck/.test(n.t)));
  while (ST.atHome(S).length < ST.coopCap(S)) ST.addBird(S, RB.species.make('quail', new Rng(S.nextId), { sport: 0 }));
  assert.strictEqual(ST.keepVisitor(S, RB.species.make('goose', new Rng(6), { sport: 0 })).at, 'cage');
});

test('yard birds walk past the truck bed; birds riding in the truck stand on it', () => {
  const P = RB.pheno.express(RB.species.make('chicken', new Rng(4), { sport: 0 }));
  const run = (ghost) => {
    const w = new RB.physics.World(); w.box(-4000, 0, 4000, 600); const bed = w.box(-312, -46, -232, -16); bed.only = true;
    const rag = new RB.creature.Rag(w, P, -500, 0, 1); rag.setGhost(ghost);
    for (let i = 0, n = Math.round(10 / DT); i < n; i++) { rag.vxDes = 60; rag.control(DT); w.step(DT); rag.post(); }
    return rag.midX();
  };
  assert.ok(run(true) > -150, 'a yard bird gets by');
  assert.ok(run(false) < -300, 'the bed is solid for whoever rides in it');
  const w = new RB.physics.World(); const b = w.box(0, -46, 80, -16); b.only = true; w.box(-100, 0, 200, 50);
  assert.strictEqual(w.surfaceAt(40, -60), -46); assert.strictEqual(w.surfaceAt(40, -60, true), 0);
});
