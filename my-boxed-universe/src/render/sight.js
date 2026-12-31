// What hills and houses hide. Around the eye lie circles, each cut into narrow slices of the compass. For every slice of a circle it
// is written down how high one has to look to see over whatever stands nearer than that. A thing behind it whose top lies lower
// is not drawn. All of it errs on the safe side: what hides is taken as smaller than it is, and what is hidden as larger, so
// that nothing one could see is ever left out. Pure numbers: no drawing.
const N = 256, STEP = Math.PI * 2 / N, RINGS = [4]; while (RINGS[RINGS.length - 1] < 5000) RINGS.push(RINGS[RINGS.length - 1] * 1.25); const K = RINGS.length, NONE = -1e9, SLACK = 0.004;
const ringIn = (d) => { let k = Math.floor(Math.log(d / 4) / Math.log(1.25) + 1e-9); while (k + 1 < K && RINGS[k + 1] <= d) k++; while (k >= 0 && RINGS[k] > d) k--; return Math.min(k, K - 1); }; // the last circle that lies before d, or -1
const turn = (a) => (a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a);
export class Sight {
  // give: metres the eye may move before it has to be worked out anew
  constructor(give = 1) { this.h = new Float32Array(N * K); this.give = give; this.on = false; this.x = this.y = this.z = 0; }
  // Does it still hold for an eye at this place?
  holds(x, y, z, part = 1) { return this.on && Math.abs(x - this.x) + Math.abs(z - this.z) < this.give * part && Math.abs(y - this.y) < this.give * 0.7 * part; }
  begin(x, y, z) { this.h.fill(NONE); this.x = x; this.y = y; this.z = z; this.top = y + this.give * 0.7; }
  // Something solid on a convex floor. P: its corners [x, z, x, z, ...], low: it is at least that high everywhere.
  wall(P, low) {
    let cx = 0, cz = 0; const n = P.length; for (let i = 0; i < n; i += 2) { cx += P[i]; cz += P[i + 1]; } cx = cx / (n / 2) - this.x; cz = cz / (n / 2) - this.z; const D = Math.hypot(cx, cz); let R = 0, far = 0, lo = 0, hi = 0; if (D < 0.1) return; const mid = Math.atan2(cz, cx);
    for (let i = 0; i < n; i += 2) { const X = P[i] - this.x, Z = P[i + 1] - this.z, r = Math.hypot(X - cx, Z - cz); if (r > R) R = r; const d = Math.hypot(X, Z); if (d > far) far = d; const a = turn(Math.atan2(Z, X) - mid); if (a < lo) lo = a; if (a > hi) hi = a; } const near = D - R; if (near < 0.4 + this.give || hi - lo > 2.6) return; /* one stands in it, or right before it */
    far += this.give; const k = ringIn(far) + 1; if (k >= K) return; const tan = low > this.top ? (low - this.top) / far : (low - this.top) / (near - this.give), less = Math.asin(Math.min(0.9, this.give / near)), i0 = Math.ceil((mid + lo + less) / STEP), i1 = Math.floor((mid + hi - less) / STEP); for (let i = i0; i < i1; i++) { const q = k * N + (((i % N) + N) % N); if (this.h[q] < tan) this.h[q] = tan; }
  }
  end() { this.on = true; const h = this.h; for (let q = N; q < N * K; q++) if (h[q] < h[q - N]) h[q] = h[q - N]; }
  _all(k, a0, a1, tan) { const h = this.h, i1 = Math.floor(a1 / STEP); for (let i = Math.floor(a0 / STEP); i <= i1; i++) if (h[k * N + (((i % N) + N) % N)] <= tan + SLACK) return false; return true; }
  // Is all of it hidden that lies within r of a place and below top?
  hides(x, z, r, top) { if (!this.on) return false; const X = x - this.x, Z = z - this.z, d = Math.hypot(X, Z), near = d - r - this.give; if (near < 4) return false; const k = ringIn(near), a = Math.atan2(Z, X), w = Math.asin(Math.min(1, (r + this.give) / d)), low = this.y - this.give * 0.7; return this._all(k, a - w, a + w, top > low ? (top - low) / near : (top - low) / (d + r + this.give)); }
  // The same for an upright box.
  hidesBox(x0, z0, x1, z1, top) {
    if (!this.on) return false; const g = this.give, X0 = x0 - g - this.x, X1 = x1 + g - this.x, Z0 = z0 - g - this.z, Z1 = z1 + g - this.z, nx = Math.max(X0, 0, -X1), nz = Math.max(Z0, 0, -Z1), near = Math.hypot(nx, nz); if (near < 4) return false; const mid = Math.atan2(Z0 + Z1, X0 + X1); let lo = 0, hi = 0, far = 0;
    for (const X of [X0, X1]) for (const Z of [Z0, Z1]) { const a = turn(Math.atan2(Z, X) - mid), d = Math.hypot(X, Z); if (a < lo) lo = a; if (a > hi) hi = a; if (d > far) far = d; } const low = this.y - g * 0.7; return this._all(ringIn(near), mid + lo, mid + hi, top > low ? (top - low) / near : (top - low) / far);
  }
}
// Both together: hills are looked at now and then, so they leave the eye some room to move; houses are few and near, and what one
// sees beside a wall changes with every step, so they are looked at again after a hand's breadth.
export class View {
  constructor() { this.far = new Sight(1.5); this.next = new Sight(1.5); this.near = new Sight(0.35); }
  get on() { return this.far.on || this.near.on; }
  get give() { return this.near.on ? 0.35 : 1.5; }
  off() { this.far.on = this.near.on = false; }
  hides(x, z, r, top) { return this.near.hides(x, z, r, top) || this.far.hides(x, z, r, top); }
  hidesBox(x0, z0, x1, z1, top) { return this.far.hidesBox(x0, z0, x1, z1, top) || this.near.hidesBox(x0, z0, x1, z1, top); }
}
