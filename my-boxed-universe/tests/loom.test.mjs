// The loom: which clothes are made there, how they are cut and sewn, that the web grows between the threads that stand there,
// and that a colour once chosen stays.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ITEMS, RECIPES, recipesAt } from '../src/mortal/items.js';
import { Mortal, cleanMortal } from '../src/mortal/self.js';
import { stepsOf, linesOf, TOOLS, ACTS } from '../src/craft/steps.js';
import { PATTERNS, patternOf, whole, finer } from '../src/craft/patterns.js';
import { DYES, TAKES, useDyes, dyeOf, colourOf, cleanDyes } from '../src/craft/dyes.js';
import { Meter } from '../src/craft/gestures.js';
import { layoutOf, onFace, hitFace } from '../src/craft/layout.js';
import { THINGS } from '../src/render/things.js';
import { panel, web, garment, stitches } from '../src/render/cloth.js';
import { goodsOf } from '../src/render/goods.js';
import { Geo } from '../src/render/geo.js';
import { glyph } from '../src/ui/glyphs.js';
import { dressMortal } from '../src/hero/look.js';
const LOOM = RECIPES.filter((r) => r.at === 'loom'), area = (P) => Math.abs(P.reduce((s, [x, z], i) => { const [u, v] = P[(i + 1) % P.length]; return s + x * v - u * z; }, 0)) / 2;
test('clothes that need cloth come from the loom, hats, leather, books and furniture from the bench', () => {
  const worn = (r) => ITEMS[r.out].k === 'body' || ITEMS[r.out].k === 'wear' || r.out === 'blanket'; for (const r of RECIPES.filter((q) => q.need.cloth && worn(q))) assert.ok(r.at === 'loom' || (r.at === 'anvil' && /plates/.test(r.out)), `${r.out} at the ${r.at}`); for (const r of LOOM) assert.ok(r.out === 'cloth' || (r.need.cloth && worn(r)), r.out);
  for (const id of ['hat', 'straw_hat', 'beret', 'boots', 'sandals', 'armour_leather', 'k_duelglove1', 'k_quiver1', 'k_scales1', 'book_empty', 'paper', 'made_bed', 'made_cradle', 'plane']) assert.ok(RECIPES.filter((r) => r.out === id).every((r) => r.at === 'bench'), id); for (const id of ['shirt', 'tunic', 'waistcoat', 'coat', 'dress', 'trousers', 'skirt', 'scarf', 'hood', 'cloak', 'blanket', 'k_duelcoat2', 'k_huntcape1', 'k_mantle3', 'k_vestment1', 'k_vest2', 'k_overalls3']) assert.ok(LOOM.some((r) => r.out === id), id); assert.equal(recipesAt('bench', 9).some((r) => r.out === 'shirt'), false);
});
test('cloth is spun and woven, everything else is cut and sewn on both sides', () => {
  for (const r of LOOM) { const s = stepsOf(r); for (const e of s) { assert.ok(ACTS[e.id].way && TOOLS.loom.includes(e.tool), `${r.out}: ${e.id}`); assert.ok(e.n >= 2 && e.n <= 9, `${r.out}: ${e.id} ${e.n} times`); } assert.deepEqual(s.map((e) => e.id), r.out === 'cloth' ? ['spin', 'weave'] : ['clip', 'seam', 'seam2'], r.out); if (r.out !== 'cloth') { const L = linesOf(r.out); for (const e of s) assert.equal(e.n, L[e.id].length - 1); } } assert.equal(linesOf('cloth'), null); assert.equal(patternOf('k_duelcoat3'), 'duelcoat'); assert.equal(patternOf('hat'), '');
  const m = new Mortal({ name: 'A' }); m.xp.craft = 1e6; m.add('cloth', 2); assert.ok(m.make(LOOM.find((r) => r.out === 'shirt'), ['loom'], 1)); assert.deepEqual([m.count('shirt'), m.count('cloth')], [1, 0]);
});
test('every pattern is one piece that lies flat, and its seams run along it', () => {
  const cross = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  for (const [id, P] of Object.entries(PATTERNS)) { const W = whole(P), n = W.length; for (const [x, z] of P.half) assert.ok(x >= 0 && x <= 1 && Math.abs(z) <= 1, id); assert.equal(P.half[P.half.length - 1][0], 0, `${id}: the neck lies on the fold`); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(!cross(W[i], W[(i + 1) % n], W[j], W[(j + 1) % n]), `${id}: ${i} crosses ${j}`); const q = panel(new Geo(), W, 0, 0.01, [200, 200, 200]); let A = 0; for (let i = 0; i < q.p.length; i += 9) { if (Math.abs(q.n[i / 3 * 4 + 1]) < 100) continue; assert.ok(q.n[i / 3 * 4 + 1] > 0, `${id}: a face that looks down`); A += area([[q.p[i], q.p[i + 2]], [q.p[i + 3], q.p[i + 5]], [q.p[i + 6], q.p[i + 8]]]); } assert.ok(Math.abs(A - area(W)) < 1e-6, `${id}: ${A} of ${area(W)}`);
    for (const p of P.seam) assert.ok(P.half.some((h) => Math.hypot(h[0] - p[0], h[1] - p[1]) < 1e-9), `${id}: ${p}`); const f = finer(P.seam, 0.3); for (let i = 1; i < f.length; i++) assert.ok(Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]) <= 0.3 + 1e-9); assert.ok(stitches(new Geo(), P.seam, 0, [1, 1, 1]).count > 0); }
  for (const r of LOOM) if (r.out !== 'cloth') assert.ok(PATTERNS[patternOf(r.out)], `${r.out} has a pattern`);
});
test('a hand that cuts corners, or is quick, still gets to the neck; one that wanders off does not', () => {
  const run = (L, k, off = 0) => { const M = new Meter('trace', { line: L }); let n = 0; M.down(L[0][0], L[0][1], 0); for (let i = 1; i < L.length; i++) for (let j = 1; j <= k; j++) { const u = j / k, q = M.move(L[i - 1][0] + (L[i][0] - L[i - 1][0]) * u + off, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * u, i + u); if (q !== null) { n += 1 + (M.skipped || 0); M.skipped = 0; } } return n; };
  for (const id of Object.keys(PATTERNS)) for (const s of [0.09, 0.17]) { const L = linesOf(id); for (const e of ['clip', 'seam', 'seam2']) { const l = L[e].map(([x, z]) => [x * s * PATTERNS[id].wide, z * s]); for (const k of [2, 5, 20]) assert.equal(run(l, k), l.length - 1, `${id} ${e}, ${k} moves a part`); assert.equal(run(l, 8, 0.012), l.length - 1, `${id} ${e} beside the line`); assert.equal(run(l, 8, 0.4), 0); } }
});
test('the web grows between the threads that really stand there', () => {
  const q = THINGS.LOOM(), V = []; for (let i = 0; i < q.p.length; i += 3) V.push([q.p[i], q.p[i + 1], q.p[i + 2]]); { const L = layoutOf('loom'), F = L.warp; for (const [u, v] of [[-0.45, F.l / 2], [0.45, F.l / 2], [-0.45, -F.l / 2], [0.45, -F.l / 2]]) { const p = onFace(F, u, v), w = [p[0], p[1] + 0.8, p[2] + L.out]; assert.ok(V.some((a) => Math.hypot(a[0] - w[0], a[1] - w[1], a[2] - w[2]) < 0.002), `no thread at ${w.map((e) => e.toFixed(3))}`); } }
  const w = web(0.9, 0.95, [200, 200, 200]); assert.ok(w.p[2] > 0.4, 'it begins at the worker'); assert.ok(w.p[w.p.length - 1] < -0.4); for (const F of [{ o: [0.1, 0.3, -0.5], a: 0.9 }, { o: [0, 0, 0.1], a: 0 }]) for (const [u, v, up] of [[0.2, -0.3, 0], [-0.4, 0.1, 0.03]]) { const p = onFace(F, u, v, up), eye = [0.1, 1.4, 1.2], h = hitFace(F, eye, p.map((e, i) => e - eye[i]), up); assert.ok(Math.hypot(h[0] - u, h[1] - v) < 1e-9); }
});
test('a colour is chosen for a kind of garment, seen everywhere, and kept', () => {
  assert.equal(DYES.length, 8); assert.deepEqual(cleanDyes({ shirt: 2, dress: 99, cloak: -1, hat: 3, blanket: 1.5 }), { shirt: 2 }); assert.deepEqual(cleanDyes(null), {}); const plain = Object.keys(TAKES).map((id) => [glyph(id), goodsOf(id)]); assert.equal(dyeOf('shirt'), -1); assert.equal(colourOf('hat'), null);
  const m = new Mortal({ name: 'A' }); m.dyes = Object.fromEntries(Object.keys(TAKES).map((id) => [id, 1])); const s = cleanMortal(JSON.parse(JSON.stringify(m.serialize()))); assert.deepEqual(s.dyes, m.dyes); assert.deepEqual(new Mortal(s).dyes, m.dyes); assert.deepEqual(cleanMortal({ ...m.serialize(), dyes: undefined }).dyes, {}, 'an old save');
  useDyes(m.dyes); Object.keys(TAKES).forEach((id, i) => { assert.notEqual(glyph(id), plain[i][0], id); assert.notEqual(goodsOf(id), plain[i][1]); const c = goodsOf(id).geo.attributes.aC.array; assert.ok(c[0] > c[1] * 1.4, `${id} is red`); }); const hat = glyph('hat'); useDyes(null); assert.equal(glyph('hat'), hat); Object.keys(TAKES).forEach((id, i) => assert.equal(glyph(id), plain[i][0], id)); for (const id of Object.keys(TAKES)) assert.ok(id === 'beret' || garment(id, [100, 100, 100]).count > 30, id);
  const w = { mask: 0, hold: 0, tints: [1, 2, 3, 4], scale: 1 }, a = dressMortal(w, { back: ITEMS.cloak }); useDyes({ cloak: 1 }); const b = dressMortal(w, { back: ITEMS.cloak }); useDyes(null); assert.notEqual(a.wear.tints[4], b.wear.tints[4]); assert.equal(new THREE.Color(b.wear.tints[4]).getHex() >> 16, DYES[1].c[0]);
});
