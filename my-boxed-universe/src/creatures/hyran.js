// The body of a Hyran: a human one, taller, with the ears and the tail of a horse. Everything a human can wear fits, for it
// is the same mesh; ears and tail are a small mesh of their own over a skeleton with six bones more. They kick rather than
// punch, and that is in here as well.
import { Skin } from './skin.js';
import { LOC, POS } from './pose.js';
import { HB, humanRig, HUMAN_FLESH, buildHuman } from './human.js';
import { clamp, smooth } from '../core/noise.js';
export const TALL = 1.1; // against a human
// ---- bones: four of the tail, one of each ear
const T = [[0, 1.0, -0.085], [0, 0.95, -0.24], [0, 0.7, -0.38], [0, 0.42, -0.43]], TIP = [0, 0.13, -0.5], EAR = [0.05, 1.765, -0.012];
export const HYTAIL = [16, 17, 18, 19], EARS = [20, 21];
export const hyRig = { legs: humanRig.legs, bones: [...humanRig.bones, ...T.map(([x, y, z], i) => ({ p: i ? 15 + i : HB.HIPS, x, y, z })), ...[1, -1].map((s) => ({ p: HB.HEAD, x: s * EAR[0], y: EAR[1], z: EAR[2] }))] };
export const HY_FLESH = { ...HUMAN_FLESH, still: [...HUMAN_FLESH.still, 16, 17, 18, 19, 20, 21], thick: [...HUMAN_FLESH.thick, 0.05, 0.05, 0.05, 0.04, 0.03, 0.03] };
const add = (b, x, y = 0, z = 0) => { LOC[b * 3] += x; LOC[b * 3 + 1] += y; LOC[b * 3 + 2] += z; }, set = (b, x, y, z) => { LOC[b * 3] = x; LOC[b * 3 + 1] = y; LOC[b * 3 + 2] = z; };
// A kick: the knee comes up, the leg shoots out, the body leans away from it. u: 0..1, side: which leg, H: how hard
export function kick(u, side, H = 1) {
  const up = smooth(0, 0.34, u) * (1 - smooth(0.36, 0.52, u)), hit = smooth(0.34, 0.5, u) * (1 - smooth(0.66, 1, u)), on = Math.min(1, up + hit), [L, S] = side > 0 ? [humanRig.legs[0], humanRig.legs[1]] : [humanRig.legs[1], humanRig.legs[0]], B = HB; if (on < 0.002) return;
  const mix = (b, x, y, z) => { for (let i = 0, v = [x, y, z]; i < 3; i++) LOC[b * 3 + i] += (v[i] - LOC[b * 3 + i]) * on; }; add(B.HIPS, (-0.12 * up - 0.34 * hit) * H, side * (0.25 * up - 0.5 * hit) * on, -side * 0.1 * hit); mix(L.u, -1.35 * up - 1.42 * hit * (0.9 + 0.12 * H), 0, side * 0.1); mix(L.l, 1.75 * up + 0.12 * hit, 0, 0); mix(L.f, 0.35 * up - 0.35 * hit, 0, 0); add(S.u, 0.12 * up + 0.34 * hit * H); add(S.l, 0.05 * on);
  add(B.CHEST, 0.14 * hit, side * 0.3 * hit); add(B.HEAD, 0.2 * hit); mix(B.UAL, -0.75, 0, 0.35 + 0.35 * hit); mix(B.UAR, -0.75, 0, -0.35 - 0.35 * hit); mix(B.FAL, -1.35, 0, 0); mix(B.FAR, -1.35, 0, 0);
}
// Down on both hands and out with both feet behind, as a horse does it. u: 0..1
export function buck(u) {
  const down = smooth(0, 0.26, u) * (1 - smooth(0.74, 1, u)), out = smooth(0.28, 0.44, u) * (1 - smooth(0.62, 0.84, u)), tuck = down * (1 - out), B = HB; if (down < 0.002) return; const mix = (b, x, y = 0, z = 0) => { for (let i = 0, v = [x, y, z]; i < 3; i++) LOC[b * 3 + i] += (v[i] - LOC[b * 3 + i]) * down; };
  POS[1] -= 0.42 * tuck + 0.2 * out; mix(B.HIPS, 1.05 * tuck + 1.5 * out); mix(B.CHEST, 0.3 * tuck - 0.05 * out); mix(B.HEAD, -0.7); for (const [U, L, s] of [[B.UAL, B.FAL, 1], [B.UAR, B.FAR, -1]]) { mix(U, -1.35 - 0.2 * out, 0, s * 0.16); mix(L, -0.12); } for (const q of humanRig.legs) { if (q.arm) continue; const s = q === humanRig.legs[0] ? 1 : -1; mix(q.u, -2.0 * tuck + 0.12 * out, 0, s * (0.06 + 0.1 * out)); mix(q.l, 2.0 * tuck + 0.02); mix(q.f, 0.3 * tuck - 0.5 * out); }
}
// One foot first through the air.
export function flykick(u) {
  const on = smooth(0, 0.16, u) * (1 - smooth(0.82, 1, u)), B = HB, [L, S] = humanRig.legs; if (on < 0.002) return; const mix = (b, x, y = 0, z = 0) => { for (let i = 0, v = [x, y, z]; i < 3; i++) LOC[b * 3 + i] += (v[i] - LOC[b * 3 + i]) * on; };
  mix(B.HIPS, -0.42, -0.25, 0); mix(B.CHEST, 0.3, 0.3); mix(B.HEAD, 0.12, 0); mix(L.u, -1.32, 0, 0.04); mix(L.l, 0.1); mix(L.f, -0.35); mix(S.u, -0.75, 0, -0.12); mix(S.l, 1.95); mix(S.f, 0.4); mix(B.UAL, 0.5, 0, 0.7); mix(B.UAR, -0.9, 0, -0.5); mix(B.FAL, -0.7); mix(B.FAR, -1.3);
}
// What legs like these do to any body that has learnt it. Returns whether there was something to do.
const legwork = (st) => { const act = st.act2 || st.act; if (act !== 'kick' && act !== 'buck' && act !== 'flykick') return false; const a = st.act2 ? st.a2 : st.a, k = st.k || 0.5; if (act === 'kick') kick(st.k ? clamp(a / k, 0, 1) : (a * 1.15) % 1, st.k ? (st.turn2 ? 1 : -1) : Math.floor(a * 1.15) & 1 ? 1 : -1, 1 + 0.25 * (st.heavy || 0)); else (act === 'buck' ? buck : flykick)(clamp(a / k, 0, 1)); return true; };
humanRig.after = (st) => { legwork(st); }; // a god who has taken up the class
// Tail and ears follow whatever the body does. lie, sit: 0..1 as in poseHuman.
hyRig.after = (st, lie, sit) => {
  const t = st.t, seed = st.seed || 0, walk = clamp((st.sp || 0) / 0.7, 0, 1), run = Math.max(st.run || 0, clamp(((st.sp || 0) - 4) / 5, 0, 1)), fast = clamp(((st.sp || 0) - 8) / 10, 0, 1), ph = (st.ph || 0) * 6.2832, act = st.act2 || st.act, air = st.air === 'fly' || act === 'soar', swim = st.air === 'swim' || act === 'dive', flick = Math.max(0, Math.sin(t * 0.63 + seed * 5) - 0.86) * 7;
  HYTAIL.forEach((b, i) => { let x = [0.06, -0.02, 0.02, 0.05][i] + 0.04 * Math.sin(t * 0.8 + seed - i * 0.6), y = (0.06 + 0.07 * walk) * Math.sin(t * (1 + 1.4 * walk) + seed * 2 - i * 0.8) * (1 + i * 0.3) + 0.1 * walk * Math.sin(ph - i * 0.7); y += 0.32 * flick * Math.sin(t * 9 - i * 1.1) * (i ? 0.7 : 1); x += (i === 0 ? 0.62 : i === 1 ? 0.24 : 0.12) * run + (i < 2 ? 0.2 : 0.06) * fast + 0.07 * run * Math.sin(ph * 2 - i * 0.9); if (air) x += i ? 0.02 : 0.3; if (swim) { x += i ? 0.05 : 0.5; y += 0.14 * Math.sin(t * 4 - i * 0.9); } if (sit) { x += (i === 0 ? 0.75 : i === 1 ? 0.35 : -0.15) * sit; y += 0.25 * sit; } if (lie) { x = x * (1 - lie) + (i === 0 ? -0.55 : 0) * lie; y = y * (1 - lie) + 0.3 * lie; } set(b, x, y, 0); });
  // Ears turn by themselves, lie flat in anger and in a gallop, and droop in sleep.
  const flat = act === 'panic' || act === 'sword' || act === 'kick' || act === 'buck' || act === 'flykick' || (st.hate > 0) ? 1 : 0, back = Math.max(0.55 * fast, flat * 0.8, lie * 0.6); EARS.forEach((b, i) => { const s = i ? -1 : 1, f = Math.max(0, Math.sin(t * 0.9 + seed * 3 + i * 2.3) - 0.8) * 5; set(b, -back * 0.9 + 0.12 * f * Math.sin(t * 16), s * (0.1 + 0.5 * f + 0.6 * back), -s * (0.12 + 0.35 * back + 0.15 * lie)); });
  const gall = clamp(((st.sp || 0) - 14) / 14, 0, 1); if (gall && !air && !swim) { add(HB.HIPS, 0.26 * gall); add(HB.CHEST, 0.1 * gall); add(HB.HEAD, -0.3 * gall); } legwork(st);
};
// ---- the mesh. Colour slots as in human.js: 1 skin, 4 hair.
export function buildParts(d = 1) {
  const s = new Skin(), W = (f) => [255 * Math.min(1, f), 255 * Math.min(1, f), 255 * Math.min(1, f)], one = (b) => [b, b, 1]; s.group = 0;
  // Ears: a leaf that is rolled in, hair outside and skin inside, open to the front and a little to the side.
  for (const q of [1, -1]) {
    const E = one(q > 0 ? 20 : 21), x0 = EAR[0], V = (x, y, z) => [q * x, y, z, ...E], face = (a, b, c, col, sl) => (q > 0 ? s.tri(V(...a), V(...b), V(...c), col, sl) : s.tri(V(...a), V(...c), V(...b), col, sl)); if (!d) { const a = [x0 - 0.024, 1.75, 0.012], b = [x0 + 0.03, 1.745, 0.0], c = [x0 + 0.002, 1.75, -0.03], t = [x0 + 0.014, 1.88, 0.0]; face(a, b, t, W(0.7), 4); face(b, c, t, W(0.85), 4); face(c, a, t, W(0.95), 4); continue; }
    const rows = [[1.748, 0.019, 0.022, 0], [1.782, 0.027, 0.026, 0.002], [1.826, 0.025, 0.02, 0.004], [1.864, 0.013, 0.01, 0.007]], tip = [x0 + 0.009, 1.893, 0.008], ring = rows.map(([y, w, dz, o]) => [[x0 - w + o, y, 0.016], [x0 - w * 0.75 + o, y, -dz * 0.7], [x0 + o, y, -dz], [x0 + w * 0.85 + o, y, -dz * 0.6], [x0 + w + o, y, 0.01], [x0 + o * 1.0 + 0.002, y, -dz * 0.35]]);
    for (let i = 0; i < rows.length; i++) { const A = ring[i], Z = ring[i + 1]; for (let j = 0; j < 4; j++) { const f = 0.82 + 0.05 * ((i + j) % 3); if (Z) { face(A[j + 1], A[j], Z[j], W(f), 4); face(A[j + 1], Z[j], Z[j + 1], W(f * 0.96), 4); } else face(A[j + 1], A[j], tip, W(f), 4); } /* the hollow */ for (const [a, b, f] of [[0, 5, 0.66], [5, 4, 0.76]]) { if (Z) { face(A[a], A[b], Z[b], W(f), 1); face(A[a], Z[b], Z[a], W(f), 1); } else face(A[a], A[b], tip, W(f), 1); } }
  }
  // The tail: a short root of flesh under long hair that falls to the calves and parts into strands at the end.
  const P = [[0, 1.03, -0.05], [0, 1.0, -0.13], ...T.slice(1), [0, 0.27, -0.455], TIP], BN = [[HB.HIPS, 16, 0.7], one(16), [16, 17, 0.5], [17, 18, 0.5], [18, 19, 0.5], one(19), one(19)];
  const line = (off, end, f) => { const n = d ? 9 : 4, pts = [], bs = []; for (let i = 0; i <= n; i++) { const u = i / n * (P.length - 1) * end, j = Math.min(P.length - 2, Math.floor(u)), w = u - j, A = P[Math.max(0, j - 1)], M = P[Math.min(P.length - 1, j + 2)], spread = Math.sin(Math.min(1, i / n * 1.15) * Math.PI) * 0.55 + i / n * 0.75, p = [0, 1, 2].map((e) => { const a = P[j][e], b = P[j + 1][e], t1 = (b - A[e]) * 0.5, t2 = (M[e] - a) * 0.5; return a + t1 * w + (3 * (b - a) - 2 * t1 - t2) * w * w + (t1 + t2 - 2 * (b - a)) * w ** 3; }); pts.push([p[0] + off[0] * spread, p[1] + off[1] * spread, p[2] + off[2] * spread]); bs.push(w < 0.5 ? BN[j] : BN[j + 1]); } return [pts, bs, f]; };
  const strand = (off, end, r, sides, f) => { const [pts, bs] = line(off, end), n = pts.length - 1; s.tube(pts, pts.map((_, i) => r * (0.42 + 1.05 * Math.sin(Math.min(1, i / n * 0.92 + 0.08) * Math.PI) ** 0.8) * (i === n ? 0.12 : 1)), sides, (i, j) => W(f - 0.07 * ((i + j) & 1)), bs, 4, 3); };
  strand([0, 0, 0], 0.97, 0.062, d ? 8 : 4, 0.92); if (d) { for (const [x, y, z, e, r, f] of [[0.05, 0, 0.012, 0.93, 0.034, 0.84], [-0.05, 0, 0.01, 0.95, 0.034, 0.98], [0.028, 0.0, -0.05, 1, 0.034, 1], [-0.03, 0, -0.045, 0.9, 0.032, 0.8], [0.0, 0, 0.05, 0.88, 0.03, 0.74], [0.062, 0, -0.03, 0.82, 0.02, 0.94]]) strand([x, y, z], e, r, 5, f); /* where it begins */ s.tube([[0, 1.045, -0.05], [0, 1.02, -0.12], [0, 0.985, -0.17]], [0.03, 0.036, 0.03], 6, W(0.86), [[HB.HIPS, 16, 0.7], one(16), one(16)], 4, 3); }
  return s;
}
// Body and parts as one mesh, for whoever is taken apart or cut in stone.
export function buildHyran(d = 1, age = 0) { const o = new Skin(), join = (s) => { for (const [k, m] of [['p', 3], ['n', 4], ['c', 4], ['b', 4]]) for (let v = 0; v < s.count * m; v++) o[k].push(s[k][v]); }; join(buildHuman(d, age)); join(buildParts(d)); return o; }
