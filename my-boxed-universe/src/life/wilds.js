// The beasts between the herds. The simulation follows a few dozen herds over the whole box; in a large box each of them
// stands for the many that live like it. This is where those many are: the land is divided into patches, and a patch may have
// a herd when somebody comes near and loses it when nobody is there. The same patch holds the same beasts for a year.
// Neighbours know of one another (range.js): of two herds that would live too close only one is there, so that every herd has
// its own land. Where the land is good there are bands within sight of each other, mostly of the few kinds that this part of the
// world belongs to; in poor land there are few, and here and there nobody lives at all.
import { SPECIES } from '../creatures/species.js';
import { hash2, hashInt, seedFrom } from '../core/rng.js';
import { clamp, smooth } from '../core/noise.js';
import { gapOf, roomOf, crowded } from './range.js';
import { watersOf, likes } from './waters.js';
// Those on the ground, in the water and in the air do not get in one another's way: each has patches of its own.
const LAYERS = [{ P: 66, realm: 'land' }, { P: 62, realm: 'sea' }, { P: 130, realm: 'air' }], TOWN = 62, FEAR = 125; // how far from a town they stay, and how far those that hunt people do
const apart = (s) => (s.realm === 'air' ? 0 : s.fang >= 3 && s.diet !== 'plant' ? FEAR : TOWN);
export class Wilds {
  constructor(life) { this.l = life; this.seed = hashInt(life.w.m.seed, 5511); this.kept = new Map(); this.maybe = new Map(); this.bare = new Map(); /* patch -> the year in which nobody was there */ this.stamp = ''; this.kinds = []; }
  forget() { this.kept.clear(); this.maybe.clear(); this.bare.clear(); this.stamp = ''; }
  // Kinds that live in this box right now, and where their herds are. A kind that dies out is gone from here as well.
  _census() { const l = this.l, s = `${l.months}|${l.herds.length}`; if (s === this.stamp) return this.kinds; this.stamp = s; const by = new Map(); for (const h of l.herds) { if (SPECIES[h.s] && SPECIES[h.s].dragon) continue; /* there is one of it, and it is where it is */ let e = by.get(h.s); if (!e) by.set(h.s, (e = { s: SPECIES[h.s], id: h.s, at: [], salt: seedFrom(h.s) })); e.at.push(h.x, h.z); } this.kinds = [...by.values()].filter((e) => e.s); return this.kinds; }
  _weight(e, x, z) { const s = e.s, hunts = s.diet !== 'plant' && s.fang >= 2; let d = 1e18; for (let i = 0; i < e.at.length; i += 2) d = Math.min(d, (e.at[i] - x) ** 2 + (e.at[i + 1] - z) ** 2); const k = Math.sqrt(d) / (this.l.side * 0.18); return (hunts ? 0.24 : s.diet === 'meat' ? 0.5 : 1) * (s.big > 3 ? 0.5 : clamp(s.big / 0.9, 0.4, 1)) * (s.rare ? 0.3 : 1) * (0.2 + 1 / (1 + k * k)); }
  // This part of the world belongs to a few kinds: how much this one is at home here, from hardly to very. Changes over some hundred metres.
  _native(e, x, z) { const v = this.l.w.n2((this.seed + e.salt) | 0, x, z, 330); return Math.exp(3.4 * v); }
  // How much of the land is taken: in good land nearly every patch, and between such places there is some that stays empty.
  _taken(x, z, f) { return clamp((0.42 + 0.62 * f) * smooth(-0.62, -0.12, this.l.w.n2((this.seed + 91) | 0, x, z, 230)), 0, 0.96); }
  // Who would like to live in a patch, before anybody has asked the neighbours. pr: who gives way to whom; the large go first.
  _would(y, i, j, t) {
    const key = `${y}|${i}|${j}|${t}`; let c = this.maybe.get(key); if (c !== undefined) return c; c = null; if (this.maybe.size > 3000) this.maybe.clear();
    const l = this.l, w = l.w, { P, realm } = LAYERS[y], S = hashInt(this.seed + y * 77, i, j, t), h = (n) => hash2(S, n, 3), cx = (i + 0.5) * P, cz = (j + 0.5) * P, H = w.half - (w.wrap ? 0 : 8); if (Math.abs(cx) <= H + P / 2 && Math.abs(cz) <= H + P / 2) {
      const at0 = l.land.cellOf(clamp(cx, -H, H), clamp(cz, -H, H)), f = l.land.fert[at0], sea = l.land.wet[at0] === 2; if (h(0) <= (l.own ? 0.3 + 0.7 * l.own.life : 1) * (realm === 'air' ? 0.7 : sea ? 0.8 : this._taken(cx, cz, f))) for (let q = 0; q < 5 && !c; q++) {
        const x = clamp(cx + (h(q * 5 + 1) - 0.5) * P, -H, H), z = clamp(cz + (h(q * 5 + 2) - 0.5) * P, -H, H), at = w.sample(x, z, 1), deep = at.water - at.h; if ((realm === 'sea') !== (deep > 0) && realm !== 'air') continue; if (w.open && w.open(x, z)) continue; const b = w.landBiome(x, z, 1); let sum = 0; const L = []; const P0 = realm === 'sea' ? watersOf(l).place(x, z) : null; for (const e of realm === 'sea' && P0 ? [...this._census().filter((k) => !k.s.teem), ...watersOf(l).big] : this._census()) { const s = e.s; if (s.realm !== realm || (realm === 'sea' ? !(deep > (s.deep || 1.2)) || (!P0.salt && !s.fresh) : !s.home.includes(b))) continue; if (l.towns.some((o) => Math.hypot(o.x - x, o.z - z) < apart(s))) continue; const v = e.t ? 0.34 * likes(e.t, P0) * (0.35 + this._native(e, x, z)) : this._weight(e, x, z) * (realm === 'land' ? this._native(e, x, z) : 1); if (!(v > 1e-4)) continue; sum += v; L.push(e, v); } if (!L.length) continue;
        let r = h(q * 5 + 3) * sum, e = L[0]; for (let k = 0; k < L.length; k += 2) { r -= L[k + 1]; if (r <= 0) { e = L[k]; break; } } c = { e, x, z, u: h(q * 5 + 4), pr: Math.pow(h(41), 1 / (1 + Math.min(4, e.s.big) * 0.5)) };
      }
    } this.maybe.set(key, c); return c;
  }
  _fill(y, i, j) {
    const l = this.l, w = l.w, { P } = LAYERS[y], t = Math.floor(l.year), c = this._would(y, i, j, t); if (!c) return null; const s = c.e.s, H = w.half - (w.wrap ? 0 : 8); if (Math.abs(c.x) > H || Math.abs(c.z) > H) return null; const far = Math.ceil((roomOf(s) + 135) * 1.2 / P);
    for (let b = -far; b <= far; b++) for (let a = -far; a <= far; a++) { if (!a && !b) continue; const [I, J] = this._home(P, i + a, j + b), o = this._would(y, I, J, t); if (o && o.pr > c.pr && Math.hypot(w.way(o.x, c.x), w.way(o.z, c.z)) < gapOf(s, o.e.s)) return null; }
    /* the herds of the simulation were here first, and so were those from the last season */ if (crowded(w, s, c.x, c.z, l.herds) > 0 || crowded(w, s, c.x, c.z, this.kept.values()) > 0.08) return null;
    const n = clamp(Math.round(s.group * (0.55 + 0.6 * c.u)), 1, s.big > 5 ? 3 : s.big > 3 ? 6 : s.big > 1.5 ? 10 : 11); return { wild: true, most: n, P, id: `${y}_${i}_${j}_${t}`, s: c.e.id, x: c.x, z: c.z, n, tx: c.x, tz: c.z, f: 0.5 + 0.4 * c.u, cx: (i + 0.5) * P, cz: (j + 0.5) * P, ox: c.x, oz: c.z };
  }
  // A patch beyond the seam of a round world is one from the other side.
  _home(P, i, j) { const w = this.l.w; if (!w.wrap) return [i, j]; const m = w.m.side / P, q = (v) => ((v + m / 2) % m + m) % m - m / 2; return [q(i), q(j)]; }
  // Everybody whose patch reaches into the circle. Patches stay as they are until they are left behind.
  around(x, z, r) {
    const o = []; if (!this.l.herds.length) return o; this.year = Math.floor(this.l.year); if (this.bare.size > 900) this.bare.clear(); for (let y = 0; y < LAYERS.length; y++) { const { P } = LAYERS[y], R = r, i0 = Math.floor((x - R) / P), i1 = Math.floor((x + R) / P), j0 = Math.floor((z - R) / P), j1 = Math.floor((z + R) / P); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (Math.hypot((i + 0.5) * P - x, (j + 0.5) * P - z) > R + P * 0.4) continue; const [I, J] = this._home(P, i, j), k = `${y}|${I}|${J}`; let g = this.kept.get(k); if (g === undefined || ((!g || g.n < 1) && this.year !== undefined && this.bare.get(k) !== this.year && Math.hypot((i + 0.5) * P - x, (j + 0.5) * P - z) > 85)) { /* land that is free may have found somebody by the next year */ this.kept.set(k, (g = this._fill(y, I, J))); if (!g) this.bare.set(k, this.year); } if (g && g.n >= 1) { const X = (i + 0.5) * P - g.cx, Z = (j + 0.5) * P - g.cz; if (X || Z) { g.x += X; g.tx += X; g.cx += X; g.ox += X; g.z += Z; g.tz += Z; g.cz += Z; g.oz += Z; } o.push(g); } } }
    if (this.kept.size > 160) for (const [k, g] of this.kept) { if (g && g.met) continue; /* some of them wait there (rest.js) */ const [y, i, j] = k.split('|'), P = LAYERS[y].P, w = this.l.w; if (Math.hypot(w.way(x, (+i + 0.5) * P), w.way(z, (+j + 0.5) * P)) > r + P * 2) this.kept.delete(k); } return o;
  }
  // They drift about on their own land while they feed, and make way when a herd of the simulation comes through. dt: seconds of their time
  drift(dt, rnd) {
    const l = this.l, w = l.w; for (const g of this.kept.values()) {
      if (!g || (l.resting && l.resting.has(g))) continue; const s = SPECIES[g.s]; if (!s) continue; const ok = (x, z) => l.fits(s, x, z) && !l.towns.some((t) => Math.hypot(t.x - x, t.z - z) < apart(s)); let quick = 1; if ((g.look = (g.look || 0) - dt) < 0) { g.look = 3 + rnd() * 3; const p = crowded(w, s, g.x, g.z, l.herds); if (p > 0.12) { /* away from whoever is too close */ let X = 0, Z = 0; for (const h of l.herds) { const G = gapOf(s, SPECIES[h.s]), dx = w.way(h.x, g.x), dz = w.way(h.z, g.z), d = Math.hypot(dx, dz) || 1; if (d < G) { X += dx / d * (1 - d / G); Z += dz / d * (1 - d / G); } } const d = Math.hypot(X, Z) || 1; for (const q of [0, 0.7, -0.7, 1.4, -1.4]) { const c = Math.cos(q), e = Math.sin(q), x = g.x + (X * c - Z * e) / d * 40, z = g.z + (X * e + Z * c) / d * 40; if (ok(x, z)) { g.tx = x; g.tz = z; g.ox += (x - g.ox) * 0.5; g.oz += (z - g.oz) * 0.5; g.hurry = 12; break; } } } } if (g.hurry > 0) { g.hurry -= dt; quick = 2.2; }
      this._spring(g, s, dt, rnd); const dx = g.tx - g.x, dz = g.tz - g.z, d = Math.hypot(dx, dz); if (d < 2) { if (rnd() > dt * 0.06) continue; const q = rnd() * 6.283, e = Math.sqrt(rnd()) * roomOf(s) * 0.5, x = g.ox + Math.cos(q) * e, z = g.oz + Math.sin(q) * e; if (ok(x, z) && crowded(w, s, x, z, l.herds) < 0.1 && crowded(w, s, x, z, this.kept.values(), g) < 0.1) { g.tx = x; g.tz = z; } continue; } const v = Math.min(d, s.walk * 0.55 * quick * dt), x = g.x + dx / d * v, z = g.z + dz / d * v; if (!l.fits(s, x, z)) { g.tx = g.x; g.tz = g.z; continue; } g.x = x; g.z = z;
    }
  }
  // The young of a band: one for each who died of age, and some more while there is room, most of them after a hard year. They come one after the other, in spring;
  // small beasts have them all year.
  _spring(g, s, dt, rnd) { const y = this.l.year, f = ((y % 1) + 1) % 1; if (g.bred === undefined) g.bred = Math.floor(y); if (g.bred < Math.floor(y) && (f < 0.24 || s.big < 0.8)) { g.bred = Math.floor(y); if (g.n >= 2) g.due = Math.min(6, (g.due || 0) + (g.n < g.most * 1.25 ? 1 + Math.floor(g.n * 0.12) + Math.max(0, Math.round((g.most - g.n) * 0.5)) : 0)); } if (!(g.due > 0) || g.n < 1 || (f > 0.27 && s.big >= 0.8)) return; g.wait = (g.wait === undefined ? 5 + rnd() * 30 : g.wait) - dt; if (g.wait > 0) return; g.wait = 20 + rnd() * 70; g.due--; if (g.n < g.most * 1.45 + 1) g.n++; }
  // One of them is gone. The herds of its kind feel a little of it: the more land a herd stands for, the less.
  lose(g) { g.n = Math.max(0, g.n - 1); const l = this.l; let best = null, m = 1e18; for (const h of l.herds) if (h.s === g.s) { const d = (h.x - g.x) ** 2 + (h.z - g.z) ** 2; if (d < m) { m = d; best = h; } } if (!best) return; best.n -= clamp((1024 / l.side) ** 2 * 0.5, 0.02, 0.5); if (best.n < 0.8) l.gone(best); }
}
