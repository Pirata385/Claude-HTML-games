// The arm that holds the camera behind the body. The free part of it is always measured along the whole arm, from the head
// to where the camera would like to be, and to the centimetre. Measuring only the part in use, in steps that depend on its
// length, made the arm grow and shrink in turns: before a wall the picture shook.
import { gapTo } from '../build/foot.js';
const STEP = 0.3;
// a: the head, b: the end of the arm, solid(x, y, z): positive in rock, houses: solid parts of buildings. Returns 0..1.
export function reach(a, b, solid, houses, pad = 0.2) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); if (l < 1e-3) return 1; const near = Math.min(pad, Math.max(0.02, -solid(...a) * 0.9)), walls = []; /* whoever leans on a wall is not inside of it */
  for (const o of houses) if (a[1] < o.top + 12) walls.push([o, Math.min(0.25, Math.max(0.02, gapTo(o, a[0], a[2]).d * 0.9))]);
  const shut = (t) => { const x = a[0] + d[0] * t, y = a[1] + d[1] * t, z = a[2] + d[2] * t; if (solid(x, y, z) > -near) return true; for (const [o, k] of walls) if (y < o.top + 0.15 && !(y < o.low) && gapTo(o, x, z).d < k) return true; return false; };
  const n = Math.ceil(l / STEP); for (let i = 1; i <= n; i++) if (shut(i / n)) { let lo = (i - 1) / n, hi = i / n; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (shut(m)) hi = m; else lo = m; } return lo; } return 1;
}
