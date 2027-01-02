// Boards one can walk on that are not part of the ground: bridges and piers. Whoever comes from the bank walks over them,
// whoever is below stays below.
import { boards, roadEra } from './marks.js';
import { railLine } from './rails.js';
import { STEAM, MODERN } from './eras.js';
import { PORT } from './district.js';
import { pathLength } from './path.js';
export const long = (b) => b.t === 'dock' && !!b.q && b.l > 3 && b.p >= 1; // a harbour on the sea, 24 metres out
const G = 16, key = (i, j) => (i + 32768) * 65536 + (j + 32768), WIDE = 1.55, BROAD = 2.55, TOP = 0.16, HALF = 1.5; // half widths of a bridge, a modern one and a railway; the bed below the rails
export class Decks {
  constructor(life) { this.life = life; this.clear(); }
  clear() { this.grid = new Map(); this.done = new Set(); this.rails = new Set(); this.docks = ''; this.all = []; this.v = (this.v || 0) + 1; }
  _put(d, x0, z0, x1, z1) { this.all.push([x0 - 2, z0 - 2, x1 + 2, z1 + 2]); this.v++; for (let i = Math.floor((x0 - 2) / G); i <= Math.floor((x1 + 2) / G); i++) for (let j = Math.floor((z0 - 2) / G); j <= Math.floor((z1 + 2) / G); j++) { const k = key(i, j); let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(d); } }
  // A few roads at a time, so that a world with hundreds of them does not stall. all: every one, now.
  sync(all = false) {
    const l = this.life; if (!all && this.done.size === l.roads.length && this.rails.size === l.rails.length && (this.t = (this.t || 0) - 1) > 0) return true; this.t = 40; const docks = `${l.towns.map((t) => (t.b && t.b.some((b) => (b.t === 'dock' || b.t === 'station') && b.p >= 1) ? `${t.id}${t.b.some((b) => b.t === 'station' && b.p >= 1) ? 's' : ''}${t.b.some((b) => b.s === PORT && b.p >= 1) ? 'h' : ''}${t.b.some((b) => long(b)) ? 'l' : ''}` : 0)).filter(Boolean).join()}/${l.rails.length}/${l.realms.some((k) => k.era >= MODERN) ? l.roads.map((r) => (roadEra(l, r) >= MODERN ? 1 : 0)).join('') : ''}`; if (docks !== this.docks || (this.done.size && [...this.done].some((r) => r.fresh || !l.roads.includes(r)))) { for (const r of l.roads) if (r.fresh) r.fresh = false; this.clear(); this.docks = docks; for (const t of l.towns) if (t.b) for (const b of t.b) if (b.t === 'dock' && b.p >= 1) { const s = l.w.sample(b.x - Math.sin(b.r) * 6, b.z + Math.cos(b.r) * 6, 1); const D = { x: b.x, z: b.z, c: Math.cos(b.r), s: Math.sin(b.r), y: Math.max(s.water, 0) + 0.82 }; if (long(b)) { this._put({ ...D, u: 1.9, v1: 24.05 }, b.x - 25, b.z - 25, b.x + 25, b.z + 25); this._put({ ...D, u: 5, v0: 21.5, v1: 24.05 }, b.x - 25, b.z - 25, b.x + 25, b.z + 25); } else this._put(D, b.x - 12, b.z - 12, b.x + 12, b.z + 12); } else if (b.t === 'station' && b.p >= 1) this._put({ x: b.x, z: b.z, c: Math.cos(b.r), s: Math.sin(b.r), y: l.w.sample(b.x, b.z, 1).h + 0.76, u: 21, v0: -4.75, v1: -2.6 }, b.x - 22, b.z - 22, b.x + 22, b.z + 22); }
    let n = all ? 1e9 : 3; for (const r of l.roads) { if (this.done.has(r)) continue; if (n-- <= 0) return false; this.done.add(r); for (const b of l.spansOf(r)) this._put({ ...b, wide: roadEra(l, r) >= MODERN ? BROAD : WIDE }, Math.min(b.a[0], b.b[0]), Math.min(b.a[1], b.b[1]), Math.max(b.a[0], b.b[0]), Math.max(b.a[1], b.b[1])); }
    // Railway lines: viaducts, and banks one can climb.
    n = all ? 1e9 : 1; for (const r of l.rails) { if (this.rails.has(r)) continue; if (n-- <= 0) return false; this.rails.add(r); const L = l.realms.some((k) => k.era >= STEAM) ? railLine(l, r) : null, p = L ? L.p : []; for (let i = 0; i < p.length - 1; i += 2) { const a = p[i], b = p[Math.min(p.length - 1, i + 2)]; if (Math.max(a[1] - a[3], b[1] - b[3]) < 0.4) continue; const len = Math.hypot(b[0] - a[0], b[2] - a[2]); if (len > 0.5) this._put({ a: [a[0], a[2]], b: [b[0], b[2]], len, ya: a[1] - TOP, yb: b[1] - TOP, up: Math.min(a[1] - a[3], b[1] - b[3]) - TOP }, Math.min(a[0], b[0]) - 1, Math.min(a[2], b[2]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[2], b[2]) + 1); } } return true;
  }
  // Extents of those that touch a region.
  near(x0, z0, x1, z1) { return this.all.filter((d) => d[0] < x1 && d[2] > x0 && d[1] < z1 && d[3] > z0); }
  // Could there be boards within r metres of a point?
  about(x, z, r) { if (!this.grid.size) return false; const w = this.life.w; if (w.wrap) { x = w.at(x); z = w.at(z); } for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) if (this.grid.has(key(i, j))) return true; return false; }
  // Height of the boards over a point, or null.
  at(x, z) {
    const w = this.life.w; if (w.wrap) { x = w.at(x); z = w.at(z); } const l = this.grid.get(key(Math.floor(x / G), Math.floor(z / G))); if (!l) return null; let y = null; for (const d of l) { if (d.len === undefined) { const X = x - d.x, Z = z - d.z, u = X * d.c + Z * d.s, v = -X * d.s + Z * d.c; if (Math.abs(u) < (d.u || 1.3) && v > (d.v0 || -2) && v < (d.v1 || 12.1) && !(y > d.y)) y = d.y; continue; } const ex = d.b[0] - d.a[0], ez = d.b[1] - d.a[1], f = ((x - d.a[0]) * ex + (z - d.a[1]) * ez) / (d.len * d.len), v = Math.abs((x - d.a[0]) * ez - (z - d.a[1]) * ex) / d.len; let h; if (d.ya !== undefined) { if (f < -0.05 || f > 1.05) continue; const bank = d.up < 1.5, over = Math.max(0, v - HALF); if (over > (bank ? Math.max(0.2, d.up) : 0.3)) continue; h = d.ya + (d.yb - d.ya) * f - (bank ? over : 0); } else { if (f < 0 || f > 1 || v > (d.wide || WIDE)) continue; h = boards(d, f); } if (!(y > h)) y = h; } return y;
  }
}
// From the middle of one town to the middle of another along the roads, or null: [x, z, x, z, ...].
export function byRoad(life, a, b) {
  if (a === b) return null; const best = new Map([[a.id, 0]]), from = new Map(), open = new Set([a.id]); while (open.size) { let id = null, m = 1e18; for (const k of open) if (best.get(k) < m) { m = best.get(k); id = k; } open.delete(id); if (id === b.id) break; for (const r of life.roads) { const o = r.a === id ? r.b : r.b === id ? r.a : 0; if (!o) continue; const q = life.town(o); if (!q || (q !== b && life.atWar(q.k, a.k))) continue; const v = m + pathLength(r.p); if (!(best.get(o) <= v)) { best.set(o, v); from.set(o, r); open.add(o); } } }
  if (!from.has(b.id)) return null; const hops = []; for (let id = b.id; id !== a.id;) { const r = from.get(id), o = r.a === id ? r.b : r.a; hops.push([r, o === r.a]); id = o; } hops.reverse(); const p = []; for (const [r, fwd] of hops) { const l = life.lineOf(r); for (const q of fwd ? l : l.slice().reverse()) { const x = Math.round(q[0] * 10) / 10, z = Math.round(q[1] * 10) / 10, n = p.length; if (!n || Math.hypot(p[n - 2] - x, p[n - 1] - z) > 0.3) p.push(x, z); } } return p.length >= 4 ? p : null;
}
