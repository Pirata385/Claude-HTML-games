import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMacro, SIZES, defaultParams } from '../src/world/worldgen.js';
import { World, NOWATER } from '../src/world/world.js';
import { BIOMES } from '../src/world/biomes.js';

const make = (over = {}) => { const p = { ...defaultParams(), seed: 'lamp', size: 'small', ...over }; return new World(generateMacro(p)); };
const w = make();

test('there are seven finite sizes from 512 m to 32 km', () => {
  assert.deepEqual(SIZES.map((s) => s.side), [512, 1024, 2048, 4096, 8192, 16384, 32768]);
});
test('the same seed gives the same world and another seed does not', () => {
  const a = generateMacro({ ...defaultParams(), seed: 'x', size: 'small' }), b = generateMacro({ ...defaultParams(), seed: 'x', size: 'small' }), c = generateMacro({ ...defaultParams(), seed: 'y', size: 'small' });
  assert.deepEqual(a.H, b.H); assert.deepEqual(a.B, b.B); assert.deepEqual(a.riv, b.riv);
  assert.notDeepEqual(a.H, c.H);
});
test('the land slider sets the share of land', () => {
  for (const land of [0.3, 0.7]) {
    const m = generateMacro({ ...defaultParams(), seed: 'q', size: 'small', land }); let n = 0; for (const h of m.H) if (h > 0) n++;
    const got = n / m.H.length; assert.ok(Math.abs(got - land) < 0.08, `${land} -> ${got}`);
  }
});
test('rivers never climb and always end in the sea or a lake', () => {
  const m = w.m, r = m.riv; assert.ok(r.n > 20, 'has rivers');
  for (let i = 0; i < r.n; i++) assert.ok(r.data[i * 8 + 5] <= r.data[i * 8 + 2] + 1e-3, 'segment climbs');
  // every segment end is another segment start, or wet ground
  const starts = new Set(); for (let i = 0; i < r.n; i++) starts.add(r.from[i]);
  for (let i = 0; i < r.n; i++) { const to = r.to[i]; if (!starts.has(to)) assert.ok(m.H[to] <= 0 || m.W[to] > NOWATER, 'river ends on dry land'); }
});
test('a river point is under water and its banks hold the water in', () => {
  const r = w.m.riv; let wet = 0, tested = 0;
  for (let i = 0; i < r.n; i += 3) { const d = r.data, k = i * 8; const s = w.sample((d[k] + d[k + 3]) / 2, (d[k + 1] + d[k + 4]) / 2, 1); tested++; if (s.water > s.h) wet++; }
  assert.ok(wet / tested > 0.95, `${wet}/${tested}`);
});
test('height is continuous everywhere, across macro cells too', () => {
  for (let i = 0; i < 3000; i++) {
    const x = -250 + (i * 7.31) % 500, z = -250 + (i * 3.77) % 500;
    const d = Math.abs(w.height(x + 0.01, z) - w.height(x, z)); assert.ok(d < 0.25, `jump ${d} at ${x},${z}`);
  }
});
test('worlds hold several biomes, all of them known', () => {
  const seen = new Set(); for (const b of w.m.B) { assert.ok(BIOMES[b]); seen.add(b); }
  assert.ok(seen.size >= 5, [...seen].map((b) => BIOMES[b].name).join());
});
test('caves exist underground and never drain the sea', () => {
  let cave = 0, leak = 0;
  for (let i = 0; i < 6000; i++) {
    const x = -250 + (i * 7.31) % 500, z = -250 + (i * 3.77) % 500, s = w.sample(x, z, 1), h = s.h, wet = s.water > h;
    for (let y = h - 25; y < h - 1; y += 2) if (w.density(x, y, z) < 0) { cave++; if (wet && y > h - 5) leak++; }
  }
  assert.ok(cave > 200, `cave samples ${cave}`); assert.equal(leak, 0);
});
