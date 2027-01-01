import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, recipesAt } from '../src/mortal/items.js';
import { SORTS, sortOf, together } from '../src/craft/wares.js';
import { hasGlyph } from '../src/ui/glyphs.js';
test('everything an anvil makes is found under one kind, and no kind is empty', () => { const n = {}; for (const r of recipesAt('anvil', 6)) { const s = sortOf(r.out); assert.ok(SORTS.some(([k]) => k === s), `${r.out}: ${s}`); n[s] = (n[s] || 0) + 1; } for (const [k, , id] of SORTS) { assert.ok(n[k] > 0, k); assert.ok(ITEMS[id] && hasGlyph(id), id); assert.equal(sortOf(id), k, 'its picture is one of them'); } assert.ok(Math.max(...Object.values(n)) < 100); const own = together(recipesAt('anvil', 6).filter((r) => sortOf(r.out) === 'class')).map((r) => ITEMS[r.out].cls); assert.equal(own.filter((c, i) => c !== own[i - 1]).length, new Set(own).size, 'what belongs to one class lies together'); assert.deepEqual(['axe_iron', 'knife_steel', 'sword_cobalt', 'bow_iron', 'shield_iron', 'armour_iron', 'ring', 'bullet', 'k_rapier1', 'tank1'].map(sortOf), ['tools', 'tools', 'swords', 'bows', 'armour', 'armour', 'other', 'guns', 'class', 'other']); });
