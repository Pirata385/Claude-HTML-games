// A person in stone on a plinth. The figure is the very body that people have, dressed, posed once and coloured like rock, so
// that a king in stone has the crown, the beard or the horns that the king had.
import { buildHuman, poseHuman, humanRig, G, bits } from '../creatures/human.js';
import { buildAzhuran, azRig } from '../creatures/azhuran.js';
import { Geo } from '../render/geo.js';
const STONE = [172, 166, 158], DARK = [118, 112, 122], TALL = 1.55, TOP = 1.05, k = (c, f) => c.map((v) => v * f);
const HOLD = [[G.SWORD, G.SHIELD], [G.STAFF], [], [G.HAMMER]], POSE = [{ act: 'guard', a: 1 }, { act: '', a: 0 }, { act: 'talk', a: 0.9 }, { act: '', a: 0 }];
const HORNED = { horns: 11, els: ['fire'], body: 'dragon', coat: 'black', tail: 'plain', wings: false, curl: 0.3, hue: 0.5 };
// i: number of the shape (life/honour.js): sex and what it holds; from 8 on the horned ones. d: 1 close by, 0 far away, where
// a few edges are enough. The body is the simple one that people have from some way off.
export function statue(i, d = 1) {
  const horned = i >= 8, sex = i & 1, held = horned ? (i & 2 ? 1 : 0) : i >> 1, rig = horned ? azRig : humanRig, q = new Geo(), C = horned ? DARK : STONE; const wear = [sex ? G.WOMAN : G.MAN, held === 0 ? G.TUNIC : G.ROBE, sex ? (held === 2 ? G.BUN : G.LONG) : G.SHORT, sex || held === 0 ? 0 : G.BEARD, horned ? 0 : G.CROWN, held === 3 ? 0 : G.CAPE, held === 0 ? G.ARMOUR : 0, ...HOLD[held]], [mask, hold] = bits(...wear), on = (g) => !g || (g >= 48 ? false : g >= 40 ? mask & (1 << (g - 24)) : g >= 16 ? hold & (1 << (g - 16)) : mask & (1 << g));
  if (!d) { const h = TOP + 1.42 * TALL; q.box(-0.8, -0.9, -0.8, 0.8, TOP, 0.8, C).tube([0, TOP, 0], [0, h, 0], held ? 0.46 : 0.3, 0.27, 5, k(C, 0.95)).blob([0, h + 0.28, 0], 0.2, C, 0, 0, 1.1, 0, 2).cone([0, h + 0.4, 0], 0.2, horned ? 0.42 : 0.2, 5, k(C, 0.9), 0); for (const s of [-1, 1]) q.tube([s * 0.3, h - 0.02, 0], [s * 0.42, h - 0.85, 0.1], 0.1, 0.07, 4, C); if (HOLD[held].length) q.tube([-0.44, h - (held === 1 ? 2 : 0.9), 0.24], [-0.4, h + (held === 1 ? 0.6 : 0.3), 0.3], 0.045, 0.03, 3, k(C, 0.8)); return q; }
  // the plinth
  for (const [r, y0, y1, f] of [[0.95, -0.9, 0.22, 0.86], [0.72, 0.22, 0.88, 1], [0.82, 0.88, TOP, 1.06]]) q.box(-r, y0, -r, r, y1, r, k(C, f)); q.quad([-0.46, 0.36, 0.735], [0.46, 0.36, 0.735], [0.46, 0.76, 0.735], [-0.46, 0.76, 0.735], [150, 118, 64]);
  const s = horned ? buildAzhuran(0, HORNED) : buildHuman(0), M = new Float32Array(rig.bones.length * 12); poseHuman({ ph: 0, sp: 0, run: 0, t: 2.2, seed: 3, look: 0, hold: hold, arms: true, ...POSE[held] }, M, 0, rig); const at = (v) => { const p = [s.p[v * 3], s.p[v * 3 + 1], s.p[v * 3 + 2]], b = s.b[v * 4] * 12, e = s.b[v * 4 + 1] * 12, w = s.b[v * 4 + 2] / 255, f = (o) => [0, 1, 2].map((i) => M[o + i * 4] * p[0] + M[o + i * 4 + 1] * p[1] + M[o + i * 4 + 2] * p[2] + M[o + i * 4 + 3]), A = f(b), B = f(e); return A.map((x, i) => (x * w + B[i] * (1 - w)) * TALL + (i === 1 ? TOP : 0)); };
  for (let v = 0; v < s.count; v += 3) { const g = s.n[v * 4 + 3]; if (!on(g)) continue; const c = [0, 1, 2].map((e) => s.c[v * 4 + e]), l = (c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15) / 255; q.tri(at(v), at(v + 1), at(v + 2), k(C, 0.8 + 0.3 * l)); }
  // what the simple body leaves out: the crown, long hair or a beard, and the hammer
  const [hx, hy, hz] = (() => { const o = 2 * 12, p = [0, 1.63, 0.01]; return [0, 1, 2].map((i) => (M[o + i * 4] * p[0] + M[o + i * 4 + 1] * p[1] + M[o + i * 4 + 2] * p[2] + M[o + i * 4 + 3]) * TALL + (i === 1 ? TOP : 0)); })(), L = k(C, 1.1); if (!horned) for (let j = 0; j < 7; j++) { const a = (e) => { const u = e / 7 * 6.2832; return [Math.cos(u) * 0.185 + hx, Math.sin(u) * 0.2 + hz]; }, [x0, z0] = a(j), [x1, z1] = a(j + 1), [xm, zm] = a(j + 0.5), y = hy + 0.06; q.both([x1, y, z1], [x0, y, z0], [xm, y + 0.3, zm], L).both([x0, y, z0], [x1, y, z1], [(x0 + x1) / 2, y - 0.08, (z0 + z1) / 2], k(C, 0.9)); }
  if (sex) q.tube([hx, hy + 0.02, hz - 0.17], [hx, hy - 0.62, hz - 0.2], 0.15, 0.07, 5, k(C, 0.84), 0, true); else if (held) q.tube([hx, hy - 0.46, hz + 0.17], [hx, hy - 0.1, hz + 0.1], 0.025, 0.13, 5, k(C, 0.88));
  if (held === 3) { q.tube([-0.42, TOP + 0.02, 0.5], [-0.42, TOP + 1.42, 0.42], 0.045, 0.045, 5, k(C, 0.82)).box(-0.62, TOP + 0.005, 0.36, -0.22, TOP + 0.24, 0.64, k(C, 0.9)); } return q;
}
