import test from 'node:test';
import assert from 'node:assert/strict';
import { pixelSize, Pace, PRESETS } from '../src/save/settings.js';
const SCREENS = [720, 750, 828, 1080, 1125, 1170, 1260, 1290, 1440];
test('each pixel setting is sharper than the one before on every phone, and ultra uses the whole screen', () => { for (const short of SCREENS) for (const q of Object.values(PRESETS)) { const [c, n, f, u] = ['chunky', 'normal', 'fine', 'ultra'].map((k) => pixelSize(k, short, q.lines)); assert.ok(c > n, `${short} ${c} ${n}`); assert.ok(f < n || n === 1, `${short} at ${q.lines}: fine ${f}, normal ${n}`); assert.ok(u <= f); assert.equal(u, 1); } assert.equal(pixelSize('ultra', 2160, 432), 2, 'a 4K screen need not draw every point'); });
test('fine draws about twice the points of normal, never four times', () => { for (const short of SCREENS) for (const q of Object.values(PRESETS)) { const n = pixelSize('normal', short, q.lines), f = pixelSize('fine', short, q.lines); if (n > 1) assert.ok((n / f) ** 2 <= 2.4 && (n / f) ** 2 >= 1.5, `${short} at ${q.lines}: ${((n / f) ** 2).toFixed(1)} times`); } });
test('the resolution goes down when frames are slow and does not bounce back into the same trouble', () => {
  const p = new Pace(); let t = 0; const cost = () => 16 + 26 / p.scale ** 2, steps = []; for (let i = 0; i < 400; i++) { const ms = Math.max(16.7, cost()); t += ms * 45 / 1000; const was = p.scale; p.feel(ms, t); if (p.scale !== was) steps.push([t.toFixed(0), p.scale]); } assert.ok(p.scale > 1.2, `${p.scale}`); assert.ok(Math.max(16.7, cost()) < 34, `${cost()} ms`); assert.ok(steps.length <= 7, `${steps.length} changes: ${JSON.stringify(steps)}`);
  const q = new Pace(); q.scale = 1.7; for (let i = 0; i < 200; i++) q.feel(16.7, i * 0.75); assert.equal(q.scale, 1, 'comes back when there is room'); const r = new Pace(); for (let i = 0; i < 100; i++) r.feel(25, i); assert.equal(r.scale, 1, '40 frames a second is fine');
});
