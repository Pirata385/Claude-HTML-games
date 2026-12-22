import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
import { World } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
import { Hero } from '../src/hero/hero.js';
const macro = generateMacro({ ...defaultParams(), seed: 'x3', size: 'medium', mountains: 0.8 }), make = (env) => { const w = new World(macro, new Edits()); return { w, h: new Hero(w, env) }; };
const IDLE = { mx: 0, mz: 0, up: 0, run: false, jump: false, yaw: 0, pitch: 0 };
const run = (h, secs, input = {}, step = 1 / 30) => { const ev = []; for (let i = 0; i < secs / step; i++) ev.push(...h.step(step, { ...IDLE, ...input, jump: input.jump && i === 0 })); return ev; };
const dry = (w, slope = 0.25, seed = 0) => { for (let i = seed; i < 4000; i++) { const x = Math.sin(i * 12.9) * w.half * 0.7, z = Math.cos(i * 7.3) * w.half * 0.7, s = w.sample(x, z, 1), h = s.h; if (h < s.water + 2 || w.open(x, z)) continue; if (Math.abs(w.height(x + 3, z) - h) < slope * 3 && Math.abs(w.height(x, z + 3) - h) < slope * 3 && Math.abs(w.height(x, z - 40) - h) < slope * 40) return [x, z, h]; } throw new Error('no dry ground'); };
test('falls to the ground, stands on it and walks over it at a steady pace', () => {
  const { w, h } = make(), [x, z, y] = dry(w); h.place(x, z); assert.ok(Math.abs(h.y - y) < 0.2, `${h.y} ${y}`); h.y += 6; run(h, 2); assert.ok(h.ground && Math.abs(h.y - w.height(h.x, h.z)) < 0.25); const [a, b] = [h.x, h.z]; run(h, 3, { mz: 1, yaw: 0 }); const d = Math.hypot(h.x - a, h.z - b); assert.ok(d > 9 && d < 18, `${d} m in 3 s`); assert.ok(Math.abs(h.y - w.footing(h.x, h.z)) < 0.4); run(h, 2, { mz: 1, run: true }); assert.ok(h.speed > 14, `runs at ${h.speed}`);
});
test('jumps, and a second jump in the air turns into flight', () => {
  const { w, h } = make(), [x, z] = dry(w); h.place(x, z); const y0 = h.y; run(h, 0.1, { jump: true }); assert.ok(!h.ground && h.vy > 5); run(h, 0.3); assert.ok(h.y > y0 + 2); run(h, 0.1, { jump: true }); assert.equal(h.mode, 'fly'); const y1 = h.y; run(h, 2); assert.ok(Math.abs(h.y - y1) < 1.5, 'hovers'); run(h, 1, { up: 1 }); assert.ok(h.y > y1 + 8);
});
test('flight breaks the sound barrier once and says so', () => {
  const { w, h } = make(); h.place(-w.half * 0.9, 0); h.fly(true); h.y = w.m.relief * 2; const ev = run(h, 2.6, { mz: 1, run: true, yaw: -Math.PI / 2 }); assert.ok(h.top > 340 || ev.some((e) => e.k === 'mach'), `${h.speed}`); assert.equal(ev.filter((e) => e.k === 'mach').length, 1); assert.ok(h.x > -w.half * 0.9 + 200);
});
test('at speed rock does not stop the flight: it leaves a tunnel, undone in one step', () => {
  const { w, h } = make(); let top = [0, 0, -1e9]; for (let x = -w.half * 0.8; x < w.half * 0.8; x += 12) for (let z = -w.half * 0.8; z < w.half * 0.8; z += 12) { const s = w.height(x, z); if (s > top[2]) top = [x, z, s]; }
  let y = top[2] - 14; const rock = (Y) => { for (let x = top[0] - 6; x <= top[0] + 6; x += 2) if (w.density(x, Y + 1, top[1]) <= 0) return false; return true; }; while (!rock(y)) y -= 1; assert.ok(w.height(top[0], top[1]) - y > 13); const bored = []; const ev = []; h.place(top[0] - 230, top[1]); h.fly(true); h.y = y; h.vx = 180; for (let i = 0; i < 80 && h.x < top[0] + 200; i++) for (const e of h.step(1 / 60, { ...IDLE, mz: 1, run: true, yaw: -Math.PI / 2 })) { ev.push(e.k); if (e.k === 'bore') { bored.push(e); w.edits.act('t', () => w.edits.dig(e.x, e.y, e.z, e.r)); } }
  assert.ok(bored.length > 4, `${bored.length} bites`); assert.ok(h.x > top[0] + 60, 'comes out on the other side'); for (let x = top[0] - 6; x < top[0] + 6; x += 1.5) assert.ok(w.density(x, y + 1, top[1]) < 0, 'the tunnel is open'); assert.equal(w.edits.history.length, 1); w.edits.undo(); assert.ok(w.density(top[0], y + 1, top[1]) > 0);
});
test('walking into a cliff or a pit never ends inside rock', () => {
  const { w, h } = make(); let bad = 0, n = 0; for (let k = 0; k < 12; k++) { const [x, z] = dry(w, 0.6, k * 37); w.edits.dig(x + 6, w.height(x + 6, z) - 2, z, 4); h.place(x, z); h.vy = 0; for (let i = 0; i < 150; i++) { h.step(1 / 30, { ...IDLE, mz: 1, run: k % 2 === 0, yaw: k * 0.7 }); n++; if (w.density(h.x, h.y + 1, h.z) > 0.05 && h.mode !== 'swim') bad++; } } assert.ok(bad / n < 0.01, `${bad} of ${n} steps inside rock`);
});
test('swims at the surface, dives while flying and climbs out', () => {
  const { w, h } = make(); let q; for (let i = 0; i < 9000 && !q; i++) { const x = Math.sin(i * 3.3) * w.half * 0.9, z = Math.cos(i * 1.7) * w.half * 0.9, s = w.sample(x, z, 1); if (s.water - s.h > 6 && w.height(x + 20, z) < s.water - 5) q = [x, z, s.water]; } h.place(q[0], q[1]); run(h, 3); assert.equal(h.mode, 'swim'); assert.ok(Math.abs(h.y + 1.35 - q[2]) < 0.4, `${h.y} ${q[2]}`); run(h, 0.1, { jump: true }); assert.ok(h.vy > 4 || h.mode !== 'swim'); h.fly(true); run(h, 1, { up: -1 }); assert.ok(h.wet && h.y < q[2] - 2, 'under water');
});
test('the cardboard holds: nobody leaves the box or falls through its floor', () => {
  const { w, h } = make(); h.place(0, 0); h.fly(true); const dirs = [[0, 0], [1.57, 0], [3.1, 0.2], [0.4, 1.4], [2, -1.5]]; for (const [yaw, pitch] of dirs) { const ev = []; for (let i = 0; i < 260; i++) for (const e of h.step(1 / 30, { ...IDLE, mz: 1, run: true, yaw, pitch })) { ev.push(e.k); if (e.k === 'bore') w.edits.dig(e.x, e.y, e.z, e.r); } assert.ok(Math.abs(h.x) < w.half && Math.abs(h.z) < w.half && h.y > w.floor && h.y < w.half * 2, `${h.x} ${h.y} ${h.z}`); if (!pitch) assert.ok(ev.filter((k) => k === 'wall').length > 0 && ev.filter((k) => k === 'wall').length < 4, `${yaw}: ${ev.filter((k) => k !== 'bore').join()}`); }
});
test('falling from high up lands with force, and a slow descent simply lands', () => {
  const { w, h } = make(), [x, z] = dry(w); h.place(x, z); h.y += 90; h.mode = 'walk'; h.ground = false; const ev = run(h, 6); const l = ev.find((e) => e.k === 'land'); assert.ok(l && l.v > 25, JSON.stringify(ev)); h.fly(true); h.y = w.height(h.x, h.z) + 5; const soft = run(h, 3, { up: -1 }); assert.equal(h.mode, 'walk'); assert.ok(!soft.some((e) => e.k === 'land' && e.v > 25));
});
test('houses and trunks stop a walk; at speed they are smashed', () => {
  const [x, z] = dry(make().w); const env = { near: () => [{ x: x, z: z - 8, r: 3, top: 1e3, id: 'b' }] }, { h } = make(env); h.place(x, z); run(h, 4, { mz: 1, yaw: 0 }); assert.ok(Math.hypot(h.x - x, h.z - (z - 8)) > 3.2); h.place(x, z + 30); h.fly(true); h.y += 1; h.vz = -120; const ev = []; for (let i = 0; i < 40; i++) ev.push(...h.step(1 / 60, { ...IDLE, mz: 1, run: true })); assert.ok(ev.some((e) => e.k === 'smash' && e.o.id === 'b'));
});
test('a boost held against rock drills through it, even from a standstill', () => {
  const { w, h } = make(), [x, z, y] = dry(w); let Y = y - 13; while (w.density(x, Y, z) < 0 || w.density(x, Y, z - 9) < 0 || w.density(x, Y, z - 14) < 0) Y -= 1; w.edits.dig(x, Y, z, 4); h.place(x, z); h.fly(true); h.y = Y - 1; let bites = 0; for (let i = 0; i < 60; i++) for (const e of h.step(1 / 30, { ...IDLE, mz: 1, run: true })) if (e.k === 'bore') { bites++; w.edits.dig(e.x, e.y, e.z, e.r); } assert.ok(bites > 3 && h.z < z - 25, `${bites} bites, ${z - h.z} m`);
});
test('a boost that points slightly down skims over the ground instead of landing', () => {
  const { w, h } = make(), [x, z] = dry(w); h.place(x, z); h.fly(true); h.y += 1.5; run(h, 1, { mz: 1, run: true, pitch: -0.25 }); assert.equal(h.mode, 'fly'); assert.ok(h.speed > 30, `${h.speed}`); h.place(x, z); h.fly(true); h.y += 3; run(h, 1.2, { mz: 1, pitch: -0.9 }); assert.equal(h.mode, 'walk', 'without a boost a dive lands');
});
test('over level ground a fast flight grazes the surface and digs nothing', () => {
  const { w, h } = make(); let q; for (let i = 0; i < 9000 && !q; i++) { const x = Math.sin(i * 1.3) * 380, z = Math.cos(i * 2.9) * 300, a = w.height(x, z); let ok = a > 2; for (let d = 10; d <= 150 && ok; d += 10) { const s = w.sample(x, z - d, 1); ok = s.h > s.water + 0.5 && Math.abs(s.h - a) < 3.4 && !w.open(x, z - d); } if (ok) q = [x, z]; } assert.ok(q, 'a plain'); h.place(...q); h.fly(true); h.y += 2; h.vz = -90; let bites = 0; for (let i = 0; i < 45; i++) for (const e of h.step(1 / 60, { ...IDLE, mz: 1, run: true, pitch: -0.12 })) if (e.k === 'bore') bites++; assert.equal(bites, 0); assert.equal(h.mode, 'fly'); assert.ok(h.y >= w.height(h.x, h.z) - 0.3);
});
test('the player sets how fast flight can get, and a low limit keeps rock solid', () => {
  const { w, h } = make(); h.place(-w.half * 0.9, 0); h.fly(true); h.y = w.m.relief * 2; h.limit = 60; run(h, 4, { mz: 1, run: true, yaw: -Math.PI / 2 }); assert.ok(h.speed > 52 && h.speed < 62, `${h.speed}`); h.limit = 8; run(h, 3, { mz: 1, run: true, yaw: -Math.PI / 2 }); assert.ok(h.speed < 8.5, `${h.speed}`); run(h, 2, { mz: 1, yaw: -Math.PI / 2 }); assert.ok(h.speed < 8.5, 'also without a boost');
  const q = make(), [x, z, y] = dry(q.w); q.h.place(x, z); q.h.fly(true); q.h.limit = 30; q.h.y = q.w.height(x, z) + 1; let bites = 0; for (let i = 0; i < 90; i++) for (const e of q.h.step(1 / 30, { ...IDLE, mz: 1, run: true, pitch: -1.3 })) if (e.k === 'bore') bites++; assert.equal(bites, 0); void y;
});
