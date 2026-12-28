// What a carcass gives, what a knife adds, and what bones and horns are good for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, RECIPES } from '../src/mortal/items.js';
import { EDGES, lootOf, shies, CALLS, SHOOS } from '../src/mortal/carcass.js';
import { SPECIES } from '../src/creatures/species.js';
import { CROPS, sow, strew, hungry, reap, ripeOf, hoursLeft, cleanFields } from '../src/mortal/fields.js';
import { CALLINGS, recipesOf, asked, isWare } from '../src/mortal/callings.js';
import { buildKit } from '../src/creatures/regalia.js';
import { Mortal } from '../src/mortal/self.js';
import { Rng } from '../src/core/rng.js';
const KNIVES = Object.keys(EDGES).map((t) => `knife_${t}`), sum = (l) => l.reduce((n, [, k]) => n + k, 0);
test('without a knife a carcass gives what it always gave', () => {
  assert.deepEqual(lootOf('deer', 1), [['meat', 3], ['hide', 2], ['bone', 2], ['horn', 1]]); assert.deepEqual(lootOf('deer', 1, { roast: true })[0], ['meat_cooked', 3]); assert.deepEqual(lootOf('rabbit', 1), [['meat', 1]]); assert.ok(lootOf('chicken', 1).some(([id]) => id === 'feather')); let asked = 0; for (const s in SPECIES) { const l = lootOf(s, 1, {}, () => { asked++; return 0; }); assert.ok(l.length && l.every(([id, n]) => ITEMS[id] && n >= 1), s); } assert.equal(asked, 0, 'no luck without a knife');
});
test('a knife brings one more of each thing now and then: one time in eight with bone, three in ten with steel', () => {
  assert.equal(EDGES.bone, 0.12); assert.equal(EDGES.steel, 0.3); let last = 0; for (const t of ['bone', 'stone', 'bronze', 'iron', 'steel']) { assert.ok(EDGES[t] > last, t); last = EDGES[t]; const r = new Rng(7), base = lootOf('deer', 1), N = 6000; let more = 0; for (let i = 0; i < N; i++) { const l = lootOf('deer', 1, { knife: EDGES[t] }, () => r.next()); l.forEach(([id, n], j) => { assert.equal(id, base[j][0]); assert.ok(n === base[j][1] || n === base[j][1] + 1); }); more += sum(l) - sum(base); } assert.ok(Math.abs(more / N / base.length - EDGES[t]) < 0.02, `${t}: ${more / N / base.length}`); }
});
test('there are five knives, each a little better, and those of metal have a handle of bone', () => {
  let v = 0; for (const id of KNIVES) { const I = ITEMS[id], r = RECIPES.filter((q) => q.out === id); assert.ok(I && I.knife && I.k === 'hand', id); assert.equal(r.length, 1); if (I.of) { assert.ok(r[0].need.bone === 1 && r[0].at === 'anvil'); } else assert.equal(r[0].at, 'hand'); if (id !== 'knife_stone') { assert.ok(I.v > v, id); v = I.v; } assert.ok(buildKit(`${I.piece}${I.fine}`, 1).count > 0); assert.ok(I.dmg < ITEMS.sword_bronze.dmg + 2, 'no sword'); }
  const m = new Mortal({ name: 'A' }); m.add('knife_iron', 1); m.wear('knife_iron'); assert.equal(ITEMS[m.held].knife, 0.25); assert.ok(isWare('hunter', 'knife_steel') && isWare('smith', 'knife_iron') && !isWare('smith', 'knife_bone')); assert.ok(!asked('hunter', 0, 9, 0).some((r) => r.out === 'knife_steel'), 'nobody asks for steel in the Stone Age'); assert.ok(asked('hunter', 3, 9, 0).some((r) => r.out === 'knife_iron'));
});
test('bones and horns are of use', () => {
  const by = (id) => RECIPES.filter((r) => r.need[id]).map((r) => r.out); for (const id of ['arrow', 'knife_bone', 'knife_steel', 'bonemeal', 'broth']) assert.ok(by('bone').includes(id), id); for (const id of ['cup', 'comb', 'bugle', 'longbow']) assert.ok(by('horn').includes(id), id); assert.ok(recipesOf('carpenter').some((r) => r.out === 'bugle') && recipesOf('cook').some((r) => r.out === 'broth')); assert.ok(CALLINGS.cook.raw.includes('bone') && CALLINGS.smith.raw.includes('bone') && CALLINGS.farmer.raw.includes('bonemeal'));
});
test('bone meal goes on a field once between seed and harvest, and brings the harvest a quarter closer', () => {
  const f = { i: 0, k: '', y: 0, w: 0 }, l = { year: 4, age: { id: 'calm' } }; assert.ok(!hungry(f, 4) && !strew(f, 4)); sow(f, 'wheat', 4); const h = hoursLeft(f, 4); assert.ok(strew(f, 4)); assert.ok(Math.abs(h - hoursLeft(f, 4) - CROPS.wheat.hours * 0.25) < 0.02); assert.ok(!strew(f, 4.01), 'once'); assert.deepEqual(cleanFields([f])[0].b, 1); l.year = 4.2; assert.equal(ripeOf(f, l.year), 1); assert.ok(reap(l, f) > 0); assert.equal(f.b, undefined); sow(f, 'flax', 5); assert.ok(hungry(f, 5)); assert.equal(cleanFields([{ i: 1, k: '', y: 0, w: 0, b: 1 }])[0].b, undefined);
});
test('the hunting horn carries far, and only what is small runs from it', () => { assert.ok(CALLS > 200 && SHOOS < CALLS); for (const id of ['rabbit', 'fox', 'boar', 'wolf']) assert.ok(shies(id), id); for (const id of ['bear', 'lion', 'trex', 'dragon', 'deer', 'elephant']) assert.ok(!shies(id), id); assert.ok(ITEMS.bugle.blow); const m = new Mortal({ name: 'A' }); m.add('bugle', 1); assert.ok(m.quick.includes('bugle'), 'at hand'); });
