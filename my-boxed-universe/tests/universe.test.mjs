import test from 'node:test';
import assert from 'node:assert/strict';
import { galaxyAt, starsOf, systemOf, bodyOf, bodies, HOME, STARS, GALAXIES } from '../src/cosmos/universe.js';
import { worldOf, KINDS } from '../src/cosmos/planet.js';
const near = (seed, r) => { const l = []; for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) { const g = galaxyAt(seed, x, y); if (g) l.push(g); } return l; };
test('the same seed and address always give the same galaxy, star and planet, and other seeds others', () => {
  for (const id of [HOME, '3.-2.4', '-7.11.9']) assert.deepEqual(bodyOf('box', id), bodyOf('box', id)); assert.notDeepEqual(near('a', 3).map((g) => g.name), near('b', 3).map((g) => g.name)); const a = systemOf('a', '0.0.5'), b = systemOf('b', '0.0.5'); assert.notDeepEqual(a.planets.map((p) => p.name), b.planets.map((p) => p.name));
});
test('there is no edge: far out in any direction there are still galaxies, of every kind', () => {
  for (const [x, y] of [[1e5, 0], [-4e6, 7e6], [12, -9e5]]) { let n = 0; for (let i = 0; i < 25; i++) if (galaxyAt('far', x + i % 5, y + (i / 5 | 0))) n++; assert.ok(n > 8 && n < 25, `${n}`); } const k = new Set(near('kinds', 9).map((g) => g.kind)); assert.deepEqual([...k].sort(), Object.keys(GALAXIES).sort()); for (const g of near('kinds', 4)) { assert.ok(Math.abs(g.x - g.gx) <= 0.5 && Math.abs(g.z - g.gy) <= 0.5); assert.ok(g.r > 0.1 && g.r < 0.5); }
});
test('stars keep their distance, stay in their galaxy and come in every colour', () => {
  const cls = new Set(); for (const g of near('s', 2)) { const l = starsOf('s', g); assert.equal(l.length, g.n); assert.ok(l.length >= 60 && l.length <= 240); for (let i = 0; i < l.length; i++) { const s = l[i]; cls.add(s.cls); assert.ok(Math.hypot(s.x, s.z) <= 112, `${Math.hypot(s.x, s.z)}`); assert.ok(Math.abs(s.y) < 80); for (let j = 0; j < i; j++) assert.ok(Math.hypot(s.x - l[j].x, s.y - l[j].y, s.z - l[j].z) > 3.4); } assert.equal(new Set(l.map((s) => s.name)).size, l.length, 'every star of a galaxy has its own name'); } assert.deepEqual([...cls].sort(), Object.keys(STARS).sort());
});
test('systems: planets on orbits that never touch, hot ones inside and cold ones outside, moons around them', () => {
  let moons = 0, rings = 0, inner = 0, outer = 0, n = 0; for (let s = 0; s < 60; s++) { const q = systemOf('orb', `0.0.${s}`); assert.ok(q.planets.length >= 2 && q.planets.length <= 8); let last = q.star.r; for (const p of q.planets) { const reach = Math.max(p.r, ...p.moons.map((m) => m.orbit + m.r)); assert.ok(p.orbit - reach > last, `${p.id}: ${p.orbit} - ${reach} against ${last}`); last = p.orbit + reach; moons += p.moons.length; rings += p.ring ? 1 : 0; let at = p.r; for (const m of p.moons) { assert.ok(m.orbit - m.r > at); at = m.orbit + m.r; } } inner += q.planets[0].heat; outer += q.planets.at(-1).heat; n++; }
  assert.ok(inner / n > 0.35 && outer / n < -0.35, `${inner / n} ${outer / n}`); assert.ok(moons > 40 && rings > 5);
});
test('worlds of every kind, some with people, some with only beasts, some with only ruins, many with nothing', () => {
  const kind = {}, sorts = { folk: 0, beasts: 0, ruins: 0, dead: 0 }; for (const g of near('v', 3)) for (let s = 0; s < 12; s++) for (const p of bodies(systemOf('v', `${g.id}.${s}`))) { kind[p.kind] = (kind[p.kind] || 0) + 1; if (p.folk !== 'none') { sorts.folk++; assert.ok(p.air && p.life > 0, `${p.id} has people without air or food`); } else if (p.ruins) sorts.ruins++; else if (p.life > 0) sorts.beasts++; else sorts.dead++; if (!p.air) assert.equal(p.life, 0); if (p.kind === 'gas') assert.ok(!p.land_ok); }
  for (const k of Object.keys(KINDS)) assert.ok(kind[k] > 3, `${k}: ${kind[k]}`); for (const [k, v] of Object.entries(sorts)) assert.ok(v > 20, `${k} ${v}`);
});
test('the first world is kind: air, water, people and the beasts of the Earth', () => { for (const s of ['cardboard', 'x', '42', 'zzz']) { const p = bodyOf(s, HOME), w = worldOf(s, p); assert.equal(p.kind, 'garden'); assert.ok(p.air); assert.equal(w.peoples, 'many'); assert.equal(w.beasts, 'all'); assert.equal(w.params.wrap, true); } });
test('every other world has only its own beasts, and a seed of its own', () => { const seeds = new Set(); for (let s = 0; s < 40; s++) for (const p of bodies(systemOf('own', `1.0.${s}`))) { if (!p.land_ok) { assert.equal(worldOf('own', p), null); continue; } const w = worldOf('own', p); assert.equal(w.beasts, 'native'); assert.ok(!seeds.has(w.params.seed)); seeds.add(w.params.seed); assert.equal(w.peoples, p.folk); for (const c of ['sky', 'sea', 'sun']) assert.ok(w.params.planet[c].every((v) => v >= 0 && v <= 2.2), `${c} ${w.params.planet[c]}`); } });
test('an address that leads nowhere gives nothing', () => { for (const id of ['', '0', '0.0', '0.0.9999.1', '0.0.0.40', '0.0.0.0.9', 'x.y.z.w', '0.0.0.-1', null, '0.0.1.5.5.5']) assert.equal(bodyOf('a', id), null, String(id)); });
