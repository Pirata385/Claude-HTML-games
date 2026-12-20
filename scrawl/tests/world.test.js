'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load, flatGen, count } = require('./harness');
const G = load(['core', 'materials', 'world', 'structures', 'sim']);

function same(a, b) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }

test('world generation is deterministic per seed', () => {
  const w1 = new G.World(1234, new G.Overworld(1234));
  const w2 = new G.World(1234, new G.Overworld(1234));
  const w3 = new G.World(999, new G.Overworld(999));
  for (const [cx, cy] of [[0, 0], [-3, 2], [5, 9], [-40, 30]]) {
    assert.ok(same(w1.chunk(cx, cy).mat, w2.chunk(cx, cy).mat), 'chunk ' + cx + ',' + cy);
  }
  let diff = 0;
  for (const [cx, cy] of [[0, 1], [3, 2], [7, 5]]) if (!same(w1.chunk(cx, cy).mat, w3.chunk(cx, cy).mat)) diff++;
  assert.ok(diff > 0);
});

test('sky is air, the deep underground is mostly solid', () => {
  const gen = new G.Overworld(77);
  const w = new G.World(77, gen);
  const s = gen.surfaceAt(0);
  assert.strictEqual(count(w, -20, s - 600, 20, s - 560, G.M.AIR), 41 * 41);
  let solid = 0, total = 0;
  for (let y = s + 200; y < s + 260; y++) for (let x = -30; x < 30; x++) { total++; if (G.STATE[w.get(x, y)] === G.S.SOLID) solid++; }
  assert.ok(solid / total > 0.35, 'underground solid ratio ' + solid / total);
});

test('RLE encoding round-trips', () => {
  const r = new G.RNG(5);
  const a = new Uint8Array(4096);
  for (let i = 0; i < a.length; i++) a[i] = r.next() < 0.7 ? 3 : r.int(0, 40);
  const b = G.rleDecode(G.rleEncode(a), 4096);
  assert.ok(same(a, b));
  const w = new G.World(3, new G.Overworld(3));
  const m = w.chunk(2, 1).mat;
  assert.ok(same(m, G.rleDecode(G.rleEncode(m), 4096)));
});

test('set/get works on negative coordinates and survives unload/reload', () => {
  const w = new G.World(11, flatGen(G, 100));
  w.set(-70, -5, G.M.GOLD);
  w.set(130, 40, G.M.WOOD);
  assert.strictEqual(w.get(-70, -5), G.M.GOLD);
  assert.strictEqual(w.get(130, 40), G.M.WOOD);
  w.unloadAll();
  assert.strictEqual(w.chunks.size, 0);
  assert.strictEqual(w.get(-70, -5), G.M.GOLD);
  assert.strictEqual(w.get(130, 40), G.M.WOOD);
  assert.strictEqual(w.get(131, 40), G.M.AIR);
});

test('simulation conserves sand and water and settles powders', () => {
  const w = new G.World(1, flatGen(G, 120));
  for (let y = 0; y < 120; y++) { w.set(0, y, G.M.STONE); w.set(127, y, G.M.STONE); }
  const r = new G.RNG(9);
  let placed = 0;
  while (placed < 300) { const x = r.int(10, 110), y = r.int(5, 100); if (w.get(x, y) === G.M.AIR) { w.set(x, y, placed < 120 ? G.M.SAND : G.M.WATER); placed++; } }
  const sand0 = count(w, 0, 0, 127, 127, G.M.SAND), water0 = count(w, -64, 0, 191, 127, G.M.WATER);
  for (let i = 0; i < 600; i++) G.Sim.step(w, -64, 0, 191, 127);
  assert.strictEqual(count(w, 0, 0, 127, 127, G.M.SAND), sand0);
  assert.strictEqual(count(w, -64, 0, 191, 127, G.M.WATER), water0);
  for (let y = 0; y < 119; y++) for (let x = 0; x < 128; x++)
    if (w.get(x, y) === G.M.SAND) assert.notStrictEqual(w.get(x, y + 1), G.M.AIR, 'floating sand at ' + x + ',' + y);
});

test('water meeting lava makes obsidian and steam; fire burns wood away', () => {
  const w = new G.World(2, flatGen(G, 64));
  for (let x = 10; x < 20; x++) { w.set(x, 63, G.M.LAVA); w.set(x, 60, G.M.WATER); }
  let steam = 0;
  for (let i = 0; i < 60; i++) { G.Sim.step(w, 0, 0, 63, 63); steam += count(w, 0, 0, 63, 63, G.M.STEAM); }
  assert.ok(count(w, 0, 0, 63, 63, G.M.OBSIDIAN) > 0, 'obsidian');
  assert.ok(steam > 0, 'steam');
  const w2 = new G.World(3, flatGen(G, 64));
  for (let y = 40; y < 64; y++) for (let x = 20; x < 24; x++) w2.set(x, y, G.M.WOOD);
  for (let x = 20; x < 24; x++) w2.set(x, 39, G.M.FIRE);
  const wood0 = count(w2, 0, 0, 63, 63, G.M.WOOD);
  for (let i = 0; i < 900; i++) G.Sim.step(w2, 0, 0, 63, 63);
  assert.ok(count(w2, 0, 0, 63, 63, G.M.WOOD) < wood0 / 2, 'wood burnt');
});
