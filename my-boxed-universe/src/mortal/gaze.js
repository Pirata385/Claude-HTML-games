// Whoever looks out of their own eyes is offered only what they look at: a bench, a door, somebody's face. From behind, over the
// shoulder, it is still whatever lies nearest in front. Pure numbers.
const REACH = 9; // metres along the look
// Does a line from e in the direction d go through an upright cylinder: middle x, z, radius r, from y up to y + tall?
export function through(e, d, x, y, z, r, tall) {
  const X = x - e[0], Z = z - e[2], hh = d[0] * d[0] + d[2] * d[2]; let a = 0, b = REACH; if (hh > 1e-6) { const m = (X * d[0] + Z * d[2]) / hh, q = r * r - ((X - d[0] * m) ** 2 + (Z - d[2] * m) ** 2); if (q < 0) return false; const h = Math.sqrt(q / hh); a = Math.max(0, m - h); b = Math.min(REACH, m + h); if (b < a) return false; } else if (X * X + Z * Z > r * r) return false;
  const p = e[1] + d[1] * a, q = e[1] + d[1] * b; return Math.max(p, q) >= y && Math.min(p, q) <= y + tall;
}
// The same for a person H (hands.js) and a thing of that size. Always so, unless they look out of their own eyes. A finger on the
// glass aims less well than a mouse.
export function eyes(H, x, y, z, r = 0.5, tall = 1.8) {
  const R = H.r; if (!R || !R.first || !R.head || H.scoping) return true; const c = Math.cos(R.pitch || 0), more = R.pad && R.pad.touch ? 0.26 : 0.16; return through(R.head, [-Math.sin(R.yaw) * c, Math.sin(R.pitch || 0), -Math.cos(R.yaw) * c], x, y - more, z, r + more, tall + more * 2);
}
