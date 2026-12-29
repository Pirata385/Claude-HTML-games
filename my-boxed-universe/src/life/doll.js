// Bodies that nobody holds up any more. A skeleton becomes points and rods: every joint is a point, the points of one bone
// keep their distances, and weight, ground and a little stiffness do the rest. Works for any rig, people and beasts alike.
import { clamp } from '../core/noise.js';
import { edge } from './hollow.js';
const G = 15, STEP = 1 / 60, ROUNDS = 5, V = (a) => Math.hypot(a[0], a[1], a[2]);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = V(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const frame = (p, q, r) => { const x = unit(sub(q, p)), z = unit(cross(x, sub(r, p))), y = cross(z, x); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; }; // columns x, y, z
const mul = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; }, flip = (a) => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]], on = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
// The shortest turn that takes direction a to direction b.
function swing(a, b) { const v = cross(a, b), c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (c < -0.9995) { const s = Math.abs(a[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0], n = unit(cross(a, s)); return [2 * n[0] * n[0] - 1, 2 * n[0] * n[1], 2 * n[0] * n[2], 2 * n[0] * n[1], 2 * n[1] * n[1] - 1, 2 * n[1] * n[2], 2 * n[0] * n[2], 2 * n[1] * n[2], 2 * n[2] * n[2] - 1]; } const k = 1 / (1 + c); return [v[0] * v[0] * k + c, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], v[0] * v[1] * k + v[2], v[1] * v[1] * k + c, v[1] * v[2] * k - v[0], v[0] * v[2] * k - v[1], v[1] * v[2] * k + v[0], v[2] * v[2] * k + c]; }
const kept = new WeakMap();
// What a skeleton is made of, worked out once. ends: a point beyond the joint for bones that carry nothing, { bone: [x, y, z] }.
// still: bones that only follow their parent. thick: how far flesh reaches around a point, one number per bone.
// apart: [a, b, share]: points that keep at least this share of their distance, so that nobody folds up like a chair.
export function anatomy(rig, { ends = {}, still = [], thick = null, apart = [] } = {}) {
  const was = kept.get(rig); if (was) return was; const B = rig.bones, n = B.length, quiet = new Set(still), rest = B.map((b) => [b.x, b.y, b.z]), kids = B.map(() => []), P = rest.slice(), R = B.map((_, i) => (thick ? thick[i] : 0.06)), end = new Int16Array(n).fill(-1), sets = [], rods = [], loose = [];
  B.forEach((b, i) => { if (b.p >= 0) kids[b.p].push(i); }); for (let i = 0; i < n; i++) { if (quiet.has(i)) { sets.push(null); continue; } const own = [i, ...kids[i]]; if (ends[i]) { P.push(ends[i]); R.push(R[i] * 0.9); own.push(P.length - 1); } else if (!kids[i].length && B[i].p >= 0) { const d = sub(rest[i], rest[B[i].p]), l = V(d); if (l > 1e-4) { P.push(rest[i].map((v, k) => v + d[k] * 0.6)); R.push(R[i] * 0.8); own.push(P.length - 1); } } sets.push(own); }
  // Three points of a bone that span the widest triangle give its frame.
  const tri = sets.map((s) => { if (!s || s.length < 3) return null; let best = null, m = 0, big = 0; for (const a of s) for (const b of s) big = Math.max(big, V(sub(P[a], P[b]))); for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) for (let c = b + 1; c < s.length; c++) { const k = V(cross(sub(P[s[b]], P[s[a]]), sub(P[s[c]], P[s[a]]))); if (k > m) { m = k; best = [s[a], s[b], s[c]]; } } return m > big * big * 0.04 ? best : null; });
  sets.forEach((s, i) => { if (!s) return; let far = -1, m = 1e-3; for (const k of s.slice(1)) { const d = V(sub(P[k], P[i])); if (d > m) { m = d; far = k; } } end[i] = far; const l = s.length > 6 ? [...s.slice(0, 5), far] : s; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) if (l[a] !== l[b]) rods.push([l[a], l[b], V(sub(P[l[a]], P[l[b]])), 1]); if (s.length > 6) for (const k of s.slice(5)) { rods.push([i, k, V(sub(P[k], P[i])), 1]); rods.push([s[1], k, V(sub(P[k], P[s[1]])), 1]); } });
  // Limbs do not fold flat, and a trunk of several bones bends only a little.
  for (let i = 0; i < n; i++) { const p = B[i].p; if (p < 0 || !sets[i] || !sets[p] || end[i] < 0) continue; if (tri[i] && tri[p]) { for (const a of sets[p].slice(0, 4)) for (const b of sets[i].slice(1, 5)) if (a !== b) rods.push([a, b, V(sub(P[a], P[b])), 0.25]); } else loose.push([p, end[i], V(sub(P[p], P[end[i]])) * (tri[p] ? 0.35 : 0.42)]); }
  for (const [a, b, k] of apart) loose.push([a, b, V(sub(P[a], P[b])) * k]);
  const frames = tri.map((t) => (t ? flip(frame(P[t[0]], P[t[1]], P[t[2]])) : null)), ways = sets.map((s, i) => (s && end[i] >= 0 ? unit(sub(P[end[i]], P[i])) : null)), tone = []; for (let i = 0; i < n; i++) if (ways[i] && !tri[i]) tone.push(i); const o = { rig, n, P, R, sets, tri, frames, ways, end, rods, loose, tone, quiet, rest }; kept.set(rig, o); return o;
}
export class Doll {
  // M: the bone matrices it starts from, at: { x, y, z, yaw, scale }. o.v: speed of the whole, o.spin: turns about an axis,
  // o.push: [x, y, z, strength] a blow at the chest. env.floor(x, y, z), env.water(x, z). env.solid(x, y, z), more than 0 in
  // the rock: for bodies in caves and houses, where there is more than a floor to run into.
  constructor(A, M, at, env, o = {}) {
    this.A = A; this.S = at.scale; this.env = env; this.age = 0; this.calm = 0; this.asleep = false; this.left = 0; const n = A.P.length, c = Math.cos(at.yaw), s = Math.sin(at.yaw), p = this.p = new Float64Array(n * 3), q = this.q = new Float64Array(n * 3), v = o.v || [0, 0, 0], w = o.spin || [0, 0, 0], owner = (i) => { if (i < A.n) return i; for (let b = 0; b < A.n; b++) if (A.sets[b] && A.sets[b].includes(i)) return b; return 0; };
    for (let i = 0; i < n; i++) { const b = owner(i) * 12, r = A.P[i], l = [0, 1, 2].map((e) => M[b + e * 4] * r[0] + M[b + e * 4 + 1] * r[1] + M[b + e * 4 + 2] * r[2] + M[b + e * 4 + 3]); p[i * 3] = at.x + (l[0] * c - l[2] * s) * this.S; p[i * 3 + 1] = at.y + l[1] * this.S; p[i * 3 + 2] = at.z + (l[0] * s + l[2] * c) * this.S; }
    const m = this.middle(); let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, p[i * 3 + 1] - at.y); for (let i = 0; i < n; i++) { const r = [p[i * 3] - m[0], p[i * 3 + 1] - m[1], p[i * 3 + 2] - m[2]], u = cross(w, r), h = o.push ? o.push[3] * Math.max(0, r[1] / (top || 1) + 0.35) : 0; for (let e = 0; e < 3; e++) q[i * 3 + e] = p[i * 3 + e] - (v[e] + u[e] + (o.push ? o.push[e] * h : 0)) * STEP; }
    this.size = Math.max(top, 0.3); this.stiff = (o.stiff === undefined ? 0.035 : o.stiff) * Math.min(1, 1.8 / this.size) ** 1.5; /* a long neck is heavier than its sinews */ this.out = new Float32Array(A.n * 12);
    if (env.solid) { /* the last free place of every joint; a hand that is in the wall already comes back to the heart of the body */ const D = env.solid, H = [0.45 * this.size, 0.45, 1, 0.75 * this.size].map((h) => [at.x, at.y + h, at.z]).find((q) => D(...q) <= 0); this.s = H ? p.slice() : null; if (H) for (let i = 0; i < n * 3; i += 3) if (D(p[i], p[i + 1], p[i + 2]) > 0) for (let e = 0; e < 3; e++) this.s[i + e] = p[i + e] = q[i + e] = H[e]; }
  }
  middle() { const p = this.p, n = this.A.P.length, o = [0, 0, 0]; for (let i = 0; i < n * 3; i++) o[i % 3] += p[i] / n; return o; }
  // Where the hips are, and which way the head lies from them.
  get root() { return [this.p[0], this.p[1], this.p[2]]; }
  move(dx, dy, dz) { const d = [dx, dy, dz]; for (let i = 0; i < this.p.length; i++) { this.p[i] += d[i % 3]; this.q[i] += d[i % 3]; } if (this.s) this._walls(true); }
  blow(v) { for (let i = 0; i < this.p.length; i++) this.q[i] -= v[i % 3] * STEP; this.wake(); }
  wake() { this.asleep = false; this.calm = 0; this.age = Math.min(this.age, 2); }
  update(dt) { if (this.asleep) return; this.left = Math.min(this.left + dt, STEP * 4); while (this.left >= STEP) { this.left -= STEP; this._step(); } }
  _step() {
    const { A, p, q, S } = this, n = A.P.length, E = this.env; this.age += STEP; let fast = 0; const air = this.down ? Math.max(0.9, 0.99 - 0.03 * this.down) : 0.996; /* what lies grows heavy */
    for (let i = 0; i < n * 3; i += 3) { let vx = (p[i] - q[i]) * air, vy = (p[i + 1] - q[i + 1]) * air, vz = (p[i + 2] - q[i + 2]) * air; const wet = E.water ? E.water(p[i], p[i + 2]) : -1e9; q[i] = p[i]; q[i + 1] = p[i + 1]; q[i + 2] = p[i + 2]; if (p[i + 1] < wet) { vx *= 0.93; vy = vy * 0.86 + G * 0.35 * STEP * STEP * Math.min(1, (wet - p[i + 1]) / 0.3 / S); vz *= 0.93; } else vy -= G * STEP * STEP; const l = Math.hypot(vx, vy, vz), k = l > 1.2 ? 1.2 / l : 1; p[i] += vx * k; p[i + 1] += vy * k; p[i + 2] += vz * k; }
    this._tone();
    for (let r = 0; r < ROUNDS; r++) {
      for (const [a, b, l, k] of A.rods) { const i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d < 1e-7) continue; const f = (d - l * S) / d * 0.5 * k; p[i] += dx * f; p[i + 1] += dy * f; p[i + 2] += dz * f; p[j] -= dx * f; p[j + 1] -= dy * f; p[j + 2] -= dz * f; }
      for (const [a, b, l] of A.loose) { const i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; if (d >= l * S) continue; const f = (d - l * S) / d * 0.5; p[i] += dx * f; p[i + 1] += dy * f; p[i + 2] += dz * f; p[j] -= dx * f; p[j + 1] -= dy * f; p[j + 2] -= dz * f; }
      if (r === 2 || r === ROUNDS - 1) this._ground(r === 2); if (this.nails) for (const [i, P] of this.nails) for (let e = 0; e < 3; e++) p[i * 3 + e] = q[i * 3 + e] = P[e]; /* impaled: one joint stays where it is */
    }
    for (let i = 0; i < n * 3; i++) fast += Math.abs(p[i] - q[i]); fast /= n; const low = p[1] - E.floor(p[0], p[1], p[2]) < 0.42 * this.size; this.down = low ? (this.down || 0) + STEP : 0; if (fast < 0.004 * Math.max(1, this.size * 0.6)) this.calm += STEP; else this.calm = 0; if (this.calm > 0.35 || this.age > 7) this.asleep = true;
  }
  _ground(rub) { if (this.s) { this._walls(rub); return; } const { A, p, q, S } = this, E = this.env; for (let i = 0; i < A.P.length; i++) { const k = i * 3, h = E.floor(p[k], p[k + 1], p[k + 2]) + A.R[i] * S; if (p[k + 1] >= h) continue; const deep = h - p[k + 1]; p[k + 1] = h; if (rub) { if (deep > 0.25 * S) q[k + 1] = h; /* it was in there already: out of the ground, but without any speed */ continue; } const vy = p[k + 1] - q[k + 1]; q[k + 1] = p[k + 1] + Math.min(0.02, Math.max(0, deep - vy > 0.05 ? deep * 0.12 : 0)) * -1; q[k] += (p[k] - q[k]) * 0.38; q[k + 2] += (p[k + 2] - q[k + 2]) * 0.38; } }
  // The same between walls. No joint ever passes through them: it goes back to where it was free, along the wall if it can.
  _walls(rub) {
    const { A, p, q, s, S } = this, D = this.env.solid; for (let k = 0; k < A.P.length * 3; k += 3) {
      const r = A.R[k / 3] * S, a = s[k], b = s[k + 1], c = s[k + 2]; let x = p[k], y = p[k + 1], z = p[k + 2], side = false, flat = false; if (D((x + a) / 2, (y + b) / 2, (z + c) / 2) > 0 /* nor through a thin one */ || D(x, y, z) > 0) { if (D(x, b, z) <= 0 && D((x + a) / 2, b, (z + c) / 2) <= 0) { y = edge(D, x, z, b, y); flat = true; } else { side = true; if (D(x, b, c) <= 0) z = c; else if (D(a, b, z) <= 0) x = a; else { x = a; z = c; } if (D(x, y, z) > 0) { y = D(x, b, z) > 0 ? b : edge(D, x, z, b, y); flat = true; } } }
      if (D(x, y - r, z) > 0) { const h = edge(D, x, z, y, y - r) + r; if (D(x, h, z) <= 0) y = h; flat = true; } if (D(x, y, z) > 0) { x = a; y = b; z = c; } if (side) { q[k] = x; q[k + 2] = z; } if (flat && !rub) { q[k + 1] = y; q[k] += (x - q[k]) * 0.38; q[k + 2] += (z - q[k + 2]) * 0.38; } p[k] = s[k] = x; p[k + 1] = s[k + 1] = y; p[k + 2] = s[k + 2] = z;
    }
  }
  // A little of the old shape stays in neck, limbs and tail.
  _tone() { const { A, p, S } = this, R = this._turns(), k = this.stiff * (this.age < 0.35 ? 1.4 : Math.max(0.4, 1.3 - this.age * 0.9)); for (const b of A.tone) { const q = A.rig.bones[b].p, e = A.end[b]; if (q < 0) continue; const w = on(R[q], A.ways[b]), l = V(sub(A.P[e], A.P[b])) * S, i = b * 3, j = e * 3; for (let a = 0; a < 3; a++) { const d = (p[i + a] + w[a] * l - p[j + a]) * k; p[j + a] += d; p[i + a] -= d * 0.5; } } }
  _turns() {
    const { A, p } = this, at = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], R = this.R || (this.R = new Array(A.n)); for (let b = 0; b < A.n; b++) { const q = A.rig.bones[b].p, up = q >= 0 ? R[q] : null; if (A.quiet.has(b)) { R[b] = up; continue; } const t = A.tri[b]; if (t) { R[b] = mul(frame(at(t[0]), at(t[1]), at(t[2])), A.frames[b]); continue; } const base = up || [1, 0, 0, 0, 1, 0, 0, 0, 1]; if (!A.ways[b]) { R[b] = base; continue; } R[b] = mul(swing(on(base, A.ways[b]), unit(sub(at(A.end[b]), at(b)))), base); } return R;
  }
  // The bone matrices, as seen from a body that stands at { x, y, z, yaw } with the same scale.
  matrices(x, y, z, yaw) {
    const same = this.as; if (this.asleep && same && same[0] === x && same[1] === y && same[2] === z && same[3] === yaw) return this.out; this.as = this.asleep ? [x, y, z, yaw] : null; const { A, p, S, out } = this, R = this._turns(), c = Math.cos(yaw), s = Math.sin(yaw); for (let b = 0; b < A.n; b++) { const m = R[b], r = A.rest[b]; let j; if (A.quiet.has(b)) { const q = A.rig.bones[b].p * 12, o0 = out; j = null; for (let e = 0; e < 12; e++) out[b * 12 + e] = o0[q + e]; continue; } j = [(p[b * 3] - x) / S, (p[b * 3 + 1] - y) / S, (p[b * 3 + 2] - z) / S]; const X = j[0] * c + j[2] * s, Z = -j[0] * s + j[2] * c, o = b * 12, rows = [[m[0] * c + m[6] * s, m[1] * c + m[7] * s, m[2] * c + m[8] * s, X], [m[3], m[4], m[5], j[1]], [-m[0] * s + m[6] * c, -m[1] * s + m[7] * c, -m[2] * s + m[8] * c, Z]]; rows.forEach((q, e) => { out[o + e * 4] = q[0]; out[o + e * 4 + 1] = q[1]; out[o + e * 4 + 2] = q[2]; out[o + e * 4 + 3] = q[3] - q[0] * r[0] - q[1] * r[1] - q[2] * r[2]; }); } return out;
  }
}
// How much flesh lies around each joint of a skin: the middle distance of its corners from the bone.
export function girth(skin, rig, least = 0.03) {
  const B = rig.bones, l = B.map(() => []), kid = B.map((_, i) => B.findIndex((b) => b.p === i)); for (let v = 0; v < skin.count; v++) { const b = skin.b[v * 4], B0 = B[b]; if (!B0) continue; const p = [skin.p[v * 3], skin.p[v * 3 + 1], skin.p[v * 3 + 2]], a = [B0.x, B0.y, B0.z], e = kid[b] >= 0 ? [B[kid[b]].x, B[kid[b]].y, B[kid[b]].z] : a, d = sub(e, a), L = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], t = L > 1e-6 ? clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L, 0, 1) : 0; l[b].push(V(sub(p, [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]))); }
  return l.map((q) => (q.length ? Math.max(least, q.sort((a, b) => a - b)[Math.floor(q.length * 0.4)] * 0.8) : least));
}
