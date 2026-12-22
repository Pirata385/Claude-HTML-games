import test from 'node:test';
import assert from 'node:assert/strict';
import { chorus } from '../src/audio/chorus.js';
const day = { inside: 1, day: 1, green: 0.8, cold: 0, rain: 0, sea: 0, deep: 0, roof: 0 };
test('birds sing by day over green land under the open sky', () => { assert.ok(chorus(day).birds > 0.5); assert.equal(chorus(day).crickets, 0); assert.ok(chorus({ ...day, day: 0 }).crickets > 0.5); assert.equal(chorus({ ...day, day: 0 }).birds, 0); assert.equal(chorus({ ...day, green: 0.05 }).birds, 0); assert.equal(chorus({ ...day, rain: 0.6 }).birds, 0); });
test('no birds and no crickets in caves, halls, under water or out at sea', () => { for (const o of [{ roof: 1 }, { deep: 1 }, { roof: 0.6 }, { sea: 1 }, { sea: 0.75 }]) for (const d of [1, 0]) { const c = chorus({ ...day, day: d, ...o }); assert.deepEqual([c.birds, c.crickets], [0, 0], JSON.stringify(o)); } assert.ok(chorus({ ...day, sea: 0.25 }).birds > 0, 'a shore with trees has birds'); });
test('under a roof of rock wind, waves and rain fade and water drips', () => { const c = chorus({ ...day, sea: 0.5, high: 0.5, roof: 1 }); assert.ok(c.air < 0.15); assert.ok(c.drips > 0); assert.equal(chorus(day).air, 1); assert.equal(chorus(day).drips, 0); assert.equal(chorus({ ...day, roof: 1, sunk: 1 }).drips, 0); });
