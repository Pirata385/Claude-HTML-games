// The ground of the sea: what the second generation of boxes cuts out, and what must never change in those of the first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMacro, defaultParams, GEN_VERSION } from '../src/world/worldgen.js';
import { deepestOf, offshore, SUNLIT, DUSKY } from '../src/world/seabed.js';
import { Cosmos } from '../src/cosmos/cosmos.js';
const make = (seed, size, gen, o = {}) => generateMacro({ ...defaultParams(), seed, size, ...(gen ? { gen } : {}), ...o });
const seas = (m) => { const d = []; for (let i = 0; i < m.H.length; i++) if (!(m.H[i] > 0)) d.push(-m.H[i]); return d.sort((a, b) => a - b); };
test('a new box has the same land and the same coast, and a real sea', () => {
  for (const [seed, size] of [['cardboard', 'small'], ['a1', 'medium'], ['lamp', 'small']]) {
    const a = make(seed, size, 1), b = make(seed, size, GEN_VERSION); assert.equal(a.version, 1); assert.equal(b.version, 2); let land = 0; for (let i = 0; i < a.H.length; i++) { assert.equal(a.H[i] > 0, b.H[i] > 0, 'the coast moved'); if (a.H[i] > 0) { land++; assert.equal(a.H[i], b.H[i]); assert.equal(a.B[i], b.B[i]); } else assert.ok(b.H[i] <= a.H[i] + 1e-6, 'the sea got shallower'); } assert.ok(land > 1000); for (const k of ['T', 'M']) assert.deepEqual(a[k], b[k]);
    const d = seas(b), part = (lo, hi) => d.filter((v) => v >= lo && v < hi).length / d.length, most = d[d.length - 1]; assert.ok(Math.abs(most - deepestOf(size)) < 6, `${size} is ${most} m deep`); assert.ok(part(0, SUNLIT) > 0.3 && part(SUNLIT, DUSKY) > 0.12 && part(DUSKY, 999) > 0.02, `${seed} ${[part(0, 12), part(12, 30), part(30, 999)]}`); assert.ok(b.floor < -most - 15, 'there is rock below the deepest place');
    assert.ok(seas(a).pop() < 30, 'an old box keeps its shallow sea');
  }
});
test('nothing is cut where there is no sea, and who does not say a generation gets the first', () => {
  const a = make('x3', 'small', 0), b = make('x3', 'small', 1); assert.deepEqual(a.H, b.H); assert.equal(a.version, 1); assert.equal(a.floor, b.floor); const fire = { kind: 'lava', molten: true }, c = make('x3', 'small', 1, { planet: fire }), d = make('x3', 'small', 2, { planet: fire }); assert.deepEqual(c.H, d.H);
});
test('a round world meets itself on the bed of its sea as well', () => {
  const m = make('q2', 'small', 2, { wrap: true }), { N, H } = m; for (let i = 0; i < N; i++) { assert.equal(H[i * N], H[i * N + N - 1]); assert.equal(H[i], H[(N - 1) * N + i]); }
});
test('how far the land is', () => { const N = 9, H = new Float32Array(81).fill(-1); H[40] = 5; const d = offshore(H, N, false); assert.equal(d[40], 0); assert.equal(d[44], 4); assert.ok(Math.abs(d[0] - 4 * Math.SQRT2) < 1e-5); H[40] = -1; H[9 * 4] = 5; assert.equal(offshore(H, N, true)[9 * 4 + 7], 1, 'the other way round is nearer'); });
test('the planets of a box are of its own generation', () => { const gen = (box) => Cosmos.prototype.paramsOf.call({ worldOf: () => ({ params: { seed: 'x' } }), box }, {}); assert.deepEqual(gen({ gen: 2 }), { seed: 'x', gen: 2 }); assert.equal(gen({}).gen, 1); assert.equal(gen(null).gen, 1); });
