// What lives and lies below since the sea serpents came: caves with air in them, the two diving dresses, and dragons at home there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import { Deep, buildDeep, planDeep, DEEP_KINDS } from '../src/world/deep.js';
import { Hero } from '../src/hero/hero.js';
import { drowned, heavy, paceOf, mayDive } from '../src/hero/dive.js';
import { Mortal } from '../src/mortal/self.js';
import { ITEMS, recipesAt } from '../src/mortal/items.js';
import { gearOf, airIn } from '../src/mortal/divers.js';
import { airMost, breathe } from '../src/mortal/lungs.js';
import { formOf, gills } from '../src/mortal/form.js';
import { buildKit, LOOKS } from '../src/creatures/regalia.js';
import { bottomed, BODIES } from '../src/creatures/dragons.js';
import { SPECIES } from '../src/creatures/species.js';
import { band, wade, seaborne } from '../src/life/leviathan.js';
import { lootOf } from '../src/mortal/carcass.js';
import { hasGlyph } from '../src/ui/glyphs.js';
const IDLE = { mx: 0, mz: 0, up: 0, run: false, jump: false, yaw: 0, pitch: 0 }, run = (h, secs, input = {}) => { for (let i = 0; i < secs * 30; i++) h.step(1 / 30, { ...IDLE, ...input }); };
const W = makeWorld('tide', 'medium', { gen: 2, land: 0.6, mountains: 0.45, heat: 0.25 }), list = planDeep(W, []), caves = list.filter((d) => d.k === 'grotto'); W.deep = new Deep(list);
const spot = (w, a, b) => { for (let i = 0; i < 20000; i++) { const x = Math.sin(i * 3.3) * w.half * 0.85, z = Math.cos(i * 1.7) * w.half * 0.85, s = w.sample(x, z, 1); if (s.water - s.h > a && s.water - s.h < b) return [x, z, s.water, s.h]; } throw new Error('no such water'); };
test('new boxes have caves under the sea, boxes from before have none', () => {
  assert.ok(caves.length >= 1 && DEEP_KINDS.grotto); for (const d of caves) { const s = W.sample(d.x, d.z, 1); assert.ok(s.water - s.h > 3, `${d.name} has its mouth under water`); } const old = makeWorld('tide', 'medium', { land: 0.6, mountains: 0.45, heat: 0.25 }); assert.ok(!planDeep(old, []).some((d) => d.k === 'grotto')); assert.deepEqual(planDeep(W, []).filter((d) => d.k !== 'grotto').map((d) => d.k).sort().length > 0, true);
});
test('in such a cave the way leads up into a room with air, and the water stands level in it', () => {
  for (const d of caves) { const b = buildDeep(d), pools = b.parts.filter((p) => p.pool !== undefined); assert.ok(pools.length); const P = pools[pools.length - 1].pool, r = b.rooms[b.rooms.length - 1], q = W.pool(r.x, r.y + 1, r.z); assert.ok(r.y > P - 1, 'the last room has dry ground'); assert.ok(!drowned(W, r.x, r.y + 0.2, r.z), `${d.name}: one breathes in there`); assert.ok(q === null || q.water <= r.y + 1.2); const way = W.deep.grotto(d.x, d.z, 10); assert.ok(way && way.way.length > 3); let wet = 0; for (const [x, y, z] of way.way) { assert.ok(W.density(x, y + 0.6, z) < 0, 'the way of the serpent is open'); if (W.pool(x, y, z)) wet++; } assert.ok(wet >= 1); }
});
test('the diving dresses come with their ages, are worn whole, and make a breath last', () => {
  for (const [id, era] of [['divedress', 5], ['scuba', 6]]) { const I = ITEMS[id]; assert.equal(I.era, era); assert.ok(hasGlyph(id)); assert.ok(LOOKS[I.piece]); for (const d of [0, 1]) assert.ok(buildKit(`${I.piece}0`, d).count > 60, `${id} has a shape`); assert.ok(!recipesAt('loom', era - 1).some((r) => r.out === id) && recipesAt('loom', era).some((r) => r.out === id)); const m = new Mortal({}); const bare = airMost(m); m.gear.body = id; assert.equal(gearOf(m), ITEMS[id]); assert.ok(Math.abs(airMost(m) / bare - I.air) < 1e-9); m.formed = true; assert.equal(airIn(m), 1, 'a dragon wears nothing'); }
});
test('the brass helmet sinks, walks on the bottom, and comes up again; the fins swim faster', () => {
  const [x, z, top] = spot(W, 8, 11), h = new Hero(W); h.human = true; h.mode = 'swim'; h.rig = ITEMS.divedress; h.x = x; h.z = z; h.y = top - 1.35; assert.ok(heavy(h) && mayDive(h)); run(h, 1); assert.ok(!h.dived, 'it floats until asked'); run(h, 0.5, { up: -1 }); assert.ok(h.dived); run(h, 8); assert.ok(h.onBed && h.y - W.sample(h.x, h.z, 1).h < 0.5, 'down on the bottom by itself'); const x0 = h.x, z0 = h.z; run(h, 1.5, { mz: 1, yaw: 0.5 }); const d = Math.hypot(h.x - x0, h.z - z0); assert.ok(d > 1 && d < 8, `${d}`); run(h, 9, { up: 1 }); assert.ok(!h.dived && h.y > top - 1.7, 'back to the air');
  const b = { human: true }, f = { human: true, rig: ITEMS.scuba }; assert.ok(paceOf(f, true) > paceOf(b, true) * 1.6);
});
test('on the back of a serpent a breath lasts four times as long', () => { const a = new Mortal({}), b = new Mortal({}), say = () => {}; breathe(a, 0.1, { under: true }, say); breathe(b, 0.1, { under: true }, say); const a0 = a.air, b0 = b.air; breathe(a, 4, { under: true }, say); breathe(b, 4, { under: true, borne: 0.25 }, say); assert.ok(Math.abs((a0 - a.air) / (b0 - b.air) - 4) < 1e-6); });
test('a basilisk of the water has the weight and the lungs for the bottom, the others have neither', () => {
  const s = SPECIES.basilisk; assert.ok(bottomed({ el: 'water' }, s) && !bottomed({ el: 'fire' }, s) && !bottomed({ el: 'water' }, SPECIES.drake)); const wet = { body: 'basilisk', horns: 5, els: ['water'] }, dry = { body: 'basilisk', horns: 5, els: ['fire'] }; assert.ok(gills(wet) && !gills(dry)); assert.ok(formOf(wet).bed && !formOf(dry).bed && !formOf({ body: 'serpent', horns: 5, els: ['water'] }).bed);
  const [x, z] = spot(W, 2, 6), gone = []; let n = 0; const c = { rnd: () => ((n = (n * 16807 + 11) % 2147483647) / 2147483647), life: { w: W }, env: { ground: (X, Z) => { const q = W.sample(X, Z, 1); return { h: q.h, water: q.water }; } }, _go: (a, X, Z) => gone.push([X, Z]) }; for (let i = 0; i < 40; i++) wade(c, { x, z, home: { x, z } }, s); assert.ok(gone.length > 10); for (const [X, Z] of gone) { const q = W.sample(X, Z, 1); assert.ok(q.water - q.h > 1.5, 'it goes where there is water'); }
});
test('a serpent is a dragon of the sea: fastest there, slowest ashore, and never above the water', () => {
  const s = SPECIES.serpent, f = formOf({ body: 'serpent', horns: 7, els: ['water'] }); assert.ok(seaborne(s) && !seaborne(SPECIES.hydra)); for (const id in BODIES) if (id !== 'serpent') { const q = formOf({ body: id, horns: 7, els: [BODIES[id].els[0]] }); assert.ok(q.swim < f.swim && q.run > f.run, id); } const [lo, hi] = band({ h: -30, water: 0 }, s); assert.ok(lo < hi && hi < 0); const [a, b] = band({ h: -1, water: 0 }, s); assert.ok(a <= b); const loot = lootOf('serpent', 1, {}, () => 0.5).map(([id]) => id); assert.ok(loot.includes('hide') && loot.includes('bone') && !loot.includes('fish'));
});
test('nothing grows over the mouth of a cave, and the sea bed beside it is as it was', () => { for (const d of caves) { const s = W.sample(d.x, d.z, 1); assert.ok(W.deep.mouth(d.x + Math.sin(d.yaw) * 2, s.h, d.z + Math.cos(d.yaw) * 2), d.name); assert.ok(!W.deep.mouth(d.x + 40, W.sample(d.x + 40, d.z, 1).h, d.z)); } });
