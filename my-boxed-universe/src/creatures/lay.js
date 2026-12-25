// How a body lies on uneven ground. pose.js moves everybody as if the world were a floor; drape() takes that pose and
// bends it over the land, one part after the other: trunk (pitch, roll, a bend in the back), tail, necks and heads, feet.
// The pose on the floor says what every part means to do. What is close to the ground there stays as close to the real
// ground; what is carried high stays with the body and only gets out of the way. So grazing, sleeping, hopping or striking
// need no word here, and neither does any species: measure() reads from the skin what a body can do.
// Metres of the body itself, seen from the spot it stands on: x right, y up, z towards the head.
import { clamp, lerp, smooth } from '../core/noise.js';
import { MOST, LOC, POS, W, bone, reach, toEuler, wrapA } from './bones.js';
const LEAN = 0.55; // 0: legs at right angles to the slope, 1: straight up and down
const STEEP = 1, TILT = 0.75; // no trunk pitches or rolls further, in radians
const FLAT = new Float32Array(MOST * 12), P = [0, 0, 0], Q = [0, 0, 0];

// ---- what a body is made of. Called once for each rig; solid: corners of the skin that belong to trunk, necks, heads and tail.
// Of the parts that come after them only what sits on the tail counts: clubs and fans drag along the ground, plates and horns do not.
export function measure(skin, rig, solid) {
  const B = rig.bones, own = B.map(() => []), top = B.map(() => -1e9), jaws = new Map([[rig.jaw, rig.head], ...rig.heads.map((h) => [h.jaw, h.head])]); for (let v = 0; v < skin.count; v++) { let b = skin.b[v * 4 + 2] > 127 ? skin.b[v * 4] : skin.b[v * 4 + 1]; const y = skin.p[v * 3 + 1]; if (v < solid) top[b] = Math.max(top[b], y); else if (!rig.tail.includes(b) || y > top[b]) continue; if (jaws.has(b)) b = jaws.get(b); own[b].push([skin.p[v * 3], skin.p[v * 3 + 1], skin.p[v * 3 + 2]]); }
  // The underside along an axis: in each stretch the lowest corner, and the one that touches first when it rolls to a side.
  const keel = (b, axis, down, most) => { const l = own[b]; if (!l.length) return []; const at = (p) => p[1] * axis[0] + p[2] * axis[1], low = (p) => p[1] * down[0] + p[2] * down[1]; let a = 1e9, e = -1e9, r = 0; for (const p of l) { a = Math.min(a, at(p)); e = Math.max(e, at(p)); r = Math.max(r, Math.abs(p[0])); } const n = clamp(Math.round((e - a) / (r * 0.9 + 1e-3)), 1, most), out = []; for (let i = 0; i < n; i++) { const S = l.filter((p) => { const t = (at(p) - a) / (e - a + 1e-6) * n; return t >= i - 0.01 && t <= i + 1.01; }); if (!S.length) continue; for (const x of [0, -0.62, 0.62]) { let m = -1e9, k = null; for (const p of S) { const v = x * p[0] + low(p) * (x ? 0.78 : 1) - (x ? 0 : Math.abs(p[0]) * 0.02); if (v > m) { m = v; k = p; } } if (!out.includes(k)) out.push(k); } } return out; };
  // One link of a chain: its bone, where it ends, its underside, and how thick it is below the middle.
  const link = (b, e) => { const j = B[b], dy = e[1] - j.y, dz = e[2] - j.z, l = Math.hypot(dy, dz) || 1, u = [dy / l, dz / l]; const K = keel(b, u, dz < 0 ? [u[1], -u[0]] : [-u[1], u[0]], 3); return { b, e, len: l, K, r: Math.max(0, e[1] - Math.min(e[1], ...K.map((p) => p[1]))) }; }, joint = (b) => [B[b].x, B[b].y, B[b].z], row = (l, tip) => l.map((b, i) => link(b, i < l.length - 1 ? joint(l[i + 1]) : tip));
  const far = (b, s) => { let m = -1e9, z = 0, lo = 1e9, hi = -1e9; for (const p of own[b]) m = Math.max(m, p[2] * s); for (const p of own[b]) if (p[2] * s > m - 1e-3) { z = p[2]; lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); } return [B[b].x, (lo + hi) / 2, z]; };
  const trunk = [rig.hips, rig.chest].map((b) => ({ b, K: keel(b, [0, 1], [-1, 0], 4) })), tail = rig.tail.length ? row(rig.tail, far(rig.tail[rig.tail.length - 1], -1)) : [], necks = [[...rig.neck, rig.head], ...rig.heads.map((h) => [...h.neck, h.head])].map((l) => row(l, far(l[l.length - 1], 1))), hose = rig.trunk.length ? row(rig.trunk, [0, rig.low + (B[rig.trunk[0]].y - rig.low) * 0.3, B[rig.trunk[rig.trunk.length - 1]].z]) : [];
  let lo = 1e9, hi = -1e9, z0 = 1e9, z1 = -1e9; for (const b of [rig.hips, rig.chest]) for (const p of own[b]) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
  // Feet that hang on the body instead of standing are part of its underside.
  for (const L of rig.legs) if (L.free) { const t = [...tail, ...necks[0], ...trunk].find((q) => q.b === L.par); if (t) t.K.push([L.x, L.P[3][1], L.P[3][0]]); }
  // What it stands on: the hindmost and the foremost pair of feet, wrists or, without any, the belly.
  const feet = rig.legs.filter((l) => !l.arm && !l.free), many = rig.fins.filter((f) => f.tip), leg = Math.max(rig.leg, 0.02); let back, fore, wide;
  if (feet.length) { back = Math.min(...feet.map((l) => l.P[3][0])); fore = Math.max(...feet.map((l) => l.P[3][0])); wide = feet.reduce((s, l) => s + Math.abs(l.x), 0) / feet.length; if (rig.prop) fore = Math.max(fore, B[rig.wings[0].a].z); } else if (many.length > 2) { back = Math.min(...many.map((f) => f.tip[2])); fore = Math.max(...many.map((f) => f.tip[2])); wide = Math.abs(many[0].tip[0]); } else { back = lerp(z0, z1, 0.15); fore = lerp(z0, z1, 0.85); wide = (hi - lo) * 0.4; }
  const span = fore - back, two = feet.length > 0 && span < leg * 0.3, low = feet.length ? span / leg : 3; if (two) { const c = (back + fore) / 2; back = c - leg * 0.35; fore = c + leg * 0.35; }
  // pitch, roll: how much of the slope the trunk takes over; the legs make up for the rest. A long low body lies in the
  // slope, a tall narrow one keeps itself upright, whoever balances on two legs stays level. bend: how far the back gives, in radians.
  rig.lay = { trunk, tail, necks, hose, feet, many, back, fore, wide, two, leg: feet.length ? leg : (hi - lo), thick: (hi - lo) / 2, pitch: two ? 0.3 : feet.length ? clamp(0.35 + 0.9 * low, 0.6, 1) : 1, roll: two ? 0.25 : feet.length ? clamp(0.25 + 0.9 * wide / leg, 0.3, 1) : 1, bend: two ? 0 : 0.7 * clamp((low - 0.5) / 1.8, 0.12, 1), slide: (hi - lo) * 0.18, legs: feet.length > 0, hug: rig.float || rig.kind === 'slither' };
}

// ---- sums
const put = (M, b, p, o) => { const k = b * 12; o[0] = M[k] * p[0] + M[k + 1] * p[1] + M[k + 2] * p[2] + M[k + 3]; o[1] = M[k + 4] * p[0] + M[k + 5] * p[1] + M[k + 6] * p[2] + M[k + 7]; o[2] = M[k + 8] * p[0] + M[k + 9] * p[1] + M[k + 10] * p[2] + M[k + 11]; return o; }, high = (M, b, p) => M[b * 12 + 4] * p[0] + M[b * 12 + 5] * p[1] + M[b * 12 + 6] * p[2] + M[b * 12 + 7];
const tipOf = (M, b) => Math.atan2(-M[b * 12 + 6], Math.hypot(M[b * 12 + 2], M[b * 12 + 10])), leanOf = (M, b) => Math.asin(clamp(M[b * 12 + 4], -1, 1)); // pitch and roll of a bone in the world
// The ground around a point as a plane: G = its fall to the right and ahead, how much longer a plumb line to it is than
// the shortest way, and its height at the point. A link that turns moves along the slope too, so a height alone would mislead it.
const G = { x: 0, z: 0, k: 1, h: 0 }, plane = (g, x, z, e) => { G.h = g.at(x, z); G.x = clamp((g.at(x - e, z) - g.at(x + e, z)) / (2 * e), -2.5, 2.5); G.z = clamp((g.at(x, z - e) - g.at(x, z + e)) / (2 * e), -2.5, 2.5); G.k = Math.hypot(G.x, 1, G.z); return G; };
// By how much a bone must turn about its own x axis (about: 0) or z axis (2) for one of its points to come to height y above
// the plane through the point (X, Z) that was looked at last: the smaller of the two answers, or as near as it gets.
function turnTo(rig, b, p, y, about, X, Z) {
  const B = rig.bones[b], q = B.p * 12, a = LOC[b * 3], cy = Math.cos(LOC[b * 3 + 1]), sy = Math.sin(LOC[b * 3 + 1]), cx = Math.cos(a), sx = Math.sin(a), t = LOC[b * 3 + 2], cz = Math.cos(t), sz = Math.sin(t), m0 = W[q] * G.x + W[q + 4] + W[q + 8] * G.z, m1 = W[q + 1] * G.x + W[q + 5] + W[q + 9] * G.z, m2 = W[q + 2] * G.x + W[q + 6] + W[q + 10] * G.z, a0 = m0 * cy - m2 * sy, a2 = m0 * sy + m2 * cy, J = m0 * (B.x + POS[b * 3]) + m1 * (B.y + POS[b * 3 + 1]) + m2 * (B.z + POS[b * 3 + 2]) + (W[q + 3] - X) * G.x + W[q + 7] - G.h + (W[q + 11] - Z) * G.z, v0 = p[0] - B.x, v1 = p[1] - B.y, v2 = p[2] - B.z, w0 = v0 * cz - v1 * sz, w1 = v0 * sz + v1 * cz; let K, C, S;
  if (about === 0) { const u1 = w1 * cx - v2 * sx, u2 = w1 * sx + v2 * cx; K = J + a0 * w0; C = m1 * u1 + a2 * u2; S = a2 * u1 - m1 * u2; } else { const n1 = m1 * cx + a2 * sx, n2 = a2 * cx - m1 * sx; K = J + n2 * v2; C = a0 * w0 + n1 * w1; S = n1 * w0 - a0 * w1; }
  const r = Math.hypot(C, S); if (r < 1e-6) return 0; const at = Math.atan2(S, C), o = Math.acos(clamp((y - K) / r, -1, 1)), i = wrapA(at + o), j = wrapA(at - o); return Math.abs(i) < Math.abs(j) ? i : j;
}
// Metres that a point rises over that plane when a bone further up the chain turns by one radian.
const lift = (b, B, p) => { const q = B.p < 0 ? -1 : B.p * 12, y = LOC[b * 3 + 1], c = Math.cos(y), s = Math.sin(y), ax = q < 0 ? c : W[q] * c - W[q + 2] * s, ay = q < 0 ? 0 : W[q + 4] * c - W[q + 6] * s, az = q < 0 ? -s : W[q + 8] * c - W[q + 10] * s, k = b * 12, x = p[0] - (W[k] * B.x + W[k + 1] * B.y + W[k + 2] * B.z + W[k + 3]), h = p[1] - (W[k + 4] * B.x + W[k + 5] * B.y + W[k + 6] * B.z + W[k + 7]), z = p[2] - (W[k + 8] * B.x + W[k + 9] * B.y + W[k + 10] * B.z + W[k + 11]); return (ay * z - az * h) * G.x + az * x - ax * z + (ax * h - ay * x) * G.z; };
// How high above the ground a point of the underside has to stay: where it is on a body at rest, or just off the ground. The
// dead lie as they fell.
const least = (L, b, p, dead) => Math.min(dead ? high(FLAT, b, p) : p[1], 0.06 * L.thick);
const seat = (L, K, b, from = 0.9, to = 2.6) => { let m = 1e9; for (const p of K) m = Math.min(m, high(FLAT, b, p)); return 1 - smooth(from, to, m / L.thick); }; // 1: lies on the ground, 0: is carried high

// ---- trunk. S: what a body remembers from the last picture; a heavy one does not twitch at every bump.
// p, r: pitch and roll, b, t: how far the back is bent and twisted, h: how far the hips came down or went up for the feet.
// A pair of feet over a shaft or beyond a brink carries nothing. h: the ground there, m: in the middle, o: at the other end, d:
// metres between. On a mere slope the other end rises as much as this one falls.
const brink = (h, m, o, d) => { const fall = (m - h) / d; return lerp(h, m, smooth(0.9, 1.3, fall) * smooth(0.4, 0.9, fall - Math.max(0, (o - m) / d))); };
function trunk(rig, L, g, S, dt, dead) {
  const H = rig.hips, C = rig.chest, mid = (L.back + L.fore) / 2, half = (L.fore - L.back) / 2, c0 = Math.cos(S.on ? S.p : 0), a = mid - half * c0, e = mid + half * c0, w = L.wide, al = g.at(-w, a), ar = g.at(w, a), el = g.at(-w, e), er = g.at(w, e), gm = g.at(0, mid), ha = (al + ar) / 2, he = (el + er) / 2, ga = brink(ha, gm, he, half * c0), ge = brink(he, gm, ha, half * c0), run = 2 * half * c0, line = -Math.atan2(ge - ga, run), side = Math.atan2(ar + er - al - el, 4 * w), kp = dead ? 1 : L.pitch, kr = dead ? 1 : L.roll;
  let bend = 0; if (L.bend) { const z = clamp(rig.bones[C].z, a + run * 0.2, e - run * 0.2), m = (g.at(-w * 0.6, z) + g.at(w * 0.6, z)) / 2; bend = clamp((Math.atan2(m - ga, z - a) - Math.atan2(ge - m, e - z)) * L.bend * 1.4, -L.bend, L.bend); }
  const twist = L.bend * clamp(Math.atan2(er - el, 2 * w) - Math.atan2(ar - al, 2 * w), -0.4, 0.4), k = S.on ? 1 - Math.exp(-dt * clamp(12 / Math.sqrt(L.leg + 0.3), 5, 14)) : 1; S.k = S.on ? 1 - Math.exp(-dt * 13) : 1; S.on = true; S.p += (clamp(line * kp, -STEEP, STEEP) - S.p) * k; S.r += (clamp(side * kr, -TILT, TILT) - S.r) * k; S.b += (bend - S.b) * k; S.t += (twist - S.t) * k;
  // The pose on the floor is turned as a whole about the middle of what it stands on.
  const p = S.p - S.b / 2, r = S.r - S.t / 2, cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r), T = [[cr, -sr, 0], [cp * sr, cp * cr, -sp], [sp * sr, sp * cr, cp]], o = H * 12, F = [0, 1, 2].map((i) => [0, 1, 2].map((j) => T[i][0] * FLAT[o + j] + T[i][1] * FLAT[o + 4 + j] + T[i][2] * FLAT[o + 8 + j])), B = rig.bones[H], x = B.x + POS[H * 3], y = B.y + POS[H * 3 + 1], z = B.z + POS[H * 3 + 2] - mid, up = L.legs && !dead ? LEAN * y : 0; [LOC[H * 3], LOC[H * 3 + 1], LOC[H * 3 + 2]] = toEuler(F);
  POS[H * 3] = T[0][0] * x + T[0][1] * y + T[0][2] * z + up * sr - B.x; POS[H * 3 + 1] = T[1][0] * x + T[1][1] * y + T[1][2] * z + (ga + ge) / 2 - B.y; POS[H * 3 + 2] = T[2][0] * x + T[2][1] * y + T[2][2] * z + mid - up * sp - B.z; LOC[C * 3] += S.b; LOC[C * 3 + 2] += S.t; bone(rig, H); bone(rig, C);
}
const raise = (rig, y) => { POS[rig.hips * 3 + 1] += y; W[rig.hips * 12 + 7] += y; W[rig.chest * 12 + 7] += y; };
function belly(rig, L, g, fine, dead) { let m = 0; for (const { b, K } of L.trunk) for (const p of K) { if (!fine && p[0] < 0) continue; put(W, b, p, P); m = Math.max(m, g.at(P[0], P[2]) + least(L, b, p, dead) - P[1]); } if (m > 0) raise(rig, m); }

// ---- feet. Where each one belongs: under its own hip, on the ground that is there, as high above it as on the floor.
const FOOT = Array.from({ length: 24 }, () => ({ x: 0, y: 0, z: 0, tip: 0, roll: 0 }));
function place(rig, L, g, S, fine) {
  const mid = (L.back + L.fore) / 2, c = Math.cos(S.p), cr = Math.cos(S.r), e = Math.max(0.03, L.leg * 0.12); L.feet.forEach((l, i) => { const f = FOOT[i % FOOT.length], T = [l.x, l.P[3][1], l.P[3][0]]; put(FLAT, l.f, T, P); const x = P[0] * cr, z = mid + (T[2] - mid) * c + P[2] - T[2], on = 1 - smooth(0.02, 0.2, P[1] / L.leg), h = g.at(x, z); f.x = x; f.y = h + P[1]; f.z = z; f.tip = tipOf(FLAT, l.f) + (fine ? -clamp(Math.atan2(g.at(x, z + e) - g.at(x, z - e), 2 * e), -0.85, 0.85) : S.p) * on; f.roll = (fine ? clamp(Math.atan2(g.at(x + e, z) - g.at(x - e, z), 2 * e), -0.6, 0.6) : S.r) * on; f.on = on; });
}
// Legs have an end: the hips come down until every foot that carries reaches the ground. The last bit comes from the joints
// themselves, which glide in the flesh like a shoulder blade (step), the more of it there is the further. And they fold only
// so far: a foot on a high stone lifts the body.
function carry(rig, L, S) {
  let far = 0, near = -1e9; L.feet.forEach((l, i) => {
    const f = FOOT[i % FOOT.length], J = rig.bones[l.u], A = l.P[2], T = l.P[3], dz = A[0] - T[0], dy = A[1] - T[1], c = Math.cos(f.tip), s = Math.sin(f.tip), most = l.L1 + l.L2; put(FLAT, l.f, [l.x, A[1], A[0]], Q); const fold = Math.min(most * 0.4, 0.95 * (high(FLAT, l.par, [J.x, J.y, J.z]) - Q[1])), o = l.par * 12, up = FLAT[o + 1] * (Q[0] - FLAT[o + 3]) + FLAT[o + 5] * (Q[1] - FLAT[o + 7]) + FLAT[o + 9] * (Q[2] - FLAT[o + 11]) - J.y; f.knee = Math.max(up, Math.min(-0.05 * most, 0.1 * most + Math.max(-0.38 * most, up))); /* the ankle comes no closer to the hip than this */ if (f.on < 0.5 || (l.par !== rig.hips && l.par !== rig.chest)) return;
    put(W, l.par, [J.x, J.y, J.z], P); const h = Math.hypot(P[2] - f.z - dy * s - dz * c, Math.max(0, Math.abs(P[0] - f.x) - Math.abs(l.x - J.x))), v = P[1] - f.y - dy * c + dz * s, top = most * 0.985; if (v > most * 1.8) return; /* nothing to stand on */ far = Math.max(far, v - L.slide * 0.5 - Math.sqrt(Math.max(top * top * 0.2, top * top - h * h))); near = Math.max(near, (fold - v) * f.on);
  }); S.h += (clamp(Math.max(-far, near), -L.leg * 0.5, L.leg) - S.h) * S.k; raise(rig, S.h);
}
function step(rig, L) {
  L.feet.forEach((l, i) => {
    const f = FOOT[i % FOOT.length], o = l.par * 12, J = rig.bones[l.u], dx = f.x - W[o + 3], dy = f.y - W[o + 7], dz = f.z - W[o + 11], x = W[o] * dx + W[o + 4] * dy + W[o + 8] * dz - J.x, y0 = W[o + 1] * dx + W[o + 5] * dy + W[o + 9] * dz - l.P[0][1], z = W[o + 2] * dx + W[o + 6] * dy + W[o + 10] * dz, out = l.x - J.x, tip = f.tip - tipOf(W, l.par), A = l.P[2], T = l.P[3], az = A[0] - T[0], ay = A[1] - T[1], top = (l.L1 + l.L2) * 0.99, h = z + ay * Math.sin(tip) + az * Math.cos(tip) - l.P[0][0], glide = clamp(az * Math.sin(tip) - ay * Math.cos(tip) - y0 - Math.sqrt(Math.max(0, top * top - h * h)), 0, L.slide), knee = y0 + ay * Math.cos(tip) - az * Math.sin(tip) - f.knee, y = y0 + glide - Math.max(0, knee), down = -Math.sqrt(Math.max(1e-6, x * x + y * y - out * out)), a = clamp(wrapA(Math.atan2(y, x) - Math.atan2(down, out)), -0.7, 0.7); POS[l.u * 3 + 1] -= glide; reach(l, z, l.P[0][1] + down, tip);
    // The whole leg swings out to the side, about an axis that points forward.
    const u = LOC[l.u * 3], cu = Math.cos(u), su = Math.sin(u), c = Math.cos(a), s = Math.sin(a); LOC[l.u * 3] = Math.asin(c * su); LOC[l.u * 3 + 1] = Math.atan2(s * su, cu); LOC[l.u * 3 + 2] = Math.atan2(s, c * cu); LOC[l.f * 3 + 2] += clamp(f.roll - leanOf(W, l.par) - a, -0.6, 0.6);
  });
}

// ---- chains. Tail and trunk of an elephant: link after link, each follows the ground below it, then gets out of it. What is
// carried high tends to the level instead of the slope.
// Joints far out move a lot when one near the body moves a little, so none of them goes to its new angle at once.
const ease = (S, b, d, turn) => { S.c[b] += (d - S.c[b]) * S.k; turn(S.c[b]); };
const aloft = (L, g, q) => { put(W, q.b, q.e, P); return P[1] - g.at(P[0], P[2]) > q.len + L.thick * 1.5; }; // a link that is nowhere near the ground
function trail(rig, L, g, l, hug, most, fine, S, dead) {
  const level = -0.45 * tipOf(W, l.length ? rig.bones[l[0].b].p : rig.hips) / Math.max(1, l.length);
  for (const q of l) {
    const { b, e, K: k, len, r } = q, K = k.length ? k : [e], w = Math.max(hug, seat(L, K, b)), was = LOC[b * 3] + level * (1 - w), turn = (t) => { LOC[b * 3] = was + t; bone(rig, b); }; let d = 0; turn(0);
    if (w > 0.01) { put(W, b, e, P); plane(g, P[0], P[2], len * 0.3); const h = P[1] - G.h, to = Math.max(high(FLAT, b, e), dead ? -9 : Math.min(e[1], r + 0.06 * L.thick)), on = w * (1 - smooth(0.9, 1.7, (h - to) / len)); /* over an edge it does not chase the ground */ d = clamp(turnTo(rig, b, e, lerp(h, to * G.k, on), 0, P[0], P[2]), -most, most); turn(d); }
    if (!aloft(L, g, q)) for (let n = 0; n <= fine; n++) { let m = 0; for (const p of K) { if (!fine && p[0] < 0) continue; put(W, b, p, P); const y = least(L, b, p, dead); if (P[1] - g.at(P[0], P[2]) < y - 1e-3) { plane(g, P[0], P[2], len * 0.15); const t = turnTo(rig, b, p, y, 0, P[0], P[2]); if (Math.abs(t) > Math.abs(m)) m = t; } } if (!m) break; d = clamp(d + m, -most * 1.4, most * 1.4); turn(d); }
    ease(S, b, d, turn);
  }
}
// A neck carries its head level if it can. All its joints share what is asked of them.
function crane(rig, L, g, l, fine, S, dead) {
  const B = rig.bones, n = l.length, was = l.map((q) => LOC[q.b * 3]), last = l[n - 1], all = () => { for (const q of l) bone(rig, q.b); }, w = seat(L, last.K, last.b, 0.4, 1.7), pitch = tipOf(W, B[l[0].b].p), level = -0.55 * pitch * (1 - w) / n; for (const q of l) LOC[q.b * 3] += level; LOC[last.b * 3 + 2] -= leanOf(W, rig.chest) * 0.5 * (1 - w); all();
  // Point Q of link k has to come y metres away from the ground, or closer: no joint turns more than a third of a radian at once.
  const share = (k, y) => { let s = 0; for (let i = 0; i <= k; i++) s += lift(l[i].b, B[l[i].b], Q) ** 2; if (s < 1e-6) return; for (let i = 0; i <= k; i++) LOC[l[i].b * 3] += clamp(y * lift(l[i].b, B[l[i].b], Q) / s, -0.35, 0.35); all(); };
  if (w > 0.01) for (let i = 0; i < 2; i++) { put(W, last.b, last.e, Q); plane(g, Q[0], Q[2], last.len * 0.3); const to = high(FLAT, last.b, last.e); share(n - 1, (G.h + to * G.k - Q[1]) * w * (1 - smooth(0.9, 1.7, (Q[1] - G.h - to) / last.len))); }
  for (let i = 0; i < (fine ? 4 : 2); i++) { let m = 0.004 * L.thick, k = -1; for (let j = 0; j < n; j++) if (!aloft(L, g, l[j])) for (const p of l[j].K) { if (!fine && p[0] < 0) continue; put(W, l[j].b, p, P); const d = g.at(P[0], P[2]) + least(L, l[j].b, p, dead) - P[1]; if (d > m) { m = d; k = j; Q[0] = P[0]; Q[1] = P[1]; Q[2] = P[2]; } } if (k < 0) break; plane(g, Q[0], Q[2], l[k].len * 0.15); share(k, m * 1.05); }
  l.forEach((q, i) => ease(S, q.b, LOC[q.b * 3] - was[i], (t) => { LOC[q.b * 3] = was[i] + t; })); all();
}

// Bends the pose that stands in LOC and POS over the land. st.land.at(x, z): height of the ground there; st.lay: a small
// object that belongs to this one creature and is kept between pictures (without it nothing is smoothed), st.dt: seconds since the
// last. st.fine: 1, or 0 for somebody far away: fewer places are felt for.
export function drape(rig, st) {
  const fine = st.fine === undefined ? 1 : st.fine, L = rig.lay, g = st.land, n = rig.bones.length, dead = (st.dead || 0) > 0.02, S = st.lay || {}; if (S.p === undefined) Object.assign(S, { p: 0, r: 0, b: 0, t: 0, h: 0, on: false, k: 1, c: new Float32Array(MOST) }); for (let i = 0; i < n; i++) bone(rig, i); FLAT.set(W.subarray(0, n * 12));
  trunk(rig, L, g, S, st.dt || 0, dead); if (!dead) { place(rig, L, g, S, fine); carry(rig, L, S); } belly(rig, L, g, fine, dead); trail(rig, L, g, L.tail, L.hug || dead ? 1 : 0, 0.55, fine, S, dead); for (const l of L.necks) crane(rig, L, g, l, fine, S, dead); if (L.hose.length) trail(rig, L, g, L.hose, 0, 0.5, fine, S, dead); if (dead) return; step(rig, L);
  // Wrists of those who walk on their wings, and the many small legs of what crawls: they turn until they touch.
  if (rig.prop && (st.lie || 0) < 0.5) for (const w of rig.wings) { const e = rig.bones[w.e], p = [e.x, e.y, e.z]; bone(rig, w.a); put(W, w.a, p, P); plane(g, P[0], P[2], L.leg * 0.15); LOC[w.a * 3 + 2] += clamp(turnTo(rig, w.a, p, high(FLAT, w.a, p), 2, P[0], P[2]), -0.6, 0.6); }
  for (const f of L.many) { bone(rig, f.b); put(W, f.b, f.tip, P); plane(g, P[0], P[2], L.wide * 0.2); LOC[f.b * 3 + 2] += clamp(turnTo(rig, f.b, f.tip, high(FLAT, f.b, f.tip), 2, P[0], P[2]), -0.5, 0.5); }
}
