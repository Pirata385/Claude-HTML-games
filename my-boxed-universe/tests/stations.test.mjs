import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, RECIPES, STATIONS, recipesAt } from '../src/mortal/items.js';
import { cleanBook, PLACED } from '../src/mortal/book.js';
import { THINGS } from '../src/render/things.js';
const outs = (s, era) => new Set(recipesAt(s, era).map((r) => r.out)), METAL = /_(bronze|iron|steel)$/;
test('a fire cooks and does nothing else, and nothing else cooks', () => { const l = recipesAt('fire'); assert.ok(l.length >= 4); for (const r of l) assert.equal(ITEMS[r.out].k, 'food', r.out); for (const r of RECIPES) if (ITEMS[r.out].k === 'food') assert.equal(r.at, 'fire', r.out); });
test('metal arms, armour and tools come from an anvil only', () => { const n = RECIPES.filter((r) => METAL.test(r.out)); assert.ok(n.length >= 16); for (const r of n) assert.equal(r.at, 'anvil', r.out); for (const s of Object.keys(STATIONS)) if (s !== 'anvil') for (const id of outs(s)) assert.ok(!METAL.test(id), `${id} at ${s}`); });
test('a furnace makes bars and nothing else', () => { assert.deepEqual([...outs('furnace')].sort(), ['bronze', 'gold', 'iron', 'silver', 'steel']); });
test('a workbench does what hands do and more; the other stations share nothing', () => { const hand = outs('hand'), bench = outs('bench'); for (const id of hand) assert.ok(bench.has(id), id); for (const id of ['chest', 'raft', 'boat', 'shield_wood', 'armour_leather', 'longbow', 'potion_heal', 'anvil']) assert.ok(bench.has(id) && !hand.has(id), id); const S = ['bench', 'fire', 'furnace', 'anvil']; for (const a of S) for (const b of S) if (a !== b) for (const id of outs(a)) assert.ok(!outs(b).has(id), `${id} at ${a} and ${b}`); });
test('every recipe belongs to a station that is there, and late things wait for their age', () => { for (const r of RECIPES) assert.ok(STATIONS[r.at], r.at); assert.ok(!outs('anvil', 3).has('rifle')); assert.ok(outs('anvil', 6).has('rifle')); assert.ok(!outs('bench', 5).has('car')); assert.ok(outs('bench', 6).has('car')); });
// Nobody may need an anvil to get an anvil: stations open up from bare hands, one after the other.
test('from empty hands one gets to every station', () => { const got = new Set(Object.keys(ITEMS).filter((k) => ITEMS[k].wild)), open = new Set(['hand']); for (let i = 0; i < 12; i++) { for (const s of open) for (const r of recipesAt(s, 4)) if (Object.keys(r.need).every((k) => got.has(k))) got.add(r.out); for (const k of got) if (ITEMS[k].at) open.add(ITEMS[k].at); } assert.deepEqual([...open].sort(), Object.keys(STATIONS).sort()); assert.ok(got.has('sword_steel')); });
test('an anvil can be set down, is drawn and is remembered', () => { assert.ok(THINGS[PLACED.anvil]); assert.equal(cleanBook({ placed: [{ k: 'anvil', x: 1, y: 2, z: 3 }] }).placed.length, 1); });
