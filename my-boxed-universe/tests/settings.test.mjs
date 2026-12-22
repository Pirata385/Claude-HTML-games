import test from 'node:test';
import assert from 'node:assert/strict';
import { pixelSize, PRESETS } from '../src/save/settings.js';
test('each pixel setting is sharper than the one before on every phone, and ultra uses the whole screen', () => { for (const short of [720, 870, 1080, 1170, 1290, 1440]) for (const q of Object.values(PRESETS)) { const [c, n, f, u] = ['chunky', 'normal', 'fine', 'ultra'].map((k) => pixelSize(k, short, q.lines)); assert.ok(c > n, `${short} ${c} ${n}`); assert.ok(f < n || n === 1, `${short} at ${q.lines}: fine ${f}, normal ${n}`); assert.ok(u <= f); assert.equal(u, 1); } assert.equal(pixelSize('ultra', 2160, 432), 2, 'a 4K screen need not draw every point'); });
