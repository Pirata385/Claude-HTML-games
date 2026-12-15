'use strict';
// Fishing, reworked (angling.js): the Great Cormorant, the fishing numbers, lake and sea catches, the
// boat and its cabin.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
require('../js/birdart.js');
const { Rng } = RB.core;

// a stand-in for a canvas context that notes every colour set on it
function recorder() {
  const seen = new Set();
  const ctx = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}),
    set: (o, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') seen.add(v); o[k] = v; return true; },
  });
  return { ctx, seen };
}

test('the Great Cormorant: a kind of its own beside the old Cormorant, with its white cheek, yellow gape, green eye and bronze scaled wings, by lakes and the coast', () => {
  const SP = RB.species.SPECIES;
  assert.ok(SP.greatcormorant && SP.cormorant, 'both kinds');
  assert.strictEqual(SP.greatcormorant.name, 'Great Cormorant');
  for (let s = 1; s <= 10; s++) {
    const P = RB.pheno.express(RB.species.make('greatcormorant', new Rng(s), { sport: 0, sex: s % 2 ? 'M' : 'F' }));
    assert.strictEqual(P.species.id, 'greatcormorant', 'seed ' + s);
    assert.ok(P.species.pure, 'seed ' + s + ' is pure');
    assert.ok(P.canFly && P.web >= 0.8, 'a flying diver with webbed feet');
    const old = RB.pheno.express(RB.species.make('cormorant', new Rng(s), { sport: 0 }));
    assert.strictEqual(old.species.id, 'cormorant', 'the old one is still itself');
    assert.ok(!old.look, 'and keeps its plain face');
  }
  // drawn: the cheek, the gape, the iris and the edges of its wing feathers in their own colours
  const P = RB.pheno.express(RB.species.make('greatcormorant', new Rng(3), { sport: 0, sex: 'M' }));
  const { ctx, seen } = recorder();
  ctx.olPass = false; // (a real canvas has none outside the outline pass)
  RB.art.drawCreature(ctx, P, RB.pose.animPose(P, { x: 0, y: 0, f: 1, time: 0, speed: 0 }), {});
  for (const k of ['cheek', 'gape', 'iris', 'scale']) assert.ok(seen.has(P.css[k]), k + ' is drawn');
  // where it lives: lakes (wetland) and the coast; and kept out of the sea's old random picks
  const F = RB.world.FAUNA, lives = Object.keys(F).filter((b) => F[b].day.some((e) => e[0] === 'greatcormorant'));
  assert.ok(lives.includes('coast') && lives.includes('wetland'), lives.join());
  assert.ok(RB.sea.LATE.includes('greatcormorant'));
});
