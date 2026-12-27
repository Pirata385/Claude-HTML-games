// The beasts between the herds. The simulation follows a few dozen herds over the whole box; in a large box each of them
// stands for the many that live like it. This is where those many are: the land is divided into patches, and a patch gets
// its beasts when somebody comes near and loses them when nobody is there. The same patch holds the same beasts all season.
import { SPECIES } from '../creatures/species.js';
import { hash2, hashInt, seedFrom } from '../core/rng.js';
import { clamp } from '../core/noise.js';
// Two layers: herds in wide patches, and small life in narrow ones, so that something is always close enough to be seen.
const LAYERS = [{ P: 64, small: false }, { P: 32, small: true }], TOWN = 62, FEAR = 125; // how far from a town they stay, and how far those that hunt people do
const apart = (s) => (s.realm === 'air' ? 0 : s.fang >= 3 && s.diet !== 'plant' ? FEAR : TOWN);
export class Wilds {
  constructor(life) { this.l = life; this.seed = hashInt(life.w.m.seed, 5511); this.kept = new Map(); this.stamp = ''; this.kinds = []; }
  forget() { this.kept.clear(); this.stamp = ''; }
  // Kinds that live in this box right now, and where their herds are. A kind that dies out is gone from here as well.
  _census() { const l = this.l, s = `${l.months}|${l.herds.length}`; if (s === this.stamp) return this.kinds; this.stamp = s; const by = new Map(); for (const h of l.herds) { if (SPECIES[h.s] && SPECIES[h.s].dragon) continue; /* there is one of it, and it is where it is */ let e = by.get(h.s); if (!e) by.set(h.s, (e = { s: SPECIES[h.s], id: h.s, at: [], salt: seedFrom(h.s) })); e.at.push(h.x, h.z); } this.kinds = [...by.values()].filter((e) => e.s); return this.kinds; }
  _weight(e, x, z, small) { const s = e.s; if (small && s.big > 2.4) return 0.004; const hunts = s.diet !== 'plant' && s.fang >= 2; let d = 1e18; for (let i = 0; i < e.at.length; i += 2) d = Math.min(d, (e.at[i] - x) ** 2 + (e.at[i + 1] - z) ** 2); const k = Math.sqrt(d) / (this.l.side * 0.18); return (hunts ? 0.2 : s.diet === 'meat' ? 0.5 : 1) * (s.big > 3 ? 0.4 : clamp(s.big / 0.9, 0.22, 1) * (small && s.big > 1.7 ? 0.5 : 1)) * (s.rare ? 0.3 : 1) * (0.2 + 1 / (1 + k * k)); }
  _fill(y, i, j) {
    const l = this.l, w = l.w, { P, small } = LAYERS[y], t = Math.floor(l.year * 4), S = hashInt(this.seed + y * 77, i, j, t), h = (n) => hash2(S, n, 3), cx = (i + 0.5) * P, cz = (j + 0.5) * P, H = w.half - (w.wrap ? 0 : 8); if (Math.abs(cx) > H || Math.abs(cz) > H) return null; const f = l.land.fert[l.land.cellOf(cx, cz)], sea = l.land.wet[l.land.cellOf(cx, cz)] === 2; if (h(0) > (l.own ? 0.3 + 0.7 * l.own.life : 1) * (sea ? 0.6 : small ? 0.5 + 0.45 * f : 0.36 + 0.5 * f)) return null;
    for (let q = 0; q < 7; q++) {
      const x = clamp(cx + (h(q * 5 + 1) - 0.5) * P, -H, H), z = clamp(cz + (h(q * 5 + 2) - 0.5) * P, -H, H), at = w.sample(x, z, 1), wet = at.water > at.h, b = w.landBiome(x, z, 1); if (w.open && w.open(x, z)) continue; let sum = 0; const L = []; for (const e of this._census()) { const s = e.s; if (s.realm === 'sea' ? !(at.water - at.h > (s.deep || 1.2)) : (s.realm === 'land' && wet) || !s.home.includes(b)) continue; if (l.towns.some((o) => Math.hypot(o.x - x, o.z - z) < apart(s))) continue; const v = this._weight(e, x, z, small); sum += v; L.push(e, v); } if (!L.length) continue;
      let r = h(q * 5 + 3) * sum, e = L[0]; for (let k = 0; k < L.length; k += 2) { r -= L[k + 1]; if (r <= 0) { e = L[k]; break; } } const s = e.s, n = clamp(Math.round(s.group * (0.3 + 0.55 * h(q * 5 + 4))), small && s.group > 2 ? 2 : 1, small ? 4 : s.big > 3 ? 2 : s.big > 1.5 ? 4 : 7);
      return { wild: true, P, id: `${y}_${i}_${j}_${t}`, s: e.id, x, z, n, tx: x, tz: z, f: 0.5 + 0.4 * h(9), cx, cz };
    }
    return null;
  }
  // A patch beyond the seam of a round world is one from the other side.
  _home(P, i, j) { const w = this.l.w; if (!w.wrap) return [i, j]; const m = w.m.side / P, q = (v) => ((v + m / 2) % m + m) % m - m / 2; return [q(i), q(j)]; }
  // Everybody whose patch reaches into the circle. Patches stay as they are until they are left behind.
  around(x, z, r) {
    const o = []; if (!this.l.herds.length) return o; for (let y = 0; y < LAYERS.length; y++) { const { P, small } = LAYERS[y], R = small ? Math.min(r, 62) : r, i0 = Math.floor((x - R) / P), i1 = Math.floor((x + R) / P), j0 = Math.floor((z - R) / P), j1 = Math.floor((z + R) / P); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (Math.hypot((i + 0.5) * P - x, (j + 0.5) * P - z) > R + P * 0.4) continue; const [I, J] = this._home(P, i, j), k = `${y}|${I}|${J}`; let g = this.kept.get(k); if (g === undefined) this.kept.set(k, (g = this._fill(y, I, J))); if (g && g.n >= 1) { const X = (i + 0.5) * P - g.cx, Z = (j + 0.5) * P - g.cz; if (X || Z) { g.x += X; g.tx += X; g.cx += X; g.z += Z; g.tz += Z; g.cz += Z; } o.push(g); } } }
    if (this.kept.size > 160) for (const [k, g] of this.kept) { if (g && g.met) continue; /* some of them wait there (rest.js) */ const [y, i, j] = k.split('|'), P = LAYERS[y].P, w = this.l.w; if (Math.hypot(w.way(x, (+i + 0.5) * P), w.way(z, (+j + 0.5) * P)) > r + P * 2) this.kept.delete(k); } return o;
  }
  // They drift about while they feed. dt: seconds of their time
  drift(dt, rnd) { for (const g of this.kept.values()) { if (!g || (this.l.resting && this.l.resting.has(g))) continue; const s = SPECIES[g.s]; if (!s) continue; const dx = g.tx - g.x, dz = g.tz - g.z, d = Math.hypot(dx, dz); if (d < 2) { if (rnd() > dt * 0.06) continue; const x = g.cx + (rnd() - 0.5) * g.P * 1.3, z = g.cz + (rnd() - 0.5) * g.P * 1.3; if (this.l.fits(s, x, z) && !this.l.towns.some((t) => Math.hypot(t.x - x, t.z - z) < apart(s))) { g.tx = x; g.tz = z; } continue; } const v = Math.min(d, s.walk * 0.55 * dt); const x = g.x + dx / d * v, z = g.z + dz / d * v; if (!this.l.fits(s, x, z)) { g.tx = g.x; g.tz = g.z; continue; } g.x = x; g.z = z; } }
  // One of them is gone. The herds of its kind feel a little of it: the more land a herd stands for, the less.
  lose(g) { g.n = Math.max(0, g.n - 1); const l = this.l; let best = null, m = 1e18; for (const h of l.herds) if (h.s === g.s) { const d = (h.x - g.x) ** 2 + (h.z - g.z) ** 2; if (d < m) { m = d; best = h; } } if (!best) return; best.n -= clamp((1024 / l.side) ** 2 * 0.5, 0.02, 0.5); if (best.n < 0.8) l.gone(best); }
}
