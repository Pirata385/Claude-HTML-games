// The cut through a whole world, as numbers. Everything is told in the space of that world: its middle is the origin and
// its skin is one away. The cut is a ring on the skin; it starts where the beam touches and grows both ways round.
import { clamp, smooth } from '../core/noise.js';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); }, less = (a, b) => a.map((v, i) => v - b[i]);
const PACE = 1.1, APART = 0.46, WHOLE = 6.4;
// Where a ray from o along d meets a ball. slack: how many radians beside it still count. p: that point seen from the middle.
export function rayBall(o, d, c, r, slack = 0) {
  const m = less(c, o), t = dot(m, d); if (t <= 0) return null; const q = less(o.map((v, i) => v + d[i] * t), c), miss = len(q); if (miss <= r) { const s = t - Math.sqrt(r * r - miss * miss); return { t: s, p: less(o.map((v, i) => v + d[i] * s), c).map((v) => v / r) }; }
  return miss <= r + slack * t ? { t, p: unit(q) } : null;
}
export class Seam {
  constructor() { this.start = null; this.last = null; this.first = null; this.n = [1, 0, 0]; this.c = 0; this.grown = 0; this.idle = 0; this.age = 0; this.gap = 0; this.crumble = 0; this.through = false; this.healed = false; this.done = false; }
  // The ring lies in the plane n, c. A cut that would only shave the edge is moved in: there have to be two pieces.
  _lay(n, c, from) { this.n = unit(n); this.c = clamp(c, -0.5, 0.5); const q = unit(less(from, this.n.map((v) => v * dot(this.n, from)))), k = Math.sqrt(1 - this.c * this.c); this.start = this.n.map((v, i) => v * this.c + q[i] * k); }
  // The beam rests on this world for a moment. e: the eye, d: where it looks, up: the way the head is held.
  hit(e, d, up, dt, slack = 0) {
    if (this.through) return true; const h = rayBall(e, d, [0, 0, 0], 1, slack); if (!h) return false; const p = h.p; this.idle = 0; this.healed = false; if (!this.first) this.first = p; const moved = this.last ? len(less(p, this.last)) : 0, drawn = less(p, this.first); this.last = p;
    if (this.grown < 0.5) { let n = len(drawn) > 0.04 ? cross(d, drawn) : cross(d, up); if (len(n) < 1e-4) n = cross(d, [d[2], d[0], d[1]]); n = unit(n); this._lay(n, dot(n, this.first), this.first); }
    this.grown = Math.min(Math.PI, this.grown + dt * PACE + Math.min(0.12, moved * 1.8)); if (this.grown >= Math.PI) this.through = true; return true;
  }
  split(n, c, from) { this._lay(n, c, from); this.grown = Math.PI; this.through = true; }
  // Time goes by without the beam: a cut that is not through closes again, two halves drift apart and fall to pieces.
  rest(dt) {
    if (this.through) { this.age += dt; this.gap = APART * (1 - Math.exp(-this.age * 0.75)); this.crumble = smooth(2.6, WHOLE - 0.3, this.age); this.done = this.age >= WHOLE; return; }
    this.idle += dt; if (this.idle < 0.5) return; this.grown = Math.max(0, this.grown - dt * 0.45); if (!this.grown) { this.healed = true; this.first = this.last = this.start = null; }
  }
}
