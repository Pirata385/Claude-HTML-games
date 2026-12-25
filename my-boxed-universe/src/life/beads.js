// Where a body is, for hands, blades, arrows, bullets and eyes. Most are one short column. A dragon is a string of them,
// tail, hips, chest, neck and head, each with its own height, so that whoever aims at the head does not miss the beast.
// On a slope every bead lies on the ground below it, as the body does (creatures/lay.js); neck and head hold themselves up.
import { SPECIES } from '../creatures/species.js';
const LINE = [[-0.62, 0.05, 0.42, 0.16], [-0.24, 0, 0.62, 0.3], [0.22, 0, 0.72, 0.32], [0.62, 0.3, 0.85, 0.2], [0.98, 0.62, 1.04, 0.17]]; // along the body (tail < 0 < head), foot, top, half the width; shares of the height
export function beads(a) {
  const s = a.type === 'b' ? SPECIES[a.spec] : null, k = a.size || 1; if (!s) return [{ x: a.x, z: a.z, y0: a.y, y1: a.y + (a.kid ? 1.2 : 1.78), r: 0.36 }]; if (!s.front) return [{ x: a.x, z: a.z, y0: a.y, y1: a.y + s.big * k, r: s.big * 0.36 }];
  const fx = -Math.sin(a.yaw), fz = Math.cos(a.yaw), back = Math.max(1, s.long - s.front), H = s.big * k, up = a.air > 0.5 ? -0.14 * H : 0, land = a.land && !(a.air > 0.5) ? a.land.under(a) : null, hill = land ? [-0.62 * back, -0.24 * back, 0.22 * s.front, 0.62 * s.front, 0.98 * s.front].map((z) => land.at(0, z) * k) : null; if (hill) for (const i of [3, 4]) hill[i] = Math.max(hill[i] - LINE[i][1] * H * 0.8, hill[2] + (hill[2] - hill[1]) * (i - 2) * 0.35); const L = LINE.map(([t, y0, y1, r], i) => { const d = (t < 0 ? t * back : t * s.front) * k, top = i === 4 ? Math.max(y1, (s.head + 0.35) / s.big) : y1, low = i === 4 ? Math.min(y0, (s.head - 0.75) / s.big) : y0; return { x: a.x + fx * d, z: a.z + fz * d, y0: a.y + low * H + up + (hill ? hill[i] : 0), y1: a.y + top * H + up + (hill ? hill[i] : 0), r: Math.max(0.34, r * H) }; });
  // A slender body needs more of them, so that nothing passes between two.
  const o = [L[0]]; for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / (p.r + q.r)); for (let e = 1; e <= n; e++) { const g = {}; for (const k of ['x', 'z', 'y0', 'y1', 'r']) g[k] = p[k] + (q[k] - p[k]) * e / n; o.push(g); } } return o;
}
// How far a point on the ground is from the skin of somebody, and which bead that is. y: height of whoever asks, or undefined.
export function gapTo(a, x, z, y) { let m = 1e9, bead = null; for (const b of beads(a)) { if (y !== undefined && (b.y0 > y + 2.7 || b.y1 < y - 0.6)) continue; const d = Math.hypot(b.x - x, b.z - z) - b.r; if (d < m) { m = d; bead = b; } } return { d: m, bead }; }
