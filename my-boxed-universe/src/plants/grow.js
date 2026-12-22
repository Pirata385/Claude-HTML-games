// How a tree grows, branch by branch. Every bud asks how much light reaches it; the light of all buds becomes the
// strength of the whole tree; the strength is shared out again at each fork, more to the side that earned more. Buds
// that get enough make new wood. A branch that earns less than it costs dries, stays bare for a while and falls.
// The same seed and the same cuts always give the same tree. Lengths are in internodes; the mesh turns them into metres.
import { hash2 } from '../core/rng.js';
import { clamp, smooth } from '../core/noise.js';
export const STEPS = 14, MOST = 340;
const R = 13, W = 2 * R + 1, H = 38, GRID = new Float32Array(W * W * H), FADE = 0.62;
const cell = (x, y, z) => clamp(Math.round(y), 0, H - 1) * W * W + clamp(Math.round(z) + R, 0, W - 1) * W + clamp(Math.round(x) + R, 0, W - 1);
export class Tree {
  // crowd: 0 stands alone, 1 deep in a wood. cuts: [[node, step]]: branches lost at the end of a step.
  constructor(dna, { seed = 1, crowd = 0, cuts = [] } = {}) {
    this.dna = dna; this.seed = seed; this.crowd = crowd; this.cuts = cuts; this.step = 0; this.n = 0; const f = () => new Float32Array(MOST + 8), i = () => new Int16Array(MOST + 8).fill(-1), u = () => new Uint8Array(MOST + 8);
    this.x = f(); this.y = f(); this.z = f(); this.dx = f(); this.dy = f(); this.dz = f(); this.light = f(); this.sum = f(); this.wood = f(); this.tip = f(); this.fork = f(); this.parent = i(); this.main = i(); this.side = i(); this.order = u(); this.born = u(); this.dead = u(); this.gone = u(); const lean = (hash2(seed, 1, 1) - 0.5) * 0.16, l2 = (hash2(seed, 2, 1) - 0.5) * 0.16; const stems = dna.stems || 1; this.stems = stems; this._add(-1, 0, 0, 0, lean, 1, l2, 0); void stems;
  }
  _add(p, x, y, z, dx, dy, dz, order) { const i = this.n++, l = Math.hypot(dx, dy, dz) || 1; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.dx[i] = dx / l; this.dy[i] = dy / l; this.dz[i] = dz / l; this.parent[i] = p; this.order[i] = order; this.born[i] = this.step; return i; }
  last(i) { return this.main[i] < 0; }
  // Bases of living side branches.
  limbs() { const o = []; for (let i = 1; i < this.n; i++) if (!this.dead[i] && this.side[this.parent[i]] === i) o.push(i); return o; }
  _each(i, fn) { const s = [i]; while (s.length) { const k = s.pop(); fn(k); if (this.main[k] >= 0) s.push(this.main[k]); if (this.side[k] >= 0) s.push(this.side[k]); } }
  count(i) { let n = 0; this._each(i, (k) => { if (!this.dead[k]) n++; }); return n; }
  kill(i, now = false) { this._each(i, (k) => { if (!this.dead[k]) this.dead[k] = this.step; if (now && !this.gone[k]) this.gone[k] = this.step; }); }
  // Shadow falls in a widening cone under every living part.
  _shade() {
    GRID.fill(0); for (let i = 0; i < this.n; i++) { if (this.dead[i]) continue; const X = clamp(Math.round(this.x[i]) + R, 0, W - 1), Y = clamp(Math.round(this.y[i]), 0, H - 1), Z = clamp(Math.round(this.z[i]) + R, 0, W - 1); let a = this.dna.cast || 0.075; for (let q = 0; q <= 3 && Y - q >= 0; q++, a *= FADE) for (let k = Math.max(0, Z - q); k <= Math.min(W - 1, Z + q); k++) { const row = ((Y - q) * W + k) * W; for (let e = Math.max(0, X - q); e <= Math.min(W - 1, X + q); e++) GRID[row + e] += a; } }
    let top = 0; for (let i = 0; i < this.n; i++) if (!this.dead[i] && this.y[i] > top) top = this.y[i]; this.top = top; for (let i = 0; i < this.n; i++) if (!this.dead[i]) this.light[i] = this._sun(this.x[i], this.y[i], this.z[i], this.dna.cast || 0.075);
  }
  // Neighbours take the light from the sides and stand where the crown would like to go.
  _sun(x, y, z, own = 0) { let s = GRID[cell(x, y, z)] - own; if (this.crowd) s += this.crowd * 1.5 * (0.3 + 0.7 * Math.min(1, Math.hypot(x, z) / 2.2)) * smooth(0.5, this.top * 0.55 + 1.5, this.top - y) + this.crowd * smooth(1.9, 3.6, Math.hypot(x, z)) * smooth(-0.5, 1, this.top + 0.5 - y); return clamp(1 - s, 0, 1); }
  // Where the light comes from, as a direction.
  _seek(x, y, z) { let ax = 0, ay = 0, az = 0; for (let k = 0; k < 9; k++) { const a = k * 0.785, u = k === 8 ? 0 : Math.cos(a), v = k === 8 ? 0 : Math.sin(a), h = k === 8 ? 1.5 : k & 1 ? 0.9 : 0.2, s = this._sun(x + u * 1.5, y + h * 1.2, z + v * 1.5); ax += u * s; ay += h * s * 0.7; az += v * s; } const l = Math.hypot(ax, ay, az) || 1; return [ax / l, ay / l, az / l]; }
  grow(times = 1) { for (let t = 0; t < times; t++) this._year(); return this; }
  _year() {
    const D = this.dna, n = this.n, S = this.sum, st = ++this.step; this._shade(); const v = new Float32Array(n), bud = (i) => (this.order[i] > 2 || (i < (D.bare || 1) && this.order[i] === 0) ? 0 : D.bud || 0.6);
    for (let i = n - 1; i >= 0; i--) { if (this.dead[i]) { S[i] = 0; continue; } const m = this.main[i], s = this.side[i]; S[i] = (m >= 0 ? (this.dead[m] ? 0 : S[m]) : this.light[i]) + (s >= 0 ? (this.dead[s] ? 0 : S[s]) : this.light[i] * bud(i)); }
    // Shares: the leader keeps its privilege while the tree is young and loses it with age.
    v[0] = Math.min(D.most || 26, D.vigor * S[0] + 1.6); const lead = clamp(D.apical - (D.relax || 0) * st / STEPS, 0.2, 0.95), shoots = []; for (let i = 0; i < n; i++) {
      if (this.dead[i] || v[i] <= 0) continue; const m = this.main[i], s = this.side[i], qm = m >= 0 ? (this.dead[m] ? 0 : S[m]) : this.light[i], qs = s >= 0 ? (this.dead[s] ? 0 : S[s]) : this.light[i] * bud(i), a = lead * qm, b = (1 - lead) * qs, k = a + b || 1, vm = v[i] * a / k, vs = v[i] * b / k; if (m >= 0) v[m] = vm; else if ((this.tip[i] += vm) >= 1) { shoots.push([i, 0, this.tip[i]]); this.tip[i] = 0; } if (s >= 0) v[s] = vs; else if (st - this.born[i] >= 1 && (this.fork[i] += vs) >= 1) { shoots.push([i, 1, this.fork[i]]); this.fork[i] = 0; }
    }
    for (const [i, side, q] of shoots) this._shoot(i, side, q);
    for (let i = 1; i < n; i++) if (!this.dead[i] && this.side[this.parent[i]] === i && st - this.born[i] >= 2) { const c = this.count(i); if (S[i] / c < D.shed * (1 - 0.5 * Math.min(1, c / 26))) this.kill(i); } for (let i = 1; i < n; i++) if (this.dead[i] && !this.gone[i] && (this.gone[this.parent[i]] || (this.dead[this.parent[i]] !== this.dead[i] || this.side[this.parent[i]] === i) && st - this.dead[i] >= 1 + (hash2(this.seed, i, 8) < 0.55 ? 1 : 0) && !this._hangs(i))) this._each(i, (k) => { if (!this.gone[k]) this.gone[k] = st; });
    for (const [i, at] of this.cuts) if (at === st && i > 0 && i < this.n && !this.gone[i]) this.kill(i, true);
    // Wood thickens to carry what grows on it and never thins again.
    const A = new Float32Array(this.n); for (let i = this.n - 1; i >= 0; i--) { if (this.last(i)) A[i] += 0.012; const w = Math.pow(A[i], 1); if (w > this.wood[i]) this.wood[i] = w; if (this.parent[i] >= 0) A[this.parent[i]] += this.wood[i]; }
  }
  _hangs(i) { const p = this.parent[i]; return this.dead[p] && !this.gone[p] && this.dead[p] === this.dead[i] && this.side[p] !== i; }
  _shoot(i, side, q) {
    const D = this.dna, len = clamp(q, 0.75, 1.2) * (side ? D.limb || 1 : 1), n = Math.min(side || this.order[i] ? D.stretch || 3 : D.climb || 2, Math.max(1, Math.floor(q))); let o = this.order[i] + side, x = this.x[i], y = this.y[i], z = this.z[i], dx = this.dx[i], dy = this.dy[i], dz = this.dz[i], p = i; if (side) { const roll = i * D.roll + hash2(this.seed, i, 3) * 0.7, a = D.angle * (0.85 + 0.3 * hash2(this.seed, i, 4)); let ux = -dz, uy = 0, uz = dx; if (Math.hypot(ux, uz) < 0.2) { ux = 1; uz = 0; } let l = Math.hypot(ux, uz); ux /= l; uz /= l; const wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux, c = Math.cos(roll), s = Math.sin(roll), ca = Math.cos(a), sa = Math.sin(a); const px = ux * c + wx * s, py = uy * c + wy * s, pz = uz * c + wz * s; dx = dx * ca + px * sa; dy = dy * ca + py * sa; dz = dz * ca + pz * sa; l = 0; void l; }
    for (let k = 0; k < n && this.n < MOST; k++) {
      const [lx, ly, lz] = this._seek(x, y, z), j = D.wild || 0.12, seek = D.seek * (o ? 1 : 0.35), tw = (D.twist || 0) * (o ? 1 : 0.3), up = o ? D.up - (D.droop || 0) * Math.min(1, Math.hypot(x, z) / 4) : (D.stand === undefined ? 0.35 : D.stand); let ax = dx + lx * seek + (hash2(this.seed, this.n, 5) - 0.5) * j * 2 - z * tw * 0.12, ay = dy + ly * seek + up, az = dz + lz * seek + (hash2(this.seed, this.n, 6) - 0.5) * j * 2 + x * tw * 0.12; if (o && D.flat) ay *= 1 - D.flat; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; if (y + ay * len < 0.4) ay = Math.abs(ay); x += ax * len; y += ay * len; z += az * len; const e = this._add(p, x, y, z, ax, ay, az, o); if (k === 0 && side) this.side[p] = e; else this.main[p] = e; dx = ax; dy = ay; dz = az; p = e;
    }
  }
}
