import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, recipesAt } from '../src/mortal/items.js';
import { METALS } from '../src/mortal/metals.js';
import { SORTS, sortOf, arranged, headOf, stuffOf, typeOf, stuffsAt } from '../src/craft/wares.js';
import { hasGlyph } from '../src/ui/glyphs.js';
const AT = ['hand', 'bench', 'loom', 'fire', 'furnace', 'anvil'], runs = (l) => l.filter((k, i) => k !== l[i - 1]);
test('everything a station makes is found under one kind, and no kind is empty', () => {
  for (const st of AT) { const n = {}; for (const r of recipesAt(st, 6)) { const s = sortOf(r.out, st); assert.ok(SORTS[st].some(([k]) => k === s), `${st} ${r.out}: ${s}`); n[s] = (n[s] || 0) + 1; } for (const [k, , id] of SORTS[st]) { if (st !== 'hand') assert.ok(n[k] > 0, `${st} ${k}`); assert.ok(ITEMS[id] && hasGlyph(id), id); assert.equal(sortOf(id, st), k, 'its picture is one of them'); } assert.ok(Math.max(...Object.values(n)) < 100); }
  assert.deepEqual(['axe_iron', 'knife_steel', 'sword_cobalt', 'bow_iron', 'shield_iron', 'armour_iron', 'ring', 'bullet', 'k_rapier1', 'tank1'].map((k) => sortOf(k)), ['tools', 'tools', 'swords', 'bows', 'armour', 'armour', 'other', 'guns', 'class', 'other']); assert.deepEqual(['axe_stone', 'bow', 'boots_leather', 'boots', 'anvil', 'made_bed', 'car', 'antidote', 'ledger', 'rope'].map((k) => sortOf(k, 'bench')), ['tools', 'arms', 'armour', 'clothes', 'stations', 'furniture', 'travel', 'draughts', 'paper', 'other']);
});
test('a book is in order by kind, then by what a thing is, then by what it is made of; nothing is lost', () => {
  for (const st of AT) { const all = recipesAt(st, 6), l = arranged(all, st), kinds = runs(l.map((r) => sortOf(r.out, st))), ids = SORTS[st].map(([k]) => k); assert.equal(new Set(l).size, all.length, st); assert.deepEqual(kinds, ids.filter((k) => kinds.includes(k)), `${st}: every kind once, in the order of the list at the side`);
    for (const k of kinds.filter((q) => q !== 'class')) { const t = l.filter((r) => sortOf(r.out, st) === k).map((r) => r.out), types = t.map(typeOf); assert.deepEqual(types, types.slice().sort((a, b) => a - b), `${st} ${k}`); for (const q of new Set(types)) { const m = t.filter((id) => typeOf(id) === q).map(stuffOf); assert.deepEqual(m, m.slice().sort((a, b) => a - b), `${st} ${k}`); } }
    const own = l.filter((r) => ITEMS[r.out].cls).map((r) => headOf(r.out, st)); assert.equal(runs(own).length, new Set(own).size, 'what belongs to one class lies together'); }
  const sw = arranged(recipesAt('anvil', 6), 'anvil').map((r) => r.out).filter((id) => /^sword_/.test(id)); assert.deepEqual(sw, Object.keys(METALS).map((k) => `sword_${k}`), 'swords in the order of the metals above them'); assert.deepEqual(arranged(recipesAt('bench', 6), 'bench').slice(0, 6).map((r) => r.out), ['pick_stone', 'axe_stone', 'knife_stone', 'knife_bone', 'rod', 'torch']);
});
test('above the book stands what goes into more than one thing', () => { assert.deepEqual(stuffsAt('anvil', []), Object.keys(METALS)); for (const st of ['hand', 'bench', 'loom', 'fire']) { const all = recipesAt(st, 6), l = stuffsAt(st, all); assert.ok(l.length > 4 && new Set(l).size === l.length, st); for (const k of l) { assert.ok(hasGlyph(k), k); assert.ok(all.filter((r) => r.need[k]).length > 1, k); } } assert.equal(stuffsAt('bench', recipesAt('bench', 6))[0], 'hide'); });
