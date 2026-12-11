'use strict';
// Time: an hour of the clock every 30 s of play, and only a sandbox game may skip hours or speed the clock up.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const ST = RB.state;

test('hours pass as they come in a normal game; only a sandbox game can skip or speed them up', () => {
  const N = ST.create(3), Z = ST.create(3, { sandbox: true });
  assert.strictEqual(ST.HOUR_SECONDS, 30);
  assert.ok(!ST.canSkipTime(N) && ST.canSkipTime(Z));
  // a normal game ignores any speed-up asked for (one left over from a sandbox game, say)
  for (const sp of [undefined, 1, 4, 12]) assert.strictEqual(ST.timeRate(N, sp), 1 / 30);
  assert.strictEqual(ST.timeRate(Z, 1), 1 / 30); assert.strictEqual(ST.timeRate(Z, 12), 12 / 30);
  // a day's egg in the fully upgraded incubator (8 times as fast) takes three hours: a minute and a half of play
  const S = ST.create(4); S.up.eincub = 4; S.time = 9;
  const e = ST.layEgg(S, { id: S.nextId++, g: RB.species.make('quail', new RB.core.Rng(2), { sport: 0 }), nest: -1, mom: 'Quail', dad: 'Quail', col: '#fff', spot: '#ccc' });
  assert.strictEqual(ST.incubate(S, e), '');
  let secs = 0;
  while (!ST.eggReady(S, e)) { S.time += 0.5 * ST.timeRate(S, 12); secs += 0.5; assert.ok(secs < 1000); }
  assert.ok(Math.abs(secs - 90) <= 0.5, secs + ' s');
});
