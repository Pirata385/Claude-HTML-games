'use strict';
// Kicks are aimed leaps: a jumping bird works out how high and how far to jump so its foot meets the
// target, low birds included (penguins, gulls, frigatebirds, ducks, quail), then misjudges it a little.
// It lands most kicks, never every one, and never misses more than half.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const { Rng } = RB.core;

// Kicks thrown by side 0 and how many landed, over a few headless bouts.
function kicks(atk, def, n, seed) {
  let sw = 0, hit = 0, dodged = 0;
  for (let i = 0; i < n; i++) {
    const r = new Rng((seed || 1000) + i * 31 + atk.length * 7 + def.length);
    const A = RB.pheno.express(RB.species.make(atk, r, { sex: 'M', sport: 0 }), { age: 40 });
    const B = RB.pheno.express(RB.species.make(def, r, { sex: 'M', sport: 0 }), { age: 40 });
    const f = new RB.fight.Fight({ a: { P: A, name: 'A' }, b: { P: B, name: 'B' }, mode: 'pit', seed: 77 + i * 13, timeLimit: 60 });
    f.run();
    for (const e of f.events) {
      if (e.side !== 0) continue;
      if ((e.type === 'swing' && e.how === 'kick') || e.type === 'flykick') sw++;
      if (e.type === 'hit' && e.weapon === 'foot') hit++;
      if (e.type === 'moveMiss' && (e.id === 'spur' || e.id === 'talon')) dodged++; // the foot got there, and the foe sidestepped it
    }
  }
  return { sw, hit, dodged, rate: hit / Math.max(1, sw) };
}

test('the leap is worked out from the target: a low one gets a low hop, a high one a higher leap', () => {
  const P = RB.pheno.express(RB.species.make('gamecock', new Rng(5), { sex: 'M', sport: 0 }), { age: 40 });
  const f = new RB.fight.Fight({ a: { P }, b: { P: RB.pheno.express(RB.species.make('penguin', new Rng(6), { sport: 0 })) }, mode: 'pit', seed: 3 });
  const rag = f.fighters[0].rag, leg = rag.legs[(P.legPairs - 1) * 2], x = rag.midX() + rag.f * P.TL * 1.2;
  const low = rag.aimLeap({ x, y: -4 }, leg, null, true), high = rag.aimLeap({ x, y: -P.LL * 2.2 }, leg, null, true);
  assert.ok(low.vy < high.vy * 0.75, 'lower target, lower leap: ' + low.vy.toFixed(0) + ' vs ' + high.vy.toFixed(0));
  assert.ok(high.vy <= P.jumpV + P.flapV + 1e-6, 'never higher than its legs and a wingbeat allow');
  assert.ok(Math.sign(low.vx) === rag.f && Math.sign(high.vx) === rag.f, 'towards the target');
  // and the foot is timed to strike as the hip arrives, not straight off the ground
  const far = rag.aimLeap({ x: rag.midX() + rag.f * P.TL * 3, y: -4 }, leg, null, true);
  assert.ok(far.ts > low.ts, 'a farther target is met later in the leap');
});

test('jumping birds land most kicks on low or slow birds, but not all, and never miss more than half', () => {
  const pairs = [['gamecock', 'gull'], ['gamecock', 'quail'], ['gamecock', 'duck'], ['crane', 'gull'], ['crane', 'frigatebird'], ['crane', 'quail'], ['secretary', 'quail'], ['roadrunner', 'penguin']];
  let sw = 0, hit = 0;
  for (const [a, d] of pairs) {
    const k = kicks(a, d, 8);
    assert.ok(k.sw >= 8, a + ' kicks at a ' + d + ' (' + k.sw + ')');
    assert.ok(k.rate >= 0.5, a + ' lands at least half its kicks on a ' + d + ': ' + k.hit + '/' + k.sw);
    sw += k.sw; hit += k.hit;
  }
  // these used to miss a gull, a duck or a quail more often than not (a gamecock landed 9% on a quail)
  assert.ok(hit / sw < 0.95, 'the leap is judged by eye: some kicks miss (' + hit + '/' + sw + ')');
  assert.ok(hit / sw > 0.65, 'most land (' + hit + '/' + sw + ')');
});

test('the misses come from the judging, not the aim: with a perfect eye nearly every kick on a low bird lands', () => {
  const was = RB.fight.kickErr();
  try {
    RB.fight.setKickErr(0);
    let sw = 0, hit = 0;
    // a spur strike the foe sidesteps still met the target: the miss is the foe's doing, not the aim's
    for (const [a, d] of [['gamecock', 'quail'], ['crane', 'gull'], ['gamecock', 'gull']]) { const k = kicks(a, d, 3); sw += k.sw; hit += k.hit + k.dodged; }
    assert.ok(hit / sw > 0.9, 'aimed leaps meet the target: ' + hit + '/' + sw);
  } finally { RB.fight.setKickErr(was); }
});
