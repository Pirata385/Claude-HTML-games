// The ground as bodies feel it. A lattice of heights, the same one the land near the camera is drawn with, so that a foot
// stands on what the eye sees. A height is worked out when somebody first comes by and kept for whoever follows: a herd
// costs hardly more than one beast, and one that rests costs nothing. drape() in src/creatures/lay.js asks here.
import { SPECIES } from '../creatures/species.js';
import { leafLevel, RES } from '../terrain/tile.js';
import { clamp, smooth } from '../core/noise.js';
import { boardsAt } from './lofts.js';
const SIZE = 1 << 15, FREE = -1e18, DRY = -1e9, DIVE = 0.32, DIG = 14; // DIVE: share of its height that lies in the water when a beast swims. DIG: how many places in the rock are looked at for one picture
export class Relief {
  // env: ground(x, z) -> { h, water } and density(x, y, z), as for the crowd. decks(): the bridges, or null
  constructor(env, decks = () => null) {
    this.env = env; this.decks = decks; this.key = new Float64Array(SIZE); this.top = new Float32Array(SIZE); this.wet = new Float32Array(SIZE); this.made = 0; this.caves = new Map(); this.spare = DIG; this.w = null; this.scale(1, 0); const it = this;
    // What drape() reads: the ground around one body, in its own metres. One is enough, bodies are posed one by one. Nobody
    // bends down into a shaft or up a wall: beyond a certain steepness the ground counts as open air, or as rock in the way.
    this.view = { at(x, z) { const X = this.x + (x * this.c - z * this.s) * this.k, Z = this.z + (x * this.s + z * this.c) * this.k, d = Math.sqrt(x * x + z * z); return clamp(((this.below ? it.cellar(X, this.top, Z) : this.boards ? it.floor(X, Z, this.top, this.dive) : it.height(X, Z, this.dive)) - this.y) / this.k, -0.8 - d * 1.1, 0.8 + d * 1.7) * this.on; } };
  }
  // step: metres between two heights, from: where the lattice begins.
  scale(step, from) { this.step = step; this.from = from; this.forget(); }
  setWorld(w) { this.w = w; if (w) this.scale(w.m.side / 2 ** leafLevel(w.m.side) / RES, -w.m.side / 2); }
  // The land has changed, inside a rectangle or everywhere.
  forget(b) {
    this.caves.clear(); if (!b || b.x0 === undefined || (this.w && this.w.wrap) || (b.x1 - b.x0) * (b.z1 - b.z0) > SIZE * this.step * this.step) { this.key.fill(FREE); return; }
    const f = (v) => Math.floor((v - this.from) / this.step); for (let i = f(b.x0) - 1; i <= f(b.x1) + 2; i++) for (let j = f(b.z0) - 1; j <= f(b.z1) + 2; j++) { const k = this._slot(i, j); if (this.key[k] === this._name(i, j)) this.key[k] = FREE; }
  }
  _name(i, j) { return i * 4194304 + j; } _slot(i, j) { return (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 7 & (SIZE - 1); }
  _node(i, j) { const k = this._slot(i, j), n = this._name(i, j); if (this.key[k] !== n) { const g = this.env.ground(this.from + i * this.step, this.from + j * this.step); this.key[k] = n; this.top[k] = g.h; this.wet[k] = g.water > g.h ? g.water : DRY; this.made++; } return k; }
  // Height of the land over a point, on the two triangles of its cell. dive: how deep it lies in water where it can swim, else undefined.
  height(x, z, dive) {
    const u = (x - this.from) / this.step, v = (z - this.from) / this.step, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, low = f + g <= 1, T = this.top, W = this.wet, m = low ? this._node(i, j) : this._node(i + 1, j + 1), hm = dive === undefined ? T[m] : Math.max(T[m], W[m] - dive), b = this._node(i + 1, j), hb = dive === undefined ? T[b] : Math.max(T[b], W[b] - dive), c = this._node(i, j + 1), hc = dive === undefined ? T[c] : Math.max(T[c], W[c] - dive); return low ? hm + (hb - hm) * f + (hc - hm) * g : hm + (hc - hm) * (1 - f) + (hb - hm) * (1 - g);
  }
  _cell(x, z, at) { const u = (x - this.from) / this.step, v = (z - this.from) / this.step, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, b = at(i + 1, j), c = at(i, j + 1); if (f + g <= 1) { const a = at(i, j); return a + (b - a) * f + (c - a) * g; } const d = at(i + 1, j + 1); return d + (c - d) * (1 - f) + (b - d) * (1 - g); }
  // The same with the boards of a bridge or pier, for whoever does not walk below them. y: about where the feet are.
  floor(x, z, y, dive) { const h = this.height(x, z, dive), D = this.decks(), d = D ? D.at(x, z) : null, up = D && D.life && y > h + 2 ? boardsAt(D.life, x, z, y + 1.3) : null; return up !== null && up > h ? up : d !== null && d > h - 0.3 && !(y < d - 1.3) ? d : h; }
  // The floor of a cave near height y. Where there is rock instead of air, or nobody has had time to look yet, it goes on level.
  cellar(x, y, z) {
    const D = this.env.density, S = 1.1, band = Math.round(y / 2); return this._cell(x, z, (i, j) => { const n = this._name(i, j) * 1024 + band; let h = this.caves.get(n); if (h === undefined) { if (this.spare <= 0) return y; this.spare--; const X = this.from + i * this.step, Z = this.from + j * this.step; h = null; if (this.caves.size > 6000) this.caves.clear(); let a = y + S; if (D(X, a, Z) <= 0) for (let b = a - 0.4; b > y - 2.6; a = b, b -= 0.4) if (D(X, b, Z) > 0) { let lo = b, hi = a; for (let q = 0; q < 4; q++) { const m = (lo + hi) / 2; if (D(X, m, Z) > 0) lo = m; else hi = m; } h = hi; break; } this.caves.set(n, h); } return h === null ? y : h; });
  }
  // Once for every picture.
  tick() { this.spare = DIG; }
  // The ground under a beast of the crowd, ready for drape(), or null for one that has none: it flies, swims, or walks
  // between furniture. k: how large it is drawn.
  under(a, k = a.size || 1) {
    const s = SPECIES[a.spec], V = this.view, D = this.decks(); if ((s.realm === 'air' && !(a.wing === 'sit' && !a.swim && !(a.air > 0.3) && !s.low)) || (s.realm === 'sea' && !s.floor && !(s.dragon && a.wet === 0)) || !(k > 0.02) || (this.w && this.w.indoor)) return null;
    const dive = a.afloat !== undefined ? a.afloat : s.swims ? s.big * DIVE : undefined, tall = Math.max(0.3, s.big * k), free = !!(a.held || a.up || a.v); let h = this.floor(a.x, a.z, a.y + 0.5, dive), on = 1; V.below = !!a.cave || (free && h - a.y > 2.2 + tall * 0.5); if (V.below) { if (!this.env.density) return null; h = this.cellar(a.x, a.y, a.z); }
    // On its own feet a beast is where the ground is, even if a.y lags behind a little. Whoever leaps, is lifted
    // or thrown, takes the slope along for a moment and then hangs level.
    if (free) { on = 1 - smooth(0.25, 1, (a.y - h) / tall); if (on <= 0) return null; }
    const yaw = a.yaw + (a.spin || 0); V.x = a.x; V.z = a.z; V.y = free ? Math.min(h, a.y) : a.y; V.top = V.below ? a.y : a.y + 0.5; V.dive = dive; V.boards = !!D && D.about(a.x, a.z, (s.long || s.big * 1.5) * k); V.c = Math.cos(yaw); V.s = Math.sin(yaw); V.k = k; V.on = on; return V;
  }
}
