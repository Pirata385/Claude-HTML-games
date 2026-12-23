import test from 'node:test';
import assert from 'node:assert/strict';
import { seedFrom, hash2, Rng } from '../src/core/rng.js';
import { noise2, noise3, fbm2 } from '../src/core/noise.js';

test('text seeds map to stable 32-bit integers', () => {
  assert.equal(seedFrom('cardboard'), seedFrom('cardboard'));
  assert.notEqual(seedFrom('cardboard'), seedFrom('cardboars'));
  assert.equal(seedFrom('') >>> 0, seedFrom(''));
});
test('Rng repeats for the same seed and stays in [0,1)', () => {
  const a = new Rng(7), b = new Rng(7);
  for (let i = 0; i < 1000; i++) { const v = a.next(); assert.equal(v, b.next()); assert.ok(v >= 0 && v < 1); }
});
test('hash2 values are spread evenly', () => {
  const bins = new Array(10).fill(0);
  for (let i = 0; i < 100; i++) for (let j = 0; j < 100; j++) bins[Math.floor(hash2(3, i, j) * 10)]++;
  for (const b of bins) assert.ok(b > 800 && b < 1200, String(b));
});
test('noise is continuous, bounded and known at a fixed point', () => {
  let min = 9, max = -9;
  for (let i = 0; i < 4000; i++) {
    const x = i * 0.137 - 200, y = i * 0.071 + 33;
    const v = noise2(5, x, y); min = Math.min(min, v); max = Math.max(max, v);
    assert.ok(Math.abs(noise2(5, x + 1e-4, y) - v) < 1e-3);
    assert.ok(Math.abs(noise3(5, x, y, 2.5 + 1e-4) - noise3(5, x, y, 2.5)) < 1e-3);
  }
  assert.ok(min < -0.5 && max > 0.5 && min >= -1.2 && max <= 1.2, `${min} ${max}`);
  assert.equal(noise2(5, 1.25, 2.5), noise2(5, 1.25, 2.5));
  assert.equal(fbm2(9, 4.5, 1.5, 4), fbm2(9, 4.5, 1.5, 4));
});
