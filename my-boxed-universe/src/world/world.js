// World: one function set shared by the page and the workers. Given a macro map and the player's edits it answers
// "how high, how wet, which biome, solid or air" for any point at any level of detail.
import { hashInt } from '../core/rng.js';
import { noise2, noise3, clamp, smooth } from '../core/noise.js';
import { NOWATER } from './worldgen.js';
import { Edits, BOILED } from './edits.js';
import { B, climateBiome } from './biomes.js';
export { NOWATER };

const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

export class World {
  constructor(macro, edits = new Edits()) {
    this.m = macro; this.edits = edits; this.half = macro.side / 2; this.floor = macro.floor; const s = macro.seed;
    this.s1 = hashInt(s, 101) | 0; this.s2 = hashInt(s, 102) | 0; this.s3 = hashInt(s, 103) | 0; this.s4 = hashInt(s, 104) | 0; this.s5 = hashInt(s, 105) | 0;
    this.S = { h: 0, h0: 0, water: NOWATER, bio: 0, rug: 0, bank: 0, lost: 0 };
    // A round world: walking out of one side leads in at the other. Any x or z is brought back to -half..half.
    this.wrap = !!macro.wrap; // edge: how far anyone can go. inner: where places that must not lie across the seam may be.
    this.edge = this.wrap ? 1e9 : this.half; this.inner = this.wrap ? this.half - Math.min(96, macro.side * 0.1) : this.half; this.bend = null; this.dry = !!macro.dry; this.M = this.wrap ? macro.N - 1 : 0; if (this.wrap) this.edits.side = macro.side; this.deep = null; this.indoor = null; this._rivers(); this.caveCache = new Map();
  }
  // The same place, named within the map; and the shortest way from a to b, which may lead over the seam.
  at(v) { return this.wrap ? v - this.m.side * Math.floor((v + this.half) / this.m.side) : v; }
  way(a, b) { const d = b - a; return this.wrap ? d - this.m.side * Math.round(d / this.m.side) : d; }
  // Noise of wavelength w. On a round world it is mixed near the seam with what lies one round further, so it meets itself.
  n2(s, x, z, w, k = 1) {
    if (!this.wrap) return noise2(s, x / w * k, z / w * k); const S = this.m.side, b = Math.min(1.5 * w, S * 0.12), ex = this.half - Math.abs(x), ez = this.half - Math.abs(z); if (ex >= b && ez >= b) return noise2(s, x / w * k, z / w * k);
    const a = ex < b ? 0.5 * (1 - smooth(0, b, ex)) : 0, c = ez < b ? 0.5 * (1 - smooth(0, b, ez)) : 0, X = x > 0 ? x - S : x + S, Z = z > 0 ? z - S : z + S, f = (p, q) => noise2(s, p / w * k, q / w * k); let v = (1 - a) * (1 - c) * f(x, z); if (a) v += a * (1 - c) * f(X, z); if (c) v += (1 - a) * c * f(x, Z); if (a && c) v += a * c * f(X, Z); return v;
  }
  // River segments indexed by macro cell, plus coarser and coarser summaries for distant views.
  _rivers() {
    const { N, cell: m } = this.m, riv = this.wrap ? this._around(this.m.riv) : this.m.riv, d = riv.data, cnt = new Int32Array(N * N + 1), boxes = new Int32Array(riv.n * 4); this.rd = d;
    for (let i = 0; i < riv.n; i++) {
      const k = i * 8, h = Math.max(d[k + 6], d[k + 7], 0.65 * m), r = h * 1.8 + 1.2 + 0.4 * m;
      const x0 = clamp(Math.floor((Math.min(d[k], d[k + 3]) - r + this.half) / m), 0, N - 1), x1 = clamp(Math.floor((Math.max(d[k], d[k + 3]) + r + this.half) / m), 0, N - 1);
      const y0 = clamp(Math.floor((Math.min(d[k + 1], d[k + 4]) - r + this.half) / m), 0, N - 1), y1 = clamp(Math.floor((Math.max(d[k + 1], d[k + 4]) + r + this.half) / m), 0, N - 1);
      boxes.set([x0, x1, y0, y1], i * 4); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cnt[y * N + x + 1]++;
    }
    for (let i = 0; i < N * N; i++) cnt[i + 1] += cnt[i]; const list = new Int32Array(cnt[N * N]), at = cnt.slice();
    for (let i = 0; i < riv.n; i++) for (let y = boxes[i * 4 + 2]; y <= boxes[i * 4 + 3]; y++) for (let x = boxes[i * 4]; x <= boxes[i * 4 + 1]; x++) list[at[y * N + x]++] = i;
    this.rs = cnt; this.rl = list; this.mips = []; let q = this.m.Q, l = this.m.lev, n = N;
    for (let k = 1; k < 9 && n > 2; k++) {
      const nn = Math.ceil(n / 2), q2 = new Float32Array(nn * nn), l2 = new Float32Array(nn * nn);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = q[y * n + x]; if (v > 0) { const j = (y >> 1) * nn + (x >> 1); if (v > q2[j]) { q2[j] = v; l2[j] = l[y * n + x]; } } }
      this.mips.push({ n: nn, q: q2, l: l2 }); q = q2; l = l2; n = nn;
    }
  }
  // Rivers that touch the seam are told twice, once for each side.
  _around(riv) { const out = [], S = this.m.side, H = this.half, e = this.m.cell * 3; for (let i = 0; i < riv.n; i++) { const q = Array.from(riv.data.subarray(i * 8, i * 8 + 8)), r = e + Math.max(q[6], q[7]) * 2; for (const X of [0, -S, S]) for (const Z of [0, -S, S]) { if (Math.min(q[0], q[3]) + X - r < H && Math.max(q[0], q[3]) + X + r > -H && Math.min(q[1], q[4]) + Z - r < H && Math.max(q[1], q[4]) + Z + r > -H) out.push(q[0] + X, q[1] + Z, q[2], q[3] + X, q[4] + Z, q[5], q[6], q[7]); } } return { n: out.length / 8, data: Float32Array.from(out) }; }
  _macro(x, z) { // Catmull-Rom over the macro heights
    const { H, N, cell } = this.m, u = clamp((x + this.half) / cell, 0, N - 1.0001), v = clamp((z + this.half) / cell, 0, N - 1.0001), X = Math.floor(u), Y = Math.floor(v), fx = u - X, fy = v - Y;
    const W = this.M, x0 = X > 0 ? X - 1 : W ? W - 1 : 0, x2 = X + 1, x3 = X + 2 < N ? X + 2 : W ? 1 : N - 1, r0 = (Y > 0 ? Y - 1 : W ? W - 1 : 0) * N, r1 = Y * N, r2 = r1 + N, r3 = (Y + 2 < N ? Y + 2 : W ? 1 : N - 1) * N;
    return cubic(cubic(H[r0 + x0], H[r0 + X], H[r0 + x2], H[r0 + x3], fx), cubic(H[r1 + x0], H[r1 + X], H[r1 + x2], H[r1 + x3], fx), cubic(H[r2 + x0], H[r2 + X], H[r2 + x2], H[r2 + x3], fx), cubic(H[r3 + x0], H[r3 + X], H[r3 + x2], H[r3 + x3], fx), fy);
  }
  _rug(x, z) {
    const { rug, N, cell } = this.m, u = clamp((x + this.half) / cell, 0, N - 1.0001), v = clamp((z + this.half) / cell, 0, N - 1.0001), X = Math.floor(u), Y = Math.floor(v), fx = u - X, fy = v - Y, i = Y * N + X;
    return ((rug[i] * (1 - fx) + rug[i + 1] * fx) * (1 - fy) + (rug[i + N] * (1 - fx) + rug[i + N + 1] * fx) * fy) / 255;
  }
  // Fills this.S for a column. c is the spacing of the caller's grid: finer detail than that is skipped.
  sample(x, z, c = 1) {
    if (this.wrap) { x = this.at(x); z = this.at(z); } const S = this.S, M = this.m, m = M.cell, N = M.N, rug = this._rug(x, z); let h = this._macro(x, z), water = NOWATER, bank = 0, riv = false;
    // Detail between macro cells and about 5 m
    let wl = m * 2.6, amp = 0; const rough = this.edits.any ? this.edits.rough(x, z) : 1, lowest = Math.max(5, 2 * c);
    if (rough > 0.01) {
      let o = 0; while (wl > lowest && o < 7) { const v = this.wrap ? this.n2((this.s1 + o * 911) | 0, x, z, wl) : noise2((this.s1 + o * 911) | 0, x / wl, z / wl); amp += wl * (0.022 * v + rug * 0.15 * (0.5 - Math.abs(v) * 1.4)); wl *= 0.5; o++; }
      const shore = smooth(0, 4, Math.abs(h)); h += amp * rough * (0.15 + 0.85 * shore) * (h > 0 ? 1 : 0.6);
    }
    const X = clamp(Math.floor((x + this.half) / m), 0, N - 1), Y = clamp(Math.floor((z + this.half) / m), 0, N - 1), i = Y * N + X;
    // Lakes
    const W = M.W; { const X1 = X < N - 1 ? 1 : 0, Y1 = Y < N - 1 ? N : 0; water = Math.max(W[i], W[i + X1], W[i + Y1], W[i + X1 + Y1]); }
    // Rivers
    if (c > m * 1.05) {
      let k = 0, s = m; while (s * 1.5 < c && k < this.mips.length) { s *= 2; k++; }
      const mp = k ? this.mips[k - 1] : { n: N, q: M.Q, l: M.lev }, xx = Math.min(mp.n - 1, Math.floor((x + this.half) / s + (k ? 0 : 0.5))), yy = Math.min(mp.n - 1, Math.floor((z + this.half) / s + (k ? 0 : 0.5))), j = yy * mp.n + xx;
      if (mp.q[j] > M.riv.qMin * (1 << (2 * k)) * 0.55 && mp.l[j] < h + 0.12 * c + 3) { riv = mp.l[j] >= water; water = Math.max(water, mp.l[j]); h = Math.min(h, mp.l[j] - 0.4 - 0.05 * c); bank = 1; }
    } else {
      const a = this.rs[i], b = this.rs[i + 1], d = this.rd; let best = 1e9, lv = 0, hw = 0;
      for (let q = a; q < b; q++) {
        const k = this.rl[q] * 8, ax = d[k], az = d[k + 1], ex = d[k + 3] - ax, ez = d[k + 4] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez + 1e-6), 0, 1), qx = x - ax - ex * t, qz = z - az - ez * t;
        const w = Math.max(d[k + 6] + (d[k + 7] - d[k + 6]) * t, 0.65 * c), dd = Math.sqrt(qx * qx + qz * qz) / w; if (dd < best) { best = dd; lv = d[k + 2] + (d[k + 5] - d[k + 2]) * t; hw = w; }
      }
      if (best < 1e8) {
        const dist = best * hw, bw = hw * 0.8 + 1.2 + 0.35 * m;
        if (dist < hw + bw) {
          const dep = 0.7 + hw * 0.16; if (best < 1) { h = Math.min(h, lv + 0.12 - (dep + 0.12) * (1 - best * best)); }
          else { const t = smooth(0, 1, (dist - hw) / bw); h = Math.max(h, lv + 0.12) * t + (1 - t) * (lv + 0.12); }
          if (water < lv && h < lv + 1.5) { water = lv; riv = true; } bank = 1 - smooth(hw * 0.9, hw + bw * 0.7, dist);
        }
      }
    }
    // A river sinks a little with its bed; it keeps its level where only the ground beside it was filled or drained.
    let bed = h, set = false; if (this.edits.any) { const up = this.edits.lift(x, z, c), w = this.edits.water(x, z); if (riv && up < 0 && up > -3) { water += up; bed += up; } h += up; if (w > NOWATER && !(riv && w < water - 0.3 && this.edits.carve(x, z, h, c) >= bed - 0.8)) { water = w; set = true; } } S.lost = 0;
    if (water <= NOWATER && h < 1.5 + c * 0.2 && !this.dry) water = 0;
    S.h0 = h; if (this.edits.any) { h = this.edits.carve(x, z, h, c); if (h < S.h0 && S.h0 >= water && !set && water !== BOILED) water = NOWATER; /* a hole beside a river stays dry until pools.js fills it, below sea level it floods */ if (riv && !set && h < bed - 0.8) { water = NOWATER; S.lost = 1; } }
    if (h < this.floor) h = this.floor; if (h < 0 && water <= NOWATER && !this.dry) water = 0;
    S.h = h; S.water = water; S.rug = rug; S.bank = bank; S.mi = i; return S;
  }
  height(x, z, c = 1) { return this.sample(x, z, c).h; }
  biome(x, z, c = 1) {
    if (this.wrap) { x = this.at(x); z = this.at(z); }
    if (this.edits.any) { const b = this.edits.biome(x, z); if (b) return b - 1; }
    const { N, cell: m, B } = this.m; let u = (x + this.half) / m, v = (z + this.half) / m;
    if (c < m * 2) { const w = m * 3.2; u += this.n2(this.s2, x, z, w) * 0.9 + this.n2(this.s2 + 5, x, z, w, 3.1) * 0.4; v += this.n2(this.s2 + 9, x, z, w) * 0.9 + this.n2(this.s2 + 14, x, z, w, 3.1) * 0.4; }
    if (this.M) { const W = this.M; return B[((Math.round(v) + W) % W) * N + ((Math.round(u) + W) % W)]; }
    return B[clamp(Math.round(v), 0, N - 1) * N + clamp(Math.round(u), 0, N - 1)];
  }
  // Biome to show for the column just sampled: sea bed lifted above the water becomes shore, then land.
  landBiome(x, z, c = 1) {
    const S = this.S, h = S.h0, wet = S.water, i = S.mi, b = this.biome(x, z, c); if (b !== B.OCEAN || h < Math.max(0, wet) + 0.6) return b;
    return h < 3 + this.n2(this.s2, this.at(x), this.at(z), 40) * 1.5 ? B.BEACH : climateBiome(this.m.T[i] / 127, this.m.M[i] / 127);
  }
  // Caves live on a 4 m lattice so that the mesh and the page agree on every wall.
  _caveNode(i, j, k) {
    const x = this.at(i * 4), y = j * 4, z = this.at(k * 4), seam = this.wrap ? (this.half - Math.max(Math.abs(x), Math.abs(z)) - 14) * 0.5 : 1e3; if (seam < -4) return seam; const a = noise3(this.s3, x / 40, y / 24, z / 40), b = noise3(this.s4, x / 40, y / 24, z / 40), t = (0.15 - Math.sqrt(a * a + b * b)) * 25;
    const hall = (noise3(this.s5, x / 90, y / 42, z / 90) - 0.42) * 55; return Math.min(seam, t > hall ? t : hall);
  }
  cave(x, y, z) {
    const u = x / 4, v = y / 4, w = z / 4, i = Math.floor(u), j = Math.floor(v), k = Math.floor(w), fx = u - i, fy = v - j, fz = w - k, n = (a, b, c) => {
      const key = ((i + a + 8192) * 16384 + (k + c + 8192)) * 512 + (j + b + 256); let r = this.caveCache.get(key); if (r === undefined) { if (this.caveCache.size > 20000) this.caveCache.clear(); r = this._caveNode(i + a, j + b, k + c); this.caveCache.set(key, r); } return r;
    };
    const a = n(0, 0, 0) * (1 - fx) + n(1, 0, 0) * fx, b = n(0, 1, 0) * (1 - fx) + n(1, 1, 0) * fx, c = n(0, 0, 1) * (1 - fx) + n(1, 0, 1) * fx, d = n(0, 1, 1) * (1 - fx) + n(1, 1, 1) * fx;
    return (a * (1 - fy) + b * fy) * (1 - fz) + (c * (1 - fy) + d * fy) * fz;
  }
  // How much roof a cave must keep: thick under water, none where the hills are allowed to open.
  roof(x, z, S) { if (S.water > S.h0 - 1.5) return 9; const o = smooth(0.2, 0.42, noise2(this.s5 + 3, x / 75, z / 75)); return 5 - 6.5 * o; }
  // indoor: the inside of a house somebody is in just now. It is no part of the land and is never saved or drawn with it.
  density(x, y, z) {
    if (this.indoor) { const d = this.indoor.solid(x, y, z); if (d !== undefined) return d; }
    if (this.wrap) { x = this.at(x); z = this.at(z); } let d = this.grown(x, y, z); if (this.edits.any) { d = this.edits.solid(x, y, z, d); const bed = this.floor - y; if (bed > d) d = bed; } return d;
  }
  // The same without the holes that were dug: the ground as it grew, with its caves and what was built in it.
  grown(x, y, z) {
    const S = this.sample(x, z, 1), h0 = S.h0, dep = h0 - y; let d = dep;
    if (dep > -2) { const cv = Math.min(this.cave(x, y, z), dep - this.roof(x, z, S), y - this.floor - 3); if (-cv < d) d = -cv; }
    if (this.deep) d = this.deep.solid(x, y, z, d, dep); const bed = this.floor - y; return bed > d ? bed : d;
  }
  // Is this spot the mouth of a cave, so that the ground of the height field is not really there?
  // Water that stands in a cave under the sea (deep.js): { water, bed }, or null where the ordinary rules hold.
  pool(x, y, z) { return this.deep && this.deep.caves ? this.deep.pool(x, y, z) : null; }
  open(x, z) { if (this.wrap) { x = this.at(x); z = this.at(z); } const S = this.sample(x, z, 1), h = S.h0; if (S.h < h - 0.01 || S.water > h || (this.roof(x, z, S) > 0.8 && !(this.deep && this.deep.under(x, z)))) return false; return this.density(x, h - 0.8, z) < 0; }
  // Where feet come to rest: the surface, or the floor below a cave mouth.
  footing(x, z) { if (!this.open(x, z)) return this.sample(x, z, 1).h; let y = this.S.h0 - 1.2; for (let i = 0; i < 60 && y > this.floor + 1; i++, y -= 0.7) if (this.density(x, y, z) > 0) break; return y; }
  // First hit of a ray (y already unstretched). Uses real density near the camera, the height field further away.
  pick(ox, oy, oz, dx, dy, dz, far, vex, exact) {
    const H = this.half, B = this.bend, q = { x: 0, y: 0, z: 0 }; let t = 0, prev = 0, step; const put = (T) => { q.x = ox + dx * T; q.y = oy + dy * T; q.z = oz + dz * T; if (B) B(q); q.y /= vex; };
    const air = (T) => { put(T); const { x, y, z } = q; if (!this.wrap && (x < -H || z < -H || x > H || z > H)) return 1; if (exact) { const d = this.density(x, y, z), S = this.S; /* water lies on the ground, not in the caves and tunnels below it */ return this.indoor || S.water <= S.h || y < S.h - 0.5 ? -d : Math.min(-d, y - S.water); } const s = this.sample(x, z, Math.max(1, T * 0.004)); return y - Math.max(s.h, s.water); };
    while (t < far) {
      const a = air(t); if (a <= 0) { let lo = prev, hi = t; for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (air(mid) <= 0) hi = mid; else lo = mid; } put(hi); const { x, y, z } = q; if (!this.wrap && (Math.abs(x) > H || Math.abs(z) > H)) return null; return { x, y, z, t: hi }; }
      prev = t; step = Math.max(exact ? 0.35 : 0.4, a * vex * 0.45, t * 0.006); if (exact) step = Math.min(step, 6); t += step;
    }
    return null;
  }
}
