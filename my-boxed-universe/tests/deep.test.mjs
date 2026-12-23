import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
import { World } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
import { Deep, planDeep, buildDeep, DEEP_KINDS } from '../src/world/deep.js';
import { buildTile, leafLevel, LEAF_SIZE } from '../src/terrain/tile.js';
import { Hero } from '../src/hero/hero.js';
const macro = (size = 'medium', seed = 'x3') => generateMacro({ ...defaultParams(), seed, size }), world = (m) => new World(m, new Edits());
const M = macro(), list = planDeep(world(M), []);
test('a box gets mines, crypts and halls, the same ones every time, more of them in a bigger box', () => {
  assert.deepEqual(planDeep(world(M), []), list); assert.ok(list.length >= 4, `${list.length}`); assert.ok(new Set(list.map((d) => d.k)).size >= 2); for (const d of list) { assert.ok(DEEP_KINDS[d.k]); assert.ok(d.name.length > 3); } const big = planDeep(world(macro('massive')), []); assert.ok(big.length > list.length * 1.8, `${big.length} against ${list.length}`); assert.ok(JSON.stringify(big).length < 9000);
});
test('entrances are on dry land, apart from each other and away from towns', () => {
  const w = world(M); for (const d of list) { const s = w.sample(d.x, d.z, 1); assert.ok(s.h > s.water + 1.5, `${d.name} is wet`); assert.ok(Math.abs(d.y - s.h0) < 0.6); for (const e of list) if (e !== d) assert.ok(Math.hypot(e.x - d.x, e.z - d.z) > 70); } const t = { x: list[0].x + 10, z: list[0].z }, l = planDeep(world(M), [t]); assert.ok(l.every((d) => Math.hypot(d.x - t.x, d.z - t.z) > 75));
});
test('no two places run into each other', () => { for (const l of [list, planDeep(world(macro('small', 'q7')), []), planDeep(world(macro('large', 'atlas')), [])]) { const b = l.map(buildDeep); for (let i = 0; i < b.length; i++) for (let j = 0; j < i; j++) assert.ok(b[i].x0 > b[j].x1 || b[i].x1 < b[j].x0 || b[i].z0 > b[j].z1 || b[i].z1 < b[j].z0, `${l[i].name} and ${l[j].name}`); } });
test('one can walk from the entrance to every room without being stuck', () => {
  const w = world(M); w.deep = new Deep(list); for (const d of list) { // floor cells joined by steps of one metre up, two down
    const b = buildDeep(d), key = (x, y, z) => `${x}|${y}|${z}`, seen = new Set(), open = (x, y, z) => w.density(x, y, z) < 0 && w.density(x, y + 1, z) < 0, stand = (x, y, z) => { for (const e of [1, 0, -1, -2]) if (open(x, y + e, z) && w.density(x, y + e - 1, z) >= 0) return y + e; return null; }; assert.ok(b.rooms.length >= 3, d.k); assert.ok(b.parts.length > 6); const s = [Math.round(d.x), 0, Math.round(d.z)]; s[1] = stand(s[0], Math.round(d.y), s[2]); assert.notEqual(s[1], null); const q = [s]; seen.add(key(...s)); while (q.length) { const [x, y, z] = q.pop(); for (const [a, e] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Z = z + e, Y = stand(X, y, Z); if (Y === null || Y > d.y + 1 || X < b.x0 || X > b.x1 || Z < b.z0 || Z > b.z1 || seen.has(key(X, Y, Z))) continue; seen.add(key(X, Y, Z)); q.push([X, Y, Z]); } }
    for (const r of b.rooms) { let ok = false; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (let e = 0; e <= 1; e++) ok = ok || seen.has(key(Math.round(r.x) + a, Math.floor(r.y) + e, Math.round(r.z) + c)); assert.ok(ok, `${d.k} ${d.name}: the room at ${r.u.toFixed(1)}, ${r.v.toFixed(1)} is closed off, ${seen.size} cells`); assert.ok(r.y > w.floor + 2, 'above the cardboard'); }
  }
});
test('the avatar can walk down the entrance on foot', () => {
  const w = world(M); w.deep = new Deep(list); for (const d of list) { const b = buildDeep(d), h = new Hero(w); h.x = d.x; h.z = d.z; h.y = d.y + 1.5; for (const p of b.way) { let i = 0; while (Math.hypot(p[0] - h.x, p[2] - h.z) > 1.4 && i++ < 500) h.step(1 / 30, { mx: 0, mz: 1, up: 0, run: false, jump: false, yaw: Math.atan2(-(p[0] - h.x), -(p[2] - h.z)), pitch: 0 }); assert.ok(Math.hypot(p[0] - h.x, p[2] - h.z) < 1.6 && Math.abs(h.y - p[1]) < 2.5, `${d.k} ${d.name}: stops at ${[h.x, h.y, h.z].map(Math.round)} before ${p.map(Math.round)}`); } }
});
test('the mesh of a square with a hall under it has the hall in it', () => {
  const w = world(M); w.deep = new Deep(list); const d = list.find((q) => q.k === 'hall') || list[0], r = buildDeep(d).rooms.slice().sort((a, b) => b.w - a.w)[0], l = leafLevel(M.side), ix = Math.floor((r.x + M.side / 2) / LEAF_SIZE), iz = Math.floor((r.z + M.side / 2) / LEAF_SIZE), t = buildTile(w, l, ix, iz, { vol: true, enclosed: true }); let floor = 0; for (let i = 0; i < t.pos.length; i += 3) if (Math.abs(t.pos[i + 1] - r.y) < 0.35 && t.nrm[i / 3 * 4 + 1] > 100) floor++; assert.ok(floor > 20, `${floor} points of floor at ${r.y}`); const plain = world(M), a = buildTile(plain, l, ix, iz, { vol: true, enclosed: true }); assert.ok(a.pos.length !== t.pos.length);
});
test('lights and furniture stand on floors inside the rooms', () => {
  const w = world(M); w.deep = new Deep(list); for (const d of list) { const b = buildDeep(d); assert.ok(b.props.length > 10); assert.ok(b.lights.length > 3); for (const p of b.props) if (!p.out) assert.ok(w.density(p.x, p.y + 0.6, p.z) < 0.3, `${d.k}: ${p.k} is inside rock`); for (const p of b.lights) assert.ok(w.density(p[0], p[1], p[2]) < 0); }
});
