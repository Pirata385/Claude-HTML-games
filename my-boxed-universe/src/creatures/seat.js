// Where somebody sits on a beast, worked out from its skin and not guessed from its size: the flattest free place on the
// back, how far the legs have to spread so that none of them is inside the body, and which bones carry it all. And who
// cannot be ridden at all. Pure functions of a genome, a skin and a skeleton (body.js); what a saddle looks like stands in tack.js.
import { clamp } from '../core/noise.js';
import { toEuler } from './bones.js';
// ---- who has a back that nobody can sit on
const SHARP = { plates: 'plates', ribs: 'plates', armour: 'plates', sail: 'a sail', shell: 'a shell' };
const thick = (G) => Math.max(...G.spine.map((q) => q[3]));
// Returns what is in the way, in words, or ''. Bumps in the hide do not count, nor what hangs on a tail.
export function armed(G) { for (const p of (G && G.parts) || []) { if (SHARP[p.k]) return SHARP[p.k]; if (p.k === 'spikes' && !p.tail && p.l > thick(G) * 0.2) return 'spikes'; } return ''; }
// ---- the place
export const SIT = 0.86; // the lowest point of somebody who sits, in a body that is 1.75 m tall (human.js)
const HIP = [0.09, 0.92 - SIT], THIGH = 0.42, SHIN = 0.42, STEP = 0.04, wings = (G) => ((G.parts || []).find((p) => p.k === 'wings') || {}).at;
// How far along the back, by the plan of the body alone. In front of wings, behind the shoulders of whoever has none, above
// the hips of those on two legs. The crest of a dragon leaves this place free (ridge in body.js).
export function placeOf(G) { const S = G.spine, a = S[0][0], b = S[S.length - 1][0], W = wings(G); if (W) return Math.min(b - Math.min(0.24, (b - a) * 0.16), W[0] + 0.38); return a + (b - a) * ((G.legs || []).some((l) => l.front) || !(G.legs || []).length ? 0.58 : 0.46); }
export const GAP = 0.36; // metres of the crest that are missing to both sides of it
// Bones that carry nobody: wings and fins beat, and a leg passes in front of them.
const limbs = (rig) => new Set([...(rig.bird ? [rig.head, rig.jaw] : []) /* a crest may reach back over the shoulders */, ...rig.wings.flatMap((w) => [w.a, w.e, w.f2, w.f3]), ...rig.fins.map((f) => f.b)]);
// The body as a relief seen from above: how high its skin reaches over every spot, and how low it hangs below.
export function relief(skin, rig, far = 3) {
  const no = limbs(rig), low = new Set(rig.legs.flatMap((l) => [l.u, l.l, l.f])), top = new Map(), under = new Map(), wide = new Map(), P = (i) => [skin.p[i * 3], skin.p[i * 3 + 1], skin.p[i * 3 + 2]];
  const put = (x, y, z, leg) => { const k = `${Math.round(Math.abs(x) / STEP)}|${Math.round(z / STEP)}`, t = top.get(k); if (t === undefined || y > t) top.set(k, y); if (leg) return; const u = under.get(k); if (u === undefined || y < u) under.set(k, y); const j = Math.round(z / STEP), w = wide.get(j) || 0; if (Math.abs(x) > w) wide.set(j, Math.abs(x)); };
  for (let i = 0; i < skin.count; i += 3) { const b = skin.b[i * 4]; if (no.has(b) || (skin.b[i * 4 + 2] < 128 && no.has(skin.b[i * 4 + 1]))) continue; const A = P(i), B = P(i + 1), C = P(i + 2); if (Math.max(Math.abs(A[2]), Math.abs(B[2]), Math.abs(C[2])) > far + 9 || Math.min(A[0], B[0], C[0]) > 4) continue; const n = Math.min(40, Math.ceil(Math.max(Math.hypot(A[0] - B[0], A[2] - B[2], A[1] - B[1]), Math.hypot(B[0] - C[0], B[2] - C[2], B[1] - C[1]), Math.hypot(C[0] - A[0], C[2] - A[2], C[1] - A[1])) / (STEP * 0.8))) || 1, leg = low.has(b); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const s = u / n, t = v / n, r = 1 - s - t; put(A[0] * r + B[0] * s + C[0] * t, A[1] * r + B[1] * s + C[1] * t, A[2] * r + B[2] * s + C[2] * t, leg); } }
  const at = (m) => (x, z) => m.get(`${Math.round(Math.abs(x) / STEP)}|${Math.round(z / STEP)}`), roof = at(top); return { roof, floor: at(under), wide: (z) => wide.get(Math.round(z / STEP)) || 0, crown: (z) => { let y = -1e9; for (const x of [0, STEP, STEP * 2]) { const v = roof(x, z); if (v !== undefined && v > y) y = v; } return y; } };
}
const bend = (d) => [Math.atan2(-d[2], -d[1]), 0, Math.asin(clamp(d[0], -1, 1))], turn = ([x, y, z]) => { const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z); return [[cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx], [cx * sz, cx * cz, -sx], [-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx]]; }, mul = (A, B) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j])), flip = (A) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => A[j][i])), on = (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
// One leg over the side: the thigh as steep as the body allows, the shin down along it. y: height of the seat. foot: how low it may hang
export function straddle(R, y, z, foot = 0.1) {
  const clear = (p, m) => { const t = R.roof(p[0], p[2]); return t === undefined || p[1] >= t + m; }, hip = [HIP[0], y + HIP[1], z], along = (a, d, l) => [a[0] + d[0] * l, a[1] + d[1] * l, a[2] + d[2] * l]; let f = 0.62, best = null; for (let k = 0; k < 8; k++, f += 0.1) {
    let s = 0.16, T; for (; s < 1.5; s += 0.02) { T = [Math.sin(s) * Math.cos(f), -Math.cos(s) * Math.cos(f), Math.sin(f)]; if ([0.5, 0.75, 1].every((t) => clear(along(hip, T, THIGH * t), 0.075))) break; } const knee = along(hip, T, THIGH); let q = -0.25, V; for (; q < 1.5; q += 0.02) { V = [Math.sin(q) * 0.99, -Math.cos(q) * 0.99, -0.13]; if ([0.25, 0.4, 0.6, 0.8, 0.97].every((t) => clear(along(knee, V, SHIN * t), 0.055))) break; }
    best = { hip, knee, ankle: along(knee, V, SHIN), T, V }; if (best.ankle[1] >= foot) break; }
  const u = bend(best.T), U = turn(u), l = bend(on(flip(U), best.V)), L = mul(U, turn(l)), F = turn([-0.12, -0.2, 0]); return { ...best, turns: [u, l, toEuler(mul(flip(L), F))] };
}
// Which bones move the skin of the trunk at a place: [a, b, weight of a]. Legs, wings and fins are left out.
export function trunk(skin, rig) {
  const ok = new Set([rig.hips, rig.chest, ...rig.neck, ...rig.tail]), L = []; for (let i = 0; i < skin.count; i++) { const a = skin.b[i * 4], b = skin.b[i * 4 + 1]; if (ok.has(a) && ok.has(b)) L.push(i); }
  return (x, y, z) => { let n = L[0], m = 1e9; for (const i of L) { const d = (skin.p[i * 3] - x) ** 2 + (skin.p[i * 3 + 1] - y) ** 2 + (skin.p[i * 3 + 2] - z) ** 2; if (d < m) { m = d; n = i; } } return [skin.b[n * 4], skin.b[n * 4 + 1], skin.b[n * 4 + 2] / 255]; };
}
// Everything about the seat of one kind of body: { y, z, bones [a, b, weight of a], legs: what each joint of a leg does, knee, ankle, R }
export function seatOf(G, skin, rig) {
  const R = relief(skin, rig), S = G.spine, a = S[0][0], b = S[S.length - 1][0], want = placeOf(G); let z = want; if (!(G.parts || []).some((p) => p.k === 'ridge') && !wings(G)) { let m = 1e9; for (let q = a + (b - a) * 0.12; q <= b - Math.min(0.12, (b - a) * 0.08); q += STEP) { const c = R.crown(q); if (c < -1e8) continue; let rough = 0, neck = 0; for (let d = -0.2; d <= 0.201; d += STEP) rough = Math.max(rough, Math.abs(R.crown(q + d) - c)); for (let d = 0.2; d <= 0.62; d += STEP) neck = Math.max(neck, R.crown(q + d) - c); const cost = 1.1 * Math.abs(q - want) / Math.max(1, (b - a) * 0.8) + 1.5 * rough + 2.2 * Math.max(0, neck - 0.22); if (cost < m) { m = cost; z = q; } } }
  // Behind the crest of a flier, which would go through whoever sits there.
  if (rig.bird) { let tip = 1e9; for (let i = 0; i < skin.count; i++) if (skin.b[i * 4] === rig.head && Math.abs(skin.p[i * 3]) < 0.25 && skin.p[i * 3 + 2] < tip) tip = skin.p[i * 3 + 2]; z = Math.max(a + (b - a) * 0.22, Math.min(z, tip - 0.2)); }
  let y = -1e9; for (let d = -0.1; d <= 0.101; d += STEP) for (let x = 0; x <= 0.1; x += STEP) { const t = R.roof(x, z + d); if (t !== undefined && t > y) y = t; } if (y < -1e8) y = R.crown(z) > -1e8 ? R.crown(z) : S[S.length >> 1][1] + S[S.length >> 1][3];
  const L = straddle(R, y, z, rig.kind === 'walk' && rig.legs.length ? 0.1 : -9), o = { y, z, bones: trunk(skin, rig)(0, y, z), legs: L.turns, hip: L.hip, knee: L.knee, ankle: L.ankle, R }; return o;
}
// The matrix of whoever sits there: what the back does to the seat, for a body whose own zero is where its feet would stand.
// W: posed bones of the beast from `at` on, k: its size, pad: metres of leather, tall: size of the rider. Writes twelve numbers.
export function carry(o, W, at, k, pad, tall, out) { const [a, b, w] = o.bones, A = at + a * 12, B = at + b * 12, m = (e) => W[A + e] * w + W[B + e] * (1 - w), y = o.y + pad / k, z = o.z; for (let r = 0; r < 3; r++) { const i = r * 4, u = m(i), v = m(i + 1), t = m(i + 2); out[i] = u; out[i + 1] = v; out[i + 2] = t; out[i + 3] = (v * y + t * z + m(i + 3)) * k / tall - v * SIT; } return out; }
// The same matrix before every bone of the rider.
export function mounted(C, M, at, n) { for (let b = at, e = at + n * 12; b < e; b += 12) for (let c = 0; c < 4; c++) { const x = M[b + c], y = M[b + 4 + c], z = M[b + 8 + c]; for (let r = 0; r < 3; r++) M[b + r * 4 + c] = C[r * 4] * x + C[r * 4 + 1] * y + C[r * 4 + 2] * z + (c === 3 ? C[r * 4 + 3] : 0); } }
