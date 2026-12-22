import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
test('mountain slopes have no single-cell comb pattern', () => {
  for (const seed of ['lamp', 'box', 'a1']) {
    const { H, N, relief } = generateMacro({ ...defaultParams(), seed, size: 'small' }); let zig = 0, n = 0;
    for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
      const i = y * N + x; if (H[i] < relief * 0.12) continue; n++;
      for (const d of [1, N]) { const a = H[i] - H[i - d], b = H[i + d] - H[i], c = H[i - d] - H[i - 2 * d]; if (a * b < 0 && a * c < 0 && Math.min(Math.abs(a), Math.abs(b), Math.abs(c)) > 0.35) { zig++; break; } }
    }
    assert.ok(zig / n < 0.01, `${seed}: ${(zig / n * 100).toFixed(1)}% of mountain cells zigzag`);
  }
});
