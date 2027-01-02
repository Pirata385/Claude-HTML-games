// Under water: how a body goes down and comes back, and how long its air lasts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import { Hero } from '../src/hero/hero.js';
import { FLOAT, mayDive, paceOf, drowned } from '../src/hero/dive.js';
import { AIR, LOSS, airMost, breathe, gilled, strokeOf } from '../src/mortal/lungs.js';
import { Mortal } from '../src/mortal/self.js';
import { CULTURES } from '../src/life/names.js';
import { raceOf } from '../src/life/races.js';
const IDLE = { mx: 0, mz: 0, up: 0, run: false, jump: false, yaw: 0, pitch: 0 }, run = (h, secs, input = {}) => { const ev = []; for (let i = 0; i < secs * 30; i++) ev.push(...(h.step(1 / 30, { ...IDLE, ...input, jump: input.jump && i === 0 }) || [])); return ev; };
const w = makeWorld('cardboard', 'small', { gen: 2 }), spot = (deep) => { for (let i = 0; i < 9000; i++) { const x = Math.sin(i * 3.3) * w.half * 0.85, z = Math.cos(i * 1.7) * w.half * 0.85, s = w.sample(x, z, 1); if (s.water - s.h > deep && s.water - s.h < deep + 8) return [x, z, s.water, s.h]; } throw new Error('no sea'); };
const body = (human, deep = 20) => { const h = new Hero(w, {}), [x, z, top, bed] = spot(deep); h.human = human; h.place(x, z); return { h, top, bed }; };
test('it floats by itself, goes under on purpose, and stays where it is down there', () => {
  for (const human of [true, false]) { const { h, top } = body(human); run(h, 2); assert.equal(h.mode, 'swim'); assert.ok(!h.dived && Math.abs(h.y - (top - FLOAT)) < 0.05, `floats at ${h.y - top}`); run(h, 3, { up: -1 }); assert.ok(h.dived && h.y < top - 5, `${h.y - top}`); const y = h.y; run(h, 3); assert.ok(h.dived && Math.abs(h.y - y) < (human ? 1.2 : 2), 'it does not sink or rise'); }
});
test('it swims where the eyes look, and never through the ground', () => {
  const { h, top } = body(true); run(h, 1); run(h, 4, { mz: 1, pitch: -1 }); assert.ok(h.dived && h.y < top - 4); const [x, z, y] = [h.x, h.z, h.y]; run(h, 2, { mz: 1, pitch: 0.1 }); assert.ok(Math.hypot(h.x - x, h.z - z) > 2.5 && h.y > y - 1); run(h, 40, { up: -1 }); const s = w.sample(h.x, h.z, 1); assert.ok(h.y > s.h - 0.15 && h.y < s.h + 0.6, `${h.y} over ${s.h}`); assert.ok(h.dived);
});
test('the way back up ends at the surface, and a jump leaves the water only from there', () => {
  const { h, top } = body(true); run(h, 1); run(h, 4, { up: -1 }); run(h, 0.2, { jump: true }); assert.ok(h.dived, 'nobody jumps under water'); run(h, 20, { up: 1 }); assert.ok(!h.dived && Math.abs(h.y - (top - FLOAT)) < 0.1, `${h.y - top}`); run(h, 0.15, { jump: true }); assert.ok(h.vy > 2);
});
test('there is no diving in a puddle, from a boat or on a horse', () => { const { h } = body(true); assert.ok(mayDive(h)); h.boat = {}; assert.ok(!mayDive(h)); h.boat = null; h.mount = { realm: 'land' }; assert.ok(!mayDive(h)); h.mount = { realm: 'sea' }; assert.ok(mayDive(h)); });
test('haste is faster, a god far faster, and somebody made for the sea as fast as he is', () => { const h = { human: true }; assert.ok(paceOf(h, true) > paceOf(h, false)); assert.ok(paceOf({ human: false }, true) > 20); assert.equal(paceOf({ human: true, star: { swim: 12 } }, true), 12); });
test('the mouth is what counts', () => { const [x, z, top, bed] = spot(10); assert.ok(!drowned(w, x, top - FLOAT, z)); assert.ok(drowned(w, x, top - 3, z)); assert.ok(drowned(w, x, bed, z)); assert.ok(!drowned({ indoor: true }, 0, -9, 0)); });
// ---- air
const one = (o = {}) => new Mortal({ name: 'Tam', sex: 0, age: 20, cul: 0, roll: 0.4, ...o }), lasts = (m, e) => { let t = 0; const said = new Set(); while (!(breathe(m, 0.1, { under: true, ...e }, (k) => said.add(k)) > 0) && t < 900) t += 0.1; return { t, said }; };
test('three quarters of a minute, more at rest, less in a hurry, and a warning in time', () => {
  const calm = lasts(one(), {}), rest = lasts(one(), { still: true }), fast = lasts(one(), { sprint: true }); assert.ok(Math.abs(calm.t - AIR) < AIR * 0.25, `${calm.t}`); assert.ok(rest.t > calm.t * 1.3 && fast.t < calm.t * 0.7); assert.ok(calm.said.has('airless') && calm.said.has('drowning')); assert.ok(strokeOf({ still: true }) === 0 && strokeOf({ sprint: true }) > strokeOf({}));
});
test('without air it hurts until one comes up, and a few breaths fill the lungs again', () => { const m = one(); m.air = 0; assert.ok(Math.abs(breathe(m, 1, { under: true }, () => {}) - LOSS) < 1e-9); for (let i = 0; i < 30; i++) assert.equal(breathe(m, 0.1, { under: false }, () => {}), 0); assert.equal(m.air, airMost(m)); });
test('gills, the sea in the blood and gods need none', () => { const m = one(), g = one(); g.perks.gills = true; assert.ok(!gilled(m) && gilled(g) && gilled({ divine: true, perks: {} })); assert.equal(lasts(g, {}).t > 800, true); assert.equal(lasts(one(), { home: true }).t > 800, true); });
test('a drowning mortal dies in the end, and it is called by its name', () => { const m = one(), ev = []; for (let i = 0; i < 400 && !m.dead; i++) ev.push(...m.tick(0.5, { swim: true, under: true })); assert.ok(m.dead, 'nobody lives for ever down there'); assert.ok(ev.some((e) => e.k === 'drowning')); });
test('every people has lungs of its own', () => { for (let i = 0; i < CULTURES.length; i++) { const m = one({ cul: i }); assert.ok(airMost(m) >= AIR * 0.6 && airMost(m) <= AIR * 3, `${raceOf(i).id} ${airMost(m)}`); } });
