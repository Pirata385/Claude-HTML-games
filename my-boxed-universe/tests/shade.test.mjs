// Shadows of people: only those near the middle of the shadow map cast one, whatever order they are drawn in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Actors } from '../src/render/actors.js';
import { PRESETS } from '../src/save/settings.js';
const body = () => ({ count: 3, p: [], n: [], c: [], build: (g) => g });
const xs = (e, n) => Array.from({ length: n }, (_, i) => e.data[i * 16]).sort((a, b) => a - b);
test('only the near ones cast shadows, and nobody is lost', () => {
  const A = new Actors(1), k = A.kind('x', () => [body(), null]), draw = []; A.begin(); A.shade(10, 0, 5); for (const x of [30, 11, -20, 8, 90, 14, 10]) A.put(k, 0, x, 0, 0, 1, 0, 0, 1, [0, 0, 0, 0], 0); A.end();
  const e = k[0]; assert.equal(e.geo.instanceCount, 7); assert.deepEqual(xs(e, 7), [-20, 8, 10, 11, 14, 30, 90]); A.shadow({ render: () => draw.push([e.geo.instanceCount, e.mesh.visible, xs(e, e.geo.instanceCount)]) }, null); assert.deepEqual(draw, [[4, true, [8, 10, 11, 14]]]); assert.equal(e.geo.instanceCount, 7); assert.equal(e.mesh.visible, true);
  A.begin(); A.put(k, 0, 200, 0, 0, 1, 0, 0, 1, [0, 0, 0, 0], 0); A.end(); A.shadow({ render: () => draw.push(e.mesh.visible) }, null); assert.equal(draw[1], false, 'a kind without any near one is left out'); assert.equal(e.mesh.visible, true);
});
test('without a middle everybody casts one', () => { const A = new Actors(1), k = A.kind('x', () => [body(), null]); A.begin(); for (const x of [0, 5000]) A.put(k, 0, x, 0, 0, 1, 0, 0, 1, [0, 0, 0, 0], 0); A.end(); let n = 0; A.shadow({ render: () => { n = k[0].geo.instanceCount; } }, null); assert.equal(n, 2); });
test('weak devices let fewer cast one and simplify city blocks sooner', () => { const { low, medium, high } = PRESETS; assert.ok(low.shade < medium.shade && medium.shade <= high.shade); assert.ok(low.blockNear < medium.blockNear && medium.blockNear < high.blockNear && high.blockNear <= 1); });
