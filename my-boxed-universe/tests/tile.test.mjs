import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
import { World } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
import { mayOpen, gapes, buildTile, RES, leafLevel } from '../src/terrain/tile.js';
import { PROP_COUNT } from '../src/plants/types.js';
const macro = generateMacro({ ...defaultParams(), seed: 'lamp', size: 'small' }), w = new World(macro, new Edits()), LEAF = leafLevel(512);
const V = (t, i) => [t.x0 + t.pos[i * 3], t.pos[i * 3 + 1], t.z0 + t.pos[i * 3 + 2]];

test('leaf tiles are 32 m wide at every world size', () => { assert.equal(LEAF, 4); assert.equal(leafLevel(32768), 10); });
test('a height tile covers its square and has no broken numbers', () => {
  const t = buildTile(w, 2, 1, 3, {}); assert.equal(t.size, 128); for (const v of t.pos) assert.ok(Number.isFinite(v)); for (const i of t.idx) assert.ok(i < t.pos.length / 3);
  assert.equal(Math.max(...t.pos.slice(0, (RES + 1) ** 2 * 3).filter((_, i) => i % 3 === 0)), 128); assert.ok(t.max >= t.min);
});
test('neighbouring tiles agree on their shared edge', () => {
  const a = buildTile(w, 3, 2, 2, {}), b = buildTile(w, 3, 3, 2, {}), n = RES + 1;
  for (let j = 0; j < n; j++) assert.ok(Math.abs(a.pos[(j * n + RES) * 3 + 1] - b.pos[(j * n) * 3 + 1]) < 1e-4);
});
const findHill = () => { let best = null, bh = 0; for (let i = 1; i < 15; i++) for (let j = 1; j < 15; j++) { const x = -256 + i * 32 + 16, z = -256 + j * 32 + 16, s = w.sample(x, z, 1); if (s.h > bh && s.water < s.h - 6) { bh = s.h; best = [i, j, x, z, s.h]; } } return best; };
const [hi, hj, hx, hz, hh] = findHill();
const dug = new World(macro, new Edits()); dug.edits.begin(); for (let k = 0; k < 5; k++) dug.edits.dig(hx + 13 + k * 1.5, hh - 3 - k * 2, hz, 5); dug.edits.commit();
const quant = (p) => p.map((v) => Math.round(v * 1000)).join(',');
test('volume columns are closed: open edges exist only on the column border', () => {
  for (const world of [w, dug]) {
    const t = buildTile(world, LEAF, hi, hj, { vol: true }); assert.ok(t.idx.length > 1000); const edges = new Map();
    for (let q = 0; q < t.idx.length - (t.ore || 0) * 3; q += 3) for (let e = 0; e < 3; e++) { const a = t.idx[q + e], b = t.idx[q + (e + 1) % 3], k = a < b ? a * 1e6 + b : b * 1e6 + a; edges.set(k, (edges.get(k) || 0) + 1); }
    let bad = 0; for (const [k, c] of edges) if (c % 2) { const a = Math.floor(k / 1e6), b = k % 1e6, on = (i) => t.pos[i * 3] <= 0.001 || t.pos[i * 3] >= 31.999 || t.pos[i * 3 + 2] <= 0.001 || t.pos[i * 3 + 2] >= 31.999; if (!on(a) || !on(b)) bad++; } assert.equal(bad, 0);
  }
});
test('volume columns meet their neighbour exactly, through a dug tunnel too', () => {
  const a = buildTile(dug, LEAF, hi, hj, { vol: true }), b = buildTile(dug, LEAF, hi + 1, hj, { vol: true }), set = new Set(), X = a.x0 + 32; for (let i = 0; i < a.pos.length / 3; i++) set.add(quant(V(a, i)));
  const y0 = Math.max(a.bottom, b.bottom) + 3; let shared = 0, miss = 0; for (let i = 0; i < b.pos.length / 3; i++) { const p = V(b, i); if (p[0] <= X && p[1] > y0 && p[2] > b.z0 + 1 && p[2] < b.z0 + 31) { if (set.has(quant(p))) shared++; else miss++; } }
  assert.ok(shared > 25, `shared ${shared}`); assert.equal(miss, 0);
});
test('the volume surface follows the height field', () => {
  const t = buildTile(w, LEAF, hi, hj, { vol: true }); let n = 0; for (let i = 0; i < t.pos.length / 3; i += 7) { const [x, y, z] = V(t, i), h = w.height(x, z); if (Math.abs(y - h) < 1.2) n++; } assert.ok(n > 100, String(n));
});
test('trees stand on dry ground inside the box, and far tiles use a subset of near ones', () => {
  const near = new Set(); let total = 0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const t = buildTile(w, 4, 4 + i, 4 + j, {}); assert.equal(t.start.length, PROP_COUNT + 1); for (let q = 0; q < t.start[13]; q++) { const o = q * 8; near.add(`${t.props[o].toFixed(2)},${t.props[o + 2].toFixed(2)}`); const s = w.sample(t.props[o], t.props[o + 2], 1); assert.ok(s.h > s.water, 'tree in water'); total++; } }
  assert.ok(total > 20, `trees ${total}`); const far = buildTile(w, 2, 1, 1, {}); let hit = 0, all = 0; for (let q = 0; q < far.start[13]; q++) { const o = q * 8; all++; if (near.has(`${far.props[o].toFixed(2)},${far.props[o + 2].toFixed(2)}`)) hit++; }
  assert.ok(all > 3 && hit / all > 0.95, `${hit}/${all}`);
});
test('faces look the same way as their normals', () => {
  for (const t of [buildTile(w, 3, 2, 2, {}), buildTile(dug, LEAF, hi, hj, { vol: true })]) {
    let good = 0, all = 0; const p = (i) => [t.pos[i * 3], t.pos[i * 3 + 1], t.pos[i * 3 + 2]], end = t.vol ? t.idx.length : RES * RES * 6;
    for (let q = 0; q < end; q += 3) { const [a, b, c] = [p(t.idx[q]), p(t.idx[q + 1]), p(t.idx[q + 2])], u = b.map((v, i) => v - a[i]), v = c.map((k, i) => k - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], k = t.idx[q] * 4; if (Math.hypot(...n) < 0.02) continue; all++; if (n[0] * t.nrm[k] + n[1] * t.nrm[k + 1] + n[2] * t.nrm[k + 2] > 0) good++; }
    assert.ok(good / all > 0.95, `${t.vol} ${good}/${all}`);
  }
  const t = buildTile(w, 0, 0, 0, {}); assert.ok(t.water, 'sea'); const g = t.water, a = g.idx[0] * 4, b = g.idx[1] * 4, c = g.idx[2] * 4; assert.ok((g.pos[b + 2] - g.pos[a + 2]) * (g.pos[c] - g.pos[a]) - (g.pos[b] - g.pos[a]) * (g.pos[c + 2] - g.pos[a + 2]) > 0, 'water faces up');
});
test('a near square with no open cave costs no more than a plain one', () => {
  const L = LEAF, n = 2 ** L; let plain = 0, open = 0;
  for (let k = 0; k < 60; k++) {
    const ix = (k * 5) % n, iz = (k * 11) % n, a = buildTile(w, L, ix, iz, {}), b = buildTile(w, L, ix, iz, { vol: true, enclosed: false }), c = buildTile(w, L, ix, iz, { vol: true, enclosed: true });
    assert.equal(b.vol, true); assert.equal(c.vol, true); if (b.idx.length === a.idx.length) plain++; else { open++; assert.ok(b.idx.length <= c.idx.length); }
  }
  assert.ok(plain > 20, `only ${plain} plain`); assert.ok(open > 0, 'caves still open somewhere');
});
test('a volume square ends exactly where its plain neighbour begins, at the same height', () => {
  const [i, j] = findHill(), a = buildTile(w, LEAF, i, j, { vol: true, enclosed: true }), n = RES + 1; let shown = 0, worst = 0;
  for (const [di, dj, ax] of [[1, 0, 0], [-1, 0, 0], [0, 1, 2], [0, -1, 2]]) {
    const b = buildTile(w, LEAF, i + di, j + dj, {}), line = ax === 0 ? a.x0 + (di > 0 ? 32 : 0) : a.z0 + (dj > 0 ? 32 : 0), used = new Set(a.idx.slice(0, a.hidden)); let edge = 0;
    for (const q of used) { const p = V(a, q); if (Math.abs(p[ax] - line) > 1e-3) continue; const t = Math.min(31.999, Math.max(0, ax === 0 ? p[2] - b.z0 : p[0] - b.x0)), k = Math.floor(t), at = (m) => (ax === 0 ? b.pos[(m * n + (di > 0 ? 0 : RES)) * 3 + 1] : b.pos[((dj > 0 ? 0 : RES) * n + m) * 3 + 1]), h = at(k) * (1 - t + k) + at(k + 1) * (t - k); if (Math.abs(p[1] - h) < 2) { edge++; worst = Math.max(worst, Math.abs(p[1] - h)); } } assert.ok(edge >= 24, `${edge} points on side ${di},${dj}`); shown += edge;
  } assert.ok(worst < 0.3, `step of ${worst}`); assert.ok(shown > 100);
});
test('from afar a cave is drawn only near its mouth and closed off, close by it is whole', () => {
  let deep = 0, all = 0, open = 0; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const a = buildTile(w, LEAF, i, j, { vol: true, enclosed: false }); if (a.plain) continue; const b = buildTile(w, LEAF, i, j, { vol: true, enclosed: true }), shown = (t) => (t.hidden || t.idx.length) / 3; deep += shown(b); all += shown(a); open++; const edges = new Map(); for (let q = 0; q < a.idx.length; q += 3) for (let e = 0; e < 3; e++) { const x = a.idx[q + e], y = a.idx[q + (e + 1) % 3], k = x < y ? x * 1e6 + y : y * 1e6 + x; edges.set(k, (edges.get(k) || 0) + 1); } let bad = 0; for (const [k, c] of edges) if (c % 2) { const x = Math.floor(k / 1e6), y = k % 1e6, on = (v) => a.pos[v * 3] <= 0.001 || a.pos[v * 3] >= 31.999 || a.pos[v * 3 + 2] <= 0.001 || a.pos[v * 3 + 2] >= 31.999; if (!on(x) || !on(y)) bad++; } assert.equal(bad, 0, `square ${i},${j} has holes`); } assert.ok(open > 3, `${open} open squares`); assert.ok(all < deep * 0.75, `${Math.round(deep)} -> ${Math.round(all)}`);
});
import { P as PLANT } from '../src/plants/types.js';
import { makeWorld } from './_world.mjs';
test('climbers grow on old cliffs, not in a ditch dug a moment ago', () => { const w = makeWorld('x3', 'medium', { mountains: 0.9 }), lvl = Math.log2(w.m.side / 32), ivy = (x, z) => { const t = buildTile(w, lvl, Math.floor((x + w.half) / 32), Math.floor((z + w.half) / 32), { vol: true, enclosed: true, grass: 0 }); return t.start[PLANT.IVY + 1] - t.start[PLANT.IVY]; }; let n = 0, dug = 0; for (let i = 0; i < 3000 && n < 8; i++) { const x = Math.sin(i * 3.1) * 380, z = Math.cos(i * 1.7) * 380, s = w.sample(x, z, 1); if (!(s.h > s.water + 6 && [2, 3].includes(w.landBiome(x, z, 1)) && ivy(x, z) === 0)) continue; n++; w.edits.begin(); for (let d = -14; d < 14; d += 1.2) for (const e of [-7, 0, 7]) w.edits.dig(x + d, w.sample(x + d, z + e, 1).h0 - 0.4, z + e, 1.7); dug += ivy(x, z); } assert.ok(n >= 5); assert.equal(dug, 0); });
// Asking whether a square can have an opening at all is quick, and it may ask in vain, but it must never overlook one.
test('no way into the rock is overlooked by the quick question, and most squares need no more than that', () => { let asked = 0, open = 0, all = 0; for (const [seed, o] of [['q2', {}], ['crate', {}], ['x3', { mountains: 0.9 }]]) { const w = makeWorld(seed, 'small', o), L = leafLevel(w.m.side), n = 2 ** L; for (let i = 0; i < n * n; i++) { const x0 = -w.half + (i % n) * 32, z0 = -w.half + Math.floor(i / n) * 32, may = mayOpen(w, x0, z0); all++; if (may) asked++; let there = 0; for (let a = 0.5; a < 32 && !there; a++) for (let b = 0.5; b < 32; b++) if (w.open(x0 + a, z0 + b)) { there = 1; break; } if (there) { open++; assert.ok(may, `${seed} ${x0} ${z0}`); } } } assert.ok(open > 20 && asked < all * 0.6, `${open} of ${all}, asked for ${asked}`); });
test('a coarse square knows that a cave opens in it, but does not speak of every crack', () => { const w = makeWorld('q2', 'medium'); let yes = 0, no = 0; for (let i = 0; i < 64; i++) { const x0 = -w.half + (i % 8) * 128, z0 = -w.half + Math.floor(i / 8) * 128; let n = 0; for (let a = 2; a < 128; a += 4) for (let b = 2; b < 128; b += 4) if (w.open(x0 + a, z0 + b)) n++; const g = gapes(w, x0, z0, 128); assert.equal(g, n > 2); if (g) yes++; else no++; } assert.ok(yes > 5 && no > 5, `${yes} and ${no}`); const t = buildTile(w, leafLevel(w.m.side) - 2, 3, 3, {}); assert.equal(t.mouth, gapes(w, t.x0, t.z0, 128)); assert.equal(buildTile(w, leafLevel(w.m.side), 3, 3, {}).mouth, false); });
