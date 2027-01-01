// A way that feet can really go. The grid over the land (path.js) has cells as wide as a pond and knows of no caves: whoever
// only follows it walks over water and across the mouths of the depths. Here the ground itself is asked, step by step, with room
// to both sides for carts and children. Water is waded through where there is no way round, and holes are never crossed.
const STEP = 7, SIDE = 5, DX = [1, 1, 0, -1, -1, -1, 0, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1];
// How much one would rather not set foot there: 0 nothing against it, 2 a wet shoe, 30 over one's head, 300 a hole.
export function badness(l, x, z, holes = true) {
  const w = l.w, H = w.edge - 8; if (!w.wrap && (Math.abs(x) > H || Math.abs(z) > H)) return 300; if (l.decks && l.decks.at(x, z) !== null) return 0; const S = w.sample(x, z, 1), d = S.water - S.h; if (d > 0.9) return 30; if (d > 0.2) return 2 + d * 6; return holes && (w.open(x, z) || (w.deep && w.deep.gate(x, z, 9))) ? 300 : 0;
}
const wide = (l, x, z, a, b) => Math.max(badness(l, x, z), 0.7 * badness(l, x - b * SIDE, z + a * SIDE), 0.7 * badness(l, x + b * SIDE, z - a * SIDE));
// Is it fair ground all the way from p to q, and beside it?
export function fair(l, p, q, most = 0.1) { const dx = q[0] - p[0], dz = q[1] - p[1], d = Math.hypot(dx, dz) || 1, n = Math.ceil(d / 3.5); for (let i = 0; i <= n; i++) if (wide(l, p[0] + dx * i / n, p[1] + dz * i / n, dx / d, dz / d) > most) return false; return true; }
// From a to b: [x, z, x, z, ...], or null when it is too far to look for. guide: a rough way that is known already; nobody strays far from it.
export function trail(l, ax, az, bx, bz, guide = null, far = 150) {
  const w = l.w, len = Math.hypot(bx - ax, bz - az); if (len < STEP * 2 || len > 2600) return null; const G = guide && guide.length > 3 ? guide : [ax, az, bx, bz]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < G.length; i += 2) { x0 = Math.min(x0, G[i]); x1 = Math.max(x1, G[i]); z0 = Math.min(z0, G[i + 1]); z1 = Math.max(z1, G[i + 1]); } x0 -= far; z0 -= far; x1 += far; z1 += far;
  const C = Math.ceil((x1 - x0) / STEP) + 1, R = Math.ceil((z1 - z0) / STEP) + 1, N = C * R; if (N > 260000) return null; const at = (i) => [x0 + (i % C) * STEP, z0 + Math.floor(i / C) * STEP], cell = (x, z) => Math.round((z - z0) / STEP) * C + Math.round((x - x0) / STEP), a = cell(ax, az), b = cell(bx, bz), bad = new Float32Array(N).fill(-1), high = new Float32Array(N), g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), shut = new Uint8Array(N), holes = new Uint8Array(N);
  const ground = (i) => { if (bad[i] >= 0) return bad[i]; const [x, z] = at(i); bad[i] = badness(l, x, z, false); high[i] = w.sample(x, z, 1).h; return bad[i]; }, tb = b % C, rb = Math.floor(b / C), est = (i) => Math.hypot(i % C - tb, Math.floor(i / C) - rb);
  // A heap of cells, the most promising on top.
  const search = () => {
    g.fill(Infinity); from.fill(-1); shut.fill(0); const K = [], I = [], push = (k, i) => { let c = K.length; K.push(k); I.push(i); while (c > 0) { const p = (c - 1) >> 1; if (K[p] <= k) break; K[c] = K[p]; I[c] = I[p]; c = p; } K[c] = k; I[c] = i; }, pop = () => { const top = I[0], k = K.pop(), i = I.pop(), n = K.length; if (n) { let c = 0; for (;;) { let d = 2 * c + 1; if (d >= n) break; if (d + 1 < n && K[d + 1] < K[d]) d++; if (K[d] >= k) break; K[c] = K[d]; I[c] = I[d]; c = d; } K[c] = k; I[c] = i; } return top; }; g[a] = 0; push(est(a), a);
    while (K.length) { const i = pop(); if (i === b) return true; if (shut[i]) continue; shut[i] = 1; const x = i % C, z = Math.floor(i / C), hi = (ground(i), high[i]); for (let d = 0; d < 8; d++) { const X = x + DX[d], Z = z + DZ[d]; if (X < 1 || Z < 1 || X >= C - 1 || Z >= R - 1) continue; const j = Z * C + X; if (shut[j]) continue; let c = ground(j); if (holes[j]) c = Math.max(c, 300); /* what lies beside it counts half */ for (let e = 0; e < 8; e += 2) { const q = j + DZ[e] * C + DX[e]; c = Math.max(c, 0.5 * ground(q), holes[q] ? 150 : 0); } const s = (d & 1 ? 1.414 : 1), up = Math.abs(high[j] - hi) / (s * STEP), v = g[i] + s * (1 + c + (up > 0.35 ? (up - 0.35) * 9 : 0)); if (v < g[j]) { g[j] = v; from[j] = i; push(v + est(j), j); } } } return false;
  };
  // Caves are only looked for where the way would go: where there is one, all round it is closed, and the way is looked for again.
  for (let round = 0; round < 14; round++) {
    if (!search()) return null; const way = []; for (let i = b; i >= 0; i = from[i]) way.push(i); way.reverse(); let news = false; for (const i of way) { if (i === a || i === b) continue; for (const q of [i, i + 1, i - 1, i + C, i - C]) { if (holes[q] & 3) continue; const [x, z] = at(q); let open = false; for (const [u, v] of [[0, 0], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]]) open = open || badness(l, x + u, z + v) >= 300; holes[q] = open ? 1 : 2; if (open) news = true; } }
    for (let i = 0; i < N; i++) if (holes[i] === 2) holes[i] = 0; if (news && round < 13) continue;
    // Pull the string tight wherever the ground allows it.
    const P = [[ax, az], ...way.slice(1, -1).map(at), [bx, bz]], out = [ax, az]; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 16); while (j > i + 1 && !fair(l, P[i], P[j])) j--; out.push(...P[j]); i = j; } return out;
  } return null;
}
