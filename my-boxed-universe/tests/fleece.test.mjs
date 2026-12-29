// Wool and flax, the rope and the loom: from the back of a sheep and the edge of a meadow to a length of cloth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, RECIPES, STATIONS, recipesAt } from '../src/mortal/items.js';
import { REGROWS, hasFleece, isShorn, daysLeft, shear, bundles, keyOf, cleanShorn } from '../src/mortal/fleece.js';
import { PLACED, cleanBook } from '../src/mortal/book.js';
import { CROPS, sow, reap, ripeOf } from '../src/mortal/fields.js';
import { CALLINGS, recipesOf, asked } from '../src/mortal/callings.js';
import { stockOf } from '../src/mortal/trade.js';
import { marketOf } from '../src/mortal/market.js';
import { Mortal } from '../src/mortal/self.js';
import { KIT } from '../src/inside/kit.js';
import { THINGS } from '../src/render/things.js';
import { SPECIES, skinOf } from '../src/creatures/species.js';
import { GENOMES } from '../src/creatures/genomes.js';
import { buildBody } from '../src/creatures/body.js';
import { BIOMES, B } from '../src/world/biomes.js';
import { P } from '../src/plants/types.js';
import { herdOf } from '../src/life/crowd.js';
import { HOURS_PER_YEAR } from '../src/life/eras.js';
const DAY = 24 / HOURS_PER_YEAR, sheep = (key = 'p4.1') => ({ type: 'b', spec: 'sheep', key });
test('cloth comes from the loom and from nowhere else, and a loom is made without any', () => {
  const L = RECIPES.filter((r) => r.out === 'cloth'); assert.deepEqual(L.map((r) => [r.at, r.need]), [['loom', { wool: 2 }], ['loom', { flax: 3 }]]); assert.ok(STATIONS.loom); assert.deepEqual(recipesAt('loom').filter((r) => r.out === 'cloth').length, 2);
  const own = RECIPES.filter((r) => r.out === 'loom'); assert.equal(own.length, 1); assert.deepEqual(Object.keys(own[0].need).sort(), ['rope', 'stick', 'wood']); assert.deepEqual(Object.keys(KIT.LOOM.need).sort(), ['rope', 'stick', 'wood'], 'the one for a house too'); assert.deepEqual(RECIPES.find((r) => r.out === 'rope').need, { flax: 2 });
  assert.equal(PLACED.loom, 'LOOM'); assert.ok(THINGS.LOOM().count > 0); assert.equal(ITEMS.loom.at, 'loom');
});
test('somebody with empty hands gets from a meadow to a length of cloth', () => {
  const m = new Mortal({ name: 'A' }); m.add('flax', 7); m.add('wood', 24); const make = (out, at, i = 0) => assert.ok(m.make(RECIPES.filter((r) => r.out === out)[i], at), out); make('rope', ['hand']); make('rope', ['hand']); make('stick', ['hand']); make('stick', ['hand']); make('workbench', ['hand']); make('loom', ['bench', 'hand']); assert.equal(m.count('cloth'), 0); assert.ok(!m.canMake(RECIPES.find((r) => r.out === 'cloth'), ['bench', 'hand'])); make('cloth', ['loom'], 1); assert.equal(m.count('cloth'), 1); assert.equal(m.count('flax'), 0);
});
test('a sheep is shorn alive, and in three days its wool is back', () => {
  assert.equal(REGROWS, 3); const book = {}, a = sheep(); assert.ok(hasFleece(a) && !hasFleece({ type: 'b', spec: 'cow' }) && !hasFleece({ type: 'p' })); assert.equal(shear(book, a, 10, false, 0.9), 1); assert.ok(!a.dead); assert.ok(isShorn(book, a, 10)); assert.equal(shear(book, a, 10.1, false, 0.9), 0, 'there is nothing left on it');
  assert.equal(daysLeft(book, a, 10), 3); assert.ok(isShorn(book, a, 10 + 2.9 * DAY)); assert.ok(!isShorn(book, a, 10 + 3.01 * DAY)); assert.equal(shear(book, a, 10 + 3.01 * DAY, false, 0.9), 1); assert.ok(!isShorn(book, sheep('p4.2'), 10.1), 'the next one has its own'); assert.equal(shear(book, { ...sheep('p1.1'), dead: 1 }, 10, true, 0), 0);
  for (let i = 0; i < 50; i++) { const y = 12 + i * 0.013377, o = {}; shear(o, a, y, false, 0); assert.ok(isShorn(o, a, y) && daysLeft(o, a, y) >= 3, `at once: ${y}`); }
  assert.deepEqual([bundles(false, 0), bundles(false, 0.99), bundles(true, 0), bundles(true, 0.99), bundles(false, 0, 1)], [1, 1, 2, 3, 2]); assert.equal(keyOf({ ...sheep(), pet: { s: 'sheep', n: 'Olle' } }), 'pet:sheep:Olle');
});
test('the book remembers who was shorn, and forgets nonsense and old wool', () => {
  const b = cleanBook(null); assert.deepEqual(b.shorn, {}); shear(b.shorn, sheep(), 12, false, 0); const c = cleanBook(JSON.parse(JSON.stringify(b))); assert.ok(isShorn(c.shorn, sheep(), 12.3) && !isShorn(c.shorn, sheep(), 12.76)); assert.deepEqual(cleanShorn({ a: 'x', b: NaN, c: 3, ['d'.repeat(90)]: 2 }), { c: 3 }); assert.deepEqual(cleanShorn([1]), {}); for (let i = 0; i < 300; i++) shear(c.shorn, sheep(`p${i}.0`), 12.4, false, 0); assert.ok(Object.keys(c.shorn).length <= 200); shear(c.shorn, sheep('p9.9'), 20, false, 0); assert.deepEqual(Object.keys(c.shorn), ['p9.9']);
});
test('one can see that a sheep has been shorn', () => { const a = sheep(), full = buildBody(GENOMES[skinOf(a)], 1), id = skinOf({ ...a, shorn: true }), bare = buildBody(GENOMES[id], 1); assert.notEqual(id, 'sheep'); assert.ok(!Object.keys(GENOMES).includes(id), 'it is no species of its own'); assert.ok(bare.skin.count < full.skin.count * 0.8); assert.equal(bare.rig.bones.length, full.rig.bones.length); assert.equal(skinOf({ type: 'b', spec: 'cow', shorn: true }), 'cow'); });
test('towns keep sheep beside whatever else they have, and villages without fences a pair', () => {
  const n = (t, era) => herdOf({ cul: 0, seed: 0, pop: 60, ...t }, era).reduce((o, k) => ({ ...o, [k]: (o[k] || 0) + 1 }), {}); assert.deepEqual(n({}, 2), { cow: 3, sheep: 2 }); assert.deepEqual(n({ seed: 1 }, 2), { sheep: 4 }); assert.deepEqual(n({ seed: 2 }, 2), { chicken: 5, sheep: 2 }); assert.deepEqual(n({ pop: 12 }, 0), { sheep: 2 }); assert.deepEqual(n({ pop: 3 }, 0), {}); assert.ok(SPECIES.sheep.tame);
});
test('flax grows wild in the open, and in a field like the others', () => {
  for (const b of [B.GRASS, B.SAVANNA]) { const l = BIOMES[b].small; assert.equal(l[l.length - 1][0], P.FLAX, 'last, so that everything else stands where it stood'); assert.ok(Math.abs(l.reduce((s, q) => s + q[1], 0) - 1) < 1e-9); } assert.ok(!BIOMES[B.SNOW].small.some((q) => q[0] === P.FLAX));
  const f = { i: 0, k: '', y: 0, w: 0 }, l = { year: 5, age: { id: 'calm' } }; assert.ok(CROPS.flax); assert.ok(sow(f, 'flax', 5)); assert.equal(ripeOf(f, 5), 0); l.year = 5 + CROPS.flax.hours / HOURS_PER_YEAR; assert.ok(ripeOf(f, l.year) > 0.999); l.year += 0.001; assert.ok(reap(l, f) > 0 && !f.k);
});
test('wool, flax and rope are bought and sold: at stalls, between towns, by farmers and for tailors', () => {
  const T = CALLINGS.tailor; for (const id of ['wool', 'flax', 'cloth']) assert.ok(T.raw.includes(id), id); assert.ok(recipesOf('tailor').some((r) => r.out === 'cloth') && asked('tailor', 1, 5, 0).some((r) => r.out === 'cloth')); for (const id of ['wool', 'flax']) assert.ok(CALLINGS.farmer.goods.includes(id) && CALLINGS.trader.goods.includes(id), id); assert.ok(recipesOf('carpenter').some((r) => r.out === 'loom'));
  const seen = new Set(); for (let y = 0; y < 60; y++) for (const job of ['farmer', 'trader', 'gatherer', 'builder']) for (const [id, n] of stockOf(null, { key: 't1.1', job }, 1, y / 4)) { seen.add(id); assert.ok(n >= 1); } for (const id of ['wool', 'flax', 'rope', 'loom']) assert.ok(seen.has(id), id); const dealt = new Set(); for (let i = 0; i < 300; i++) { const m = marketOf({ id: i, seed: i * 97 }, B.GRASS, 1, 3); for (const id of [...m.cheap, ...m.dear]) dealt.add(id); } for (const id of ['wool', 'flax', 'rope']) assert.ok(dealt.has(id), id);
});
