import test from 'node:test';
import assert from 'node:assert/strict';
import { Keys } from '../src/save/lock.js';
// What browsers do with navigator.locks, for two pages at once.
const shared = () => { const held = new Set(); return { request: (n, o, fn) => { if (held.has(n)) return Promise.resolve(fn(null)); held.add(n); return Promise.resolve(fn({ name: n })).finally(() => held.delete(n)); } }; };
const tick = () => new Promise((r) => setTimeout(r, 0));
test('one page at a time holds a box', async () => { const api = shared(), a = new Keys(api), b = new Keys(api); assert.equal(await a.take(1), true); assert.equal(await b.take(1), false); assert.equal(await b.take(2), true, 'another box is free'); assert.equal(await a.take(1), true, 'the one who has it still has it'); a.free(1); await tick(); await tick(); assert.equal(await b.take(1), true); });
test('without locks in the browser everything goes on as before', async () => { for (const api of [undefined, null, {}]) { const k = new Keys(api); assert.equal(await k.take(0), true); k.free(0); } const bad = new Keys({ request: () => { throw new Error('not here'); } }); assert.equal(await bad.take(0), true); const no = new Keys({ request: () => Promise.reject(new Error('refused')) }); assert.equal(await no.take(0), true); });
