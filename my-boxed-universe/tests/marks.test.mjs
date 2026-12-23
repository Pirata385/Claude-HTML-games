import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
import { World } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
import { Marks, townMarks, roadMarks } from '../src/life/marks.js';
import { Life } from '../src/life/life.js';
import { buildTile, leafLevel } from '../src/terrain/tile.js';
import { makeHandler } from '../src/worker/jobs.js';
import { P } from '../src/plants/types.js';
const macro = generateMacro({ ...defaultParams(), seed: 'x3', size: 'medium', rain: 0.5 }), w = new World(macro, new Edits()), l = new Life(w); l.seed({ peoples: 'many', beasts: 'none' }); for (let i = 0; i < 12 * 130; i++) l.advance(1 / 12); const t = l.towns.slice().sort((a, b) => b.pop - a.pop)[0]; l.ensure(t);
const LEAF = leafLevel(1024), tileAt = (x, z) => [Math.floor((x + 512) / 32), Math.floor((z + 512) / 32)], trees = (tile) => { const o = []; for (let k = 0; k < P.BUSH; k++) for (let i = tile.start[k]; i < tile.start[k + 1]; i++) o.push([tile.props[i * 8], tile.props[i * 8 + 2]]); return o; };

test('no tree grows in a house, a street or a field, and the wood around stays', () => {
  const marked = new World(macro, new Edits()); marked.marks = new Marks(); marked.marks.set(t.id, townMarks(l, t)); let before = 0, after = 0, bad = 0;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const [x, z] = tileAt(t.x + i * 32, t.z + j * 32); if (x < 0 || z < 0 || x > 31 || z > 31) continue; before += trees(buildTile(w, LEAF, x, z)).length; for (const [X, Z] of trees(buildTile(marked, LEAF, x, z))) { after++; for (const b of t.b) if (b.t !== 'dock' && Math.hypot(b.x - X, b.z - Z) < 3.5) bad++; for (const p of t.plan.plots.slice(0, l.fields(t))) if (Math.hypot(t.x + p[0] - X, t.z + p[1] - Z) < 5) bad++; } } assert.equal(bad, 0); assert.ok(after < before, `${before} -> ${after}`); assert.ok(after > before * 0.3, `${before} -> ${after}`);
});
test('streets are painted as trodden earth', () => {
  const marked = new World(macro, new Edits()); marked.marks = new Marks(); marked.marks.set(t.id, townMarks(l, t)); const s = t.plan.streets[0], x = t.x + s[2], z = t.z + s[3], [i, j] = tileAt(x, z), near = (T) => { const a = Math.round(x - T.x0), b = Math.round(z - T.z0), k = (b * 33 + a) * 4; return [...T.col.slice(k, k + 3)]; }; const a = near(buildTile(w, LEAF, i, j)), b = near(buildTile(marked, LEAF, i, j)); assert.notDeepEqual(a, b); assert.ok(b[0] > b[1] && b[1] > b[2], `earth ${b}`);
});
test('trees that stand for whole woods from afar keep clear of the town too', () => { const m = new Marks(); m.set(1, [0, 0, 0, 40, 0, 0]); assert.ok(m.blocks(50, 0, 4)); assert.ok(!m.blocks(50, 0, 0)); assert.ok(!m.blocks(400, 0, 4)); });
test('workers take marks and forget them again', () => {
  const got = [], h = makeHandler((m) => got.push(m)); h({ t: 'world', macro, patch: new Edits().full(), epoch: 1 }); const [i, j] = tileAt(t.x, t.z), ask = () => { h({ t: 'tile', key: 'k', lvl: LEAF, ix: i, iz: j, opt: {}, stamp: 0, epoch: 1 }); return got.pop().tile.start[P.BUSH]; }, free = ask(); h({ t: 'marks', list: [[t.id, townMarks(l, t)]] }); const town = ask(); h({ t: 'marks', list: [[t.id, null]] }); assert.equal(ask(), free); assert.ok(town <= free);
});
test('roads are cut into short pieces and skip the water', () => { assert.ok(l.roads.length); for (const r of l.roads) { const m = roadMarks(l, r); assert.equal(m.length % 6, 0); for (let i = 0; i < m.length; i += 6) { assert.equal(m[i], 1); const len = Math.hypot(m[i + 3] - m[i + 1], m[i + 4] - m[i + 2]); assert.ok(len < 16, `${len}`); const s = w.sample(m[i + 1], m[i + 2], 1); assert.ok(s.water <= s.h + 0.5); } } });
