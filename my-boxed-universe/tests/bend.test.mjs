import test from 'node:test';
import assert from 'node:assert/strict';
import { roundness } from '../src/hero/air.js';
import { airOf } from '../src/hero/air.js';
test('near the ground the world is nearly flat, at the edge of the air it is a whole ball, and it closes steadily', () => { for (const S of [1024, 2048, 4096]) { const A = airOf(S); assert.ok(roundness(S, 2) * S <= 0.56); assert.ok(Math.abs(roundness(S, A) * S - Math.PI * 2) < 0.01); let last = 0; for (let h = 0; h <= A; h += A / 60) { const k = roundness(S, h); assert.ok(k >= last - 1e-9); last = k; } } });
test('from no height is more of the map in sight than there is', () => { for (const S of [1024, 2048, 4096]) for (let h = 10; h < airOf(S); h += 25) { const R = 1 / roundness(S, h), far = R * Math.acos(R / (R + h)); assert.ok(far < S * 0.64, `${S} at ${h}: ${far / S}`); } });
