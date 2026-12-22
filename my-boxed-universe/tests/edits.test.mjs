import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
import { World, NOWATER } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
import { BIOMES, B } from '../src/world/biomes.js';
const macro = generateMacro({ ...defaultParams(), seed: 'lamp', size: 'small' });
const fresh = () => new World(macro, new Edits());
const dryAround = (w, x, z) => { for (let r = 6; r <= 36; r += 6) for (let a = 0; a < 6.28; a += 0.4) { const s = w.sample(x + Math.cos(a) * r, z + Math.sin(a) * r, 1); if (s.water > s.h - 1) return false; } return true; };
const dry = (w) => { for (let i = 0; i < 4000; i++) { const x = -200 + (i * 37) % 400, z = -200 + (i * 91) % 400, s = w.sample(x, z, 1); if (s.h > 8 && s.h < 25 && s.water < s.h - 5 && s.rug < 0.2 && dryAround(w, x, z)) return [x, z]; } throw new Error('no dry spot'); };
const stroke = (w, tool, x, z, r, n = 1, opt = {}) => { w.edits.begin(); const ctx = { ...opt }; for (let i = 0; i < n; i++) w.edits.stamp(w, tool, x, z, r, 0.6, ctx); w.edits.commit(); };
const grid = (w) => { const o = []; for (let z = -250; z < 250; z += 13) for (let x = -250; x < 250; x += 13) { const s = w.sample(x, z, 1); o.push(s.h, s.water, w.biome(x, z)); } return o; };

test('raise lifts the ground under the brush and leaves the rest alone', () => {
  const w = fresh(), [x, z] = dry(w), a = w.height(x, z), far = w.height(x + 80, z); stroke(w, 'raise', x, z, 20, 5);
  assert.ok(w.height(x, z) > a + 1); assert.equal(w.height(x + 80, z), far);
});
test('lower digs the ground down', () => { const w = fresh(), [x, z] = dry(w), a = w.height(x, z); stroke(w, 'lower', x, z, 20, 5); assert.ok(w.height(x, z) < a - 1); });
test('flatten evens out a slope', () => {
  const w = fresh(), [x, z] = dry(w), spread = () => { let lo = 1e9, hi = -1e9; for (let i = -10; i <= 10; i += 2) for (let j = -10; j <= 10; j += 2) { const h = w.height(x + i, z + j); lo = Math.min(lo, h); hi = Math.max(hi, h); } return hi - lo; };
  const before = spread(); stroke(w, 'flatten', x, z, 24, 25); assert.ok(spread() < before * 0.35 + 0.1, `${before} -> ${spread()}`);
});
test('smooth softens a spike', () => { const w = fresh(), [x, z] = dry(w); stroke(w, 'raise', x, z, 5, 12); const a = w.height(x, z); stroke(w, 'smooth', x, z, 14, 20); assert.ok(w.height(x, z) < a - 1); });
test('a stamp costs about the same at 4 m and at 2 km', () => {
  const big = new World(generateMacro({ ...defaultParams(), seed: 'lamp', size: 'massive' }), new Edits()), count = (r) => { big.edits.begin(); const n = big.edits.stamp(big, 'raise', 0, 0, r, 0.5, {}).samples; big.edits.commit(); return n; };
  const a = count(4), b = count(1900); assert.ok(b < a * 6 && b < 1500, `${a} vs ${b}`);
});
test('water makes a pool on dry land that is held in by its banks', () => {
  const w = fresh(), [x, z] = dry(w); stroke(w, 'water', x, z, 14, 3); const s = { ...w.sample(x, z, 1) }; assert.ok(s.water > s.h + 0.5, 'deep in the middle');
  for (let a = 0; a < 6.28; a += 0.2) { const q = w.sample(x + Math.cos(a) * 19, z + Math.sin(a) * 19, 1); assert.ok(q.h >= s.water - 0.35 || q.water <= NOWATER, 'leaks'); }
});
test('a pool dug beside a river joins it at the same level', () => {
  const w = fresh(), d = w.m.riv.data, k = 8 * 40, x = d[k], z = d[k + 1], s0 = w.sample(x, z, 1).water; stroke(w, 'water', x + 9, z, 12, 2); const s = w.sample(x + 9, z, 1);
  assert.ok(s.water > s.h); assert.ok(Math.abs(s.water - s0) < 0.8, `${s.water} vs ${s0}`);
});
test('drain turns water into land', () => { const w = fresh(), [x, z] = dry(w); stroke(w, 'water', x, z, 14, 3); stroke(w, 'drain', x, z, 20, 4); const s = w.sample(x, z, 1); assert.ok(s.water <= s.h, `${s.water} ${s.h}`); });
test('biome paint wins over the climate and a later large stroke wins over a small one', () => {
  const w = fresh(), [x, z] = dry(w); stroke(w, 'biome', x, z, 8, 1, { biome: B.DESERT }); assert.equal(w.biome(x, z), B.DESERT);
  stroke(w, 'biome', x, z, 60, 1, { biome: B.GLOAM }); assert.equal(w.biome(x, z), B.GLOAM); assert.ok(BIOMES[w.biome(x, z)]);
});
test('forest raises and clears tree cover', () => { const w = fresh(), [x, z] = dry(w); stroke(w, 'forest', x, z, 20, 4); assert.ok(w.edits.forest(x, z) > 0.5); stroke(w, 'forest', x, z, 20, 12, { clear: true }); assert.ok(w.edits.forest(x, z) < -0.5); });
test('dig opens a real hole: air inside, roof untouched when dug sideways', () => {
  const w = fresh(), [x, z] = dry(w), h = w.height(x, z); w.edits.begin(); w.edits.dig(x, h, z, 6); w.edits.commit();
  assert.ok(w.density(x, h - 3, z) < 0, 'air'); assert.ok(w.density(x, h - 9, z) > 0 || w.cave(x, h - 9, z) > 0, 'ground below'); assert.ok(w.height(x, z) < h - 5);
  const g = fresh(); g.edits.begin(); g.edits.dig(x, h - 14, z, 5); g.edits.commit(); assert.equal(g.height(x, z), h); assert.ok(g.density(x, h - 14, z) < 0);
});
test('nothing digs through the cardboard floor', () => { const w = fresh(); w.edits.begin(); w.edits.dig(0, w.floor, 0, 12); w.edits.commit(); assert.ok(w.density(0, w.floor - 1, 0) > 0); });
test('undo restores the exact terrain, stroke by stroke', () => {
  const w = fresh(), [x, z] = dry(w), a = grid(w); stroke(w, 'raise', x, z, 30, 3); const b = grid(w); stroke(w, 'water', x, z, 12, 2); w.edits.begin(); w.edits.dig(x, w.height(x, z), z, 6); w.edits.commit();
  assert.ok(w.edits.undo()); assert.ok(w.edits.undo()); assert.deepEqual(grid(w), b); assert.ok(w.edits.undo()); assert.deepEqual(grid(w), a); assert.equal(w.edits.undo(), false);
});
test('saving and loading gives back the same terrain', () => {
  const w = fresh(), [x, z] = dry(w); stroke(w, 'raise', x, z, 30, 3); stroke(w, 'biome', x, z, 25, 1, { biome: B.SNOW }); stroke(w, 'forest', x, z, 10, 2); w.edits.begin(); w.edits.dig(x, w.height(x, z), z, 6); w.edits.commit();
  const v = new World(macro, Edits.parse(w.edits.serialize())); assert.deepEqual(grid(v), grid(w)); assert.equal(v.edits.forest(x, z), w.edits.forest(x, z));
});
test('patches keep a second copy in step, undo included', () => {
  const w = fresh(), v = fresh(), [x, z] = dry(w), sync = () => v.edits.apply(structuredClone(w.edits.drain()));
  stroke(w, 'raise', x, z, 30, 3); w.edits.begin(); w.edits.dig(x, w.height(x, z), z, 6); w.edits.commit(); sync(); assert.deepEqual(grid(v), grid(w)); w.edits.undo(); w.edits.undo(); sync(); assert.deepEqual(grid(v), grid(w));
});
test('land raised out of the sea gets a land biome', () => {
  const w = fresh(); let p; for (let i = 0; i < 4000 && !p; i++) { const x = -200 + (i * 37) % 400, z = -200 + (i * 91) % 400; if (w.height(x, z) < -5 && w.biome(x, z) === B.OCEAN) p = [x, z]; }
  for (let i = 0; i < 40 && w.height(...p) < 6; i++) stroke(w, 'raise', ...p, 30, 4); assert.ok(w.height(...p) >= 6); w.sample(...p, 1); assert.notEqual(w.landBiome(...p, 1), B.OCEAN);
});
test('a hole dug on dry ground stays dry, though a river runs beside it', () => {
  const w = fresh(), d = w.m.riv.data; let tried = 0;
  for (let k = 0; k < d.length; k += 8) {
    const x = d[k], z = d[k + 1], r = w.sample(x, z, 1); if (r.water < r.h + 0.4 || r.water < 6) continue; for (let a = 0; a < 6.28; a += 0.5) for (const f of [9, 13]) {
      const X = x + Math.cos(a) * f, Z = z + Math.sin(a) * f, s = w.sample(X, Z, 1); if (s.water <= s.h && s.water > -9000 && s.h < s.water + 1.5) { const v = fresh(); v.edits.begin(); v.edits.dig(X, s.h, Z, 5); v.edits.commit(); const t = v.sample(X, Z, 1); assert.ok(t.h < s.h - 4); assert.ok(t.water <= Math.max(t.h, 0), `water ${t.water} over a floor at ${t.h}`); tried++; } } if (tried > 5) break;
  } assert.ok(tried > 0, 'found a bank');
});
