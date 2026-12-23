// Ways through a house: squares of a quarter metre on every floor, joined by its stairs. Coordinates of the plan.
import { ground } from './plan.js';
const C = 0.25;
export class Paths {
  constructor(plan) { this.P = plan; this.changed(); }
  changed() { this.g = new Map(this.P.floors.map((y) => [y, ground(this.P, y)])); }
  floorOf(y) { let b = this.P.floors[0]; for (const f of this.P.floors) if (y > f - 0.7) b = f; return b; }
  // Everything that can be reached on one floor from a point; prev leads back to it.
  _flood(y, x, z) {
    const g = this.g.get(y), n = g.cell.length, prev = new Int32Array(n).fill(-2); let s = g.at(x, z); if (!(s >= 0 && s < n) || g.cell[s]) s = this._near(g, x, z, null); if (s < 0) return null; prev[s] = -1; const q = [s]; for (let k = 0; k < q.length; k++) { const i = q[k]; for (const j of [i - 1, i + 1, i - g.w, i + g.w]) if (j >= 0 && j < n && prev[j] === -2 && !g.cell[j]) { prev[j] = i; q.push(j); } } return { g, prev };
  }
  _mid(g, i) { return [g.x0 + (i % g.w + 0.5) * C, g.z0 + (Math.floor(i / g.w) + 0.5) * C]; }
  _near(g, x, z, prev, r = 2.4) { let b = -1, m = r * r; const i0 = Math.floor((x - g.x0) / C), j0 = Math.floor((z - g.z0) / C), R = Math.ceil(r / C); for (let j = Math.max(0, j0 - R); j <= Math.min(g.d - 1, j0 + R); j++) for (let i = Math.max(0, i0 - R); i <= Math.min(g.w - 1, i0 + R); i++) { const k = j * g.w + i; if (g.cell[k] || (prev && prev[k] === -2)) continue; const [X, Z] = this._mid(g, k), d = (X - x) ** 2 + (Z - z) ** 2; if (d < m) { m = d; b = k; } } return b; }
  _clear(g, a, b) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.1); for (let i = 1; i < n; i++) if (g.cell[g.at(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)]) return false; return true; }
  // On one floor: [[x, y, z], ...] to the place closest to the goal that feet can reach, or null.
  _flat(y, x, z, X, Z, r) { const f = this._flood(y, x, z); if (!f) return null; const { g, prev } = f, e = this._near(g, X, Z, prev, r); if (e < 0) return null; const l = []; for (let i = e; i !== -1; i = prev[i]) l.push(this._mid(g, i)); l.reverse(); const o = []; let i = 0; while (i < l.length - 1) { let j = l.length - 1; while (j > i + 1 && !this._clear(g, l[i], l[j])) j--; o.push([l[j][0], y, l[j][1]]); i = j; } return o; }
  // Which stairs lead from one floor to another: [[stairs, going up], ...]
  _climb(a, b) { const seen = new Map([[a, []]]), q = [a]; while (q.length) { const y = q.shift(); if (y === b) return seen.get(y); for (const s of this.P.stairs) for (const [f, t, up] of [[s.y0, s.y1, true], [s.y1, s.y0, false]]) if (f === y && !seen.has(t)) { seen.set(t, [...seen.get(y), [s, up]]); q.push(t); } } return null; }
  path(a, b, r = 2.4) {
    let y = this.floorOf(a[1]), [x, , z] = a; const y1 = this.floorOf(b[1]), via = this._climb(y, y1), o = []; if (!via) return null; for (const [s, up] of via) { const m = (s.x0 + s.x1) / 2, foot = [m, s.y0, s.z - s.dir * 0.45], head = [m, s.y1, s.z1 + s.dir * 0.45], [A, B] = up ? [foot, head] : [head, foot], p = this._flat(y, x, z, A[0], A[2], 1.2); if (!p) return null; o.push(...p, A, [m, up ? s.y0 : s.y1, up ? s.z : s.z1], [m, up ? s.y1 : s.y0, up ? s.z1 : s.z], B); [x, y, z] = B; }
    const p = this._flat(y, x, z, b[0], b[2], r); return p ? o.concat(p) : null;
  }
}
