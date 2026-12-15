'use strict';
// Time: an hour of the clock every 30 s of play, and only a sandbox game may skip hours or speed the clock up.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const ST = RB.state;

test('the clock: six minutes of day and six of night on a 24-hour clock, at one pace in every game', () => {
  const N = ST.create(3), Z = ST.create(3, { sandbox: true });
  assert.ok(!ST.canSkipTime(N) && ST.canSkipTime(Z), 'only a sandbox game can skip ahead (the clock\'s Wait)');
  // the day (6:00 to 19:00) and the night (19:00 to 6:00) each take six minutes of play
  for (const S of [N, Z]) {
    let secs = 0; S.time = 6;
    while (S.time < 19) { S.time += 0.05 * ST.timeRate(S); secs += 0.05; }
    assert.ok(Math.abs(secs - ST.DAY_SECONDS) < 0.2 && ST.DAY_SECONDS === 360, 'day: ' + secs);
    secs = 0;
    while (S.time < 30) { S.time += 0.05 * ST.timeRate(S); secs += 0.05; }
    assert.ok(Math.abs(secs - ST.NIGHT_SECONDS) < 0.2 && ST.NIGHT_SECONDS === 360, 'night: ' + secs);
  }
  // no speed-up anywhere: a sandbox game runs at the same pace (the map's old x4 / x12 made days five times too fast)
  N.time = 9; Z.time = 9; assert.strictEqual(ST.timeRate(N), ST.timeRate(Z));
  assert.ok(Math.abs(ST.hourSeconds(9) - 360 / 13) < 1e-9 && Math.abs(ST.hourSeconds(22) - 360 / 11) < 1e-9);
  // a day's egg in the fully upgraded incubator (8 times as fast) takes three hours: about a minute and a half of play
  const S = ST.create(4); S.up.eincub = 4; S.time = 9;
  const e = ST.layEgg(S, { id: S.nextId++, g: RB.species.make('quail', new RB.core.Rng(2), { sport: 0 }), nest: -1, mom: 'Quail', dad: 'Quail', col: '#fff', spot: '#ccc' });
  assert.strictEqual(ST.incubate(S, e), '');
  let secs = 0;
  while (!ST.eggReady(S, e)) { S.time += 0.5 * ST.timeRate(S); secs += 0.5; assert.ok(secs < 1000); }
  assert.ok(Math.abs(secs - 3 * 360 / 13) <= 1, secs + ' s');
});
