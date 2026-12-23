import test from 'node:test';
import assert from 'node:assert/strict';
import { buildings } from '../src/build/models.js';
import { K, KIND_COUNT, KIND_NAMES, look } from '../src/build/kinds.js';
test('every building kind has a sound model that stands on the ground, and a lighter one for afar', () => {
  const l = buildings(); assert.equal(l.length, KIND_COUNT); l.forEach(([a, b], i) => { const n = KIND_NAMES[i]; for (const g of [a, b]) { if (!g) continue; assert.ok(g.p.every(Number.isFinite), n); assert.equal(g.c.length / 4, g.count); let lo = 1e9, hi = -1e9; for (let q = 1; q < g.p.length; q += 3) { lo = Math.min(lo, g.p[q]); hi = Math.max(hi, g.p[q]); } assert.ok(lo < 0.75 && lo > -6 && hi > 0.3 && hi < 20, `${n} ${lo} ${hi}`); } assert.ok(a.count / 3 < 640, `${n} ${a.count / 3}`); if (b) assert.ok(b.count < a.count * 0.75 && b.count / 3 < 130, `${n} far ${b.count / 3}`); });
});
test('every purpose, era and style picks a kind and a roof', () => { for (const t of ['home', 'fire', 'well', 'store', 'market', 'forge', 'mill', 'hall', 'idol', 'dock', 'shrine', 'keep']) for (let l = 0; l < 5; l++) for (const s of ['timber', 'adobe', 'reed']) { const [k, c] = look({ t, l }, s, 0.99); assert.ok(k >= 0 && k !== K.SITE); assert.equal(c.length, 3); } });
