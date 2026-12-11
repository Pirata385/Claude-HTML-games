'use strict';
// The yard: legs that never stretch (thrown, celebrating, getting up), egg clocks, the electronic incubator and its isotope tray, the finds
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

test('the electronic incubator: 2, 4, 6 then 10 eggs, 1.5, 2, 4 then 8 times as fast, and an egg keeps its work when moved or upgraded', () => {
  const IT = RB.items.UPGRADES.eincub;
  assert.strictEqual(IT.at, 'feed'); assert.strictEqual(IT.prices.length, 4, 'bought, then three upgrades');
  const S = ST.create(5); S.time = 9;
  const quail = () => ST.layEgg(S, { id: S.nextId++, g: RB.species.make('quail', new Rng(S.nextId), { sport: 0 }), nest: -1, mom: 'Quail', dad: 'Quail', momKey: 'quail', dadKey: 'quail', col: '#fff', spot: '#ccc' });
  const e1 = quail();
  assert.strictEqual(e1.need, 24, 'a quail egg is a day\'s work');
  assert.match(ST.incubate(S, e1), /no incubator/);
  assert.deepStrictEqual([1, 2, 3, 4].map((l) => { S.up.eincub = l; return [ST.incCap(S), ST.incSpeed(S)]; }), [[2, 1.5], [4, 2], [6, 4], [10, 8]]);
  S.up.eincub = 1;
  const e2 = quail();
  assert.strictEqual(ST.incubate(S, e1), ''); assert.strictEqual(ST.incubate(S, e2), '');
  const extra = quail(); assert.match(ST.incubate(S, extra), /full/);
  S.eggs.splice(S.eggs.indexOf(extra), 1);
  // 1.5 times as fast: a day's work in 16 hours
  assert.ok(Math.abs(ST.eggLeft(S, e1) - 16) < 1e-9, ST.eggLeft(S, e1));
  S.time += 8; assert.ok(Math.abs(ST.eggProgress(S, e1) - 0.5) < 1e-9);
  // the upgrade keeps the half done: 12 hours of work left, twice as fast
  S.up.eincub = 2; for (const e of S.eggs) ST.eggSync(S, e);
  assert.ok(Math.abs(ST.eggLeft(S, e1) - 6) < 1e-9, ST.eggLeft(S, e1));
  S.time += 5.9; assert.ok(!ST.eggReady(S, e1)); assert.deepStrictEqual(ST.readyEggs(S), []);
  S.time += 0.1; assert.ok(ST.eggReady(S, e1) && ST.eggReady(S, e2));
  // ready eggs are told once, and wait: they hatch only when tapped
  assert.deepStrictEqual(ST.readyEggs(S).map((e) => e.id), [e1.id, e2.id]); assert.deepStrictEqual(ST.readyEggs(S), []);
  const n0 = S.birds.length;
  const h = ST.hatchEgg(S, e1);
  assert.ok(h.chick.age === 0 && h.chick.origin === 'born' && /hatched in the incubator/.test(h.line) && S.birds.length === n0 + 1);
  assert.ok(h.chick.log.some((n) => /electronic incubator/.test(n.t)));
  // a nest egg moved in keeps what it has done: a chicken egg a day into its clock, then 8 times as fast
  S.up.eincub = 4;
  const hen = ST.layEgg(S, { id: S.nextId++, g: RB.species.make('chicken', new Rng(3), { sport: 0 }), nest: 0, mom: 'Chicken', dad: 'Chicken', momKey: 'chicken', dadKey: 'chicken', col: '#fff', spot: '#ccc' });
  const need = hen.need;
  assert.ok(need >= 72 && need <= 96, need);
  S.day += 1; assert.ok(Math.abs(ST.eggLeft(S, hen) - (need - 24)) < 1e-9);
  assert.strictEqual(ST.incubate(S, hen), '');
  assert.ok(Math.abs(ST.eggLeft(S, hen) - (need - 24) / 8) < 1e-9, ST.eggLeft(S, hen));
  // kept in a save
  const back = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(S))));
  const hb = back.eggs.find((e) => e.id === hen.id);
  assert.ok(hb.nest === 'inc' && Math.abs(ST.eggLeft(back, hb) - (need - 24) / 8) < 1e-9, 'kept in a save');
  // a night does not hatch it: the morning says it is ready, and it stays an egg until tapped
  for (const c of back.birds) c.fed = true;
  const rep = ST.sleep(back);
  assert.ok(rep.lines.some((l) => /in the incubator is ready to hatch/.test(l)), rep.lines.join(' | '));
  assert.ok(back.eggs.includes(hb) && ST.eggReady(back, hb));
  // a full coop keeps the egg waiting
  const T = ST.create(6); T.up.eincub = 4;
  while (ST.atHome(T).length < ST.coopCap(T)) ST.addBird(T, RB.species.make('quail', new Rng(T.nextId), { sport: 0 }));
  const w = ST.mysteryEgg(T, new Rng(1)); ST.incubate(T, w); T.day += 9;
  assert.ok(ST.eggReady(T, w) && ST.hatchEgg(T, w) === null && T.eggs.includes(w));
  // a sandbox has it fully upgraded from the start
  assert.strictEqual(ST.create(1, { sandbox: true }).up.eincub, 4);
});

test('eggs take as long as the chick will be heavy: a day for Gnat and Fly, three for Feather and Light, three to four for Middle and Heavy, five for Titan and Colossal', () => {
  const r = new Rng(41), seen = new Set();
  for (const id of RB.species.IDS) for (let k = 0; k < 3; k++) {
    const g = RB.species.make(id, r, { sport: 0 }), wc = RB.pheno.express(g).weightClass, h = ST.eggHours(g);
    seen.add(wc);
    if (wc <= 1) assert.strictEqual(h, 24, id);
    else if (wc <= 3) assert.strictEqual(h, 72, id);
    else if (wc <= 5) assert.ok(h >= 72 && h <= 96, id + ' ' + h);
    else assert.strictEqual(h, 120, id);
  }
  for (const wc of [0, 1, 2, 3, 4, 5, 6]) assert.ok(seen.has(wc), 'no species in weight class ' + wc);
  // the heavier, the longer, within Middle and Heavy
  const S = ST.create(2);
  const egg = (id, nest) => ST.layEgg(S, { id: S.nextId++, g: RB.species.make(id, new Rng(5), { sport: 0 }), nest, mom: id, dad: id, col: '#fff', spot: '#ccc' });
  // the nest heat lamp takes a day off a nest egg, never below a day, and nothing off a basket egg
  S.up.incubator = 1;
  assert.strictEqual(egg('quail', 0).need, 24);
  const ch = egg('chicken', 0), chB = egg('chicken', -1);
  assert.strictEqual(ch.need, chB.need - 24);
  // an old save's eggs get a clock: ready the morning they would have hatched
  const o = ST.serialize(S);
  o.eggs = [Object.assign({}, o.eggs[0], { hatch: S.day + 2 })]; delete o.eggs[0].need; delete o.eggs[0].ready; delete o.eggs[0].spd;
  const back = ST.deserialize(o);
  assert.ok(back.eggs[0].need > 0 && back.eggs[0].ready === (S.day + 2) * 24 + 6 && back.eggs[0].hatch === undefined);
});

test('the isotope tray: fitted at the lab, an isotope makes the incubator hot, eggs in it hatch mutated, and it cools off', () => {
  const S = ST.create(9); S.time = 9; S.money = 5000;
  assert.match(ST.fitIsoTray(S), /no incubator/);
  S.up.eincub = 1;
  assert.match(ST.dropIsotope(S), /no isotope tray/);
  assert.strictEqual(ST.fitIsoTray(S), ''); assert.strictEqual(S.money, 5000 - ST.ISOTRAY_PRICE); assert.ok(ST.isoTray(S));
  assert.match(ST.fitIsoTray(S), /already/);
  assert.match(ST.dropIsotope(S), /no glowing isotope/);
  const mk = () => ST.layEgg(S, { id: 77, g: RB.species.make('chicken', new Rng(8), { sport: 0 }), nest: -1, mom: 'Chicken', dad: 'Chicken', col: '#fff', spot: '#ccc' });
  const e = mk(); ST.incubate(S, e);
  ST.give(S, 'isotope', 3);
  assert.strictEqual(ST.dropIsotope(S), ''); assert.strictEqual(S.incRad, ST.ISO_DOSE); assert.strictEqual(e.rad, ST.ISO_DOSE);
  assert.strictEqual(ST.dropIsotope(S), ''); assert.strictEqual(S.incRad, 1); assert.strictEqual(e.rad, 1);
  // the same egg, cold, hatches true; hot, it hatches changed
  const plain = mk(); S.eggs.splice(S.eggs.indexOf(plain), 1);
  const ref = RB.genome.serialize(plain.g);
  S.day += 21;
  const h = ST.hatchEgg(S, e);
  assert.notStrictEqual(RB.genome.serialize(h.chick.g), ref, 'the isotopes changed it');
  assert.ok(h.chick.titles.includes('Hatched glowing') && h.chick.log.some((n) => /hot with isotopes/.test(n.t)));
  // an egg put in while it is still hot catches it; the tray cools a quarter a night
  const later = ST.mysteryEgg(S, new Rng(4)); later.nest = -1; ST.incubate(S, later);
  assert.strictEqual(later.rad, 1);
  for (const c of S.birds) c.fed = true; S.feeder = 99;
  ST.sleep(S); assert.strictEqual(S.incRad, 0.75);
  for (let i = 0; i < 4; i++) { S.feeder = 99; ST.sleep(S); }
  assert.strictEqual(S.incRad, 0);
  // a sandbox fits it for free
  const Z = ST.create(1, { sandbox: true }); const m0 = Z.money;
  assert.strictEqual(ST.fitIsoTray(Z), ''); assert.strictEqual(Z.money, m0);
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
