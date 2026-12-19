const test = require('node:test');
const assert = require('node:assert');
const L = require('./helpers').load('core', 'grid');

test('RNG: same seed gives same sequence and setState resumes', () => {
  const a = new L.RNG('semente'), b = new L.RNG('semente'), c = new L.RNG('outra');
  const sa = Array.from({ length: 20 }, () => a.next());
  const sb = Array.from({ length: 20 }, () => b.next());
  assert.deepStrictEqual(sa, sb);
  assert.notDeepStrictEqual(sa, Array.from({ length: 20 }, () => c.next()));
  for (const v of sa) assert.ok(v >= 0 && v < 1);
  const st = a.getState(); const x = [a.next(), a.next()];
  a.setState(st); assert.deepStrictEqual([a.next(), a.next()], x);
});

for (const level of [2, 4]) {
  test(`grid level ${level}: topology, areas, edges`, () => {
    const g = L.buildGrid(level);
    assert.strictEqual(g.n, 10 * 4 ** level + 2);
    assert.strictEqual(g.ne, 3 * g.n - 6);
    let five = 0, areaSum = 0;
    for (let i = 0; i < g.n; i++) {
      const k = g.nbrStart[i + 1] - g.nbrStart[i];
      assert.ok(k === 5 || k === 6, 'neighbour count ' + k);
      if (k === 5) five++;
      for (let j = g.nbrStart[i]; j < g.nbrStart[i + 1]; j++) {
        const b = g.nbr[j]; let found = false;
        for (let m = g.nbrStart[b]; m < g.nbrStart[b + 1]; m++) if (g.nbr[m] === i) found = true;
        assert.ok(found, 'symmetric adjacency');
      }
      areaSum += g.area[i];
    }
    assert.strictEqual(five, 12);
    assert.ok(Math.abs(areaSum - 4 * Math.PI) < 1e-9, 'area sum ' + areaSum);
    for (let e = 0; e < g.ne; e++) assert.ok(g.elen[e] > 0 && g.eface[e] > 0);
  });
}

test('nearestCell matches brute force', () => {
  const g = L.buildGrid(4), rng = new L.RNG('pick');
  for (let t = 0; t < 200; t++) {
    let x = rng.normal(), y = rng.normal(), z = rng.normal(); const r = Math.hypot(x, y, z); x /= r; y /= r; z /= r;
    let best = -1, bd = -2;
    for (let i = 0; i < g.n; i++) { const d = g.pos[3 * i] * x + g.pos[3 * i + 1] * y + g.pos[3 * i + 2] * z; if (d > bd) { bd = d; best = i; } }
    assert.strictEqual(L.nearestCell(g, x, y, z, rng.int(g.n)), best);
  }
});
