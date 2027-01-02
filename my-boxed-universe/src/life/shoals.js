// The small life of the water around the eye: shoals in the open, pairs over the corals, clownfish at home in an anemone,
// lanterns in the dark. The sea is divided into patches, and a patch has its fish while somebody is near. Which ones follows
// from the place (waters.js) and from the day, so whoever comes back the same day meets the same fish.
import { watersOf, nightAt } from './waters.js';
import { growUnder } from '../terrain/reef.js';
import { P } from '../plants/types.js';
import { hash2, hashInt } from '../core/rng.js';
import { clamp, smooth } from '../core/noise.js';
const PATCH = 20, TAU = 6.2832, HOMES = 2; // metres; clownfish families to a patch
// The small ones are drawn larger than life, as the corals are: at their own size nobody would see them.
export const sizeOf = (s) => { if (s.teem.mode === 2) return 1.15; const L = s.long || (s.long = Math.max(0.12, (s.big || 0.3) / 0.7)); return 1 + 1.15 * (1 - smooth(0.25, 1.5, L)); };
const wrap = (a) => a - TAU * Math.round(a / TAU);
// The jittered lattice of tile.js for one square of the sea floor, so that one finds the very plants that stand there.
const ctz = (v) => { v = Math.abs(v); if (!v) return 12; let k = 0; while (!(v & 1) && k < 12) { v >>= 1; k++; } return k; };
const lattices = (w, x0, z0, T) => (sp, shift, salt, fn) => { const s = w.m.seed + salt, st = 1 << shift; for (let j = Math.ceil(z0 / sp / st) * st; j < Math.ceil((z0 + T) / sp); j += st) for (let i = Math.ceil(x0 / sp / st) * st; i < Math.ceil((x0 + T) / sp); i += st) { const r = Math.min(ctz(i), ctz(j)), q = sp * (1 << r) * 0.84; fn(i * sp + (hash2(s, i, j) - 0.5) * q, j * sp + (hash2(s + 1, i, j) - 0.5) * q, r, hash2(s + 2, i, j), hash2(s + 3, i, j), hash2(s + 4, i, j)); } };
export function plantsIn(w, x0, z0, T, wanted) { const o = []; growUnder(w, { lattice: lattices(w, x0, z0, T), taken: (x, z, r, g) => w.marks && w.marks.blocks(x, z, r, g), packRGB: () => 0, tintOf: () => 0, step: 1, T, lean: (c) => c, add: (t, x, y, z, s) => { if (t === wanted) o.push([x, y, z, s]); } }); return o; }
export class Shoals {
  constructor() { this.l = null; this.list = []; this.kept = new Map(); this.t = 0; this.most = 300; this.n = 0; }
  setLife(l) { this.l = l; this.list = []; this.kept.clear(); this.n = 0; this.W = null; }
  get waters() { if (!this.W || this.W.stamp !== this.l.opt.beasts) { this.W = watersOf(this.l); this.kept.clear(); } return this.W; }
  _shoal(e, p, rnd, home = null) {
    const grow = sizeOf(e.s), t = e.t, n = Math.max(1, Math.round((t.n[0] + (t.n[1] - t.n[0]) * rnd(5)) * this.waters.full)), s = { e, s: e.s, t, n, x: p.x, z: p.z, y: 0, hx: p.x, hz: p.z, home, top: p.top, bed: p.h, gx: 0, gz: 0, yaw: rnd(6) * TAU, turn: 0, look: rnd(7), lane: rnd(8), sp: 0, fear: 0, r: t.r * (0.75 + 0.5 * rnd(9)) * Math.sqrt(0.6 + 0.4 * n / t.n[1]), seed: rnd(10) * 99, old: 0, f: new Float32Array(n * 10) }; if (!home) s.r *= 0.7 + 0.3 * grow;
    s.y = this._level(s); for (let i = 0; i < n; i++) { const o = i * 10, a = hash2(s.seed * 97 | 0, i, 1) * TAU, u = hash2(s.seed * 97 | 0, i, 2) * 2 - 1, q = Math.cbrt(hash2(s.seed * 97 | 0, i, 3)), c = Math.sqrt(1 - u * u) * q; /* where it swims in the shoal, then where it is, its heading, its size and its rhythm */ s.f[o] = Math.cos(a) * c; s.f[o + 1] = u * q; s.f[o + 2] = Math.sin(a) * c; s.f[o + 7] = (0.82 + 0.34 * hash2(s.seed * 97 | 0, i, 4)) * grow; s.f[o + 8] = hash2(s.seed * 97 | 0, i, 5) * 40; this._want(s, i, T3); s.f[o + 3] = T3[0]; s.f[o + 4] = T3[1]; s.f[o + 5] = T3[2]; s.f[o + 6] = s.yaw; } return s;
  }
  // The height at which they swim: so far below the surface, or so far above the ground.
  _level(s) { const t = s.t, k = 0.5 + 0.5 * Math.sin(this.t * 0.11 + s.seed), v = s.lane * 0.7 + k * 0.3; if (s.home) return s.home[1] + t.lift[0] + (t.lift[1] - t.lift[0]) * k; let y = t.lift ? s.bed + t.lift[0] + (t.lift[1] - t.lift[0]) * v : s.top - t.dive[0] - (t.dive[1] - t.dive[0]) * v; y = clamp(y, s.bed + (t.lift ? t.lift[0] : 0.5), s.top - 0.25); return Math.max(Math.min(y, t.under ? s.top - t.under * 0.9 : 1e9), s.bed); }
  _want(s, i, out) {
    const f = s.f, o = i * 10, t = s.t, flat = t.lift && t.lift[1] - t.lift[0] < 0.6 ? 0 : t.tight > 0.7 ? 0.5 : 0.34, w = this.t, a = f[o + 8], loose = 1 - t.tight, c = Math.cos(s.yaw), q = Math.sin(s.yaw), lx = f[o] + loose * 0.55 * Math.sin(w * 0.23 + a) + 0.1 * Math.sin(w * 0.9 + a * 3), lz = f[o + 2] * (1 + 0.5 * t.tight) + loose * 0.55 * Math.cos(w * 0.19 + a * 1.7) + 0.1 * Math.cos(w * 0.8 + a * 2), ly = f[o + 1] + loose * 0.5 * Math.sin(w * 0.27 + a * 2.3), R = s.r * (1 + 0.5 * s.fear);
    const x = s.x + (lx * c - lz * q) * R, z = s.z + (lx * q + lz * c) * R, bed = s.bed + clamp((x - s.x) * s.gx + (z - s.z) * s.gz, -4, 4); out[0] = x; out[2] = z; out[1] = t.mode === 3 || flat === 0 ? bed + t.lift[0] : clamp(s.y + ly * R * flat, bed + 0.16, s.top - 0.12); return out;
  }
  // The fish of a patch. I, J: its number in the world (round worlds have a seam).
  _fill(i, j) {
    const l = this.l, w = l.w, W = this.waters, out = []; if (!W.small.length) return out; const m = w.m.side / PATCH, hm = (v) => (w.wrap ? ((v + m / 2) % m + m) % m - m / 2 : v), I = Math.round(hm(i) * 8), J = Math.round(hm(j) * 8), day = Math.floor(l.year * 12), S = hashInt(w.m.seed + 31, I, J, day), x0 = i * PATCH, z0 = j * PATCH, H = w.edge - 3, hour = this.hour; let coral = 0;
    for (let k = 0; k < 9; k++) { const rnd = (n) => hash2(S, k, n), x = x0 + rnd(1) * PATCH, z = z0 + rnd(2) * PATCH; if (Math.abs(x) > H || Math.abs(z) > H) continue; const p = W.place(x, z); if (!p) continue; coral = Math.max(coral, p.coral); if (k > (p.salt ? 3 : 5) && !(p.coral > 0.2)) continue; const rich = (!p.salt ? (p.flow ? 0.5 : 0.75) : p.d > 30 ? 0.4 : 0.26 + 0.7 * p.coral + 0.4 * p.kelp + 0.25 * p.meadow) * W.full * (nightAt(hour) && p.d < 30 ? 0.7 : 1); if (rnd(3) > rich) continue; const e = W.pick(W.table(p, hour, W.small).filter(([q]) => q.t.home !== 'anemone'), rnd(4)); if (e) out.push(this._shoal(e, p, rnd)); }
    const fam = W.small.filter((e) => e.t.home === 'anemone'); if (fam.length && coral > 0.06) { let n = 0; for (const a of plantsIn(w, x0, z0, PATCH, P.ANEMONE)) { if (n >= HOMES) break; const p = W.place(a[0], a[2]), rnd = (q) => hash2(S, 50 + n, q); if (!p || p.d < 1 || p.warm < 0 || rnd(0) > 0.75) continue; n++; out.push(this._shoal(fam[Math.floor(rnd(2) * fam.length)], p, rnd, [a[0], a[1] + 0.25 * a[3], a[2]])); } }
    return out;
  }
  // eye: [x, y, z], R: how far one sees, hero: who frightens them [x, y, z, speed] or null.
  update(dt, eye, R, hour, hero = null) {
    this.list = []; this.n = 0; if (!this.l || this.l.w.indoor || !(R > 0)) return; this.t += dt; this.hour = hour; if (this.month !== Math.floor(this.l.year * 12)) { this.month = Math.floor(this.l.year * 12); for (const [k, g] of this.kept) if (!g.near) this.kept.delete(k); } const i0 = Math.floor((eye[0] - R) / PATCH), i1 = Math.floor((eye[0] + R) / PATCH), j0 = Math.floor((eye[2] - R) / PATCH), j1 = Math.floor((eye[2] + R) / PATCH); let made = 0; const near = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot((i + 0.5) * PATCH - eye[0], (j + 0.5) * PATCH - eye[2]); if (d < R + PATCH * 0.5) near.push([d, i, j]); } near.sort((a, b) => a[0] - b[0]);
    for (const [, i, j] of near) { const k = `${i}|${j}`; let g = this.kept.get(k); if (!g) { if (made > 1) continue; /* two patches a frame are enough */ made++; g = { i, j, l: this._fill(i, j) }; this.kept.set(k, g); } g.near = true; for (const s of g.l) { if (this.n + s.n > this.most) continue; const d = Math.hypot(s.x - eye[0], s.z - eye[2]); if (d > Math.min(R, 15 + 34 * sizeOf(s.s) * (s.s.long || 0.3)) + s.r) continue; s.d = Math.hypot(d, s.y - eye[1]); this.list.push(s); this.n += s.n; } }
    for (const [k, g] of this.kept) { const d = Math.hypot((g.i + 0.5) * PATCH - eye[0], (g.j + 0.5) * PATCH - eye[2]); g.near = d < R + PATCH; if (d > R + PATCH * 3) this.kept.delete(k); }
    for (const s of this.list) this._move(s, Math.min(dt, 0.1), hero);
  }
  _move(s, dt, hero) {
    const w = this.l.w, t = s.t, v = s.s.walk; if ((s.look -= dt) < 0 && dt > 0) { /* look ahead, and at the ground below */ s.look = 0.5 + 0.4 * hash2(s.seed * 31 | 0, Math.floor(this.t), 1); const S0 = w.sample(s.x, s.z, 1); s.top = S0.water; s.bed = S0.h; if (!s.home) { const a = w.sample(s.x + 1.5, s.z, 1).h, b = w.sample(s.x, s.z + 1.5, 1).h; s.gx = (a - s.bed) / 1.5; s.gz = (b - s.bed) / 1.5; const X = s.x - Math.sin(s.yaw) * (4 + s.r), Z = s.z + Math.cos(s.yaw) * (4 + s.r), A = w.sample(X, Z, 1), d = A.water - A.h, far = Math.hypot(s.x - s.hx, s.z - s.hz), room = t.love ? 9 : 20; s.turn = d < Math.max(0.5, t.d[0] * 0.85) || d > t.d[1] * 1.1 || Math.abs(X) > w.edge - 2 || Math.abs(Z) > w.edge - 2 ? 2.4 * (s.turn < 0 ? -1 : 1) : far > room ? clamp(wrap(Math.atan2(-(s.hx - s.x), s.hz - s.z) - s.yaw), -1, 1) * 0.9 : (hash2(s.seed * 31 | 0, Math.floor(this.t * 0.4), 2) - 0.5) * 1.1; } }
    let fx = 0, fz = 0; s.fear = Math.max(0, s.fear - dt * 0.4); if (hero && t.mode !== 2) { const dx = s.x - hero[0], dy = s.y - hero[1], dz = s.z - hero[2], d = Math.hypot(dx, dy, dz), R = s.r + 1.6 + Math.min(3, hero[3] * 0.5); if (d < R) { const q = 1 - d / R, l = Math.hypot(dx, dz) || 1; s.fear = Math.min(1, s.fear + dt * 3 * q); if (!s.home) { fx = dx / l * q; fz = dz / l * q; } } }
    if (!s.home) { s.yaw = wrap(s.yaw + s.turn * dt); const go = v * (t.tight > 0.6 ? 0.8 : 0.35) * (1 + s.fear * 1.2), run = s.s.run * 0.7; s.x += (-Math.sin(s.yaw) * go + fx * run) * dt; s.z += (Math.cos(s.yaw) * go + fz * run) * dt; } else { s.x = s.home[0]; s.z = s.home[2]; if (hash2(s.seed | 0, Math.floor(this.t * 0.2), 4) > 0.5) s.yaw += dt * 0.25; } const y = this._level(s) - (s.home ? s.fear * 0.3 : 0); s.y += (y - s.y) * Math.min(1, dt * 0.7); if (s.y < s.bed + 0.1) s.y = s.bed + 0.1;
    const f = s.f, top = s.s.run, calm = v * (t.tight > 0.6 ? 1.5 : 1.25) + 0.15; for (let i = 0; i < s.n; i++) {
      const o = i * 10; if (f[o + 7] <= 0) continue; this._want(s, i, T3); let X = (T3[0] - f[o + 3]) * 1.3, Y = (T3[1] - f[o + 4]) * 1.3, Z = (T3[2] - f[o + 5]) * 1.3, most = calm * (1 + 1.5 * s.fear); if (hero && t.mode !== 2) { const dx = f[o + 3] - hero[0], dy = f[o + 4] - hero[1], dz = f[o + 5] - hero[2], R = 1.5 + Math.min(1.6, hero[3] * 0.35), d = Math.hypot(dx, dy * 0.8, dz); if (d < R) { const q = (1 - d / R) * top * 2.2 / (d || 1); X += dx * q; Y += dy * q * 0.5; Z += dz * q; most = top; } } if (t.mode === 3) Y = (T3[1] - f[o + 4]) * 6;
      const l = Math.hypot(X, Y, Z); if (l > most) { const q = most / l; X *= q; Y *= q; Z *= q; } f[o + 3] += X * dt; f[o + 4] += Y * dt; f[o + 5] += Z * dt; const flat = Math.hypot(X, Z), sp = Math.min(l, most); f[o + 9] += (sp - f[o + 9]) * Math.min(1, dt * 4); if (flat > 0.12 * v) { let a = Math.atan2(-X, Z); if (t.mode === 3) a += Math.PI / 2; f[o + 6] += wrap(a - f[o + 6]) * Math.min(1, dt * (most > calm * 1.4 ? 9 : 4)); } f[o + 8] += dt * (1.2 + f[o + 9] * 1.6) * 0.02;
    }
  }
  // The fish nearest to a point, within r: { s, i, x, y, z, d }.
  near(x, y, z, r) { let best = null, m = r; for (const s of this.list) { if (Math.hypot(s.x - x, s.z - z) > s.r * 2 + r + 2) continue; for (let i = 0; i < s.n; i++) { const o = i * 10, f = s.f; if (f[o + 7] <= 0) continue; const d = Math.hypot(f[o + 3] - x, f[o + 4] - y, f[o + 5] - z); if (d < m) { m = d; best = { s, i, x: f[o + 3], y: f[o + 4], z: f[o + 5], d }; } } } return best; }
  // One of them is gone: caught, or eaten.
  take(q) { q.s.f[q.i * 10 + 7] = 0; q.s.fear = 1; }
}
const T3 = [0, 0, 0];
export const pitchOf = (v, sp) => clamp(v / Math.max(0.3, sp), -0.7, 0.7) * smooth(0.05, 0.4, sp);
