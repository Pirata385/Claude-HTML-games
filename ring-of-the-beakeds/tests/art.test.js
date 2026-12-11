'use strict';
// How creatures are drawn: a silhouette (the codex's unknown kinds, cut-outs, glows) is one colour all
// over, with no eyes, eyespots, talons or teeth showing in their own colours.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
require('../js/birdart.js');
const { Rng } = RB.core;
const ST = RB.state;

// a stand-in for a canvas context that notes every colour set on it
function recorder() {
  const seen = new Set();
  const ctx = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}),
    set: (o, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') seen.add(v); o[k] = v; return true; },
  });
  return { ctx, seen };
}

test('a silhouette is one colour: every kind, in every pose, the peacock\'s eyespots and an eye\'s white included', () => {
  const { ctx, seen } = recorder(), SIL = '#c9bda3';
  let eyespots = 0;
  for (const id of RB.species.IDS) {
    for (let k = 0; k < 3; k++) {
      const P = RB.pheno.express(RB.species.make(id, new Rng(11 + k), { sport: 0 }));
      if (P.tailFan > 0.8 && P.sheen > 0.6) eyespots++;
      for (const [time, f] of [[0, 1], [0.5, -1]]) {
        const pose = RB.pose.animPose(P, { x: 0, y: 0, f, time, speed: time ? 120 : 0 });
        seen.clear(); RB.art.drawCreature(ctx, P, pose, {});
        assert.ok(seen.size > 2, id + ' in colour');
        seen.clear(); RB.art.drawCreature(ctx, P, pose, { sil: SIL });
        assert.deepStrictEqual([...seen], [SIL], id + ' as a silhouette');
      }
    }
  }
  assert.ok(eyespots > 0, 'some peacocks with eyespots were drawn');
  // and whatever it wears, the vault's mutants, and the roast chicken suit
  const S = ST.create(33);
  S.vault = { keys: true, open: true, roast: 0, nuggets: 0 };
  const birds = [ST.takeMutant(S, 'roast'), ST.takeMutant(S, 'nuggets'), S.birds.find((c) => !c.mutant)];
  const dressed = [{}, {}, { hat: 'tophat', acc: { face: 'shades', neck: 'bowtie', back: 'cape', feet: 'sneakers', tail: 'ribbon' } }, { acc: { body: 'roastsuit', neck: 'medal' } }];
  for (const c of birds) for (const o of dressed) {
    const P = ST.pheno(c), pose = RB.pose.animPose(P, { x: 0, y: 0, f: 1, time: 0.3, speed: 0 });
    seen.clear(); RB.art.drawCreature(ctx, P, pose, Object.assign({ sil: SIL }, o));
    assert.deepStrictEqual([...seen], [SIL], c.name + ' as a silhouette, dressed');
  }
});
