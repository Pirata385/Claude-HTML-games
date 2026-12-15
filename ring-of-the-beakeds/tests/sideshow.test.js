// The sideshow's contests, run live (sideshow.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const ST = RB.state, EC = RB.economy, SS = RB.sideshow;

const contest = (S, id, c, seed) => SS.runOut(SS.make(S, id, c, EC.showOfDay(S), seed));

test('your bird meets three of the neighbours\' birds, the same ones all day', () => {
  const S = ST.create(401);
  for (const id of ['dash', 'hop', 'pageant']) {
    const k = SS.make(S, id, S.birds[0], EC.showOfDay(S), 5);
    assert.strictEqual(k.ents.length, 4);
    assert.ok(k.ents[0].me && k.ents[0].c === S.birds[0]);
    for (const e of k.ents.slice(1)) assert.ok(e.c.owner && e.c.at === 'stable' && ST.isAdult(e.c) && !ST.isRetired(e.c) && e.who === RB.stable.ownerName(S, e.c.owner));
    assert.strictEqual(new Set(k.ents.slice(1).map((e) => e.c.owner)).size, 3, 'three different households');
    const again = SS.make(S, id, S.birds[0], EC.showOfDay(S), 99);
    assert.deepStrictEqual(again.ents.map((e) => e.c.id), k.ents.map((e) => e.c.id));
  }
});

test('the contests play out over time, and nothing is settled at the start', () => {
  const S = ST.create(403);
  for (const id of ['dash', 'hop', 'pageant']) {
    const k = SS.make(S, id, S.birds[0], EC.showOfDay(S), 7);
    SS.step(k, 0.5);
    assert.ok(!k.done && !k.ranked, id + ' over at once');
    SS.runOut(k);
    assert.ok(k.done && k.ranked.length === 4 && k.t > 5, id + ' took ' + k.t.toFixed(1) + ' s');
    assert.deepStrictEqual(k.ranked.map((e) => e.place), [1, 2, 3, 4]);
    assert.strictEqual(k.won, k.ranked[0].me);
    // between evenly matched birds the order changes from one running to the next: the luck is
    // drawn as it goes
    const orders = new Set();
    for (let s = 1; s <= 30; s++) {
      const m = SS.make(S, id, S.birds[0], EC.showOfDay(S), s * 7919), e0 = m.ents[0];
      for (const e of m.ents) { e.vt = e0.vt; e.H = e0.H; e.unit = e0.unit; e.base = e0.base; }
      if (id === 'dash') m.rate = SS.DASH / (e0.vt * 0.95) / SS.RUN_FOR;
      orders.add(SS.runOut(m).ranked.map((e) => e.i).join(''));
    }
    assert.ok(orders.size > 3, id + ' nearly always ends the same way: ' + [...orders].join(' '));
  }
});

test('the Dash goes to the fast, High Hop to the springy, the Pageant to the showy', () => {
  const S = ST.create(405), r = new RB.core.Rng(9);
  const ostrich = ST.addBird(S, RB.species.make('ostrich', r, { sex: 'M', sport: 0 })), penguin = ST.addBird(S, RB.species.make('penguin', r, { sex: 'M', sport: 0 }));
  const peacock = ST.addBird(S, RB.species.make('peafowl', r, { sex: 'M', sport: 0 }));
  let fast = 0, slow = 0;
  // (the ostrich beats every slower kind in the field; the neighbours' stables may hold another ostrich, its match)
  const beatsSlower = (k) => { const me = k.ents[0]; return k.ranked.indexOf(me) <= k.ranked.filter((e) => e !== me && (e.P.species.id === me.P.species.id || e.P.speedMax >= me.P.speedMax)).length; };
  for (let s = 1; s <= 20; s++) { if (beatsSlower(contest(S, 'dash', ostrich, s))) fast++; if (contest(S, 'dash', penguin, s).won) slow++; }
  assert.ok(fast >= 15 && slow <= 2, 'ostrich beat the slower birds ' + fast + ' times, penguin won ' + slow);
  // every bird jumps twice; the best jump counts
  const k = contest(S, 'hop', penguin, 3);
  for (const e of k.ents) { assert.strictEqual(e.jumps.length, 2); assert.strictEqual(e.best, Math.max(...e.jumps)); }
  // three judges, a card from 1 to 10 each
  const p = contest(S, 'pageant', peacock, 3);
  for (const e of p.ents) { assert.strictEqual(e.cards.length, 3); assert.ok(e.cards.every((n) => n >= 1 && n <= 10)); assert.strictEqual(e.score, e.cards.reduce((a, b) => a + b, 0)); }
  let shows = 0;
  for (let s = 1; s <= 10; s++) if (contest(S, 'pageant', peacock, s).won) shows++;
  assert.ok(shows >= 6, 'the peacock won only ' + shows + ' pageants');
});

test('the prize is paid only for first place, and everyone\'s record counts the contest', () => {
  const S = ST.create(407), r = new RB.core.Rng(11), c = ST.addBird(S, RB.species.make('ostrich', r, { sex: 'M', sport: 0 }));
  let k;
  for (let s = 1; s < 50; s++) { k = contest(S, 'dash', c, s); if (k.won) break; }
  assert.ok(k.won);
  const m = S.money, rival = k.ents[1].c, shows = rival.shows || 0;
  const out = SS.settle(S, k);
  assert.deepStrictEqual(out, { won: true, prize: k.sh.prize });
  assert.strictEqual(S.money, m + k.sh.prize);
  assert.strictEqual(c.showWins, 1); assert.strictEqual(c.shows, 1);
  assert.strictEqual(rival.shows, shows + 1);
  assert.ok(c.log.some((n) => /first sideshow contest/.test(n.t)));
  const slow = ST.addBird(S, RB.species.make('penguin', r, { sex: 'M', sport: 0 }));
  let l;
  for (let s = 1; s < 50; s++) { l = contest(S, 'dash', slow, s); if (!l.won) break; }
  const m2 = S.money, w = l.ranked[0].c, ww = w.showWins || 0;
  assert.deepStrictEqual(SS.settle(S, l), { won: false, prize: 0 });
  assert.strictEqual(S.money, m2);
  assert.strictEqual(w.showWins, ww + 1);
});
