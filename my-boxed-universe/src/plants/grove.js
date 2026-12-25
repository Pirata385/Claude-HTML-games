// The few trees that have a story: a branch was broken, or somebody felled them. Stones that were broken up count as felled, for good. All others follow from the seed. A tree is
// given as a prop: { x, z, type, scale, rot, q }. Nothing here draws.
import { ageOf, lifeOf, luckOf, stageAt, variantOf } from './age.js';
import { skeleton, stepOf, unitOf } from './mesh.js';
const MOST = 1500, CUTS = 9;
export const keyAt = (x, z) => (Math.round(x * 8) + 262144) * 524288 + Math.round(z * 8) + 262144;
export class Grove {
  constructor(flora, world = null) { this.w = world; this.flora = flora; this.trees = new Map(); this.v = 0; }
  get size() { return this.trees.size; }
  // On a round world the same tree may be met from either side of the seam.
  _key(x, z) { return this.w && this.w.wrap ? keyAt(this.w.at(x), this.w.at(z)) : keyAt(x, z); }
  at(x, z) { return this.trees.get(this._key(x, z)); }
  _note(p, year) { const k = this._key(p.x, p.z); let t = this.trees.get(k); const d = this.flora[p.type], life = lifeOf(d, year, p.q, luckOf(p.scale)); if (!t) { t = { key: k, type: p.type, q: p.q, u: luckOf(p.scale), life, cuts: [], year }; this.trees.set(k, t); if (this.trees.size > MOST) this.trees.delete(this.trees.keys().next().value); } t.year = year; this.v++; return t; }
  // Stage of the tree that stands there now; -1 for a gap.
  stage(p, year) { const d = this.flora[p.type], t = this.at(p.x, p.z); if (t && t.fell !== undefined) { const a = (year - t.fell) / d.life; return a < 0.012 ? -1 : stageAt(Math.min(0.99, a))[0]; } return ageOf(d, year, p.q, luckOf(p.scale))[0]; }
  tree(p, year) { const d = this.flora[p.type], s = this.stage(p, year); if (d.kind !== 'tree' || s < 0) return null; const t = this.at(p.x, p.z); return { d, s, t: skeleton(d, variantOf(d, p.rot, luckOf(p.scale)), t && t.cuts.length ? t.cuts : null, stepOf(s)) }; }
  _cut(p, year, i, q) { const { d, s, t } = q, n = this._note(p, year); let top = i, size = 0; t._each(i, (k) => { if (t.gone[k]) return; size++; if (t.y[k] > t.y[top]) top = k; }); const u = unitOf(d) * p.scale, c = Math.cos(p.rot), e = Math.sin(p.rot), x = t.x[i] * u, z = t.z[i] * u, dry = !!t.dead[i]; n.cuts.push([i, stepOf(s)]); return { x: p.x + x * c - z * e, y: t.y[i] * u, z: p.z + x * e + z * c, size, dry, long: Math.hypot(t.x[top] - t.x[i], t.y[top] - t.y[i], t.z[top] - t.z[i]) * u + 0.5, d }; }
  // Breaks the living branch nearest to a height (metres over the ground). Null when there is nothing left to take.
  snap(p, year, height = 3, most = 0.4) { const q = this.tree(p, year), o = this.at(p.x, p.z); if (!q || (o && o.cuts.length >= CUTS)) return null; const u = unitOf(q.d) * p.scale, all = q.t.count(0); let best = -1, m = 1e9; for (const i of q.t.limbs()) { const e = Math.abs(q.t.y[i] * u - height); if (e < m && q.t.count(i) < all * most) { m = e; best = i; } } return best < 0 ? null : this._cut(p, year, best, q); }
  // Lets a branch go that has already dried. Null when none has.
  shed(p, year) { const q = this.tree(p, year), o = this.at(p.x, p.z); if (!q || q.s === 4 || q.d.bareAll || (o && o.cuts.length >= CUTS)) return null; const t = q.t; for (let i = 1; i < t.n; i++) if (t.dead[i] && !t.gone[i] && t.side[t.parent[i]] === i && !t.dead[t.parent[i]]) return this._cut(p, year, i, q); return null; }
  fell(p, year) { const n = this._note(p, year); n.fell = Math.round(year * 100) / 100; n.cuts = []; }
  // Forgets trees whose life is over.
  age(year) { for (const [k, t] of this.trees) { const d = this.flora[t.type]; if (t.fell !== undefined ? year - t.fell > d.life * 0.94 : lifeOf(d, year, t.q, t.u) !== t.life) { this.trees.delete(k); this.v++; } } }
  serialize() { return [...this.trees.values()].map((t) => [t.key, t.type, +t.q.toFixed(4), +t.u.toFixed(4), t.life, t.fell === undefined ? -1 : t.fell, t.cuts.flat()]); }
  static parse(flora, l, world) { const g = new Grove(flora, world); if (Array.isArray(l)) for (const t of l.slice(-MOST)) { if (!Array.isArray(t) || t.length !== 7 || !t.slice(0, 6).every(Number.isFinite) || !Array.isArray(t[6]) || !t[6].every(Number.isInteger) || !flora[t[1]]) continue; const cuts = []; for (let i = 0; i + 1 < t[6].length && cuts.length < CUTS; i += 2) cuts.push([t[6][i], t[6][i + 1]]); g.trees.set(t[0], { key: t[0], type: t[1], q: t[2], u: t[3], life: t[4], cuts, year: 0, ...(t[5] >= 0 ? { fell: t[5] } : {}) }); } return g; }
}
