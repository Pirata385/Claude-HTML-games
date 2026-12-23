// The edge of the heat beam. Follows the line it draws from one frame to the next, however fast, and says which upright
// things it went across and along which plane. A target: { id, x, z, y0, y1, r }.
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export class Blade {
  constructor() { this.on = new Map(); }
  // Where a ray passes through a target, or null.
  _hit(e, d, t) { const X = t.x - e[0], Z = t.z - e[2], h = d[0] * d[0] + d[2] * d[2]; if (h < 1e-6) return null; const k = (X * d[0] + Z * d[2]) / h; if (k < 0.3 || Math.hypot(X - d[0] * k, Z - d[2] * k) > t.r) return null; const y = e[1] + d[1] * k; if (y < t.y0 - 0.05 || y > t.y1 + 0.05) return null; return [d[0] * k + e[0] - t.x, y - t.y0, d[2] * k + e[2] - t.z]; }
  // The beam moved from direction a to direction b, seen from the eye e. Returns the cuts that are complete.
  sweep(e, a, b, targets) {
    const out = [], n = Math.max(1, Math.min(160, Math.ceil(Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / 0.006))); this.e = e; for (const t of targets) { let s = this.on.get(t.id); for (let i = 1; i <= n; i++) { const k = i / n, d = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], p = this._hit(e, d, t); if (p) { if (!s) this.on.set(t.id, s = { t, a: p, b: p }); s.b = p; s.t = t; } else if (s) { const c = this._done(s); this.on.delete(t.id); s = null; if (c) { out.push(c); break; } } } } return out;
  }
  // The beam goes out: what it had crossed far enough is cut all the same.
  end() { const o = []; for (const s of this.on.values()) { const c = this._done(s); if (c) o.push(c); } this.on.clear(); return o; }
  _done({ t, a, b }) { if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.5 * Math.min(2 * t.r, t.y1 - t.y0)) return null; const e = this.e, P = (q) => [q[0] + t.x - e[0], q[1] + t.y0 - e[1], q[2] + t.z - e[2]], u = P(a), v = P(b); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); if (l < 1e-6) return null; n = n.map((q) => q / l * (n[1] < 0 ? -1 : 1)); return { id: t.id, target: t, plane: [...n, dot(n, e)] }; }
}
