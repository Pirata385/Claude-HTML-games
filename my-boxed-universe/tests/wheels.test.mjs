import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import { Life } from '../src/life/life.js';
import { Hero } from '../src/hero/hero.js';
import { ITEMS } from '../src/mortal/items.js';
import { onRoad } from '../src/life/marks.js';
// A plain at height 10 with a wall at x = 60 (as density), a lake from z = 80 on and a cliff at x = -60.
const flat = (o = {}) => { const h = (x) => (x < -60 && o.cliff ? -20 : 10); return { m: { relief: 60, side: 1024 }, edge: 512, half: 512, inner: 500, floor: -60, wrap: false, sample: (x, z) => ({ h: h(x), h0: h(x), water: z > 80 ? 14 : -50 }), footing: (x) => h(x), density: (x, y) => (y < h(x) || (o.wall && x > 60 && y < 20) ? 1 : -1), height: (x) => h(x), open: () => false }; };
const inp = (o = {}) => ({ mx: 0, mz: 0, up: 0, run: false, jump: false, hold: false, yaw: 0, pitch: 0, ...o });
const go = (h, secs, f, dt = 1 / 60) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...h.step(dt, inp(typeof f === 'function' ? f(t, h) : f))); return ev; };
const car = (w, o = {}) => { const h = new Hero(w, o.env || {}); h.human = true; h.place(0, 0); h.board({ x: 0, z: 0, yaw: o.yaw || 0, ...ITEMS.car.craft }); return h; };
test('a car gathers speed, holds the ground, rolls out and backs up', () => {
  const h = car(flat()); assert.equal(h.mode, 'drive'); go(h, 6, { mz: 1, run: true }); assert.ok(h.speed > 18 && h.speed < 40, `${h.speed}`); assert.ok(h.z < -50, 'forward is where it looks'); assert.ok(Math.abs(h.x) < 0.01 && Math.abs(h.y - 10) < 0.1); go(h, 12, {}); assert.ok(h.speed < 2, `rolls out ${h.speed}`); const z = h.z; go(h, 3, { mz: -1 }); assert.ok(h.z > z + 3, 'backwards');
});
test('steering turns it while it rolls, and not while it stands', () => { const h = car(flat()); go(h, 1, { mx: 1 }); assert.ok(Math.abs(h.boat.yaw) < 1e-6); go(h, 4, { mz: 1, mx: 1 }); assert.ok(h.boat.yaw < -0.8, 'right is clockwise'); assert.ok(h.x > 2); });
test('it stops at walls, at deep water and at people\'s houses, and says how hard', () => {
  let h = car(flat({ wall: true }), { yaw: -Math.PI / 2 }); let ev = go(h, 6, { mz: 1, run: true, yaw: -Math.PI / 2 }); assert.ok(h.x < 60 && h.x > 50, `${h.x}`); assert.ok(ev.some((e) => e.k === 'ram' && e.v > 10));
  h = car(flat(), { yaw: Math.PI }); ev = go(h, 9, { mz: 1, run: true, yaw: Math.PI }); assert.ok(h.z < 82 && h.z > 60, `${h.z}`); assert.ok(ev.some((e) => e.k === 'shore'));
  const o = { x: 0, z: -30, hx: 3, hz: 3, c: 1, s: 0, top: 18, low: 9, id: 'house' }; h = car(flat(), { env: { near: () => [o] } }); ev = go(h, 6, { mz: 1, run: true }); assert.ok(h.z > -27.2 && h.z < -20, `${h.z}`); assert.ok(ev.some((e) => e.k === 'ram' && e.id === 'house'));
});
test('over a cliff it falls and lands hard', () => { const h = car(flat({ cliff: true }), { yaw: Math.PI / 2 }), ev = go(h, 9, { mz: 1, run: true, yaw: Math.PI / 2 }); assert.ok(h.x < -60); assert.ok(Math.abs(h.y + 20) < 0.2, `${h.y}`); assert.ok(ev.some((e) => e.k === 'ram' && e.fall && e.v > 15)); });
test('getting out puts the driver on the ground beside it', () => { const h = car(flat()); go(h, 3, { mz: 1 }); const b = h.boat; h.ashore(); assert.equal(h.boat, null); assert.equal(h.mode, 'walk'); const d = Math.hypot(h.x - b.x, h.z - b.z); assert.ok(d > 1.2 && d < 4, `${d}`); });
const plane = (w) => { const h = new Hero(w); h.human = true; h.place(0, 60); h.board({ x: 0, z: 60, yaw: 0, ...ITEMS.plane.craft }); return h; };
test('a plane needs a run-up, then climbs, turns where one looks and never leaves the box', () => {
  const h = plane(flat()); assert.equal(h.mode, 'pilot'); go(h, 1, { mz: 1, pitch: 0.4 }); assert.ok(!h.boat.air, 'too slow'); go(h, 9, { mz: 1, pitch: 0.35 }); assert.ok(h.boat.air); assert.ok(h.y > 25, `${h.y}`); go(h, 6, { mz: 1, yaw: -1.5 }); assert.ok(Math.abs(Math.atan2(Math.sin(h.boat.yaw + 1.5), Math.cos(h.boat.yaw + 1.5))) < 0.3, `${h.boat.yaw}`); assert.ok(h.vx > 15);
  go(h, 60, { mz: 1, run: true, yaw: -1.5, pitch: 0.6 }); assert.ok(Math.abs(h.x) <= 512 && h.y <= h.ceiling + 1);
});
test('without gas it comes down, and a gentle touch is a landing', () => {
  const h = plane(flat()); go(h, 8, { mz: 1, pitch: 0.3 }); assert.ok(h.boat.air); let ev = []; for (let k = 0; k < 90 && h.boat.air; k++) ev = ev.concat(go(h, 0.5, (t, q) => ({ mz: -1, pitch: q.y > 22 ? -0.18 : -0.04, yaw: 0.9 * Math.floor(k / 9) }))); assert.ok(!h.boat.air, 'down'); assert.ok(ev.some((e) => e.k === 'touch')); assert.ok(!ev.some((e) => e.k === 'ram' && e.wreck)); go(h, 14, { mz: -1 }); assert.ok(h.speed < 3); assert.ok(Math.abs(h.y - 10) < 0.2);
});
test('nose first into the ground, or into a mountain, is a crash', () => { let h = plane(flat()); go(h, 9, { mz: 1, pitch: 0.5 }); let ev = go(h, 8, { mz: 1, run: true, pitch: -1.2 }); assert.ok(ev.some((e) => e.k === 'ram' && e.wreck && e.v > 15)); h = plane(flat({ wall: true })); h.boat.yaw = -Math.PI / 2; h.boat.x = -40; h.x = -40; h.z = h.boat.z = 0; ev = go(h, 8, { mz: 1, yaw: -Math.PI / 2, pitch: 0.02 }); assert.ok(h.x < 61); assert.ok(ev.some((e) => e.k === 'ram')); });
test('cars manage real roads: from town to town without getting stuck', () => {
  const w = makeWorld('x3', 'medium'), l = new Life(w); l.seed({ peoples: 'many', beasts: 'none', epoch: 6 }); for (let i = 0; i < 12 * 40; i++) l.advance(1 / 12); l.decks.sync(true); let n = 0; const T = l.towns.find((t) => t.far && t.plan) || l.ensure(l.towns[0]), s0 = T.plan.streets[0]; assert.ok(onRoad(l, T.x + s0[0], T.z + s0[1])); const q0 = l.lineOf(l.roads[0]), m0 = q0[Math.floor(q0.length / 2)]; assert.ok(onRoad(l, ...m0) && !onRoad(l, m0[0] + 9, m0[1] + 9)); for (const r of l.roads.slice(0, 5)) {
    const p = l.lineOf(r), h = new Hero(w, { deck: (x, z) => l.decks.at(x, z) }); h.human = true; h.place(p[2][0], p[2][1]); h.board({ x: p[2][0], z: p[2][1], yaw: Math.atan2(-(p[3][0] - p[2][0]), -(p[3][1] - p[2][1])), ...ITEMS.car.craft }); let k = 3, stuck = 0, was = 0; for (let t = 0; t < 240 && k < p.length - 2; t += 1 / 30) { while (k < p.length - 2 && Math.hypot(p[k][0] - h.x, p[k][1] - h.z) < 5.5) k++; const want = Math.atan2(-(p[k][0] - h.x), -(p[k][1] - h.z)), e = Math.atan2(Math.sin(want - h.boat.yaw), Math.cos(want - h.boat.yaw)); h.step(1 / 30, inp({ mz: Math.abs(e) > 0.3 ? 0.18 : 0.45, mx: Math.max(-1, Math.min(1, -e * 2.5)) })); assert.ok([h.x, h.y, h.z].every(Number.isFinite)); if (k === was) stuck += 1 / 30; else { was = k; stuck = 0; } if (stuck > 14) break; }
    assert.ok(k >= p.length - 2, `${l.town(r.a).name} to ${l.town(r.b).name}: point ${k} of ${p.length}`); n++; } assert.ok(n >= 3);
});
