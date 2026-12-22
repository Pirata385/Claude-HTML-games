import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import { buildTile, leafLevel, RES } from '../src/terrain/tile.js';
import { oreAt, ORES } from '../src/mortal/ore.js';
test('a vein that a tunnel cuts open can be seen in its walls, in its own colour', () => {
  const w = makeWorld('x3', 'small'); let hits = 0, tried = 0; for (let i = 0; i < 9000 && tried < 5; i++) { const x = Math.round(Math.sin(i * 1.3) * 200), z = Math.round(Math.cos(i * 0.71) * 200), s = w.sample(x, z, 1), h = s.h0; if (h < s.water + 6 || w.open(x, z)) continue; const y = Math.round(h - 4 - (i % 5)), k = oreAt(w.m.seed, x, y, z, h - y); if (!k || k === 'gem') continue; tried++; const n = w.edits.ops.length; w.edits.dig(x, y, z, 1.7); const T = RES, ix = Math.floor((x + w.half) / T), iz = Math.floor((z + w.half) / T), t = buildTile(w, leafLevel(w.m.side), ix, iz, { vol: true }), v = t; assert.ok(t.vol, 'a tile with volume'); const x0 = -w.half + ix * T, z0 = -w.half + iz * T, c = ORES[k].c; let near = 0; for (let e = 0; e < v.pos.length / 3; e++) { if (Math.hypot(v.pos[e * 3] + x0 - x, v.pos[e * 3 + 1] - y, v.pos[e * 3 + 2] + z0 - z) > 3.4) continue; const d = Math.hypot(v.col[e * 4] - c[0], v.col[e * 4 + 1] - c[1], v.col[e * 4 + 2] - c[2]); if (d < 60) near++; } if (near) hits++; w.edits.ops.length = n; }
  assert.ok(tried >= 4, `${tried} veins`); assert.ok(hits >= tried - 1, `${hits} of ${tried} seen`);
});
