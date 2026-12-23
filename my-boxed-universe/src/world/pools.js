// What water does when the ground around it changes. A river has no business where its bed is gone (World.sample sees to
// that); what is worked out here is the rest: a hole that touches a river or a lake fills up, as far as its lowest brim
// and as far as the water reaches. The level is written into the water layer of the edits, so it is saved like a painted pool.
import { NOWATER } from './world.js';
const LOSS = 0.6, MOST = 12000; // how much ground must be missing, and the cubic metres a river gives
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
// The land as it was made, without anybody's hand in it.
export const native = (w, x, z, c) => { const e = w.edits, was = e.any; e.any = false; const s = w.sample(x, z, c); e.any = was; return s; };
// One look over a box: { L, s, i0, j0, n, m, H, W, pit, src } or null when no fresh water is near.
function* survey(w, b) {
  const size = Math.max(b.x1 - b.x0, b.z1 - b.z0); let L = 0; while (size / 2 ** L > 180) L++; const s = 2 ** L, i0 = Math.floor(b.x0 / s), j0 = Math.floor(b.z0 / s), n = Math.ceil(b.x1 / s) - i0 + 1, m = Math.ceil(b.z1 / s) - j0 + 1, lim = w.wrap ? 1e9 : w.half - 1; let near = false, work = 0;
  const q = Math.max(1, Math.floor(3 / s)); for (let j = 0; j < m && !near; j += q) for (let i = 0; i < n; i += q) { const x = (i0 + i) * s, z = (j0 + j) * s; if (Math.abs(x) > lim || Math.abs(z) > lim) continue; const S = native(w, x, z, s); if (S.water > S.h && S.water !== 0) { near = true; break; } const T = w.sample(x, z, s); if (T.water > T.h && T.water !== 0) { near = true; break; } if (++work % 300 === 0) yield; }
  if (!near) return null; const H = new Float32Array(n * m), W = new Float32Array(n * m), pit = new Uint8Array(n * m), src = new Float32Array(n * m).fill(1e9);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = (i0 + i) * s, z = (j0 + j) * s, k = j * n + i; if (Math.abs(x) > lim || Math.abs(z) > lim) { H[k] = 1e6; W[k] = NOWATER; continue; } const S = native(w, x, z, s), h = S.h, lv = S.water; const T = w.sample(x, z, s); H[k] = T.h; W[k] = T.water; if (T.h < Math.max(h, T.h0) - LOSS) pit[k] = 1; if (lv > h && lv !== 0) src[k] = lv; if (!pit[k] && T.water > T.h && T.water !== 0) src[k] = Math.min(src[k], T.water); if (++work % 300 === 0) yield; }
  return { L, s, i0, j0, n, m, H, W, pit, src };
}
// Fills the holes in a box. Comes in small pieces; the last one is the box that changed, or null.
export function* settle(w, box, quiet = false) {
  const e = w.edits; let b = { x0: box.x0 - 6, z0: box.z0 - 6, x1: box.x1 + 6, z1: box.z1 + 6 }; for (let round = 0; ; round++) {
    const g = yield* survey(w, b); if (!g) return null; const { L, s, i0, j0, n, m, H, W, pit, src } = g, done = new Uint8Array(n * m), out = []; let open = false;
    for (let k0 = 0; k0 < n * m; k0++) {
      if (!pit[k0] || done[k0]) continue; const cells = [k0]; done[k0] = 1; let from = 1e9, rim = 1e9, low = 1e9, border = false; for (let a = 0; a < cells.length; a++) { const k = cells[a], i = k % n, j = (k - i) / n; low = Math.min(low, H[k]); from = Math.min(from, src[k]); if (!i || !j || i === n - 1 || j === m - 1) border = true; D8.forEach(([di, dj], d) => { const X = i + di, Y = j + dj; if (X < 0 || Y < 0 || X >= n || Y >= m) return; const q = Y * n + X; if (pit[q]) { if (d < 4 && !done[q]) { done[q] = 1; cells.push(q); } return; } from = Math.min(from, src[q]); if (!(W[q] > H[q])) rim = Math.min(rim, H[q]); }); if (a % 2000 === 1999) yield; }
      if (from > 1e8) continue; if (border && round < 4) { open = true; break; } let top = Math.min(from, rim - 0.1); const room = (y) => { let v = 0; for (const k of cells) if (H[k] < y) v += y - H[k]; return v * s * s; }; if (room(top) > MOST) { let lo = low, hi = top; for (let a = 0; a < 18; a++) { const y = (lo + hi) / 2; if (room(y) > MOST) hi = y; else lo = y; } top = lo; } if (top - low < 0.4) top = NOWATER; out.push([cells, Math.round(top * 50) / 50]); yield;
    }
    if (open) { const r = 30 * 2 ** round; b = { x0: b.x0 - r, z0: b.z0 - r, x1: b.x1 + r, z1: b.z1 + r }; continue; }
    // ---- writing it down. It belongs to the act that made the hole, so that one step back undoes both.
    let c = null; const keep = e.stroke, l = out.length ? e._layer(3, L, true) : null, finer = e.layers[3].filter((q) => q.L < L); e.stroke = quiet ? null : e.stroke || e.history[e.history.length - 1] || null;
    for (const [cells, top] of out) for (const k of cells) { const i = k % n, j = (k - i) / n, x = w.wrap ? w.at((i0 + i) * s) : (i0 + i) * s, z = w.wrap ? w.at((j0 + j) * s) : (j0 + j) * s, I = Math.round(x / s), J = Math.round(z / s), v = H[k] < top ? top : NOWATER; for (const f of finer) { const q = s / f.cell; for (let v1 = 0; v1 < q; v1++) for (let u = 0; u < q; u++) if (f.get(I * q + u, J * q + v1) > NOWATER) e._set(f, I * q + u, J * q + v1, v); } if (l.get(I, J) === Math.fround(v)) continue; e._set(l, I, J, v); if (!c) c = { x0: x, z0: z, x1: x, z1: z }; else { c.x0 = Math.min(c.x0, x); c.z0 = Math.min(c.z0, z); c.x1 = Math.max(c.x1, x); c.z1 = Math.max(c.z1, z); } }
    if (c) { c.x0 -= 2 * s; c.z0 -= 2 * s; c.x1 += 2 * s; c.z1 += 2 * s; e._grow(c); } e.stroke = keep; if (l && !l.map.size) e._refresh(); return c;
  }
}
export function flood(w, box, quiet) { const it = settle(w, box, quiet); for (;;) { const q = it.next(); if (q.done) return q.value; } }
// Watches what is dug and lets the water follow a moment later, a few milliseconds of work at a time.
export class Pools {
  // done(box): the water in this box is not what it was.
  constructor(done) { this.done = done; this.set(null); }
  set(w) { this.w = w; this.run = null; this.list = []; this.old = []; this.wait = 0; if (!w) return; w.edits.moved.length = 0; this.undone = w.edits.undone; const B = 48, seen = new Map(); for (const o of w.edits.ops) { const k = `${Math.floor(o[0] / B)}|${Math.floor(o[2] / B)}`, q = seen.get(k); if (q) { q.x0 = Math.min(q.x0, o[0] - o[3]); q.z0 = Math.min(q.z0, o[2] - o[3]); q.x1 = Math.max(q.x1, o[0] + o[3]); q.z1 = Math.max(q.z1, o[2] + o[3]); } else seen.set(k, { x0: o[0] - o[3], z0: o[2] - o[3], x1: o[0] + o[3], z1: o[2] + o[3] }); } this.old = [...seen.values()]; }
  tick(dt, now = () => performance.now(), most = 3) {
    const w = this.w; if (!w) return; const e = w.edits; if (e.undone !== this.undone) { this.undone = e.undone; this.run = null; this.list.length = 0; }
    if (e.moved.length) { this.wait = 0.3; for (const b of e.moved.splice(0)) { const r = this.run; if (r && !r.quiet && b.x0 < r.b.x1 && b.x1 > r.b.x0 && b.z0 < r.b.z1 && b.z1 > r.b.z0) { this.list.push(r.b); this.run = null; } this._add(b); } }
    this.wait -= dt; if (!this.run) { if (this.list.length) { if (this.wait > 0 || e.stroke) return; const b = this.list.shift(); this.run = { b, quiet: false, it: settle(w, b) }; } else if (this.old.length) { const b = this.old.pop(); this.run = { b, quiet: true, it: settle(w, b, true) }; } else return; }
    const t = now(); do { const q = this.run.it.next(); if (q.done) { const quiet = this.run.quiet; this.run = null; if (q.value) this.done(q.value, quiet); return; } } while (now() - t < most);
  }
  _add(b) { const near = (a) => a.x0 < b.x1 + 8 && a.x1 > b.x0 - 8 && a.z0 < b.z1 + 8 && a.z1 > b.z0 - 8; for (let i = 0; i < this.list.length; i++) { const a = this.list[i]; if (!near(a)) continue; this.list.splice(i, 1); this._add({ x0: Math.min(a.x0, b.x0), z0: Math.min(a.z0, b.z0), x1: Math.max(a.x1, b.x1), z1: Math.max(a.z1, b.z1) }); return; } this.list.push({ x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1 }); }
}
