// What a broken tree leaves on the ground, and how it is picked up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { logsOf, scatter, cleanDrops, gather, MOST } from '../src/mortal/drops.js';
import { cleanBook } from '../src/mortal/book.js';
import { Mortal } from '../src/mortal/self.js';
import { Rng } from '../src/core/rng.js';
const rnd = () => { const r = new Rng(3); return () => r.next(); };
test('a tall tree gives more wood than a small one, a dead one little, and always some sticks', () => { const a = logsOf(3, false), b = logsOf(14, false), c = logsOf(14, true); assert.ok(b.wood > a.wood && a.wood >= 2 && b.wood <= 14 && c.wood <= 3); for (const q of [a, b, c]) assert.ok(q.stick >= 2); });
test('it lies in pieces along the trunk, nothing is lost', () => { const L = scatter(10, 20, 0.5, 8, { wood: 9, stick: 4 }, rnd()), n = (k) => L.filter((q) => q.k === k).reduce((s, q) => s + q.n, 0); assert.equal(n('wood'), 9); assert.equal(n('stick'), 4); assert.ok(L.length >= 4 && L.length <= 8); for (const q of L) assert.ok(Math.hypot(q.x - 10, q.z - 20) < 6.5); assert.ok(L.some((q) => Math.hypot(q.x - 10, q.z - 20) > 1.2), 'spread out'); });
test('whoever walks over it takes it, as far as the bag has room', () => { const m = new Mortal({}), l = [{ k: 'wood', n: 5, x: 0, y: 0, z: 0 }, { k: 'stick', n: 3, x: 9, y: 0, z: 0 }, { k: 'wood', n: 2, x: 0.5, y: 6, z: 0 }]; const got = gather(l, { x: 0.4, y: 0.2, z: 0.3 }, (k, n) => m.add(k, n)); assert.deepEqual(got, [['wood', 5]]); assert.equal(l.length, 2); assert.equal(m.count('wood'), 5); const full = gather(l, { x: 9, y: 0, z: 0 }, () => 1); assert.deepEqual(full, [['stick', 1]]); assert.equal(l.find((q) => q.k === 'stick').n, 2); });
test('it survives saving, and there is an end to the clutter', () => { const L = cleanDrops([{ k: 'wood', n: 4, x: 1, y: 2, z: 3, yaw: 0.2 }, { k: 'gold', n: 4, x: 1, y: 2, z: 3 }, { k: 'stick', n: -2, x: 1, y: 2, z: 3 }, null, { k: 'stick', n: 2, x: 'a', y: 2, z: 3 }]); assert.equal(L.length, 1); assert.equal(cleanDrops(Array.from({ length: 200 }, () => ({ k: 'wood', n: 1, x: 0, y: 0, z: 0 }))).length, MOST); assert.deepEqual(cleanBook(null).drops, []); assert.equal(cleanBook({ drops: [{ k: 'wood', n: 4, x: 1, y: 2, z: 3 }] }).drops.length, 1); });
