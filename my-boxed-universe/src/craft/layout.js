// Where everything lies on the table: the board in the middle, tools behind it, what the bag holds on both sides or in front.
// Metres from the middle of the table: x to the right, z towards whoever works there.
const grid = (xs, zs) => zs.flatMap((z) => xs.map((x) => [x, z]));
// Fires one can cook at. out: how far the work lies before the middle of the fire, up: how high a table stands there, if not on
// the ground, round: one can sit on any side of it, flat: a plate of iron, nothing to hang anything over.
export const HEARTHS = { campfire: { out: 1.5, round: 1 }, FIREPIT: { out: 1.36, round: 1 }, HEARTH: { out: 1.3 }, STOVE: { out: 0.82, up: 0.9, flat: 1 }, TOWN: { out: 2, round: 1 }, furnace: { out: 1.2 }, FURNACE: { out: 1.18 } };
export function layoutOf(kind, k) {
  // Before a fire: the board, behind it a plank for what is done, and on the embers the pot, the grill and the hot stone.
  if (kind === 'fire') { const H = HEARTHS[k] || HEARTHS.campfire, y = H.flat ? 0.075 : 0.02, z = H.flat ? -0.8 : -0.5; return { board: { x: 0, z: 0.1, w: 0.5, d: 0.32 }, tools: [[-0.3, -0.17], [0.34, -0.17]], done: { x: 0.02, z: -0.2, w: 0.42 }, gear: H.flat ? { pot: [-0.14, 0.055, -0.76], grill: [0.18, y, -0.72], stone: [0.18, y, -0.72] } /* its own pot, and one pan for everything else */ : { pot: [-0.42, y, z], grill: [0, y, z], stone: [0.43, y, z] }, flat: !!H.flat, piles: [0.4, 0.58].flatMap((x) => grid([-x, x], [0.02, 0.19])), view: { w: 0.72, z0: -0.4, z1: 0.3, seen: H.flat ? [[-0.4, 0.24, -0.84], [0.4, 0.24, -0.84]] : [[-0.56, 0.22, z - 0.16], [0.58, 0.22, z - 0.16]] }, rise: 0.8, out: H.out, up: H.up || 0 }; }
  // Before a furnace: embers in a ring of stones at its mouth, with the crucible in them, and nearer the mould for the bars.
  if (kind === 'furnace') { const H = HEARTHS[k] || HEARTHS.furnace; return { board: { x: 0, z: -0.3, w: 0.62, d: 0.42, y: 0.06 }, tools: [[-0.5, -0.3], [0.52, -0.3]], done: { x: 0, z: 0.13, w: 0.4 }, piles: [0.4, 0.58, 0.76].flatMap((x) => grid([-x, x], [-0.02, 0.15, 0.32])), view: { w: 0.86, z0: -0.52, z1: 0.42, seen: [[-0.3, 0.5, -0.5], [0.3, 0.5, -0.5]] }, rise: 0.84, out: H.out, up: 0 }; }
  // At an anvil: a low table on either side of it for what one has brought, behind it a pan of embers and a barrel of water. y 0 is
  // the height of the tables, side: how far the anvil stands to the left of their middle, for its horn is on the right.
  if (kind === 'anvil') { const side = 0.07; return { side, board: { x: -0.1, z: 0, w: 0.56, d: 0.24, y: 0.082 }, tools: [[-0.82, -0.33], [-0.58, -0.33], [0.62, -0.33]], piles: [0.55, 0.72, 0.89].flatMap((x) => grid([-x, x], [-0.13, 0.06, 0.25])), gear: { coals: [-0.3, -0.03, -0.5], water: [0.2, -0.05, -0.48], horn: [0.31, 0.06, 0] }, view: { w: 0.99, z0: -0.4, z1: 0.34, seen: [[-0.5, 0.1, -0.62], [0.5, 0.1, -0.62]] }, rise: 0.86, out: k === 'ANVIL' ? 0.42 : 0 /* in a house it is drawn forward from its wall */, up: 0.72 }; }
  // A table pushed against the loom. out: how far its middle lies before the middle of the loom, dyes: the spools of thread, in one
  // long row so that nobody takes the wrong one, warp: where the threads are, as the loom stands there (THINGS.LOOM), seen: what
  // else has to be on the screen [x, y, z]
  if (kind === 'loom') { const out = 0.78; return { board: { x: 0, z: 0.06, w: 0.58, d: 0.38 }, tools: [-0.64, -0.38, 0.38, 0.64].map((x) => [x, -0.19]), dyes: Array.from({ length: 8 }, (_, i) => [-0.63 + i * 0.18, -0.375]), piles: [0.41, 0.58, 0.75].flatMap((x) => grid([-x, x], [0.03, 0.22])), view: { w: 0.85, z0: -0.44, z1: 0.32, seen: [[-0.5, 0.74, -0.32 - out], [0.5, 0.74, -0.32 - out]] }, rise: 0.78, out, warp: { w: 0.9, l: 0.9527, a: Math.atan2(0.74, 0.6), o: [0, 0.37, -0.02 - out] } }; }
  const bench = kind === 'bench'; return { board: { x: 0, z: 0.05, w: 0.6, d: 0.38 }, tools: bench ? [[-0.62, -0.31], [-0.36, -0.31], [-0.13, -0.31], [0.1, -0.31], [0.36, -0.31], [0.64, -0.31]] : [[-0.24, -0.29], [0.2, -0.29]], piles: bench ? [0.46, 0.645, 0.83].flatMap((x) => grid([-x, x], [-0.1, 0.09, 0.28])) : [0.44, 0.62].flatMap((x) => grid([-x, x], [-0.18, 0.02, 0.22])) /* what is wanted most lies next to the board */, view: { w: bench ? 0.95 : 0.74, z0: -0.42, z1: 0.4 }, rise: 0.96 };
}
// What lies close together on a small screen shares the room between its middles: a finger never finds two things at once.
// l: [{ X, Y, W, H }] middles and sizes in pixels, made smaller where they lie over each other
export function share(l) { for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const a = l[i], b = l[j], u = 2 * Math.abs(a.X - b.X) / (a.W + b.W), v = 2 * Math.abs(a.Y - b.Y) / (a.H + b.H); if (u >= 1 || v >= 1 || Math.max(u, v) < 0.3 /* one lies upon the other */) continue; if (u > v) { a.W *= u; b.W *= u; } else { a.H *= v; b.H *= v; } } return l; }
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
// How the ground lies out metres before a fire f, turned by a: { y, low }: its highest point under the hide, and how much it falls. null: no place there.
export function lieOf(f, a, out, floor, w = 0.76, d = 0.4) { const y = []; for (const [u, v] of [[0, 0], [w, 0], [-w, 0], [0, d], [0, -d], [w, d], [-w, d], [w, -d], [-w, -d]]) { const p = outOf({ ...f, a }, u, 0, out + v), q = floor(p[0], p[2]); if (q === null) return null; y.push(q); } const hi = Math.max(...y); return { y: hi, low: hi - Math.min(...y) }; }
export function spotFor(h, yaw, floor, far = 1.05, w = 0.82, d = 0.48) {
  let best = null; for (const t of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.4, -2.4, 3.14]) { const fx = -Math.sin(yaw + t), fz = -Math.cos(yaw + t), x = h.x + fx * far, z = h.z + fz * far, y = []; for (const [u, v] of [[0, 0], [w, 0], [-w, 0], [0, d], [0, -d], [w, d], [-w, d], [w, -d], [-w, -d], [w / 2, 0], [-w / 2, 0]]) { const q = floor(x - u * fz - v * fx, z + u * fx - v * fz); if (q === null) break; y.push(q); } if (y.length < 11) continue; const hi = Math.max(...y), low = hi - Math.min(...y); if (low > 0.36 || Math.abs(y[0] - h.y) > 0.6 || (best && low > best.low - 0.05)) continue; best = { x, y: hi + 0.012, z, a: Math.atan2(fx, -fz), low }; if (low < 0.09) break; } return best;
}
