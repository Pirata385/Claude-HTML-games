// A skeleton at work: the turn of every bone in its parent, and the world matrices that follow from them. Whoever poses a
// body (pose.js, human.js) writes into LOC and POS; lay.js bends what they wrote over uneven ground.
import { clamp } from '../core/noise.js';
export const MOST = 64; // bones
// LOC: rotation x, y, z per bone; POS: extra shift per bone; W: world matrices, twelve numbers per bone, three texels of the bone texture.
export const LOC = new Float32Array(MOST * 3), POS = new Float32Array(MOST * 3), W = new Float32Array(MOST * 12), wrapA = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
// The world matrix of one bone. Its parent must have been done before.
export function bone(rig, i) {
  const b = rig.bones[i], x = LOC[i * 3], y = LOC[i * 3 + 1], z = LOC[i * 3 + 2], cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  // R = Ry * Rx * Rz
  const r0 = cy * cz + sy * sx * sz, r1 = -cy * sz + sy * sx * cz, r2 = sy * cx, r3 = cx * sz, r4 = cx * cz, r5 = -sx, r6 = -sy * cz + cy * sx * sz, r7 = sy * sz + cy * sx * cz, r8 = cy * cx, tx = b.x + POS[i * 3] - r0 * b.x - r1 * b.y - r2 * b.z, ty = b.y + POS[i * 3 + 1] - r3 * b.x - r4 * b.y - r5 * b.z, tz = b.z + POS[i * 3 + 2] - r6 * b.x - r7 * b.y - r8 * b.z, o = i * 12;
  if (b.p < 0) { W[o] = r0; W[o + 1] = r1; W[o + 2] = r2; W[o + 3] = tx; W[o + 4] = r3; W[o + 5] = r4; W[o + 6] = r5; W[o + 7] = ty; W[o + 8] = r6; W[o + 9] = r7; W[o + 10] = r8; W[o + 11] = tz; return; }
  const p = b.p * 12; for (let e = 0; e < 12; e += 4) { const a = W[p + e], c = W[p + e + 1], d = W[p + e + 2]; W[o + e] = a * r0 + c * r3 + d * r6; W[o + e + 1] = a * r1 + c * r4 + d * r7; W[o + e + 2] = a * r2 + c * r5 + d * r8; W[o + e + 3] = a * tx + c * ty + d * tz + W[p + e + 3]; }
}
// Writes world matrices for all bones.
export function solve(rig, out, at) { const n = rig.bones.length; for (let i = 0; i < n; i++) bone(rig, i); out.set(W.subarray(0, n * 12), at); }
export const rot = (i, x, y, z) => { LOC[i * 3] = x; LOC[i * 3 + 1] = y; LOC[i * 3 + 2] = z; }, turnX = (i, x) => { LOC[i * 3] += x; }, clear = (n) => { LOC.fill(0, 0, n * 3); POS.fill(0, 0, n * 3); };
// Bends a leg so that its toe reaches (z, y) in its parent's rest space; heel lifts the ankle around the toe.
export function reach(L, z, y, heel) {
  const [H, K, A, T] = L.P, ch = Math.cos(heel), sh = Math.sin(heel), dz = A[0] - T[0], dy = A[1] - T[1], az = z + dy * sh + dz * ch, ay = y + dy * ch - dz * sh, a = L.L1, b = L.L2; let vz = az - H[0], vy = ay - H[1], d = Math.hypot(vz, vy) || 1e-6; const q = clamp(d, Math.abs(a - b) * 1.02 + 1e-4, (a + b) * 0.998); vz *= q / d; vy *= q / d; d = q;
  const side = (K[0] - H[0]) * (A[1] - H[1]) - (K[1] - H[1]) * (A[0] - H[0]) > 0 ? 1 : -1, th = Math.atan2(vz, vy), al = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), kn = th + side * al, kz = H[0] + Math.sin(kn) * a, ky = H[1] + Math.cos(kn) * a, u = wrapA(kn - Math.atan2(K[0] - H[0], K[1] - H[1])), lo = wrapA(Math.atan2(H[0] + vz - kz, H[1] + vy - ky) - Math.atan2(A[0] - K[0], A[1] - K[1])); LOC[L.u * 3] = u; LOC[L.l * 3] = wrapA(lo - u); LOC[L.f * 3] = heel - lo;
}
// The three angles that make a turn. m: rows of a matrix.
export const toEuler = (m) => [Math.asin(clamp(-m[1][2], -1, 1)), Math.atan2(m[0][2], m[2][2]), Math.atan2(m[1][0], m[1][1])];
