// Reads what a hand does on the table: blows in time, strokes to and fro, circles, and a line that is followed. Plain numbers
// in metres and seconds. Every motion that counts gives a mark from 0 (clumsy) to 1 (well done).
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const BEAT = 0.85, HOLD = 1.5; // seconds from one blow to the next, as the ring closes; and until something is hot enough
// The line for the knife and for the needle, from left to right over a board that is w wide and d deep.
export function lineOf(kind, w, d, n) { const o = []; for (let i = 0; i <= n; i++) { const u = i / n; o.push([(u - 0.5) * w, (kind === 'cut' ? Math.sin(u * Math.PI * 1.5 + 0.5) * 0.36 : Math.sin(u * Math.PI) * 0.62 - 0.3) * d * 0.5]); } return o; }
export class Meter {
  // way: as in steps.js, o: { line, reach } of the board
  constructor(way, o = {}) { this.way = way; this.line = o.line || []; this.reach = o.reach || 0.16; this.t0 = null; this.at = 0; this.last = null; this.sum = 0; this.run = []; this.off = 0; this.offN = 0; this.on = false; this.warm = 0; }
  // How far the ring has closed, 0..1. t: seconds
  beat(t) { return this.t0 === null ? 0 : ((t - this.t0) / BEAT) % 1; }
  start(t) { if (this.t0 === null) this.t0 = t; }
  // A blow. Close to the closing of the ring is good, in the middle between two is not.
  strike(t) { if (this.way !== 'strike') return null; this.start(t); const b = this.beat(t), miss = Math.min(b, 1 - b); return clamp(1.15 - miss * 2.6); }
  down(x, z, t) { this.on = true; this.last = [x, z, t]; this.far = x; this.dir = 0; this.from = x; this.began = t; if (this.way === 'trace') return this._trace(x, z); return null; }
  // Letting go. What was held long enough is done: best just when it was ready.
  up() { this.on = false; this.last = null; return this.way === 'hold' && this.warm >= 0.8 ? clamp(this.warm < 1 ? 1 - (1 - this.warm) * 2.5 : 1.12 - (this.warm - 1) * 1.6, 0.3) : null; }
  // Time passes while something is held in the heat, or beside it. warm: 1 is just right. What nobody takes out is done as well, only not so well.
  pass(dt) { if (this.way !== 'hold') return null; if (!this.on) { this.warm = Math.max(0, this.warm - dt * 0.12); return null; } this.warm += dt / HOLD; if (this.warm < 1.5) return null; this.on = false; this.last = null; return 0.3; }
  // Where the hand is now. Returns a mark when one motion is complete, otherwise null.
  move(x, z, t) {
    if (!this.on || !this.last) return null; const [X, Z] = this.last; this.last = [x, z, t]; if (this.way === 'trace') return this._trace(x, z); const dx = x - X;
    if (this.way === 'swing') { /* a stroke ends where the blade turns round */ const D = Math.sign(dx); if (!D) return null; if (!this.dir) this.dir = D; if (D === this.dir) { this.far = x; return null; } if (Math.abs(x - this.far) < 0.012) return null; const l = Math.abs(this.far - this.from); if (l < this.reach * 0.45) { this.dir = D; this.from = this.far; this.far = x; return null; } const s = t - this.began; this.dir = D; this.from = this.far; this.far = x; this.began = t; return clamp(l / (this.reach * 1.5)) * clamp(1.2 - Math.abs(s - 0.45) * 0.9, 0.35); }
    if (this.way === 'turn') { const a = Math.atan2(z, x), b = Math.atan2(Z, X), r = Math.hypot(x, z); if (r < 0.018) return null; let d = a - b; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) > 1.6) return null; this.sum += d; this.run.push(Math.abs(d) / Math.max(0.004, t - (this.lastT || t - 0.016))); this.lastT = t; if (Math.abs(this.sum) < 2 * Math.PI) return null; this.sum = 0; const m = this.run.reduce((p, q) => p + q, 0) / this.run.length, v = Math.sqrt(this.run.reduce((p, q) => p + (q - m) ** 2, 0) / this.run.length) / Math.max(0.1, m); this.run = []; return clamp(1.25 - v * 0.7); }
    return null;
  }
  // Along the line: one mark for each part of it. How far the hand strays is what counts. A part is done when the hand is at its
  // end, or on its way along the next one: corners may be cut, and a fast hand skips.
  _on(i, x, z) { const L = this.line, a = L[i - 1], b = L[i], ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz) || 1; return { u: ((x - a[0]) * ux + (z - a[1]) * uz) / (l * l), off: Math.abs((x - a[0]) * uz - (z - a[1]) * ux) / l, end: Math.hypot(x - b[0], z - b[1]), l }; }
  _trace(x, z) {
    const L = this.line; if (this.at >= L.length) return null; if (this.at === 0) { if (Math.hypot(x - L[0][0], z - L[0][1]) > 0.05) return null; this.at = 1; return null; } let q = this._on(this.at, x, z), n = 0; const near = q.off < 0.1 && q.u > -0.5; if (near) { this.off += q.off; this.offN++; } const done = (e) => e.off < 0.1 && ((e.u >= 0.94 && e.end < 0.25) || e.end < 0.02);
    if (!done(q)) { const e = this.at + 1 < L.length ? this._on(this.at + 1, x, z) : null; if (!(e && e.off < 0.022 && e.u > 0.25 && e.u < 1.3)) return null; } do { this.at++; n++; } while (this.at < L.length && (q = this._on(this.at, x, z), done(q) && q.off < 0.05)); this.skipped = (this.skipped || 0) + n - 1; const m = this.offN ? clamp(1.15 - this.off / this.offN / 0.032) : 0.5; this.off = 0; this.offN = 0; return m;
  }
  // One motion by a key: neither good nor bad, except for blows, which can be in time.
  key(t) { if (this.way === 'strike') return this.strike(t); if (this.way === 'trace') { if (this.at >= this.line.length) return null; this.at = Math.max(1, this.at) + 1; } return 0.5; }
}
