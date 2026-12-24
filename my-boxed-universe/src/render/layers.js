// Which face lies in front of which. A window frame stands 15 mm before its wall, a picture is four coats of paint: close
// by the depth buffer sees that, from the other end of an avenue it does not, and the two flicker. So every corner carries
// the number of its layer, and the vertex shaders pull it a few steps of the depth buffer towards the eye (lift in
// shaders.js). It is worked out from the shapes themselves, once, when a shape is made.
export const MOST_LAYERS = 6, COATS = 20, LAYER_STEP = 6e-7; // steps of the depth buffer are 1.2e-7
const EPS = 1e-6;
// Do two triangles of one plane overlap by more than an edge? flat: the two axes that are kept.
function meet(p, a, b, u, v) {
  for (let s = 0; s < 2; s++) { const A = s ? b : a, B = s ? a : b; for (let k = 0; k < 3; k++) { const i = A + k * 3, j = A + (k + 1) % 3 * 3, l = A + (k + 2) % 3 * 3, nx = p[j + v] - p[i + v], ny = p[i + u] - p[j + u], o = nx * p[i + u] + ny * p[i + v], own = nx * p[l + u] + ny * p[l + v] - o, len = Math.hypot(nx, ny) * 1e-3; if (Math.abs(own) < EPS * 1e-3) return false; let all = true; for (let q = 0; q < 3 && all; q++) { const w = nx * p[B + q * 3 + u] + ny * p[B + q * 3 + v] - o; if (own > 0 ? w > len : w < -len) all = false; } if (all) return false; } } return true;
}
// Directions are sorted into drawers; whatever lies on the edge of one goes into both.
function near(v, o) { const a = v * 12, b = Math.round(a); o.length = 0; o.push(b); if (Math.abs(a - b) > 0.47) o.push(a > b ? b + 1 : b - 1); }
// q: Geo or Skin. gap: how close in front of one another faces have to lie, metres. most: people can wear far more on top
// of one another than a house, but nobody looks at a button from the end of an avenue (COATS).
export function layered(q, gap = 0.045, most = MOST_LAYERS) {
  if (q.done === q.p.length) return q; q.done = q.p.length; const p = q.p, n = p.length / 9, bins = new Map(), lay = new Uint8Array(n), D = new Float64Array(n), out = q.b || q.n, NX = new Float64Array(n), NY = new Float64Array(n), NZ = new Float64Array(n), X = [], Y = [], Z = [];
  for (let i = 0; i < n; i++) { const o = i * 9, ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2], vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-9) continue; x /= l; y /= l; z /= l; D[i] = x * p[o] + y * p[o + 1] + z * p[o + 2]; NX[i] = x; NY[i] = y; NZ[i] = z; near(x, X); near(y, Y); near(z, Z); for (const e of X) for (const f of Y) for (const h of Z) { const k = (e + 16) * 4096 + (f + 16) * 64 + h + 16, b = bins.get(k); if (b) b.push(i); else bins.set(k, [i]); } }
  let any = false; const c = q.c;
  for (const l of bins.values()) {
    if (l.length < 2) continue; l.sort((a, b) => (Math.abs(D[a] - D[b]) < 4e-4 ? a - b : D[a] - D[b])); const o = l[0] * 9, N = [0, 0, 0]; { const ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2], vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2]; N[0] = Math.abs(uy * vz - uz * vy); N[1] = Math.abs(uz * vx - ux * vz); N[2] = Math.abs(ux * vy - uy * vx); } const [u, v] = N[0] >= N[1] && N[0] >= N[2] ? [1, 2] : N[1] >= N[2] ? [0, 2] : [0, 1];
    for (let j = 1; j < l.length; j++) for (let i = j - 1; i >= 0 && D[l[j]] - D[l[i]] < gap; i--) { const a = l[i], b = l[j], ca = a * 12, cb = b * 12; if (lay[a] < lay[b] || (Math.abs(c[ca] - c[cb]) + Math.abs(c[ca + 1] - c[cb + 1]) + Math.abs(c[ca + 2] - c[cb + 2]) < 2 && c[ca + 3] === c[cb + 3])) continue; if (NX[a] * NX[b] + NY[a] * NY[b] + NZ[a] * NZ[b] < 0.9995 || !meet(p, a * 9, b * 9, u, v)) continue; lay[b] = Math.min(most, lay[a] + 1); any = true; }
  }
  if (any) for (let i = 0; i < n; i++) if (lay[i]) for (let k = 0; k < 3; k++) out[i * 12 + k * 4 + 3] = lay[i]; return q;
}
// Things that stand on a floor or hang on a wall: all of them one layer above it.
export function raised(q) { for (let i = 3; i < q.n.length; i += 4) q.n[i] = Math.min(MOST_LAYERS + 1, q.n[i] + 1); return q; }
