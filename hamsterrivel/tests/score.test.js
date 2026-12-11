const test = require('node:test');
const assert = require('node:assert');
const HR = require('./load')();
const S = HR.Score;

test('Party Run: finishing, first place and kills', () => {
  const pts = S.partyRun({ 1: { finished: true, place: 1, kills: 0 }, 2: { finished: true, place: 2, kills: 2 }, 3: { finished: false, place: 0, kills: 1 } });
  assert.deepStrictEqual({ ...pts }, { 1: 4, 2: 5, 3: 1 });
});

test('Party Run: your own trap never scores', () => {
  const stats = { 1: { finished: false, place: 0, kills: 0 } };
  assert.strictEqual(S.creditKill(stats, 1, 1), false);
  assert.strictEqual(stats[1].kills, 0);
  assert.strictEqual(S.creditKill(stats, 2, 1), true);
  assert.strictEqual(stats[1].kills, 1);
  assert.strictEqual(S.creditKill(stats, 2, 0), false, 'no owner, no credit');
});

test('match ends by points or by runs', () => {
  assert.strictEqual(S.matchOver({ 1: 19, 2: 3 }, 9, { limitType: 'points', limit: 20 }), false);
  assert.strictEqual(S.matchOver({ 1: 20, 2: 3 }, 9, { limitType: 'points', limit: 20 }), true);
  assert.strictEqual(S.matchOver({ 1: 99 }, 4, { limitType: 'runs', limit: 5 }), false);
  assert.strictEqual(S.matchOver({ 1: 0 }, 5, { limitType: 'runs', limit: 5 }), true);
});

test('course points by arrival order', () => {
  assert.deepStrictEqual({ ...S.courseRound([7, 3, 9, 1, 2]) }, { 7: 5, 3: 3, 9: 2, 1: 1, 2: 1 });
});

test('a void death within 3 s of an obstacle hit credits the obstacle owner', () => {
  const w = new HR.World(null, { seed: 3 });
  const a = { id: 1, name: 'A', look: {} }, b = { id: 2, name: 'B', look: {} };
  w.addPlayer(a); w.addPlayer(b);
  w.mode = HR.Modes.party({ seed: 1 });
  w.mode.start(w);
  w.mode.beginRun(w);
  const hb = w.hamOf(2);
  hb.lastHit = { owner: 1, t: w.t, src: 'fan' };
  w.t += 2;
  w.kill(hb, 'void', { kind: 'void' });
  assert.strictEqual(w.mode.stats[1].kills, 1);
  const ha = w.hamOf(1);
  ha.lastHit = { owner: 2, t: w.t - 5, src: 'fan' };
  w.kill(ha, 'void', { kind: 'void' });
  assert.strictEqual(w.mode.stats[2].kills, 0, 'too old: no credit');
});

test('Party Run boxes: the demolition bomb is common, and commoner on a crowded map', () => {
  const share = (placed) => { const r = HR.rng(7); let k = 0; for (let i = 0; i < 2000; i++) if (HR.Modes.rollBox(r, 6, placed).includes('demolish')) k++; return k / 2000; };
  const empty = share(0), crowded = share(15);
  assert.ok(empty > 0.2, 'about one box in four or more: ' + empty);
  assert.ok(crowded > empty + 0.15, 'more when the map is full: ' + crowded);
  const r = HR.rng(3);
  for (let i = 0; i < 500; i++) assert.ok(HR.Modes.rollBox(r, 4, 30).filter((t) => t === 'demolish').length <= 1);
});
