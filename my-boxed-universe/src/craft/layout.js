// Where everything lies on the table: the board in the middle, tools behind it, what the bag holds on both sides or in front.
// Metres from the middle of the table: x to the right, z towards whoever works there. tall: a screen that is higher than wide.
const grid = (xs, zs) => zs.flatMap((z) => xs.map((x) => [x, z]));
export function layoutOf(kind, tall) {
  // A table pushed against the loom. out: how far its middle lies before the middle of the loom, dyes: the spools of thread, warp:
  // where the threads are, as it stands there (THINGS.LOOM), seen: what else has to be on the screen [x, y, z]
  if (kind === 'loom') { const out = tall ? 0.8 : 0.7, L = tall ? { board: { x: 0, z: -0.01, w: 0.48, d: 0.28 }, tools: [-0.36, -0.12, 0.12, 0.36].map((x) => [x, -0.22]), dyes: Array.from({ length: 8 }, (_, i) => [-0.455 + i * 0.13, -0.36]), piles: grid([-0.4, -0.2, 0, 0.2, 0.4], [0.23, 0.42]), view: { w: 0.54, z0: -0.42, z1: 0.51 }, rise: 0.84 } : { board: { x: 0, z: 0.05, w: 0.58, d: 0.38 }, tools: [-0.66, -0.4, -0.14, 0.12].map((x) => [x, -0.25]), dyes: Array.from({ length: 8 }, (_, i) => [0.36 + (i % 4) * 0.125, -0.285 + (i >> 2) * 0.12]), piles: [0.46, 0.64].flatMap((x) => grid([-x, x], [-0.02, 0.13, 0.28])), view: { w: 0.78, z0: -0.33, z1: 0.36 }, rise: 0.78 }; const warp = { w: 0.9, l: 0.9527, a: Math.atan2(0.74, 0.6), o: [0, 0.37, -0.02 - out] }; return { ...L, out, warp, view: { ...L.view, seen: [[-0.5, 0.74, -0.32 - out], [0.5, 0.74, -0.32 - out]] } }; }
  const bench = kind === 'bench'; if (tall) return { board: { x: 0, z: -0.04, w: 0.48, d: 0.29 }, tools: bench ? Array.from({ length: 6 }, (_, i) => [-0.41 + i * 0.164, -0.33]) : [[-0.36, -0.3], [0.34, -0.3]], piles: grid([-0.38, -0.19, 0, 0.19, 0.38], [0.2, 0.36]), view: { w: 0.52, z0: -0.43, z1: 0.46 }, rise: 1.08 };
  return { board: { x: 0, z: 0.05, w: 0.6, d: 0.38 }, tools: bench ? [[-0.62, -0.31], [-0.36, -0.31], [-0.13, -0.31], [0.1, -0.31], [0.36, -0.31], [0.64, -0.31]] : [[-0.24, -0.29], [0.2, -0.29]], piles: bench ? [0.46, 0.645, 0.83].flatMap((x) => grid([-x, x], [-0.1, 0.09, 0.28])) : [0.44, 0.62].flatMap((x) => grid([-x, x], [-0.18, 0.02, 0.22])) /* what is wanted most lies next to the board */, view: { w: bench ? 0.95 : 0.74, z0: -0.42, z1: 0.4 }, rise: 0.96 };
}
// A face to work on. o: its middle, a: how far it leans towards whoever works there. From a place on it (u to the right, v down
// towards the worker, up off it) into the axes of the table.
export const onFace = (F, u, v, up = 0) => { const c = Math.cos(F.a || 0), s = Math.sin(F.a || 0); return [F.o[0] + u, F.o[1] - v * s + up * c, F.o[2] + v * c + up * s]; };
// Where a line of sight (from p along d, both in the axes of the table) meets it: [u, v]
export function hitFace(F, p, d, up = 0) { const c = Math.cos(F.a || 0), s = Math.sin(F.a || 0), y = p[1] - F.o[1] - up * c, z = p[2] - F.o[2] - up * s, n = d[1] * c + d[2] * s, t = -(y * c + z * s) / (Math.abs(n) < 1e-4 ? -1e-4 : n), Y = y + d[1] * t, Z = z + d[2] * t; return [p[0] - F.o[0] + d[0] * t, Z * c - Y * s]; }
// Where the parts of a recipe lie on the board, one place for each kind: beside each other, the middle stays free for what they become.
export function placesOf(n, b) { return Array.from({ length: n }, (_, i) => { const u = n === 1 ? 0 : i / (n - 1) - 0.5; return [b.x + u * (b.w - 0.18), b.z + (n > 2 && i % 2 ? -0.06 : 0.05) * (b.d / 0.38)]; }); }
export const onBoard = (b, x, z, more = 0.03) => Math.abs(x - b.x) < b.w / 2 + more && Math.abs(z - b.z) < b.d / 2 + more;
// From the axes of a table into the world and back. f: { x, y, z, a: how far it is turned }
export const outOf = (f, x, y, z) => { const c = Math.cos(f.a), s = Math.sin(f.a); return [f.x + x * c - z * s, f.y + y, f.z + x * s + z * c]; };
export const into = (f, X, Y, Z) => { const c = Math.cos(f.a), s = Math.sin(f.a), x = X - f.x, z = Z - f.z; return [x * c + z * s, Y - f.y, -x * s + z * c]; };
// A cloth on the ground: a level and empty place around somebody, the one before them first; one that is only nearly level will
// do when there is no better one. floor(x, z): how high the ground is there, or null when there is none or something stands on
// it. w, d: half of what the cloth takes. Returns a table or null.
export function spotFor(h, yaw, floor, far = 1.05, w = 0.82, d = 0.48) {
  let best = null; for (const t of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.4, -2.4, 3.14]) { const fx = -Math.sin(yaw + t), fz = -Math.cos(yaw + t), x = h.x + fx * far, z = h.z + fz * far, y = []; for (const [u, v] of [[0, 0], [w, 0], [-w, 0], [0, d], [0, -d], [w, d], [-w, d], [w, -d], [-w, -d], [w / 2, 0], [-w / 2, 0]]) { const q = floor(x - u * fz - v * fx, z + u * fx - v * fz); if (q === null) break; y.push(q); } if (y.length < 11) continue; const hi = Math.max(...y), low = hi - Math.min(...y); if (low > 0.36 || Math.abs(y[0] - h.y) > 0.6 || (best && low > best.low - 0.05)) continue; best = { x, y: hi + 0.012, z, a: Math.atan2(fx, -fz), low }; if (low < 0.09) break; } return best;
}
