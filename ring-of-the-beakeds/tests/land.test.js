'use strict';
// The bigger mainland: how far it grew, the islands keeping their distance from its coast, older saves
// moving onto the new map, and the wild animals made a tile at a time round the truck.
const test = require('node:test');
const assert = require('node:assert');
const RB = require('./load.js');
const ST = RB.state, WD = RB.world, SEA = RB.sea;

// how far a point lies off a w × h mainland (0 on land)
const off = (x, y, w, h) => Math.hypot(Math.max(0, -x, x - w), Math.max(0, -y, y - h));

test('the mainland is seven to eight times the land it was, and the town moved as one', () => {
  const k = (WD.W * WD.H) / (WD.OLD.W * WD.OLD.H);
  assert.ok(k >= 7 && k <= 8, 'grew ' + k.toFixed(2) + '×');
  const world = WD.generate(12345), now = world.site;
  // the town keeps its shape: every town site moved by the same step from its old ground
  for (const id of WD.TOWN) {
    const was = { x: now[id].x - WD.shift(0, 0).x, y: now[id].y - WD.shift(0, 0).y };
    assert.ok(was.x > 4300 && was.x < 8700 && was.y > 3500 && was.y < 5900, id + ' came from the old town');
  }
  // everything else spread out with the land, and stays on it
  for (const s of world.sites) {
    if (!WD.inMain(s.x, s.y)) continue; // (out at sea)
    assert.notStrictEqual(WD.biomeAt(world, s.x, s.y + 70), 'water', s.id + ' stands on land');
  }
  // 30 households now, six to each arena's region
  assert.strictEqual(world.sites.filter((s) => /^house\d+$/.test(s.id)).length, 30);
  assert.strictEqual(RB.stable.REGION.length, 30);
  for (const a of ['backyard', 'city', 'county', 'grand', 'cellar']) assert.strictEqual(RB.stable.housesOf(a).length, 6, a);
});

test('the sea moves out with the coast: an island is as far from the shore as it was', () => {
  // toNew and toOld undo each other off the land, and keep a point's distance from the coast
  for (const [x, y] of [[-3000, -2500], [-800, 4000], [6000, -5000], [14500, 9000], [12500, 3000], [3000, 12000], [-9000, 20000], [40000, -100]]) {
    const n = WD.toNew(x, y), back = WD.toOld(n.x, n.y);
    assert.ok(Math.abs(back.x - x) < 1e-6 && Math.abs(back.y - y) < 1e-6, x + ',' + y + ' comes back');
    assert.ok(Math.abs(off(n.x, n.y, WD.W, WD.H) - off(x, y, WD.OLD.W, WD.OLD.H)) < 1e-6, x + ',' + y + ' keeps its distance');
  }
  for (const seed of [12345, 7]) {
    const world = WD.generate(seed);
    // the ring of big islands, one of each land
    const home = SEA.homeIsles(world);
    assert.strictEqual(home.length, SEA.LANDS.length);
    for (const is of home) {
      const was = off(is.ox, is.oy, WD.OLD.W, WD.OLD.H), now = off(is.x, is.y, WD.W, WD.H);
      assert.ok(Math.abs(now - was) < 1, is.id + ': ' + now.toFixed(0) + ' from the coast, was ' + was.toFixed(0));
      assert.ok(now >= SEA.CLEAR + is.R, is.id + ' lies past the mainland\'s waters');
    }
    // and the islands of the chunks round the mainland
    let seen = 0;
    for (let cx = -3; cx <= 4; cx++) for (let cy = -3; cy <= 4; cy++) {
      for (const is of SEA.chunk(world, cx, cy).islands) {
        const o = WD.toOld(is.x, is.y);
        assert.strictEqual(SEA.chunkOf(is.x, is.y).cx, Math.floor(o.x / SEA.CHUNK));
        assert.ok(Math.abs(off(is.x, is.y, WD.W, WD.H) - off(o.x, o.y, WD.OLD.W, WD.OLD.H)) < 1, is.id + ' keeps its distance');
        assert.ok(off(is.x, is.y, WD.W, WD.H) > is.R, is.id + ' is off the mainland');
        seen++;
      }
    }
    assert.ok(seen > 20, seen + ' islands looked at');
  }
});

test('an older save moves onto the bigger map: the truck, birds let go, islands and dug treasure', () => {
  const S = ST.create(4242);
  const world = WD.generate(S.seed);
  S.money = 1e6;
  // as an older save had it, on the old map
  S.pos = { x: 5700, y: 4500 }; // by home, in the old town
  const c = S.birds[0];
  ST.setFree(S, c, 2000, 1500); // out in the old countryside
  const o = ST.serialize(S);
  delete o.mapV;
  o.isles = [{ id: 'raised_1', name: 'Test', made: true, x: WD.OLD.W + 3000, y: 2000, R: 1400, land: 'farm', birds: [] }];
  const m = world.marks[1], lab = world.marks[0];
  o.marksDug = { [Math.floor(m.ox / WD.CELL) + ',' + Math.floor(m.oy / WD.CELL)]: true };
  o.dug = { '12,40': o.day };
  const B = ST.deserialize(JSON.parse(JSON.stringify(o)));
  assert.strictEqual(B.mapV, ST.MAP_V);
  assert.deepStrictEqual(B.pos, { x: Math.round(WD.shift(5700, 4500).x), y: Math.round(WD.shift(5700, 4500).y) }, 'the truck moved with the town');
  const rel = B.released[B.released.length - 1];
  assert.deepStrictEqual([rel.x, rel.y], [Math.round(2000 * WD.K), Math.round(1500 * WD.K)], 'the bird let go moved with its land');
  const isle = B.isles[0], want = WD.toNew(WD.OLD.W + 3000, 2000);
  assert.deepStrictEqual([isle.x, isle.y], [Math.round(want.x), Math.round(want.y)]);
  assert.ok(Math.abs(off(isle.x, isle.y, WD.W, WD.H) - 3000) < 1, 'your island is as far off the coast as it was');
  assert.deepStrictEqual(B.marksDug, { [m.cx + ',' + m.cy]: true }, 'the treasure already dug stays dug, where it lies now');
  assert.deepStrictEqual(B.dug, {}, 'today\'s holes are forgotten');
  // the oldest saves kept dug marks in S.dug
  const o2 = JSON.parse(JSON.stringify(o));
  delete o2.marksDug;
  o2.dug = { [Math.floor(lab.ox / WD.CELL) + ',' + Math.floor(lab.oy / WD.CELL)]: 3 };
  assert.deepStrictEqual(ST.deserialize(o2).marksDug, { [lab.cx + ',' + lab.cy]: true });
  // a save made on the new map does not move again
  const again = ST.deserialize(JSON.parse(JSON.stringify(ST.serialize(B))));
  assert.deepStrictEqual(again.pos, B.pos);
  assert.deepStrictEqual([again.isles[0].x, again.isles[0].y], [isle.x, isle.y]);
  assert.deepStrictEqual(again.released.map((r) => [r.x, r.y]), B.released.map((r) => [r.x, r.y]));
});

test('the wild animals come a tile at a time: the same each time, nearest tiles first', () => {
  const world = WD.generate(12345), x = world.site.home.x, y = world.site.home.y;
  const near = WD.tilesNear(x, y, 3000);
  assert.ok(near.length >= 4 && near.length <= 9);
  const at = WD.tileOf(x, y);
  assert.deepStrictEqual(near[0], [at.tx, at.ty], 'the truck\'s own tile first');
  const d = (t) => Math.hypot((t[0] + 0.5) * WD.TILE - x, (t[1] + 0.5) * WD.TILE - y);
  for (let i = 1; i < near.length; i++) assert.ok(d(near[i - 1]) <= d(near[i]));
  // every tile within reach is listed
  for (const [dx, dy] of [[-3000, -3000], [3000, 3000], [-3000, 3000], [3000, -3000]]) {
    const t = WD.tileOf(x + dx, y + dy);
    assert.ok(near.some((q) => q[0] === t.tx && q[1] === t.ty));
  }
  // a tile's animals are the same however you come to them, and a new day brings others
  const [tx, ty] = near[0];
  const a = WD.tilePopulation(world, 5, tx, ty, []), b = WD.tilePopulation(world, 5, tx, ty, []), c = WD.tilePopulation(world, 6, tx, ty, []);
  assert.ok(a.length > 0);
  assert.deepStrictEqual(a.map((e) => [e.id, e.sp, Math.round(e.x), Math.round(e.y)]), b.map((e) => [e.id, e.sp, Math.round(e.x), Math.round(e.y)]));
  assert.notDeepStrictEqual(a.map((e) => [e.sp, Math.round(e.x)]), c.map((e) => [e.sp, Math.round(e.x)]));
  for (const e of a) assert.ok(e.id.startsWith('m' + tx + '_' + ty + ':'), e.id);
  const all = WD.population(world, 5, undefined, [], { x, y, reach: 3000 });
  assert.deepStrictEqual(all.slice(0, a.length).map((e) => e.id), a.map((e) => e.id), 'the area round a point is its tiles together');
  assert.strictEqual(new Set(all.map((e) => e.id)).size, all.length, 'no id twice');
});
