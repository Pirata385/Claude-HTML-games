// Shortest way over the land grid. Slopes tire, rivers cost a ford, the sea needs boats. boats 2: a ship, which never leaves deep water and keeps off the shore.
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
const store = {}; const arrays = (n) => store[n] || (store[n] = { g: new Float32Array(n), from: new Int32Array(n), mark: new Uint32Array(n), run: 0 });
export function findPath(land, ax, az, bx, bz, boats) {
  const { R, wet, slope } = land, a = land.cellOf(ax, az), b = land.cellOf(bx, bz); if (a === b) return [ax, az, bx, bz]; if (!boats && (wet[a] === 2 || wet[b] === 2)) return null;
  const s = arrays(R * R), run = ++s.run, { g, from, mark } = s, hk = [], hi = [], tx = b % R, ty = (b / R) | 0, est = (i) => { const dx = Math.abs(i % R - tx), dy = Math.abs(((i / R) | 0) - ty); return dx + dy - 0.586 * Math.min(dx, dy); };
  const push = (k, i) => { let c = hk.length; hk.push(k); hi.push(i); while (c > 0) { const p = (c - 1) >> 1; if (hk[p] <= k) break; hk[c] = hk[p]; hi[c] = hi[p]; c = p; } hk[c] = k; hi[c] = i; };
  const pop = () => { const top = hi[0], k = hk.pop(), i = hi.pop(), n = hk.length; if (n) { let c = 0; for (;;) { let d = 2 * c + 1; if (d >= n) break; if (d + 1 < n && hk[d + 1] < hk[d]) d++; if (hk[d] >= k) break; hk[c] = hk[d]; hi[c] = hi[d]; c = d; } hk[c] = k; hi[c] = i; } return top; };
  const shore = (j) => { const x = j % R, y = (j / R) | 0; for (let d = 0; d < 8; d++) { const X = x + DX[d], Y = y + DY[d]; if (X < 0 || Y < 0 || X >= R || Y >= R || wet[Y * R + X] !== 2) return 2.5; } return 1.3; };
  const cost = (i, j) => { if (boats === 2) return shore(j); const w = wet[j]; let c = w === 2 ? 1.3 : w === 1 ? 3.5 : 1 + Math.min(slope[j], 2) * 3; if (boats && (w === 2) !== (wet[i] === 2)) c += 7; return c; };
  g[a] = 0; from[a] = a; mark[a] = run; push(est(a), a); let found = false;
  while (hk.length) {
    const i = pop(); if (i === b) { found = true; break; } const x = i % R, y = (i / R) | 0;
    for (let d = 0; d < 8; d++) {
      const X = x + DX[d], Y = y + DY[d]; if (X < 0 || Y < 0 || X >= R || Y >= R) continue; const j = Y * R + X; if (boats === 2 && (wet[j] !== 2 || ((d & 1) && (wet[y * R + X] !== 2 || wet[Y * R + x] !== 2)))) continue; if (!boats && (wet[j] === 2 || ((d & 1) && (wet[y * R + X] === 2 || wet[Y * R + x] === 2)))) continue;
      const v = g[i] + cost(i, j) * (d & 1 ? 1.414 : 1); if (mark[j] !== run || v < g[j] - 1e-5) { g[j] = v; from[j] = i; mark[j] = run; push(v + est(j), j); }
    }
  }
  if (!found) return null; const cells = []; for (let i = b; i !== a; i = from[i]) cells.push(i); cells.reverse(); const pts = [[ax, az], ...cells.slice(0, -1).map((i) => land.at(i)), [bx, bz]], kind = (x, z) => wet[land.cellOf(x, z)];
  // Pull the string tight where the ground stays the same kind.
  const clear = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(l / land.cell * 5), k = kind(p[0], p[1]) === 2; let up = 0; for (let i = 0; i <= n; i++) { const x = p[0] + (q[0] - p[0]) * i / n, z = p[1] + (q[1] - p[1]) * i / n, c = land.cellOf(x, z); if ((wet[c] === 2) !== k || (boats === 2 && shore(c) > 2) || (wet[c] === 1 && i && i < n)) return false; up += slope[c]; } return up / (n + 1) < 0.35; };
  const out = [ax, az]; let i = 0; while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 9); while (j > i + 1 && !clear(pts[i], pts[j])) j--; out.push(pts[j][0], pts[j][1]); i = j; } return out;
}
export const pathLength = (p) => { let s = 0; for (let i = 0; i < p.length - 2; i += 2) s += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); return s; };
