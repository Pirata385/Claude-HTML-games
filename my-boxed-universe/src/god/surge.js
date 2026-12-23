// The great wave, as numbers. It is a wall of water that comes in from the sea along a straight line, runs over the place
// that was pointed at and some way beyond, and leaves the land under water for a moment before it drains away.
import { clamp, smooth } from '../core/noise.js';
const TAU = Math.PI * 2, HILL = 0.55; // how much of its height is left at the end of its way
// Where a point lies: metres along the way, and -1..1 across it.
export const place = (a, x, z) => { const X = x - a.x, Z = z - a.z; return [X * a.d[0] + Z * a.d[1], (X * -a.d[1] + Z * a.d[0]) / a.half]; };
// How high the water stands over its base when the front is there.
export const levelAt = (a, s, c) => a.H * smooth(0, 26, s) * (1 - (1 - HILL) * clamp((s - a.shore) / Math.max(1, a.reach - a.shore), 0, 1)) * (1 - smooth(0.72, 1, Math.abs(c)));
export function planWave(w, p, r, k, facing = [1, 0]) {
  const E = w.edge - 4, ok = (x, z) => Math.abs(x) < E && Math.abs(z) < E, at = (x, z) => { const s = w.sample(x, z, 1); return { h: s.h, water: s.water, deep: s.water - s.h }; }, H = clamp((8 + 0.13 * r + 0.012 * w.m.relief) * (0.62 + 0.75 * k), 9, w.m.relief * 0.72); let x = p.x, z = p.z, here = at(x, z);
  // Rings around a place until something fits.
  const seek = (X, Z, far, fits) => { for (let d = 12; d < far; d += d < 200 ? 12 : 24) { const n = Math.min(64, Math.ceil(d * 0.5) + 8), o = d * 0.7; for (let i = 0; i < n; i++) { const q = (i / n) * TAU + o, a = X + Math.cos(q) * d, b = Z + Math.sin(q) * d; if (ok(a, b) && fits(at(a, b))) return [a, b, d]; } } return null; };
  let from = null; if (here.deep > 1.5) { from = [x, z, 0]; const land = seek(x, z, w.m.side * 0.6, (s) => s.deep < 0 && s.h > here.water + 0.5); if (land) { x = land[0]; z = land[1]; } else { x += facing[0] * 160; z += facing[1] * 160; } } else from = seek(x, z, Math.min(w.m.side * 0.75, 900), (s) => s.deep > 1.4);
  let d, base, shore; if (from) {
    // From out there, further out as long as there is water; and never from so far that one waits for it.
    let X = x - from[0], Z = z - from[1]; const l = Math.hypot(X, Z) || 1; d = [X / l, Z / l]; if (l < 2) d = facing.slice(); let sx = from[0], sz = from[1]; base = at(sx, sz).water; for (let i = 0; i < 9; i++) { const a = sx - d[0] * 12, b = sz - d[1] * 12; if (!ok(a, b) || at(a, b).deep < 1) break; sx = a; sz = b; } X = x - sx; Z = z - sz; let m = Math.hypot(X, Z); if (m > 330) { sx = x - d[0] * 330; sz = z - d[1] * 330; m = 330; } if (m < 46) { sx = x - d[0] * 46; sz = z - d[1] * 46; m = 46; } shore = m; for (let s = 6; s < m; s += 6) if (at(sx + d[0] * s, sz + d[1] * s).deep < 0) { shore = s; break; } x = sx; z = sz; base = Math.max(base, 0); d.m = m;
  } else { const m = 130; d = facing.slice(); base = here.h - H * 0.25; shore = 30; x -= d[0] * m; z -= d[1] * m; d.m = m; }
  // High ground between is climbed: the wave brings what it takes to get to where it was sent.
  const need = at(p.x, p.z).h - base, half = clamp(r * 1.7, 60, w.m.side * 0.3), reach = d.m + clamp(r * 1.6, 55, 260), a = { k: 'wave', x, z, d: [d[0], d[1]], base, shore: Math.min(shore, reach * 0.9), reach, half, H, r, pow: 0.4 + k * 0.6, t: 0, run: 0, hit: new Set() }; const l = levelAt(a, d.m, 0) || 1; if (need > l - 3 && need < 16) a.H = Math.min(w.m.relief * 0.75, H * (need + 4) / l); a.v = clamp(reach / 8.5, 22, 62); a.T = reach / a.v + 6.5; return a;
}
