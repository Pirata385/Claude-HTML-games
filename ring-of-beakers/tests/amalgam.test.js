'use strict';
// The lab's amalgam chamber (several birds' DNA pooled in one beaker, injected to make an amalgam) and
// the sandbox design studio (every trait on a slider, a switch or a pick list).
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const { Rng } = RB.core;
const ST = RB.state, L = RB.lab, GN = RB.genome;

const bird = (S, id, seed, o) => ST.addBird(S, RB.species.make(id, new Rng(seed), Object.assign({ sport: 0 }, o)), { at: 'cage' });
// How many of the pooled genome's gene copies match a copy of this donor's gene.
function share(out, g) {
  let n = 0;
  for (let gi = 0; gi < GN.N_GENES; gi++) {
    const mine = [GN.getGeneBases(g, gi, 'a').join(''), GN.getGeneBases(g, gi, 'b').join('')];
    for (const c of GN.isHemi(out, gi) ? ['a'] : ['a', 'b']) if (mine.includes(GN.getGeneBases(out, gi, c).join(''))) n++;
  }
  return n;
}

test('the pooled genome takes about the same share from every bird, and keeps every oddity and shaped bill', () => {
  const S = ST.create(3, { sandbox: true });
  const list = ['heron', 'duck', 'ostrich', 'quail'].map((id, i) => bird(S, id, 10 + i));
  L.studioSet(list[1].g, 'twoHeadsA', true); L.studioSet(list[1].g, 'twoHeadsB', true);
  L.studioSet(list[2].g, 'teeth', true);
  L.studioSet(list[3].g, 'billShape', 'jaws');
  for (let seed = 1; seed <= 6; seed++) {
    const out = L.mixGenomes(list.map((c) => c.g), new Rng(seed)), each = GN.N_GENES * 2 / list.length;
    for (const c of list) { const n = share(out, c.g); assert.ok(n > each * 0.75 && n < each * 1.6, c.name + ': ' + n + ' of ' + GN.N_GENES * 2); }
    const P = RB.pheno.express(out);
    assert.ok(P.odd.includes('two heads') || P.heads === 2 || GN.switchOn(out, 'twoHeadsA') && GN.switchOn(out, 'twoHeadsB'), 'two heads');
    assert.ok(GN.switchOn(out, 'teeth'), 'teeth');
    assert.strictEqual(GN.billShape(out), 'jaws');
    assert.ok(out.sex === 'M' || out.sex === 'F');
  }
  // two birds: each gene's copies come one from each
  const two = L.mixGenomes([list[0].g, list[2].g], new Rng(9));
  assert.ok(share(two, list[0].g) >= GN.N_GENES * 0.85 && share(two, list[2].g) >= GN.N_GENES * 0.85);
});

test('the chamber: at least 2, no upper limit, people welcome, $150 in a normal game, free in a sandbox; one beaker, all worn out', () => {
  const S = ST.create(4); S.money = 1000;
  const list = ['gamecock', 'duck', 'heron'].map((id, i) => bird(S, id, 20 + i));
  assert.match(L.chamberCheck(list.slice(0, 1)), /at least 2/);
  assert.strictEqual(L.chamberCheck(Array(7).fill(list[0])), '', 'no upper limit');
  const v = L.amalgamate(S, list, new Rng(5));
  assert.strictEqual(typeof v, 'object');
  assert.strictEqual(S.money, 1000 - L.AMALGAM_FEE); assert.strictEqual(L.AMALGAM_FEE, 150);
  assert.ok(v.full && v.amalgam.length === 3 && S.lab.vials.includes(v) && S.lab.amalgams === 1);
  assert.strictEqual(v.name, 'Amalgam of ' + list[0].name + ', ' + list[1].name + ' and ' + list[2].name);
  assert.ok(list.every((c) => c.tired));
  S.money = 100; assert.match(L.amalgamate(S, list, new Rng(5)), /\$/, 'too poor');
  const Z = ST.create(4, { sandbox: true }); Z.money = 0;
  const zs = ['duck', 'goose', 'swan', 'turkey', 'quail'].map((id, i) => bird(Z, id, 30 + i));
  const zv = L.amalgamate(Z, zs, new Rng(1));
  assert.ok(typeof zv === 'object' && Z.money === 0 && zv.name === 'Amalgam of 5 birds');
  // as many as you like: twelve at once
  const many = ['duck', 'goose', 'swan', 'turkey', 'quail', 'chicken', 'heron', 'ostrich', 'emu', 'pheasant', 'gull', 'bantam'].map((id, i) => bird(Z, id, 70 + i));
  const mv = L.amalgamate(Z, many, new Rng(2));
  assert.ok(typeof mv === 'object' && mv.amalgam.length === 12 && mv.name === 'Amalgam of 12 birds');
  // people go in too, and the beaker says creatures
  const p = bird(Z, 'human', 40); p.person = { id: 1 };
  assert.strictEqual(L.chamberCheck([zs[0], p]), '');
  const pv = L.amalgamate(Z, [zs[0], zs[1], zs[2], p], new Rng(4));
  assert.ok(typeof pv === 'object' && pv.amalgam.some((d) => d.person) && pv.name === 'Amalgam of 4 creatures' && p.tired);
  const t = bird(Z, 'chicken', 90);
  L.inject(Z, pv, t, false);
  assert.ok(t.amalgam.length === 4 && t.log.some((n) => /amalgam of 4 creatures/.test(n.t)));
});

test('injected, the beaker makes an amalgam: a creature or an egg, named after what it looks like, no parents', () => {
  const S = ST.create(5, { sandbox: true });
  const list = ['heron', 'duck', 'ostrich'].map((id, i) => bird(S, id, 50 + i));
  const v = L.amalgamate(S, list, new Rng(3));
  const t = bird(S, 'chicken', 60);
  t.momKey = t.dadKey = 'chicken'; t.mom = t.dad = 'Chicken';
  const pv = L.preview(S, v, t, false);
  assert.ok(pv.full && pv.amalgam);
  L.inject(S, v, t, false);
  assert.deepStrictEqual(t.amalgam.map((d) => d.name), list.map((c) => c.name));
  assert.ok(!t.momKey && !t.dadKey && !t.mom && !t.dad);
  assert.ok(ST.kind(t).endsWith(' amalgam'), ST.kind(t));
  assert.ok(t.log.some((n) => /became an amalgam of 3 birds/.test(n.t)) && S.lab.vials.includes(v), 'noted; the beaker is kept');
  // kept in a save
  const back = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(S))));
  assert.strictEqual(back.birds.find((c) => c.id === t.id).amalgam.length, 3);
  // an egg: it hatches as one
  const e = { id: S.nextId++, g: RB.species.make('duck', new Rng(2), { sport: 0 }), nest: 0, hatch: S.day, mom: 'Duck', dad: 'Duck', momKey: 'duck', dadKey: 'duck', col: '#fff', spot: '#ccc' };
  S.eggs.push(e);
  L.inject(S, v, e, true);
  assert.ok(e.amalgam && e.mom === 'Amalgam' && !e.momKey);
  const chick = ST.hatchEgg(S, e).chick;
  assert.ok(chick.amalgam.length === 3 && ST.kind(chick).endsWith(' amalgam') && !chick.momKey);
  // its young are ordinary crosses
  assert.ok(ST.kindKey(chick));
});

test('the design studio: sliders land where they are put, switches, pick lists and bill shapes, sex', () => {
  const g = RB.species.make('chicken', new Rng(7), { sport: 0 });
  for (const def of GN.TRAIT_LIST) {
    const k = L.studioKind(def);
    if (k === 'slide') for (const v of [0, 0.25, 0.5, 0.9, 1]) {
      L.studioSet(g, def.id, v);
      assert.ok(Math.abs(L.studioGet(g, def.id) - v) < 0.05, def.id + ' ' + v + ' -> ' + L.studioGet(g, def.id).toFixed(3));
    } else if (k === 'switch') {
      L.studioSet(g, def.id, true); assert.strictEqual(L.studioGet(g, def.id), true, def.id + ' on');
      L.studioSet(g, def.id, false); assert.strictEqual(L.studioGet(g, def.id), false, def.id + ' off');
    } else if (k === 'pick') {
      for (let i = 0; i < L.PICKS[def.id].length; i++) { L.studioSet(g, def.id, i); assert.strictEqual(L.studioGet(g, def.id), i, def.id + ' ' + i); }
    } else for (const sh of L.SHAPES) { L.studioSet(g, def.id, sh); assert.strictEqual(L.studioGet(g, def.id), sh); }
  }
  // the numbers mean what they say
  L.studioSet(g, 'size', 1); const big = RB.pheno.express(g).weightKg;
  L.studioSet(g, 'size', 0); const small = RB.pheno.express(g).weightKg;
  assert.ok(big > small * 10, big + ' vs ' + small);
  L.studioSet(g, 'twoHeadsA', true); L.studioSet(g, 'twoHeadsB', true);
  assert.ok(RB.pheno.express(g).odd.some((o) => /head/.test(o)), RB.pheno.express(g).odd.join(','));
  // sex, both ways, on a bare genome
  L.studioSex(g, 'F'); assert.strictEqual(RB.pheno.express(g).sex, 'F');
  L.studioSex(g, 'M'); assert.strictEqual(RB.pheno.express(g).sex, 'M');
  const o = GN.Z_CHR * GN.CHR_LEN;
  for (let i = 0; i < GN.CHR_LEN; i++) assert.strictEqual(g.b[o + i], g.a[o + i], 'a new male has two copies of his Z');
});

test('applying a design: sandbox games only; the creature is named after what it is now', () => {
  const N = ST.create(6), c = bird(N, 'chicken', 70);
  assert.match(L.studioApply(N, c, GN.clone(c.g)), /sandbox/);
  const S = ST.create(6, { sandbox: true }), b = bird(S, 'chicken', 71);
  b.momKey = b.dadKey = 'chicken';
  const g = RB.species.make('ostrich', new Rng(3), { sport: 0 });
  assert.strictEqual(L.studioApply(S, b, g), '');
  assert.ok(b.g !== g, 'a copy of the design');
  assert.strictEqual(ST.pheno(b).species.id, 'ostrich');
  assert.ok(/ostrich/i.test(ST.kind(b)), ST.kind(b));
  assert.ok(b.log.some((n) => /design studio/.test(n.t)));
  // a netted person redesigned into a bird is no longer that person
  const p = bird(S, 'human', 72); p.person = { id: 99, name: 'Zé' }; p.clothes = { hat: null };
  let sold = 0; const keep = ST.soldPerson; ST.soldPerson = () => { sold++; };
  try { L.studioApply(S, p, RB.species.make('duck', new Rng(4), { sport: 0 })); } finally { ST.soldPerson = keep; }
  assert.ok(sold === 1 && p.person === null && p.clothes === null);
});
