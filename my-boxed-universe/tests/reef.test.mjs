// What grows under water: in the right depth, the right climate and the right water, and the same in every square that shows it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import { buildTile, leafLevel } from '../src/terrain/tile.js';
import { growth, SEA_LIFE, FRESH, SMALL } from '../src/terrain/reef.js';
import { P, PROP_COUNT } from '../src/plants/types.js';
import { SUNLIT, DUSKY } from '../src/world/seabed.js';
const all = (w, every = 1, opt = {}) => { const L = leafLevel(w.m.side), n = 2 ** L, o = []; for (let j = 0; j < n; j += every) for (let i = 0; i < n; i += every) { const t = buildTile(w, L, i, j, opt); for (let k = P.STAG; k < PROP_COUNT; k++) for (let e = t.start[k]; e < t.start[k + 1]; e++) { const q = e * 8, x = t.props[q], z = t.props[q + 2], s = w.sample(x, z, 1); o.push({ k, x, z, y: t.props[q + 1], s: t.props[q + 3], h: s.h, d: s.water - s.h, top: s.water, warm: w.m.T[s.mi] / 127, salt: s.water < 0.05 && !(s.bank > 0.02) }); } } return o; };
const warm = makeWorld('crate', 'small', { gen: 2, heat: 0.3 }), W = all(warm), cold = makeWorld('crate', 'small', { gen: 2, heat: -0.6 }), C = all(cold, 2), old = makeWorld('a1', 'small', { gen: 1 }), O = all(old, 2), count = (l, ...k) => l.filter((q) => k.includes(q.k)).length;
test('everything under water stands in water, on the ground, and below the surface', () => { assert.ok(W.length > 1500, `${W.length}`); for (const q of W) { assert.ok(q.d > 0.4, `${q.k} in ${q.d} m`); if (q.k === P.LILY) assert.ok(Math.abs(q.y - q.top) < 0.1, 'lilies lie on the water'); else assert.ok(q.y <= q.h && q.y > q.h - 0.6, `${q.k} ${q.y} ${q.h}`); if (q.k === P.KELP) assert.ok(q.s * 10 * 1.05 < q.d + 1.5, `kelp of ${q.s * 10} m in ${q.d} m`); } });
test('corals want warmth, kelp wants it cool, and the sea keeps to the sea', () => {
  const coral = [P.STAG, P.TABLE, P.BOMMIE]; assert.ok(count(W, ...coral) > 80, `${count(W, ...coral)}`); assert.ok(count(W, P.KELP) > 20); for (const q of W) { if (SEA_LIFE.has(q.k) && q.k !== P.WEED) assert.ok(q.salt, `${q.k} in sweet water`); if (FRESH.has(q.k)) assert.ok(!q.salt, `${q.k} in the sea`); if (q.k === P.BOMMIE) assert.ok(q.warm > -0.12 && q.d > 4); if (q.k === P.KELP) assert.ok(q.warm < 0.26 && q.d > 3.5 && q.d < 25.5); }
  assert.ok(count(C, ...coral) * 4 < count(W, ...coral), `${count(C, ...coral)} in the cold`);
});
test('each depth has its own: gardens in the sun, sparse in the dusk, lights in the dark', () => { const zone = (lo, hi) => W.filter((q) => q.salt && q.d >= lo && q.d < hi); for (const q of W) if (q.k === P.GLOW) assert.ok(q.d > DUSKY - 0.01); assert.ok(count(zone(DUSKY, 99), P.GLOW) > 5); assert.equal(count(zone(DUSKY, 99), P.SEAGRASS, P.KELP), 0); assert.ok(count(zone(0, SUNLIT), P.SEAGRASS) > 300); });
test('an old box gets its gardens too, in the shallow sea it has', () => { assert.ok(O.length > 400, `${O.length}`); assert.equal(count(O, P.GLOW), 0); });
test('lakes and rivers have their own plants', () => { const all2 = [...W, ...O]; assert.ok(count(all2, P.PONDWEED) > 10, `${count(all2, P.PONDWEED)}`); assert.ok(count(all2, P.LILY) > 0); });
test('coarser squares show a part of the same garden, and not the little things', () => {
  const L = leafLevel(warm.m.side) - 1, n = 2 ** L, near = new Set(W.map((q) => `${q.k}|${q.x.toFixed(2)}|${q.z.toFixed(2)}`)); let big = 0, same = 0, wee = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const t = buildTile(warm, L, i, j, {}); for (let k = P.STAG; k < PROP_COUNT; k++) for (let e = t.start[k]; e < t.start[k + 1]; e++) { big++; if (near.has(`${k}|${t.props[e * 8].toFixed(2)}|${t.props[e * 8 + 2].toFixed(2)}`)) same++; if (k === P.SEAGRASS) wee++; } } assert.ok(big > 200 && same / big > 0.93, `${same} of ${big}`); assert.equal(wee, 0);
});
test('plants on land are where they were: the sea throws its own dice', () => { const L = leafLevel(warm.m.side), t = buildTile(warm, L, 3, 3, { grass: 0 }), u = buildTile(warm, L, 3, 3, { grass: 0 }); assert.deepEqual([...t.props], [...u.props]); for (const k of SMALL) assert.ok(k > P.FLAX); });
test('how much grows is a number between nothing and all', () => { for (let i = 0; i < 400; i++) { const g = growth(warm, i * 7.1 - 200, i * 3.3 - 300, (i % 50) + 0.5, ((i * 0.37) % 2) - 1, i % 3 > 0); for (const k in g) assert.ok(g[k] >= 0 && g[k] <= 1, `${k} ${g[k]}`); } });
