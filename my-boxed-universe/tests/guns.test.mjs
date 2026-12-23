import test from 'node:test';
import assert from 'node:assert/strict';
import { trace, scatter, Drum, luck } from '../src/mortal/guns.js';
import { ITEMS, RECIPES } from '../src/mortal/items.js';
import { stockOf } from '../src/mortal/trade.js';
import { Mortal } from '../src/mortal/self.js';
import { Rng } from '../src/core/rng.js';
const body = (x, z, o = {}) => ({ type: 'p', x, y: 0, z, ...o }), E = [0, 1.6, 0], F = [0, -0.02, -1];
test('a shot hits the first body on its line, and nobody beside it or behind the wall', () => {
  const near = body(0.1, -10), far = body(0, -20), aside = body(1.5, -5); let q = trace(E, F, 100, [far, aside, near]); assert.equal(q.a, near); assert.ok(Math.abs(q.d - 10) < 0.6); assert.equal(trace(E, F, 8, [near]).a, null, 'too short'); assert.equal(trace(E, [0, 0.4, -1], 100, [near]).a, null, 'over the head'); assert.equal(trace(E, F, 100, [body(0, 10)]).a, null, 'behind the back');
  for (const o of [{ dead: 1 }, { hide: true }, { pet: {} }, { role: 'friend' }, { gone: 0.2 }, { held: true }]) assert.equal(trace(E, F, 100, [body(0, -10, o)]).a, null, JSON.stringify(o)); const kid = body(0, -6, { kid: true }); q = trace(E, F, 100, [kid, near]); assert.notEqual(q.a, kid, 'a shot never stops in a child');
});
test('pellets spread within their cone', () => { const r = new Rng(3), f = () => r.next(); let far = 0; for (let i = 0; i < 400; i++) { const d = scatter(F, 0.075, f); assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-6); const l = Math.hypot(...F), c = (d[0] * F[0] + d[1] * F[1] + d[2] * F[2]) / l; far = Math.max(far, Math.acos(Math.min(1, c))); } assert.ok(far > 0.04 && far < 0.09, `${far}`); });
test('a gun empties, takes its time to load, and loads only what the bag holds', () => {
  const m = new Mortal({ name: 'A' }), w = { ...ITEMS.revolver }, g = new Drum(); assert.equal(g.left(m, w), 0); assert.equal(g.shoot(m, w), false); m.add('bullet', 8); g.fill(m, w); assert.equal(g.left(m, w), 6); let n = 0; while (g.shoot(m, w)) n++; assert.equal(n, 6); assert.equal(m.count('bullet'), 2); g.fill(m, w); assert.equal(g.left(m, w), 2); assert.ok(g.shoot(m, w)); m.take('bullet', 1); assert.equal(g.left(m, w), 0, 'given away');
});
test('soldiers miss more from afar and at whoever runs', () => { assert.ok(luck(5, 0) > luck(25, 0) && luck(15, 0) > luck(15, 6)); for (const d of [0, 10, 40]) for (const v of [0, 7, 30]) assert.ok(luck(d, v) >= 0.04 && luck(d, v) <= 0.85); });
test('guns, engines and powder belong to the late ages', () => { for (const r of RECIPES) if (ITEMS[r.out].era) assert.ok(r.era >= ITEMS[r.out].era - 1 && r.era >= 5, r.out); const m = new Mortal({ name: 'A' }), r = RECIPES.find((q) => q.out === 'rifle'); m.xp = { ...(m.xp || {}), craft: 1e9 }; m.add('steel', 9); m.add('wood', 9); assert.ok(!m.canMake(r, ['forge'], 4)); if (m.skill('craft') >= r.lvl) assert.ok(m.canMake(r, ['forge'], 5));
  const T = { id: 1 }, seen = (e) => { const s = new Set(); for (const job of ['smith', 'trader', 'fisher']) for (let y = 0; y < 12; y++) for (const [k] of stockOf(T, { key: `t1.${y}`, job }, e, y / 4)) s.add(k); return s; }; for (const k of seen(4)) assert.ok(!ITEMS[k].era, k); const a = seen(5), b = seen(6); for (const k of ['motor', 'revolver', 'rifle', 'shotgun', 'bullet', 'shell', 'steamer']) assert.ok(a.has(k), k); for (const k of ['car', 'pistol', 'plane']) assert.ok(b.has(k), k); assert.ok(!a.has('car') && !a.has('pistol')); });
