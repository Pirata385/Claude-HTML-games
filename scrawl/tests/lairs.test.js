'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness');
const G = load(['core', 'materials', 'world', 'structures']);

// Every guardian's lair is a real chamber: open air above a solid floor, inside walls.
test('each lair is carved as a chamber with a floor and walls', () => {
  for (const seed of [12345, 7, 99991]) {
    const gen = new G.Overworld(seed);
    const w = new G.World(seed, gen);
    const found = new Map();
    w.onObjects = (objs) => { for (const o of objs) if (o.type === 'lair') found.set(o.boss, o); };
    for (const L of gen.lairs) {
      const cy = Math.round(L.cy);
      for (let a = -4; a <= 4; a++) for (let b = -4; b <= 3; b++) w.chunk((L.x >> 6) + a, (cy >> 6) + b);
      const o = found.get(L.boss);
      assert.ok(o, `seed ${seed}: lair ${L.boss} reports its trigger`);
      assert.ok(Number.isInteger(o.floorY), `seed ${seed}: lair ${L.boss} floor on a whole row`);
      assert.strictEqual(w.get(o.x + 26, o.floorY - 20), G.M.AIR, `seed ${seed}: lair ${L.boss} is open above the floor`);
      // the drowned lair reports its waterline; its real floor is the bottom of the basin, 64 px down
      const bed = L.kind === 'flood' ? o.floorY + 64 : o.floorY;
      assert.ok(G.STAND[w.get(o.x, bed + 3)], `seed ${seed}: lair ${L.boss} has a solid floor`);
      if (L.kind === 'under') {
        assert.ok(G.STAND[w.get(o.x, Math.round(L.cy - L.ry - 3))], `seed ${seed}: lair ${L.boss} has a roof`);
        assert.ok(G.STAND[w.get(o.x + L.rx + 3, Math.round(L.cy))], `seed ${seed}: lair ${L.boss} has a wall`);
      }
    }
  }
});

// A lair's decorations are scenery: nothing solid hangs in the open chamber.
test('lair chambers hold no solid clutter above the floor', () => {
  const seed = 12345, gen = new G.Overworld(seed), w = new G.World(seed, gen);
  const found = new Map();
  w.onObjects = (objs) => { for (const o of objs) if (o.type === 'lair') found.set(o.boss, o); };
  for (const L of gen.lairs.filter((l) => l.kind === 'under' && l.theme !== 'ossuary')) {
    const cy = Math.round(L.cy);
    for (let a = -4; a <= 4; a++) for (let b = -3; b <= 3; b++) w.chunk((L.x >> 6) + a, (cy >> 6) + b);
    const o = found.get(L.boss);
    let solid = 0;
    for (let x = o.x - L.rx + 40; x < o.x + L.rx - 40; x++) for (let y = o.floorY - 40; y < o.floorY - 12; y++) if (G.STAND[w.get(x, y)]) solid++;
    assert.strictEqual(solid, 0, `lair ${L.boss} (${L.theme}) has ${solid} solid cells in its open space`);
  }
});
