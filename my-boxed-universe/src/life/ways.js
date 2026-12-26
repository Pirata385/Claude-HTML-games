// How people find their way in a town: a map of one-metre squares with everything that stands in the way (houses, walls,
// water, holes, drops), and the shortest path over it. The ground is read a few rows at a time; houses are laid over it.
import { solidsOf, gapTo } from '../build/foot.js';
import { standing } from './honour.js';
import { CULTURES } from './names.js';
import { ringOf } from './ring.js';
const FREE = 0, SHUT = 1, WADE = 2, STEEP = 3, COST = [1, 0, 3.4, 2], BODY = 0.42, KEEP = 4;
const DX = [1, 0, -1, 0, 1, -1, -1, 1], DZ = [0, 1, 0, -1, 1, 1, -1, -1];
class Map2 {
  constructor(life, t) {
    let r = 40; const P = t.plan; for (const p of P.plots) r = Math.max(r, Math.hypot(p[0], p[1]) + 12); for (const p of P.slots) r = Math.max(r, Math.hypot(p[0], p[1]) + 22); for (const s of P.streets) r = Math.max(r, Math.hypot(s[s.length - 2], s[s.length - 1]) + 10); if (t.wall) r = Math.max(r, t.wall[0] + 12); if (t.far) r = Math.max(r, t.far.far + 12); this.t = t; this.plan = P; this.H = Math.min(118, Math.ceil(r)); this.N = this.H * 2; this.x0 = Math.round(t.x) - this.H; this.z0 = Math.round(t.z) - this.H; const n = this.N * this.N; this.base = new Uint8Array(n); this.cell = new Uint8Array(n); this.row = 0; this.low = new Float32Array(this.N); this.key = ''; this.used = 0; this.life = life;
  }
  // The ground, row by row. Returns true when all of it is known.
  read(rows) {
    const { N, x0, z0, base, low } = this, w = this.life.w; while (this.row < N && rows-- > 0) { const j = this.row++, z = z0 + j + 0.5; let left = NaN; for (let i = 0; i < N; i++) { const x = x0 + i + 0.5, s = w.sample(x, z, 1), h = s.h, d = s.water - h, dug = h < s.h0 - 1; let v = d > 0.55 ? SHUT : d > 0.12 ? WADE : FREE; if (dug || (d <= 0 && w.open(x, z))) v = SHUT; else if (v !== SHUT) { const a = Math.max(j ? Math.abs(h - low[i]) : 0, i ? Math.abs(h - left) : 0); if (a > 1.35) v = SHUT; else if (a > 0.7 && v === FREE) v = STEEP; } base[j * N + i] = v; low[i] = left = h; } } return this.row >= N;
  }
  // Houses, walls and bridges on top of it, again whenever one of them changes.
  lay() {
    const l = this.life, t = this.t, key = `${t.v}|${l.decks.v}|${t.wall}|${t.gaps ? t.gaps.length : 0}`; if (key === this.key) return; this.key = key; const { N, x0, z0, cell } = this; cell.set(this.base); const each = (ax, az, bx, bz, f) => { for (let j = Math.max(0, Math.floor(az - z0)); j <= Math.min(N - 1, Math.floor(bz - z0)); j++) for (let i = Math.max(0, Math.floor(ax - x0)); i <= Math.min(N - 1, Math.floor(bx - x0)); i++) f(j * N + i, x0 + i + 0.5, z0 + j + 0.5); };
    for (const d of l.decks.near(x0, z0, x0 + N, z0 + N)) each(...d, (k, x, z) => { if (l.decks.at(x, z) !== null) cell[k] = FREE; });
    const put = (o) => { if (o.low > 1.7 && !o.wall) return; const e = (o.r === undefined ? Math.hypot(o.hx, o.hz) : o.r) + BODY; each(o.x - e, o.z - e, o.x + e, o.z + e, (k, x, z) => { if (gapTo(o, x, z).d < BODY) cell[k] = SHUT; }); }, style = CULTURES[t.cul].style; for (const b of standing(t)) if (b.p >= 0 && b.t !== 'dock') solidsOf(b, t.seed, style).forEach(put); const W = ringOf(l, t); if (W) W.solids.forEach(put);
  }
  has(x, z) { return x > this.x0 + 1 && z > this.z0 + 1 && x < this.x0 + this.N - 1 && z < this.z0 + this.N - 1; }
  at(x, z) { return this.cell[Math.floor(z - this.z0) * this.N + Math.floor(x - this.x0)]; }
  shut(x, z) { return this.has(x, z) && this.at(x, z) === SHUT; }
  // The point itself, or the nearest one where somebody can stand.
  snap(x, z, far = 9) { const e = this.N - 1.5; x = Math.min(this.x0 + e, Math.max(this.x0 + 1.5, x)); z = Math.min(this.z0 + e, Math.max(this.z0 + 1.5, z)); if (this.at(x, z) !== SHUT) return [x, z]; let best = null, m = 1e9; const X = Math.floor(x), Z = Math.floor(z); for (let r = 1; r <= far && !(m < (r - 1) * (r - 1)); r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i += Math.abs(j) === r ? 1 : 2 * r) { const u = X + i + 0.5, v = Z + j + 0.5; if (!this.has(u, v) || this.at(u, v) === SHUT) continue; const d = (u - x) ** 2 + (v - z) ** 2; if (d < m) { m = d; best = [u, v]; } } return best; }
  // Can one walk straight from a to b? Squares touched at a corner count too.
  clear(ax, az, bx, bz) { const { x0, z0, N, cell } = this, n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.4), dx = (bx - ax) / (n || 1), dz = (bz - az) / (n || 1); let off = true; for (let i = 0; i <= n; i++) { const c = cell[Math.floor(az + dz * i - z0) * N + Math.floor(ax + dx * i - x0)]; if (c === SHUT) { if (!off) return false; } else off = false; if (c === WADE && i > 2 && i < n - 2) return false; } return !off; }
}
const heap = { k: new Float32Array(65536), v: new Int32Array(65536), n: 0 }, push = (k, v) => { let i = heap.n++; while (i > 0) { const p = (i - 1) >> 1; if (heap.k[p] <= k) break; heap.k[i] = heap.k[p]; heap.v[i] = heap.v[p]; i = p; } heap.k[i] = k; heap.v[i] = v; }, pop = () => { const top = heap.v[0], k = heap.k[--heap.n], v = heap.v[heap.n], n = heap.n; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && heap.k[c + 1] < heap.k[c]) c++; if (heap.k[c] >= k) break; heap.k[i] = heap.k[c]; heap.v[i] = heap.v[c]; i = c; } heap.k[i] = k; heap.v[i] = v; return top; };
let g = null, from = null, mark = null, run = 0;
export class Ways {
  constructor(life) { this.life = life; this.maps = new Map(); this.t = 0; this.left = 0; }
  // Once a frame. work: how many squares may be searched before the next one.
  tick(work = 9000) { this.t++; this.left = work; for (const m of this.maps.values()) if (m.row < m.N && m.used >= this.t - 2) { m.read(6); break; } }
  // The map of the town around a point, once it is ready. now: read it to the end.
  map(t, now = false) {
    if (!t || !t.b || !t.plan) return null; let m = this.maps.get(t.id); if (!m || m.plan !== t.plan || m.t !== t || (t.wall && t.wall[0] + 8 > m.H && m.H < 118) || (t.far && t.far.far + 4 > m.H && m.H < 118)) { m = new Map2(this.life, t); this.maps.set(t.id, m); if (this.maps.size > KEEP) { let o = null; for (const q of this.maps.values()) if (q !== m && (!o || q.used < o.used)) o = q; this.maps.delete(o.t.id); } } m.used = this.t; if (now) m.read(1e9); if (m.row < m.N) return null; if (now || m.laid !== this.t) { m.lay(); m.laid = this.t; } return m;
  }
  around(x, z) { for (const m of this.maps.values()) if (m.has(x, z) && this.life.towns.includes(m.t)) return this.map(m.t); return null; }
  // Way over the map as [x, z, x, z, ...], the last point being the goal or the nearest place to it that can be reached.
  // Undefined when there is no more time for it in this frame.
  path(m, ax, az, bx, bz) {
    // In or out of a walled town: straight to the best gate, and on from there.
    const W = this.life && ringOf(this.life, m.t); if (W && W.gates.length) { const t = m.t, inn = (x, z) => Math.hypot(x - t.x, z - t.z) < W.radius(Math.atan2(z - t.z, x - t.x)); if (inn(ax, az) !== inn(bx, bz) && !m.clear(ax, az, bx, bz)) { let best = null, d = 1e9; for (const q of W.gates) { const p = q.whole ? [q.x, q.z] : q.way, v = Math.hypot(p[0] - ax, p[1] - az) + Math.hypot(p[0] - bx, p[1] - bz); if (v < d && !m.shut(...p)) { d = v; best = p; } } if (best) { if (this.left <= 0) return undefined; const a = this._find(m, ax, az, ...best); if (a && Math.hypot(a[a.length - 2] - best[0], a[a.length - 1] - best[1]) < 1.5) { this.left = Math.max(this.left, 1); const b = this._find(m, ...best, bx, bz); if (b) return [...a, ...b]; } this.left = Math.max(this.left, 1); } } }
    return this._find(m, ax, az, bx, bz);
  }
  _find(m, ax, az, bx, bz) {
    const S = m.snap(ax, az, 12), E = m.snap(bx, bz, 14); if (!S || !E) return null; if (m.clear(ax, az, E[0], E[1])) return E; if (this.left <= 0) return undefined; const { N, x0, z0, cell } = m, n = N * N; if (!g || g.length < n) { g = new Float32Array(n); from = new Int32Array(n); mark = new Uint32Array(n); run = 0; } run++; heap.n = 0; const a = Math.floor(S[1] - z0) * N + Math.floor(S[0] - x0), b = Math.floor(E[1] - z0) * N + Math.floor(E[0] - x0), tx = b % N, tz = (b / N) | 0, est = (i) => { const dx = Math.abs(i % N - tx), dz = Math.abs(((i / N) | 0) - tz); return (dx + dz - 0.586 * Math.min(dx, dz)) * 1.15; };
    g[a] = 0; from[a] = a; mark[a] = run; push(est(a), a); let near = a, m0 = est(a), found = false, seen = 0; while (heap.n) { const i = pop(); if (i === b) { found = true; break; } seen++; if (heap.n > 65000 || seen > 26000) break; const x = i % N, z = (i / N) | 0; for (let d = 0; d < 8; d++) { const X = x + DX[d], Z = z + DZ[d]; if (X < 1 || Z < 1 || X >= N - 1 || Z >= N - 1) continue; const j = Z * N + X, c = cell[j]; if (c === SHUT || (d > 3 && (cell[z * N + X] === SHUT || cell[Z * N + x] === SHUT))) continue; const v = g[i] + COST[c] * (d > 3 ? 1.414 : 1); if (mark[j] === run && v >= g[j] - 1e-4) continue; g[j] = v; from[j] = i; mark[j] = run; const e = est(j); if (e < m0) { m0 = e; near = j; } push(v + e, j); } }
    this.left -= seen; const end = found ? b : near, c = []; for (let i = end; i !== a; i = from[i]) c.push(i); c.reverse(); const at = (i) => [x0 + i % N + 0.5, z0 + ((i / N) | 0) + 0.5], pts = [S, ...c.map(at)]; if (found) pts[pts.length - 1] = E; const o = []; let i = 0; while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 34); while (j > i + 1 && !m.clear(...pts[i], ...pts[j])) j--; o.push(pts[j][0], pts[j][1]); i = j; } if (!o.length) o.push(...S); return o;
  }
}
