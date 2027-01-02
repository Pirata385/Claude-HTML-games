// The world grows together: in ordinary worlds of the modern age there is somewhere to sail and somewhere to fly to.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Life } from '../src/life/life.js';
import { Traffic, building } from '../src/life/traffic.js';
import { STRIP, harbour } from '../src/life/district.js';
import { railLine } from '../src/life/rails.js';
import { destinations } from '../src/mortal/journey.js';
import { makeWorld } from './_world.mjs';
const worlds = [['x3', 0.7], ['atlas', 0.7], ['isle', 0.7], ['fern', 0.55]].map(([seed, land]) => { const l = new Life(makeWorld(seed, 'medium', { land })); l.seed({ peoples: 'many', beasts: 'none', epoch: 6 }); for (let i = 0; i < 12 * 60; i++) l.advance(1 / 12); for (const t of l.towns) l.ensure(t); const T = new Traffic(l); for (let i = 0; i < 6000; i++) T._lanes(); return { seed, l, T }; });
test('ships go between ports, over water that carries them', () => {
  assert.ok(worlds.filter((q) => q.T.lanes.length).length >= 3, worlds.map((q) => `${q.seed} ${q.T.lanes.length}`).join(', '));
  for (const { seed, l, T } of worlds) for (const q of T.lanes) { let dry = 0; for (let s = 0; s <= q.W.len; s += 2) { const [[x, z]] = q.W.at(s), g = l.w.sample(x, z, 1); if (g.water - g.h < 0.7) dry++; } assert.ok(dry * 2 < q.W.len * 0.02 + 3, `${seed} ${q.a.name}-${q.b.name}: ${dry * 2} m of ${Math.round(q.W.len)} over land`); for (const t of [q.a, q.b]) { const b = harbour(t), d = Math.min(...[0, q.W.len].map((s) => Math.hypot(q.W.at(s)[0][0] - b.x, q.W.at(s)[0][1] - b.z))); assert.ok(d < 52 /* the pier is 34 m long */, `${seed} ${t.name}: the ship waits ${Math.round(d)} m from the quay`); } }
});
test('capitals find room for an airfield, and planes roll on the ground there', () => {
  assert.ok(worlds.filter((q) => q.T.airports().length >= 2).length >= 3, worlds.map((q) => `${q.seed} ${q.T.airports().length}`).join(', '));
  for (const { seed, l, T } of worlds) for (const t of T.airports()) { const [x, z, r] = t.far.strip, h = (u, v = 0) => l.w.sample(t.x + x + Math.cos(r) * u - Math.sin(r) * v, t.z + z + Math.sin(r) * u + Math.cos(r) * v, 1).h, a = h(-STRIP[0]), b = h(STRIP[0]), m = (b - a) / (2 * STRIP[0]); assert.ok(Math.abs(m) < 0.07, `${seed} ${t.name} slopes ${m.toFixed(3)}`); for (let u = -STRIP[0]; u <= STRIP[0]; u += 4) assert.ok(Math.abs(h(u) - a - (u + STRIP[0]) * m) < 2.2, `${seed} ${t.name}: ${(h(u) - a - (u + STRIP[0]) * m).toFixed(1)} m at ${u}`); }
});
test('a passenger finds a ship and a flight', () => { const n = { sea: 0, air: 0 }; for (const { l, T } of worlds) for (const t of l.towns) for (const [kind, b] of [['sea', 'dock'], ['air', 'airport']]) if (kind === 'sea' ? harbour(t) : building(t, b)) n[kind] += destinations(l, T, kind, t).length; assert.ok(n.sea >= 12 && n.air >= 6, JSON.stringify(n)); });
test('nothing crosses a runway: no railway, no road, no house, no field', () => {
  for (const { seed, l, T } of worlds) for (const t of T.airports()) { const [a, b, r] = t.far.strip, c = Math.cos(r), s = Math.sin(r), on = (x, z, e) => { const X = x - t.x - a, Z = z - t.z - b; return Math.abs(X * c + Z * s) < STRIP[0] + e && Math.abs(-X * s + Z * c) < STRIP[1] + e; }, say = `${seed} ${t.name}`; for (const q of l.rails) { const L = railLine(l, q); assert.ok(!L || !L.p.some((p) => on(p[0], p[2], 1)), `${say}: a railway`); } for (const q of l.roads) for (let i = 0; i < q.p.length - 2; i += 2) for (let k = 0; k < 10; k++) assert.ok(!on(q.p[i] + (q.p[i + 2] - q.p[i]) * k / 10, q.p[i + 1] + (q.p[i + 3] - q.p[i + 1]) * k / 10, 0), `${say}: a road`); for (const o of l.towns) { for (const h of o.b) assert.ok(h.t === 'airport' || !on(h.x, h.z, 3), `${say}: ${h.t} of ${o.name}`); for (let i = 0; i < l.fields(o); i++) assert.ok(!on(o.x + o.plan.plots[i][0], o.z + o.plan.plots[i][1], 3), `${say}: a field`); } }
});
