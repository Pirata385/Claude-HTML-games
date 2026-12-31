// The body of a Harpin: a human one, a little smaller, with a pair of feathered wings, tufts of feathers over the ears, a long
// ragged tail, and from the knee down the legs of a bird. Everything a human wears above the knee fits. The skeleton is that of a
// human with fourteen bones more: four of the tail, four of each wing, one of each tuft. Boots and capes are for others.
import { Skin } from './skin.js';
import { LOC, shapes } from './pose.js';
import { HB, humanRig, HUMAN_FLESH, buildHuman } from './human.js';
import { clamp, lerp, smooth } from '../core/noise.js';
export const TALL = 0.94; // against a human
// ---- bones
const T = [[0, 1.0, -0.085], [0, 0.87, -0.24], [0, 0.62, -0.37], [0, 0.36, -0.45]], TIP = [0, 0.08, -0.6], SH = [0.075, 1.36, -0.1], WR = [0.66, 1.66, -0.16], EAR = [0.078, 1.665, -0.012];
const wingBones = (s, at) => [{ p: HB.CHEST, x: s * SH[0], y: SH[1], z: SH[2] }, ...[0, 1, 1].map((d) => ({ p: at + d, x: s * WR[0], y: WR[1], z: WR[2] }))];
export const HPTAIL = [16, 17, 18, 19], HPWING = [{ a: 20, side: 1 }, { a: 24, side: -1 }], TUFTS = [28, 29];
export const hpRig = { legs: humanRig.legs, bones: [...humanRig.bones, ...T.map(([x, y, z], i) => ({ p: i ? 15 + i : HB.HIPS, x, y, z })), ...wingBones(1, 20), ...wingBones(-1, 24), ...[1, -1].map((s) => ({ p: HB.HEAD, x: s * EAR[0], y: EAR[1], z: EAR[2] }))] };
export const HP_FLESH = { ...HUMAN_FLESH, still: [...HUMAN_FLESH.still, ...hpRig.bones.map((_, i) => i).slice(16)], thick: [...HUMAN_FLESH.thick, ...hpRig.bones.slice(16).map(() => 0.04)] };
// ---- how a wing folds: the wrist stands beside the head, the long feathers hang down to the calves and a little away from the body
const E1 = [1.95, 1.8, -0.2], E2 = [1.76, 0.92, -0.2], E3 = [1.14, 0.6, -0.18], { frame, under, euler } = shapes, dir = (a, b) => b.map((v, i) => v - a[i]), slope = (e) => Math.atan2(e[1] - WR[1], e[0] - WR[0]), SHUT = [(slope(E1) - slope(E2)) * 0.9, (slope(E1) - slope(E3)) * 0.88];
const turned = (from, up, to, up2) => { const A = frame(from, up), B = frame(to, up2); return [0, 1, 2].map((i) => [0, 1, 2].map((j) => B[i][0] * A[j][0] + B[i][1] * A[j][1] + B[i][2] * A[j][2])); };
const fold = (to, up, down, out) => { const arm = turned(dir(SH, WR), [0, 1, 0], to, up), hand = turned(dir(WR, E1), [0, 1, 0], down, out); return [euler(arm), euler(under(arm, hand))]; }, FOLDED = fold([0.46, 0.5, -0.3], [0.62, 0.72, 0.1], [-0.1, -1, 0.05], [0.9, -0.05, -0.36]), SNUG = fold([0.36, 0.02, -0.4], [0.5, 0.8, 0.2], [-0.2, -1, 0.16], [0.94, -0.1, -0.16]); // SNUG: under a roof
// open: 0 folded, 1 spread; beat: forward and back; lift: up and down; sweep: the hand drawn back, for a dive
function wing(w, open, beat, lift = 0, sweep = 0, snug = 0) { const s = w.side, k = 1 - open, a = w.a * 3, set = (o, i) => { const q = FOLDED[i], t = SNUG[i], at = (e) => (q[e] + (t[e] - q[e]) * snug) * k; LOC[o] = at(0); LOC[o + 1] = s * at(1); LOC[o + 2] = s * at(2); }; set(a, 0); set(a + 3, 1); LOC[a + 1] += s * beat * open; LOC[a + 2] += s * (lift + 0.62 * sweep) * open; LOC[a + 4] += s * beat * 0.75 * open; LOC[a + 5] -= s * 1.95 * sweep * open; LOC[a + 8] = s * SHUT[0] * Math.max(k, 0.96 * sweep); LOC[a + 11] = s * SHUT[1] * Math.max(k, 0.96 * sweep); }
const setB = (b, x, y, z) => { LOC[b * 3] = x; LOC[b * 3 + 1] = y; LOC[b * 3 + 2] = z; }, mixB = (b, x, y, z, w) => { for (let i = 0, v = [x, y, z]; i < 3; i++) LOC[b * 3 + i] += (v[i] - LOC[b * 3 + i]) * w; };
// Tail, wings and tufts follow whatever the body does. lie, sit: 0..1 as in poseHuman. st.air2: 'glide', 'dive' or 'flap' for the
// player, who decides that alone; the others change between beating and gliding by themselves.
hpRig.after = (st, lie, sit) => {
  const t = st.t, seed = st.seed || 0, act = st.act2 || st.act, sp = st.sp || 0, walk = clamp(sp / 0.7, 0, 1), run = st.run || 0, soar = st.act === 'soar', hero = st.act === 'wing', air = soar || hero || st.act === 'hover' || (st.act === 'heave' && st.high), swim = st.act === 'dive', flat = soar ? clamp(sp / 8, 0.25, 1) : hero ? clamp((st.tilt || 0) / 1.4, 0, 1) : 0, ph = (st.ph || 0) * 6.2832, q = Math.sin(t * 1.1 + seed * 2);
  HPTAIL.forEach((b, i) => { let x = [0.02, 0, 0.03, 0.05][i] + 0.04 * Math.sin(t * 0.9 + seed - i * 0.7), y = (0.07 + 0.09 * walk) * Math.sin(t * (1.1 + walk) + seed * 2 - i * 0.8) * (1 + i * 0.35) + 0.08 * walk * Math.sin(ph - i * 0.6); if (run) x += (i === 0 ? 0.55 : i === 1 ? 0.2 : 0.06) * run; if (air || swim) { x += (i === 0 ? lerp(0.05, -0.62, flat) : lerp(0.02, -0.14, flat)); y *= 0.6; if (swim) y += 0.14 * Math.sin(t * 4 - i); } if (sit) { x += (i === 0 ? 0.7 : i === 1 ? 0.3 : -0.15) * sit; y += 0.25 * sit; } if (lie) { x = x * (1 - lie) + (i === 0 ? -0.8 : i === 1 ? -0.12 : 0.05) * lie; y = y * (1 - lie) + 0.2 * lie; } setB(b, x, y, 0); });
  const how = st.air2 || (soar && Math.sin(t * 0.55 + seed * 3) > 0.25 ? 'glide' : ''), beat = how === 'glide' ? 0.03 : how === 'dive' ? 0 : lerp(0.62, 0.42, flat), w = 7.4 + (st.boost || 0) * 3, s = Math.sin(t * w + seed), rise = Math.cos(t * w + seed), dive = how === 'dive' ? 1 : 0, wild = act === 'panic' || act === 'cheer' ? 0.35 + 0.2 * Math.sin(t * 9 + seed) : act === 'dance' ? 0.25 + 0.2 * Math.sin(t * 3 + seed) : 0;
  for (const W of HPWING) { if (air) wing(W, 1, (how === 'glide' ? 0.06 + 0.02 * q : 0.1) + s * beat, 0.08 - 0.06 * flat + 0.12 * beat * rise + (how === 'glide' ? 0.1 : 0), dive); else wing(W, swim ? 0 : Math.max(wild, (0.03 + 0.03 * q) * (1 - lie) + 0.16 * run) * (1 - (st.snug || 0)), 0.12 * run * Math.sin(ph * 2), 0, 0, st.snug || 0); }
  // In the air the arms lie along the body, unless they have something to do, and the claws are drawn up behind.
  if (air && !st.act2 && !st.did && (soar || hero) && flat > 0.2) { const k = smooth(0.2, 0.8, flat); mixB(HB.UAL, 0.42, 0, 0.22, k); mixB(HB.UAR, 0.42, 0, -0.22, k); mixB(HB.FAL, -0.3, 0, 0, k); mixB(HB.FAR, -0.3, 0, 0, k); mixB(HB.THL, 0.12, 0, 0.05, k); mixB(HB.THR, 0.16, 0, -0.05, k); mixB(HB.SHL, 0.22, 0, 0, k); mixB(HB.SHR, 0.3, 0, 0, k); mixB(HB.FTL, 1.1, 0, 0, k); mixB(HB.FTR, 1.1, 0, 0, k); }
  // The tufts turn by themselves, and lie back in anger, in fear and in the wind.
  const back = Math.max(lie * 0.5, act === 'panic' || act === 'sword' || act === 'stab' || st.hate > 0 ? 0.8 : 0, (hero || soar) ? 0.9 * flat : 0); TUFTS.forEach((b, i) => { const e = i ? -1 : 1, f = Math.max(0, Math.sin(t * 0.8 + seed * 3 + i * 2.1) - 0.82) * 5; setB(b, -0.75 * back + 0.1 * f * Math.sin(t * 15), e * (0.35 * back), -e * (0.1 * f + 0.3 * back + 0.25 * lie)); });
};
// ---- the mesh. Colour slots as in human.js: 4 the hair, 6 the plumage.
const one = (b) => [b, b, 1], W3 = (f) => [255 * Math.min(1, f), 255 * Math.min(1, f), 255 * Math.min(1, f)], SCUTE = [74, 54, 46], CLAW = [40, 34, 38];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, at3 = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
// A feather from its root to its tip, dark on one side of the shaft. w: half its width, n: which way its face looks, b0, b1: bones at both ends
function feather(s, a, z, w, n, b0, b1, f, slot = 6, fine = true) {
  const side = unit(cross(unit(dir(a, z)), n)), P = (u, k) => [...at3(a, z, u).map((v, i) => v + side[i] * w * k), ...(u < 0.35 ? b0 : b1)], l = W3(f), d = W3(f * 0.84); if (!fine) { s.both(P(0, 0.4), P(0.8, 1), P(1, 0), l, slot); s.both(P(0, 0.4), P(1, 0), P(0.8, -1), d, slot); s.both(P(0, 0.4), P(0.8, -1), P(0, -0.4), d, slot); return; }
  const A = P(0, 0), M = P(0.62, 0), E = P(1, 0); for (const [k, c] of [[1, l], [-1, d]]) { const R = P(0, 0.45 * k), X = P(0.55, k), Y = P(0.86, 0.82 * k); s.both(A, R, X, c, slot); s.both(A, X, M, c, slot); s.both(M, X, Y, c, slot); s.both(M, Y, E, c, slot); }
}
export function buildParts(d = 1) {
  const s = new Skin(); s.group = 0; const fine = !!d;
  for (const x of [1, -1]) {
    // ---- a wing
    const a = x > 0 ? 20 : 24, A = one(a), Eb = one(a + 1), F2 = one(a + 2), F3 = one(a + 3), M = [a, a + 1, 0.5], m = (p) => [x * p[0], p[1], p[2]], N = [0, 0, x], arm = (u) => at3(SH, WR, u), R0 = [HB.CHEST, a, 0.6];
    if (fine) {
      // long feathers of the hand, spread like fingers; the last ones belong to the fold of the finger they lie on
      const fan = [[2.02, 1.92, Eb, 0.96], [2.04, 1.62, Eb, 0.9], [1.98, 1.34, Eb, 0.95], [1.86, 1.1, F2, 0.88], [1.7, 0.92, F2, 0.94], [1.5, 0.78, F3, 0.87], [1.3, 0.68, F3, 0.93]]; fan.forEach(([X, Y, b, f], i) => feather(s, m([WR[0] + 0.05 - i * 0.012, WR[1] - i * 0.012, WR[2] - i * 0.004]), m([X, Y, -0.2 + i * 0.005]), 0.115 - i * 0.004, N, b, b, f * 0.8));
      // those of the arm, which hang down like a curtain
      [[1.0, 1.08, 0.58, F3], [0.82, 0.9, 0.56, A], [0.64, 0.72, 0.6, A], [0.46, 0.54, 0.68, A], [0.28, 0.36, 0.78, A], [0.1, 0.2, 0.9, A]].forEach(([u, X, Y, b], i) => { const p = arm(u); feather(s, m([p[0], p[1] - 0.01, p[2] - 0.012]), m([X, Y, -0.15]), 0.125, N, u > 0.9 ? M : A, b, (i & 1 ? 0.86 : 0.94) * 0.78); });
      // short ones over them, lighter, in two rows
      for (let i = 0; i < 5; i++) { const u = 0.12 + i * 0.2, p = arm(u); feather(s, m([p[0], p[1] + 0.012, p[2] + 0.014]), m([p[0] + 0.07, p[1] - 0.34 - 0.03 * (i & 1), p[2] + 0.01]), 0.1, N, A, A, i & 1 ? 1 : 0.92, 6, false); } for (let i = 0; i < 4; i++) { const e = i / 3; feather(s, m([WR[0] + 0.04 + e * 0.3, WR[1] + 0.01 + e * 0.035, WR[2] + 0.012]), m([WR[0] + 0.32 + e * 0.38, WR[1] - 0.3 + e * 0.22, WR[2] + 0.01]), 0.085, N, Eb, Eb, i & 1 ? 0.92 : 1, 6, false); }
      // flesh and bone: shoulder, elbow, the knob of the wrist with its spur, the hand
      const el = [lerp(SH[0], WR[0], 0.5), lerp(SH[1], WR[1], 0.5) - 0.05, SH[2] - 0.04]; s.tube([[x * (SH[0] - 0.02), SH[1] - 0.01, SH[2] + 0.03], m(el), m([WR[0] - 0.02, WR[1], WR[2]])], [0.052, 0.045, 0.038], 6, (i, j) => W3(j & 1 ? 0.86 : 0.94), [[a, HB.CHEST, 0.7], A, M], 6, 3); s.blob(m([WR[0], WR[1] + 0.012, WR[2]]), [0.062, 0.058, 0.055], W3(0.98), M, 0, 6); s.tube([m(WR), m([WR[0] + 0.5, WR[1] + 0.06, WR[2] - 0.012]), m([1.45, 1.77, -0.18])], [0.036, 0.022, 0.005], 5, (i, j) => W3(j & 1 ? 0.8 : 0.9), Eb, 6, 3); s.tube([m([WR[0] + 0.01, WR[1] + 0.05, WR[2] + 0.01]), m([WR[0] + 0.045, WR[1] + 0.105, WR[2] + 0.03])], [0.014, 0.002], 4, CLAW, M, 0, 3);
    } else { const V = (p, b) => [...m(p), ...b], two = (p, q, r, f) => s.both(V(...p), V(...q), V(...r), W3(f), 6), w = [WR, M], e = [WR, Eb], t1 = [E1, Eb], t2 = [E2, F2], t3 = [E3, F3], t4 = [[0.12, 0.86, -0.12], R0], s0 = [[SH[0] - 0.02, SH[1] + 0.04, SH[2]], A]; two(e, t1, t2, 0.8); two(e, t2, t3, 0.72); two(w, t3, t4, 0.76); two(w, t4, s0, 0.84); }
    // ---- three blades of feathers over the ear
    const B = one(x > 0 ? 28 : 29), nT = unit([x * 0.35, 0.1, 1]); for (const [X, Y, Z, w, f, y0] of fine ? [[0.2, 1.93, -0.07, 0.026, 1, 0.012], [0.225, 1.83, -0.085, 0.024, 0.9, 0], [0.205, 1.745, -0.085, 0.022, 0.96, -0.012], [0.155, 1.86, -0.04, 0.02, 0.86, 0.01]] : [[0.2, 1.92, -0.07, 0.045, 0.95, 0]]) feather(s, [x * EAR[0], EAR[1] + y0, EAR[2]], [x * X, Y, Z], w, nT, B, B, f, 4, false);
    // ---- the leg of a bird: feathers down over the knee, a thin shank with its scutes, a ring, and four toes
    const th = x > 0 ? HB.THL : HB.THR, sh = x > 0 ? HB.SHL : HB.SHR, ft = x > 0 ? HB.FTL : HB.FTR, n = fine ? 6 : 3, S = one(sh), Ft = one(ft), X = x * 0.098;
    s.tube([[x * 0.095, 0.57, 0.01], [x * 0.096, 0.48, 0.006], [X, 0.38, -0.012], [X, 0.33, -0.014]], [0.056, 0.061, 0.042, 0.026], n, (i, j) => W3((i === 1 ? 0.92 : 0.8) - 0.06 * (j & 1)), [[th, sh, 0.7], [sh, th, 0.7], S, S], 6, 3); s.tube([[X, 0.36, -0.013], [X, 0.22, -0.016], [x * 0.1, 0.07, -0.018]], [0.029, 0.024, 0.029], n, (i, j) => SCUTE.map((v) => v * (j & 1 ? 0.9 : 1.04)), [S, S, [ft, sh, 0.6]], 0, 3);
    const toe = (dx, z, r) => { const p = (u, y) => [x * 0.1 + dx * u, y, -0.018 + (z + 0.018) * u, ...Ft], L = [p(0.05, 0.045), p(0.45, 0.038), p(0.86, 0.018)].map((q) => q.slice(0, 3)); s.tube(L, [r, r * 0.86, r * 0.7], fine ? 4 : 3, (i, j) => SCUTE.map((v) => v * (j & 1 ? 0.88 : 1.02)), Ft, 0, 0); s.tube([L[2], p(1.14, 0.002).slice(0, 3)], [r * 0.72, 0.002], 3, CLAW, Ft, 0, 1); }; toe(0, 0.17, 0.021); toe(0.085, 0.135, 0.019); toe(-0.085, 0.135, 0.019); toe(0, -0.115, 0.018); if (fine) s.tube([[X, 0.115, -0.0175], [X, 0.09, -0.0175]], [0.034, 0.034], 6, [168, 116, 62], [[ft, sh, 0.4], [ft, sh, 0.5]], 0, 3);
  }
  // ---- a ruff of down where the neck begins
  if (fine) for (let i = 0; i < 9; i++) { const u = i / 9 * 6.2832 + 0.17, c = Math.cos(u), z = Math.sin(u); feather(s, [c * 0.062, 1.475, z * 0.056 - 0.004], [c * 0.128, 1.402 - 0.012 * (i & 1), z * 0.108 - 0.004], 0.052, unit([c, 0.55, z]), [HB.CHEST, HB.HEAD, 0.7], one(HB.CHEST), i & 1 ? 0.9 : 1, 4, false); }
  // ---- the tail: a thin whip, ragged with feathers all the way down
  const P = [[0, 1.02, -0.05], ...T.slice(1), TIP], BN = [[HB.HIPS, 16, 0.6], [16, 17, 0.5], [17, 18, 0.5], [18, 19, 0.5], one(19)], n = fine ? 10 : 4, pts = [], bs = []; for (let i = 0; i <= n; i++) { const u = i / n * 4, j = Math.min(3, Math.floor(u)), w = u - j, K = P[Math.max(0, j - 1)], L = P[Math.min(4, j + 2)]; pts.push([0, 1, 2].map((e) => { const p0 = P[j][e], p1 = P[j + 1][e], t1 = (p1 - K[e]) * 0.5, t2 = (L[e] - p0) * 0.5; return p0 + t1 * w + (3 * (p1 - p0) - 2 * t1 - t2) * w * w + (t1 + t2 - 2 * (p1 - p0)) * w ** 3; })); bs.push(w < 0.5 ? BN[j] : BN[j + 1]); }
  s.tube(pts, pts.map((_, i) => lerp(fine ? 0.045 : 0.06, 0.012, i / n)), fine ? 5 : 3, (i, j) => W3(0.78 - 0.07 * (j & 1)), bs, 6, 3); if (fine) for (let i = 1; i < n; i++) for (const x of [1, -1]) { const p = pts[i], q = pts[Math.min(n, i + 1)], v = unit(dir(p, q)), l = 0.1 + 0.05 * Math.sin(i * 2.1 + x) + (i > n - 3 ? 0.07 : 0); feather(s, p, [p[0] + x * l * 0.62, p[1] + v[1] * l * 1.25, p[2] + v[2] * l * 1.25 - 0.02 * (i & 1)], 0.032, [0, 0.35, x], bs[i], bs[i], i & 1 ? 0.76 : 0.88, 6, false); }
  if (fine) for (const [x, y, z] of [[0, -0.16, -0.12], [0.05, -0.12, -0.08], [-0.05, -0.1, -0.1]]) feather(s, TIP, [TIP[0] + x, TIP[1] + y * 0.45, TIP[2] + z], 0.03, [1, 0, 0], one(19), one(19), 0.84, 6, false);
  return s;
}
// The common body without what a bird has instead: calves, boots and feet.
const CALF = new Set([HB.SHL, HB.SHR, HB.FTL, HB.FTR]);
export function unshod(h) { const o = new Skin(); for (let i = 0; i < h.count; i += 3) { if (h.n[i * 4 + 3] === 0 && [0, 1, 2].every((e) => CALF.has(h.b[(i + e) * 4]))) continue; for (const [k, m] of [['p', 3], ['n', 4], ['c', 4], ['b', 4]]) for (let v = i * m; v < (i + 3) * m; v++) o[k].push(h[k][v]); } return o; }
// Body and parts as one mesh, for whoever is taken apart or cut in stone.
export function buildHarpin(d = 1, age = 0) { const o = unshod(buildHuman(d, age)), s = buildParts(d); for (const [k, m] of [['p', 3], ['n', 4], ['c', 4], ['b', 4]]) for (let v = 0; v < s.count * m; v++) o[k].push(s[k][v]); return o; }
