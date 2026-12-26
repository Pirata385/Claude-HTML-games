// What lightning shows of somebody for a blink: the bones, shining by themselves (slot 5). They hang on the same rig as the
// body, so they stand exactly as it does. An Azhuran keeps its horns and claws, and has bones in tail and wings too.
import { Skin } from './skin.js';
import { HB } from './human.js';
import { extras, ownOf, FRAME } from './azhuran.js';
const PALE = [222, 240, 255], DIM = [150, 186, 240], HOLE = [14, 16, 44], one = (b) => [b, b, 1];
// blood: of the Azhuran whose bones these are, or null
export function buildSkeleton(blood = null) {
  const s = new Skin(), B = HB, bone = (a, b, r, k, c = PALE, end = 1.5) => { const at = (f) => a.map((v, i) => v + (b[i] - v) * f); s.tube([a, at(0.12), at(0.5), at(0.88), b], [r * end, r * 1.15, r * 0.8, r * 1.15, r * end], 5, (i, j) => (j & 1 ? c : c.map((v) => v * 0.86)), one(k), 5, 3); }, knob = (o, r, k, c = PALE) => s.blob(o, r, c, k, 0, 5);
  // ---- skull
  s.blob([0, 1.69, -0.008], [0.08, 0.078, 0.094], (v) => (v[1] > 0.3 ? PALE : DIM.map((q, i) => (q + PALE[i]) / 2)), B.HEAD, 1, 5); s.blob([0, 1.61, 0.042], [0.052, 0.04, 0.05], PALE, B.HEAD, 0, 5); s.blob([0, 1.552, 0.044], [0.047, 0.016, 0.046], PALE, B.HEAD, 0, 5); for (const x of [1, -1]) { s.blob([x * 0.033, 1.65, 0.078], [0.021, 0.02, 0.016], HOLE, B.HEAD, 0, 0); knob([x * 0.064, 1.615, 0.03], [0.014, 0.012, 0.03], B.HEAD, DIM); } s.blob([0, 1.612, 0.094], [0.009, 0.013, 0.006], HOLE, B.HEAD, 0, 0); for (let i = -2; i <= 2; i++) s.blob([i * 0.013, 1.575, 0.09 - Math.abs(i) * 0.005], [0.0045, 0.008, 0.004], HOLE, B.HEAD, 0, 0);
  // ---- spine, ribs, shoulders, hips
  for (let i = 0; i < 12; i++) { const y = 1.0 + i * 0.044; knob([0, y, -0.03 + 0.014 * Math.sin(i * 0.5)], [0.021, 0.017, 0.022], y < 1.1 ? B.HIPS : y > 1.47 ? B.HEAD : B.CHEST, i & 1 ? PALE : DIM); } bone([0, 1.2, 0.108], [0, 1.41, 0.088], 0.015, B.CHEST);
  for (let i = 0; i < 6; i++) { const y = 1.4 - i * 0.042, w = 0.1 + 0.05 * Math.sin((i + 0.8) * 0.55), front = i < 5; for (const x of [1, -1]) { const p = [[0.012, y + 0.02, -0.035], [w * 0.75, y + 0.02, -0.075], [w * 1.05, y, 0.0], [w * 0.75, y - 0.02, 0.075], [0.014, y - 0.012, 0.1]].slice(0, front ? 5 : 3).map((q) => [q[0] * x, q[1], q[2]]); s.tube(p, 0.0085, 4, i & 1 ? DIM : PALE, one(B.CHEST), 5, 3); } }
  for (const x of [1, -1]) {
    const [ua, fa, th, sh, ft] = x > 0 ? [B.UAL, B.FAL, B.THL, B.SHL, B.FTL] : [B.UAR, B.FAR, B.THR, B.SHR, B.FTR]; bone([x * 0.02, 1.43, 0.07], [x * 0.17, 1.435, 0.0], 0.009, B.CHEST); s.both([x * 0.06, 1.4, -0.085, ...one(B.CHEST)], [x * 0.17, 1.42, -0.05, ...one(B.CHEST)], [x * 0.09, 1.25, -0.095, ...one(B.CHEST)], DIM, 5);
    bone([x * 0.187, 1.405, 0], [x * 0.2, 1.16, 0], 0.014, ua); bone([x * 0.192, 1.14, 0.004], [x * 0.196, 0.9, 0.018], 0.0085, fa); bone([x * 0.212, 1.14, -0.004], [x * 0.214, 0.9, 0.01], 0.0075, fa, DIM); for (let i = 0; i < 4; i++) { const z = 0.04 - i * 0.016; s.tube([[x * 0.205, 0.89, 0.014], [x * 0.205, 0.85, z], [x * 0.2, 0.8 + (i === 0 || i === 3 ? 0.012 : 0), z + 0.006]], [0.008, 0.006, 0.004], 4, PALE, one(fa), 5, 3); } s.tube([[x * 0.202, 0.885, 0.026], [x * 0.196, 0.85, 0.056]], [0.007, 0.004], 4, PALE, one(fa), 5, 3);
    s.blob([x * 0.075, 0.98, -0.012], [0.06, 0.052, 0.03], PALE, B.HIPS, 0, 5); bone([x * 0.09, 0.93, 0], [x * 0.095, 0.53, 0.012], 0.018, th); knob([x * 0.095, 0.51, 0.034], [0.019, 0.022, 0.014], sh, DIM); bone([x * 0.09, 0.49, 0.008], [x * 0.098, 0.09, -0.016], 0.0135, sh); bone([x * 0.112, 0.47, -0.004], [x * 0.114, 0.1, -0.024], 0.0065, sh, DIM); knob([x * 0.1, 0.045, -0.035], [0.022, 0.026, 0.028], ft); for (let i = 0; i < 3; i++) s.tube([[x * 0.1, 0.05, -0.01], [x * 0.1 + (i - 1) * 0.02, 0.02, 0.115]], [0.011, 0.005], 4, i & 1 ? DIM : PALE, one(ft), 5, 3);
  }
  if (!blood) return s;
  // ---- horns and claws are bone already; the tail is a string of them, and a wing is a hand with very long fingers
  const e = extras(1, ownOf(blood)); for (let i = 0; i < e.count; i += 3) { if (e.c[i * 4 + 3] !== 0) continue; for (let v = i; v < i + 3; v++) { const f = Math.min(1, 0.62 + (e.c[v * 4] + e.c[v * 4 + 1]) / 900); s.p.push(...e.p.slice(v * 3, v * 3 + 3)); s.n.push(...e.n.slice(v * 4, v * 4 + 3), 0); s.c.push(...PALE.map((q) => q * f), 5); s.b.push(...e.b.slice(v * 4, v * 4 + 4)); } }
  const { T, TIP, SH, WR, TIPS } = FRAME, P = [...T, TIP]; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const u = k / 4, r = 0.021 * (1 - (i + u) / 4.6); s.blob([0, P[i][1] + (P[i + 1][1] - P[i][1]) * u, P[i][2] + (P[i + 1][2] - P[i][2]) * u], [r, r * 0.8, r * 1.15], k & 1 ? DIM : PALE, 16 + i, 0, 5); }
  if (blood.wings) for (const x of [1, -1]) { const a = x > 0 ? 20 : 24, X = (p) => [p[0] * x, p[1], p[2]]; bone(X(SH), X(WR), 0.017, a); TIPS.forEach((t, i) => bone(X(WR), X(t), 0.0095 - i * 0.001, a + 1 + i, i ? DIM : PALE)); } return s;
}
