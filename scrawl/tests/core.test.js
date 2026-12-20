'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness');
const G = load(['core', 'materials']);

test('RNG is deterministic per seed and stays in [0,1)', () => {
  const a = new G.RNG(42), b = new G.RNG(42), c = new G.RNG(43);
  const sa = [], sb = [], sc = [];
  for (let i = 0; i < 200; i++) { sa.push(a.next()); sb.push(b.next()); sc.push(c.next()); }
  assert.strictEqual(JSON.stringify(sa), JSON.stringify(sb));
  assert.notStrictEqual(JSON.stringify(sa), JSON.stringify(sc));
  for (const v of sa) assert.ok(v >= 0 && v < 1);
  const r = new G.RNG(7);
  for (let i = 0; i < 500; i++) { const n = r.int(3, 9); assert.ok(n >= 3 && n <= 9 && Number.isInteger(n)); }
});

test('hash and noise are deterministic and bounded', () => {
  assert.strictEqual(G.hash(10, -20, 5), G.hash(10, -20, 5));
  assert.notStrictEqual(G.hash(10, -20, 5), G.hash(11, -20, 5));
  const n1 = G.makeNoise(99), n2 = G.makeNoise(99);
  for (let i = 0; i < 1000; i++) {
    const x = i * 1.37 - 400, y = i * 0.71 + 30;
    const v = n1.n2(x, y);
    assert.strictEqual(v, n2.n2(x, y));
    assert.ok(v >= -1.0001 && v <= 1.0001, 'noise out of range ' + v);
  }
});

test('every material has a state, a palette and sane properties', () => {
  assert.ok(G.MATS.length >= 28);
  for (const m of G.MATS) {
    assert.strictEqual(typeof m.name, 'string');
    assert.ok(G.STATE[m.id] >= 0);
    if (m.id !== G.M.AIR) for (let s = 0; s < 4; s++) assert.ok(G.PAL[m.id * 4 + s] !== 0, m.name + ' palette');
  }
  for (const n of ['AIR', 'DIRT', 'STONE', 'SAND', 'WATER', 'LAVA', 'FIRE', 'SMOKE', 'STEAM', 'OBSIDIAN', 'ACID', 'WOOD', 'ICE', 'BEDROCK', 'BONE', 'CLOUD', 'HOLY'])
    assert.ok(G.M[n] !== undefined, 'missing ' + n);
  assert.ok(G.DENS[G.M.SAND] > G.DENS[G.M.WATER] && G.DENS[G.M.WATER] > G.DENS[G.M.OIL]);
  assert.ok(G.HARD[G.M.BEDROCK] > G.HARD[G.M.STONE] && G.HARD[G.M.STONE] > G.HARD[G.M.DIRT]);
});
