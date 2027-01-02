// Builds everything one square of the world needs for drawing: ground, water and plants.
// Far squares use the height field. Leaf squares near the camera can use real volume (caves, holes, overhangs).
import { rocky } from '../mortal/ore.js';
import { hash2, hashInt } from '../core/rng.js';
import { clamp, smooth } from '../core/noise.js';
import { BIOMES, B } from '../world/biomes.js';
import { NOWATER } from '../world/world.js';
import { BOILED } from '../world/edits.js';
import { P, PROP_COUNT } from '../plants/types.js';
import { makeFlora } from '../plants/flora.js';
import { partDist, carveParts } from '../world/deep.js';
import { tinter, lean } from '../cosmos/tint.js';
import { growUnder, bedColor } from './reef.js';

export const RES = 32, LEAF_SIZE = 32;
export const leafLevel = (side) => { let l = 0; while (side > LEAF_SIZE) { side /= 2; l++; } return l; };
const SAND = [222, 186, 118], CARD = [201, 150, 92], SOILS = [[122, 84, 52], [106, 72, 45], [134, 95, 60], [94, 64, 41]], STONE = [[120, 119, 122], [101, 101, 106], [134, 133, 134], [88, 89, 95]]; // the ground below the grass: brown layers, then grey ones
const EARTH = [156, 120, 78], TILLED = [118, 82, 50], PAVED = [150, 142, 134], TAR = [78, 78, 84];
const out = { r: 0, g: 0, b: 0, w0: 0, w1: 0, w2: 0, glow: 0 };

// Surface colour and texture weights for the column in world.S. ny is the upward part of the true normal.
function paint(world, x, z, c, ny, bio, S) {
  const b = BIOMES[bio], s = world.s2, l = 13 * Math.max(4, c), v = world.n2(s + 31, x, z, l) + 0.35 * world.n2(s + 32, x, z, l, 3.3), tone = b.tones[v > 0.2 ? 2 : v < -0.24 ? 1 : 0];
  let [r, g, bl] = tone, w0 = b.tex[0], w1 = b.tex[1], w2 = b.tex[2]; const mix = (q, t, a0, a1, a2) => { r += (q[0] - r) * t; g += (q[1] - g) * t; bl += (q[2] - bl) * t; w0 += (a0 - w0) * t; w1 += (a1 - w1) * t; w2 += (a2 - w2) * t; };
  const hr = S.h / world.m.relief, steep = 1 - ny;
  if (bio === B.ALPINE && hr > 0.62 && world.m.T[S.mi] < 30) mix(BIOMES[B.SNOW].tones[0], smooth(0.3, 0.12, steep), 0, 0, 0);
  if (bio !== B.OCEAN) mix(b.side, smooth(0.16, 0.3, steep) * 0.9, 0, 1, 0);
  const above = S.h - S.water; if (S.water > NOWATER) {
    if (above < 0) { mix(SAND, 0.7, 0, 0, 1); if (above < -0.4 && c < 20) { const q = bedColor(world, x, z, -above, world.m.T[S.mi] / 127, S.water < 0.05 && !(S.bank > 0.02)); if (q) mix(q, q[3], 0.2, 0.5, 0.3); } } else if (S.bank > 0.35 && above < 1.1 + 0.1 * c) mix(b.side, 0.75 * smooth(1.2 + 0.1 * c, 0.3, above), 0, 0.3, 0.7); else if (above < 0.7) mix(SAND, 0.6, 0, 0, 1);
  }
  if (world.marks && above >= 0) { const m = world.marks.paint(x, z, c); if (m) { if (m[0] === 2) mix(TILLED, 0.85, 0.2, 0, 0.8); else if (m[0] === 3) mix([44, 38, 38], m[1], 0.3, 0, 0.7); else if (m[0] === 4) mix(PAVED, 0.92, 0.35, 0, 0.6); else if (m[0] === 5) mix(TAR, 0.95, 0.15, 0, 0.5); else mix(EARTH, m[1] * 0.85, 0, 0, 1); } }
  if (c > 6 && b.density > 0.4 && bio !== B.OCEAN) { r *= 0.93; g *= 0.95; bl *= 0.93; }
  out.r = r; out.g = g; out.b = bl; out.glow = b.glow && !(S.water > S.h) ? 1 : 0; out.w0 = w0; out.w1 = w1; out.w2 = w2;
}
let tint = (c) => c; // colours of the planet this square lies on
const put = (o, i, n, sky) => { const k = i * 4; { const c = tint([out.r, out.g, out.b], out.glow ? 0 : out.w0); out.r = c[0]; out.g = c[1]; out.b = c[2]; } o.col[k] = clamp(out.r, 0, 255); o.col[k + 1] = clamp(out.g, 0, 255); o.col[k + 2] = clamp(out.b, 0, 255); o.col[k + 3] = 255 - out.glow * 255; o.nrm[k] = Math.round(n[0] * 127); o.nrm[k + 1] = Math.round(n[1] * 127); o.nrm[k + 2] = Math.round(n[2] * 127); o.mat[k] = out.w0 * 255; o.mat[k + 1] = out.w1 * 255; o.mat[k + 2] = out.w2 * 255; o.mat[k + 3] = sky; };

// H, W: (RES+1)^2 grids; emits only cells that touch water. F: the ground where a river has lost its bed: there the water
// falls over the edge instead of standing out from it.
function waterMesh(x0, step, H, W, n, F) {
  let any = false, flat = true, lv = null; for (let i = 0; i < n * n; i++) if (W[i] > H[i]) { any = true; if (lv === null) lv = W[i]; else if (Math.abs(lv - W[i]) > 0.02) flat = false; } else flat = false; if (!any) return null;
  const st = flat ? 8 : 1, map = new Int32Array(n * n).fill(-1), pos = [], idx = []; const near = (i, j) => { let best = NOWATER; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = i + a, Y = j + b; if (X >= 0 && Y >= 0 && X < n && Y < n) best = Math.max(best, W[Y * n + X]); } return best; };
  const vert = (i, j) => { const k = j * n + i; if (map[k] < 0 && F && F[k] > NOWATER) { map[k] = pos.length / 4; pos.push(i * step, F[k] + 0.15, j * step, 0.7); } if (map[k] < 0) { const w = W[k] > BOILED ? W[k] : near(i, j); map[k] = pos.length / 4; pos.push(i * step, w, j * step, w - H[k]); } return map[k]; };
  for (let j = 0; j < RES; j += st) for (let i = 0; i < RES; i += st) { const a = j * n + i, b = a + st, c = a + st * n, d = c + st; if (!(W[a] > H[a] || W[b] > H[b] || W[c] > H[c] || W[d] > H[d])) continue; const A = vert(i, j), Bv = vert(i + st, j), C = vert(i, j + st), D = vert(i + st, j + st); idx.push(A, C, Bv, Bv, C, D); }
  return { pos: Float32Array.from(pos), idx: Uint16Array.from(idx) };
}

// Plants sit on nested jittered lattices. Points of a coarse lattice belong to every finer one, so zooming never moves a tree.
const ctz = (v) => { v = Math.abs(v); if (!v) return 12; let k = 0; while (!(v & 1) && k < 12) { v >>= 1; k++; } return k; };
export const packRGB = (r, g, b) => (clamp(r, 0, 255) & 255) * 65536 + (clamp(g, 0, 255) & 255) * 256 + (clamp(b, 0, 255) & 255);
const TONES = new Set([P.OAK, P.BIRCH, P.PINE, P.SPRUCE, P.PALM, P.ACACIA, P.KAPOK, P.MAPLE, P.DEAD, P.CACTUS, P.WILLOW, P.SPIRE, P.SHROOM, P.CRYSTAL, P.REED, P.FERN, P.CREEPER, P.LOG, P.IVY, P.KELP, P.SEAGRASS, P.GLOW, P.PONDWEED, P.LILY, P.BOMMIE]), CLIMB = new Set([B.FOREST, B.AUTUMN, B.JUNGLE, B.SWAMP, B.GLOAM, B.GRASS, B.TAIGA]), VARY = [[1, 1, 1], [0.84, 0.9, 0.88], [1.16, 1.08, 1.06], [0.95, 1.04, 0.86]];
function pickType(list, h) { let s = 0; for (const q of list) s += q[1]; h *= s; for (const q of list) { h -= q[1]; if (h <= 0) return q[0]; } return list[0][0]; }

function scatter(world, x0, z0, T, step, o) {
  const byType = Array.from({ length: PROP_COUNT }, () => []), seed = world.m.seed, H = world.half; let rk = 0; for (let t = 64; t < T; t *= 2) rk++; if (o.dense && rk) rk--;
  const lattice = (sp, shift, salt, fn) => { // sp: base spacing, shift: coarser by 2^shift
    const st = 1 << shift, i0 = Math.ceil(x0 / sp / st) * st, i1 = Math.ceil((x0 + T) / sp), j0 = Math.ceil(z0 / sp / st) * st, j1 = Math.ceil((z0 + T) / sp);
    for (let j = j0; j < j1; j += st) for (let i = i0; i < i1; i += st) { const r = Math.min(ctz(i), ctz(j)), jit = sp * (1 << r) * 0.84, x = i * sp + (hash2(seed + salt, i, j) - 0.5) * jit, z = j * sp + (hash2(seed + salt + 1, i, j) - 0.5) * jit; if (!world.wrap && (Math.abs(x) > H - 0.8 || Math.abs(z) > H - 0.8)) continue; fn(x, z, r, hash2(seed + salt + 2, i, j), hash2(seed + salt + 3, i, j), hash2(seed + salt + 4, i, j)); }
  };
  // Decided on the finest ground so that every level of detail agrees; coarse squares only add their own wide rivers.
  const wetAt = (S) => S.h < S.water + 0.35 || (S.bank > 0.3 && S.h < S.water + 1.6);
  const ground = (x, z, sp) => {
    let S = world.sample(x, z, 1); if (wetAt(S) || world.open(x, z) || (world.deep && world.deep.gate(x, z, 8))) return null; S = world.sample(x, z, 1); const h = S.h, bio = world.landBiome(x, z, 1), e = Math.max(1, Math.min(4, sp * 0.12)), hx = world.height(x + e, z, 1) - h, hz = world.height(x, z + e, 1) - h, g = { h, bio, steep: Math.sqrt(hx * hx + hz * hz) / e, hx, hz };
    if (step > 1) { S = world.sample(x, z, step); if (wetAt(S)) return null; g.h = S.h; } return g;
  };
  const taken = (x, z, rank, gap) => world.marks && world.marks.blocks(x, z, rank, gap);
  const add = (type, x, y, z, scale, rot, rank, tint, q) => byType[type].push(x, y, z, scale, rot, rank, tint, q);
  const tintOf = (type, q, b) => { const l = TONES.has(type) ? flora[type].leaf.tint : null; if (!l) return type === P.ROCK ? packRGB(...lean([b.side[0] * 0.5 + 62, b.side[1] * 0.5 + 58, b.side[2] * 0.5 + 58], own.soil)) : packRGB(...lean(b.tuft, own.leaf).map((v) => v * 0.92)); const v = VARY[Math.floor(q * 7.99) % 4], f = 0.92 + ((q * 53) % 1) * 0.16; return packRGB(l[0] * f * v[0], l[1] * f * v[1], l[2] * f * v[2]); }; const flora = world.flora || (world.flora = makeFlora(world.m.params));
  const own = world.m.params.planet || {}, bare = !!own.dead; if (!bare) lattice(8, rk, 500, (x, z, r, q, t, u) => {
    const g = ground(x, z, 8 << r); if (!g || g.steep > 0.95) return; const b = BIOMES[g.bio], l = Math.max(64, 40 << r); let d = b.density; if (d <= 0) return;
    d *= smooth(-0.55, 0.25, world.n2(world.s2 + 77, x, z, l) + (d - 0.35)); d = clamp(d + world.edits.forest(x, z), 0, 1); if (q > d || !b.trees.length || taken(x, z, r, 1.6)) return;
    const type = pickType(b.trees, t); add(type, x, g.h - 0.1, z, 0.78 + 0.5 * u, u * 40 + (d > 0.42 ? 100 : 0), r, tintOf(type, u, b), q);
  });
  if (T <= 64) lattice(4, T > 32 ? 1 : 0, 540, (x, z, r, q, t, u) => {
    const g = ground(x, z, 4 << r); if (!g) return; if (g.steep > 1.25) { if (!bare && r < 1 && g.steep < 5 && CLIMB.has(g.bio) && q < 0.62 && !taken(x, z, r, 0.6) && !(world.edits.any && world.edits.opsIn(x - 4, z - 4, x + 4, z + 4).length)) add(P.IVY, x, g.h - 0.5, z, 0.8 + 0.7 * u, Math.atan2(g.hx, -g.hz), -1, tintOf(P.IVY, u, BIOMES[g.bio]), q); return; } const b = BIOMES[g.bio], d = clamp(0.16 + b.density * 0.35 + world.edits.forest(x, z) * 0.4, 0, 0.7); if (q > d || taken(x, z, r - 1, 0.6)) return;
    const type = g.steep > 0.8 || bare ? P.ROCK : pickType(b.small, t); add(type, x, g.h - 0.05, z, 0.7 + 0.6 * u, u * 40, r - 1, tintOf(type, u, b), q);
  });
  if (o.grass && T <= 32 && !bare) lattice(o.grass, 0, 580, (x, z, r, q, t, u) => {
    const g = ground(x, z, 1); if (!g || g.steep > 0.9) return; const b = BIOMES[g.bio], patch = world.n2(world.s2 + 88, x, z, 9); if (q > b.grass * (0.55 + 0.7 * patch) || taken(x, z, 0, 0)) return;
    const f = 0.8 + 0.35 * t; add(P.GRASS, x, g.h - 0.04, z, 0.65 + 0.8 * u, u * 40, -4, packRGB(...lean(b.tuft, own.leaf).map((v) => v * f)), q);
  });
  if (o.wet && T <= 128) growUnder(world, { lattice, add, taken, packRGB, tintOf: (t, q) => tintOf(t, q, BIOMES[B.OCEAN]), step, T, lean });
  const start = new Uint32Array(PROP_COUNT + 1); let n = 0; for (let i = 0; i < PROP_COUNT; i++) { start[i] = n; n += byType[i].length / 8; } start[PROP_COUNT] = n; const props = new Float32Array(n * 8); let at = 0; for (const l of byType) { props.set(l, at); at += l.length; } return { props, start };
}

export function buildTile(world, lvl, ix, iz, opt = {}) {
  const own = world.m.params && world.m.params.planet; tint = tinter(own);
  const side = world.m.side, T = side / 2 ** lvl, step = T / RES, x0 = -side / 2 + ix * T, z0 = -side / 2 + iz * T, n = RES + 1;
  const t = (opt.vol && T === LEAF_SIZE && volume(world, x0, z0, opt.depth || 44, opt.enclosed !== false, opt.deep)) || heights(world, x0, z0, step);
  t.water = waterMesh(x0, step, t.H, t.W, n, t.F); delete t.H; delete t.W; delete t.F;
  // quick: only the ground itself, for a hole somebody is waiting to see. Trees and grass follow in a moment.
  if (opt.quick) { t.quick = true; t.props = t.start = null; } else { const s = scatter(world, x0, z0, T, step, { ...opt, wet: !!t.water }); t.props = s.props; t.start = s.start; } t.x0 = x0; t.z0 = z0; t.size = T; t.lvl = lvl; t.ix = ix; t.iz = iz; t.vol = !!(opt.vol && T === LEAF_SIZE); t.mouth = T > LEAF_SIZE && T <= 512 && !opt.quick && gapes(world, x0, z0, T);
  let min = 1e9, max = -1e9; for (let i = 1; i < t.pos.length; i += 3) { const v = t.pos[i]; if (v < min) min = v; if (v > max) max = v; } t.min = min; t.max = Math.max(max, t.water ? 0 : max); return t;
}

function heights(world, x0, z0, step) {
  const n = RES + 1, m = n + 2, G = new Float32Array(m * m), W = new Float32Array(n * n), H = new Float32Array(n * n), verts = n * n + 4 * n, o = { pos: new Float32Array(verts * 3), nrm: new Int8Array(verts * 4), col: new Uint8Array(verts * 4), mat: new Uint8Array(verts * 4) };
  const lim = world.half; for (let j = 0; j < m; j++) { G[j * m] = world.height(world.wrap ? x0 - step : clamp(x0 - step, -lim, lim), z0 + (j - 1) * step, step); G[j * m + m - 1] = world.height(x0 + n * step, z0 + (j - 1) * step, step); } for (let i = 1; i < m - 1; i++) { G[i] = world.height(x0 + (i - 1) * step, z0 - step, step); G[(m - 1) * m + i] = world.height(x0 + (i - 1) * step, z0 + n * step, step); }
  const SS = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const S = world.sample(x0 + i * step, z0 + j * step, step), k = j * n + i; H[k] = S.h; W[k] = S.water; G[(j + 1) * m + i + 1] = S.h; SS.push({ h: S.h, h0: S.h0, water: S.water, bank: S.bank, mi: S.mi, rug: S.rug, lost: S.lost }); }
  const nr = [0, 1, 0]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, g = (j + 1) * m + i + 1, dx = (G[g + 1] - G[g - 1]) / (2 * step), dz = (G[g + m] - G[g - m]) / (2 * step), l = 1 / Math.sqrt(dx * dx + dz * dz + 1); nr[0] = -dx * l; nr[1] = l; nr[2] = -dz * l;
    const x = x0 + i * step, z = z0 + j * step; Object.assign(world.S, SS[k]); paint(world, x, z, step, l, world.landBiome(x, z, step), SS[k]); o.pos[k * 3] = i * step; o.pos[k * 3 + 1] = H[k]; o.pos[k * 3 + 2] = j * step; put(o, k, nr, 255);
  }
  const idx = new Uint16Array((RES * RES + 4 * RES) * 6); let q = 0; for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if ((i + j) & 1) { idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; } else { idx[q++] = a; idx[q++] = c; idx[q++] = d; idx[q++] = a; idx[q++] = d; idx[q++] = b; } }
  let v = n * n; const drop = step * 1.6 + 0.4; const skirt = (at, flip) => { const s = v; for (let i = 0; i < n; i++) { const k = at(i); o.pos[v * 3] = o.pos[k * 3]; o.pos[v * 3 + 1] = o.pos[k * 3 + 1] - drop; o.pos[v * 3 + 2] = o.pos[k * 3 + 2]; for (let e = 0; e < 4; e++) { o.nrm[v * 4 + e] = o.nrm[k * 4 + e]; o.col[v * 4 + e] = o.col[k * 4 + e]; o.mat[v * 4 + e] = o.mat[k * 4 + e]; } v++; } for (let i = 0; i < RES; i++) { const a = at(i), b = at(i + 1), c = s + i, d = c + 1; if (flip) { idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c; } else { idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; } } };
  skirt((i) => i, true); skirt((i) => RES * n + i, false); skirt((i) => i * n, false); skirt((i) => i * n + RES, true);
  let F = null; for (let k = 0; k < n * n; k++) if (!(W[k] > H[k])) { if (SS[k].lost) { F = F || new Float32Array(n * n).fill(NOWATER); F[k] = H[k]; } H[k] = SS[k].h0; if (SS[k].lost) W[k] = NOWATER; } // depth for the water: a dry hole counts as its old ground
  const low = new Float32Array(64).fill(1e9), b4 = RES / 8; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const y = o.pos[(j * n + i) * 3 + 1] - 0.05; for (let b = Math.max(0, Math.ceil(j / b4) - 1); b <= Math.min(7, Math.floor(j / b4)); b++) for (let a = Math.max(0, Math.ceil(i / b4) - 1); a <= Math.min(7, Math.floor(i / b4)); a++) if (y < low[b * 8 + a]) low[b * 8 + a] = y; }
  return { low, plain: true, pos: o.pos, nrm: o.nrm, col: o.col, mat: o.mat, idx, hidden: idx.length, H, W, F, bottom: 0 };
}

// Surface nets over a 34 x 34 column of 1 m samples. Enclosed caves go to the end of the index list (from `hidden`).
// span: [low, high] when the camera is under the ground: the rock is needed between these heights, wherever the surface is.
const MEMO = new Map();
export const forget = () => MEMO.clear();
// Can there be a way into the rock on this square at all? Caves keep a roof over themselves nearly everywhere, but not under all hills,
// and never on a cliff. It takes a hundredth of the time of finding out for certain, and it never says no where there is one.
export function mayOpen(world, x0, z0) { const N = 18, H = new Float32Array(N * N); for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const x = x0 - 1 + a * 2, z = z0 - 1 + b * 2, S = world.sample(x, z, 1), h = H[b * N + a] = S.h0; if (world.roof(x, z, S) < 1.5 || (a && Math.abs(h - H[b * N + a - 1]) > 4) || (b && Math.abs(h - H[(b - 1) * N + a]) > 4)) return true; } return false; }
// Is there one that can be seen from far away? For squares that are too coarse to show it, so that they are drawn finer.
export function gapes(world, x0, z0, T) { const st = T > 256 ? 8 : 4; let need = T > 256 ? 2 : 3; /* not for every crack */ const S = world.wrap ? 0 : world.half - 1; for (let z = z0 + st / 2; z < z0 + T; z += st) for (let x = x0 + st / 2; x < x0 + T; x += st) if (!(S && (Math.abs(x) > S || Math.abs(z) > S)) && world.open(x, z) && !--need) return true; return false; }
// Takes away what stood in the ground that holes have removed. props: eight numbers each, the fourth is the size.
export function unroot(props, ops) { for (let i = 0; i < props.length; i += 8) for (const o of ops) { const x = props[i] - o[0], y = props[i + 1] - o[1], z = props[i + 2] - o[2], r = o[3] + 0.35; if (x * x + y * y + z * z < r * r) { props[i + 3] = 0; break; } } }
function volume(world, x0, z0, depth, enclosed, span) {
  const N = 34, n = RES + 1, ed = world.edits, ny0 = (lo) => Math.floor((Math.max(Math.floor(world.floor) - 2, Math.floor(span ? Math.min(lo - 8, span[0]) : lo - depth))) / 8) * 8, top = (lo, hi) => (span && lo - 8 > span[1] ? Math.ceil(span[1]) : Math.ceil(hi) + 2), at = (i, j, k) => (k * N + i) * ny + j;
  // What was worked out before is kept: a hole that is dug changes a few cells of it, and nothing has to be asked anew.
  const key = `${x0}|${z0}|${depth}|${span ? span.join() : ''}`, reaches = (o) => o[0] + o[3] + 2 > x0 - 2 && o[0] - o[3] - 2 < x0 + 34 && o[2] + o[3] + 2 > z0 - 2 && o[2] - o[3] - 2 < z0 + 34; let memo = MEMO.get(key); if (memo && (memo.world !== world || memo.turn !== ed.turn || memo.count > ed.ops.length)) memo = null; let news = null; if (memo) { news = ed.ops.slice(memo.count).filter(reaches); let lo = memo.lo; for (const o of news) lo = Math.min(lo, o[1] - o[3]); if (ny0(lo) !== memo.y0 || top(lo, memo.hi) !== memo.y1) memo = null; else memo.lo = lo; }
  const deep = world.deep ? world.deep.partsIn(x0 - 4, z0 - 4, x0 + 36, z0 + 36) : []; if (!enclosed && !deep.length && !(ed.any && ed.opsIn(x0 - 2, z0 - 2, x0 + 34, z0 + 34).length) && !mayOpen(world, x0, z0)) return null; const col = (i, k) => { const S = world.sample(x0 + i - 1, z0 + k - 1, 1); return { h0: S.h0, h: S.h, water: S.water, bank: S.bank, mi: S.mi, rug: S.rug, roof: 0, lost: S.lost }; }; let cols, y0, y1, ny, D, ops;
  if (memo) {
    ({ cols, y0, y1, D } = memo); ny = y1 - y0 + 1; for (const o of news) { const [ox, oy, oz, r] = o, i0 = Math.max(0, Math.floor(ox - x0 + 1 - r - 2)), i1 = Math.min(N - 1, Math.ceil(ox - x0 + 1 + r + 2)), k0 = Math.max(0, Math.floor(oz - z0 + 1 - r - 2)), k1 = Math.min(N - 1, Math.ceil(oz - z0 + 1 + r + 2)); for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const q = k * N + i, was = cols[q], c = col(i, k); c.roof = was.roof; cols[q] = c; const x = x0 + i - 1, z = z0 + k - 1, dx = x - ox, dz = z - oz; for (let j = Math.max(0, Math.floor(oy - r - 2 - y0)), e = Math.min(ny - 1, Math.ceil(oy + r + 2 - y0)); j <= e; j++) { const y = y0 + j, p = at(i, j, k); if (c.h0 - y <= -40) continue; const dy = y - oy, s = Math.sqrt(dx * dx + dy * dy + dz * dz) - r; let d = D[p]; if (!(s < d && s < 2)) continue; d = s; const bed = world.floor - y; if (bed > d) d = bed; if (j < 2) d = Math.max(d, 1); if (d === 0) d = 1e-4; D[p] = d; } } }
    memo.count = ed.ops.length; MEMO.delete(key); MEMO.set(key, memo); if (!enclosed) D = D.slice(); ops = ed.ops.length ? ed.opsIn(x0 - 2, z0 - 2, x0 + 34, z0 + 34) : [];
  } else {
    let lo = 1e9, hi = -1e9; cols = []; for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const c = col(i, k); c.roof = world.roof(x0 + i - 1, z0 + k - 1, world.S); cols.push(c); if (c.h < lo) lo = c.h; if (c.h0 > hi) hi = c.h0; } ops = ed.any ? ed.opsIn(x0 - 2, z0 - 2, x0 + 34, z0 + 34) : []; for (const p of deep) lo = Math.min(lo, p.y0 + depth - 6); for (const o of ops) lo = Math.min(lo, o[1] - o[3]); y0 = ny0(lo); y1 = top(lo, hi); ny = y1 - y0 + 1; D = new Float32Array(N * N * ny);
    // cave lattice
    const cx = Math.floor((x0 - 1) / 4), cz = Math.floor((z0 - 1) / 4), cy = Math.floor(y0 / 4), cn = 11, cm = Math.ceil(ny / 4) + 3, C = new Float32Array(cn * cn * cm); for (let k = 0; k < cn; k++) for (let i = 0; i < cn; i++) for (let j = 0; j < cm; j++) C[(k * cn + i) * cm + j] = world._caveNode(cx + i, cy + j, cz + k);
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      const c = cols[k * N + i], x = x0 + i - 1, z = z0 + k - 1, u = x / 4 - cx, w = z / 4 - cz, a = Math.floor(u), b = Math.floor(w), fx = u - a, fz = w - b, A = (b * cn + a) * cm, Bq = A + cm, Cq = A + cn * cm, Dq = Cq + cm;
      for (let j = 0; j < ny; j++) {
        const y = y0 + j, dep = c.h0 - y; let d = dep;
        if (dep > -2) { const v = y / 4 - cy, e = Math.floor(v), fy = v - e, f = (q) => C[q + e] * (1 - fy) + C[q + e + 1] * fy, cv = Math.min((f(A) * (1 - fx) + f(Bq) * fx) * (1 - fz) + (f(Cq) * (1 - fx) + f(Dq) * fx) * fz, dep - c.roof, y - world.floor - 3); if (-cv < d) d = -cv; }
        if (deep.length) d = carveParts(deep, x, y, z, d, dep);
        if (ops.length && dep > -40) for (const o of ops) { const dx = x - o[0], dy = y - o[1], dz = z - o[2], s = Math.sqrt(dx * dx + dy * dy + dz * dz) - o[3]; if (s < d && s < 2) d = s; }
        const bed = world.floor - y; if (bed > d) d = bed; if (j < 2) d = Math.max(d, 1); if (d === 0) d = 1e-4; D[at(i, j, k)] = d;
      }
    }
    if (enclosed) { MEMO.set(key, { world, turn: ed.turn, count: ed.ops.length, cols, y0, y1, D, lo, hi }); while (MEMO.size > 10) MEMO.delete(MEMO.keys().next().value); }
  }
  const H = new Float32Array(n * n), W = new Float32Array(n * n); let F = null; for (let k = 1; k < N; k++) for (let i = 1; i < N; i++) { const c = cols[k * N + i], q = (k - 1) * n + i - 1; H[q] = c.water > c.h ? c.h : c.h0; W[q] = c.water; if (c.lost && !(c.water > c.h)) { F = F || new Float32Array(n * n).fill(NOWATER); F[q] = c.h; } }
  // Which air reaches the sky from inside this column
  // (when the camera is far, only the first metres behind a cave mouth; the rest is walled up).
  const seen = new Uint8Array(D.length), deepest = enclosed ? 1e9 : 10; let ring = []; for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) for (let j = ny - 1, q = at(i, 0, k); j >= 0 && D[q + j] < 0; j--) { seen[q + j] = 1; ring.push(q + j); }
  for (let step = 0; ring.length && step < deepest; step++) { const next = [], go = (p) => { if (!seen[p] && D[p] < 0) { seen[p] = 1; next.push(p); } }; for (const q of ring) { const j = q % ny, r = (q - j) / ny, i = r % N, k = (r - i) / N; if (j) go(q - 1); if (j < ny - 1) go(q + 1); if (i) go(q - ny); if (i < N - 1) go(q + ny); if (k) go(q - N * ny); if (k < N - 1) go(q + N * ny); } ring = next; }
  // Does daylight, going from here, reach a room or tunnel that was built? Then no part of this square may be left out down there.
  let lit = 0; if (deep.length) for (let k = 0; k < N && !lit; k++) for (let i = 0; i < N && !lit; i++) { const q = at(i, 0, k), x = x0 + i - 1, z = z0 + k - 1; for (let j = Math.min(ny - 1, Math.floor(cols[k * N + i].h0 - 2.5 - y0)); j > 0 && !lit; j--) if (seen[q + j] && deep.some((p) => partDist(p, x, y0 + j, z) < 0.5)) lit = 1; }
  if (!enclosed) for (let q = 0; q < D.length; q++) if (D[q] < 0 && !seen[q]) D[q] = 0.35;
  // Nothing opens to the sky here: the plain height mesh shows the same ground with fewer triangles.
  if (!enclosed && !ops.length) { let open = false; for (let k = 0; k < N && !open; k++) for (let i = 0; i < N && !open; i++) { const h = cols[k * N + i].h0; for (let j = Math.min(ny - 1, Math.floor(h - 0.75 - y0)), q = at(i, 0, k); j > 1; j--) if (seen[q + j]) { open = true; break; } } if (!open) return null; }
  const ground = (x, z) => { const a = Math.min(N - 2, Math.floor(x + 1)), b = Math.min(N - 2, Math.floor(z + 1)), u = x + 1 - a, v = z + 1 - b, q = b * N + a; return (cols[q].h0 * (1 - u) + cols[q + 1].h0 * u) * (1 - v) + (cols[q + N].h0 * (1 - u) + cols[q + N + 1].h0 * u) * v; };
  const map = new Int32Array(D.length).fill(-1), pos = [], nor = [], shown = [], hid = [];
  const vert = (i, j, k) => {
    const id = at(i, j, k); if (map[id] >= 0) return map[id]; let sx = 0, sy = 0, sz = 0, cnt = 0; const v = [D[id], D[id + ny], D[id + 1], D[id + ny + 1], D[id + N * ny], D[id + N * ny + ny], D[id + N * ny + 1], D[id + N * ny + ny + 1]];
    for (const [a, b, X, Y, Z, dx, dy, dz] of EDGES) if ((v[a] > 0) !== (v[b] > 0)) { const t = v[a] / (v[a] - v[b]); sx += X + dx * t; sy += Y + dy * t; sz += Z + dz * t; cnt++; }
    const gx = v[1] + v[3] + v[5] + v[7] - v[0] - v[2] - v[4] - v[6], gy = v[2] + v[3] + v[6] + v[7] - v[0] - v[1] - v[4] - v[5], gz = v[4] + v[5] + v[6] + v[7] - v[0] - v[1] - v[2] - v[3], l = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1);
    let X = i - 1 + sx / cnt, Y = y0 + j + sy / cnt, Z = k - 1 + sz / cnt;
    // Cells on the border move onto it, along the slope, so the column meets plain squares without a gap.
    if (i === 0 || i === RES || k === 0 || k === RES) { const bx = i === 0 ? 0 : i === RES ? RES : X, bz = k === 0 ? 0 : k === RES ? RES : Z, a = ground(X, Z); if (Math.abs(Y - a) < 1.5) Y += ground(bx, bz) - a; X = bx; Z = bz; }
    map[id] = pos.length / 3; pos.push(X, Y, Z); nor.push(-gx * l, -gy * l, -gz * l); return map[id];
  };
  const quad = (i, j, k, axis, flip, vis) => {
    if (!vis && !enclosed) return; const L = vis ? shown : hid, a = axis === 0 ? vert(i, j - 1, k - 1) : axis === 1 ? vert(i - 1, j - 1, k) : vert(i - 1, j, k - 1), b = axis === 0 ? vert(i, j, k - 1) : axis === 1 ? vert(i, j - 1, k) : vert(i - 1, j, k), c = vert(i, j, k), d = axis === 0 ? vert(i, j - 1, k) : axis === 1 ? vert(i - 1, j, k) : vert(i, j, k - 1);
    if (flip) L.push(a, c, b, a, d, c); else L.push(a, b, c, a, c, d); };
  for (let k = 1; k <= RES; k++) for (let i = 1; i <= RES; i++) for (let j = 1; j < ny - 1; j++) {
    const p = at(i, j, k), s = D[p] > 0; let q = p + ny; if (D[q] > 0 !== s) quad(i, j, k, 0, !s, seen[s ? q : p]);
    q = p + N * ny; if (D[q] > 0 !== s) quad(i, j, k, 1, !s, seen[s ? q : p]);
    q = p + 1; if (D[q] > 0 !== s) quad(i, j, k, 2, !s, seen[s ? q : p]);
  }
  const vn = pos.length / 3, o = { nrm: new Int8Array(vn * 4), col: new Uint8Array(vn * 4), mat: new Uint8Array(vn * 4) }, nr = [0, 0, 0], tones = new Array(N * N);
  for (let e = 0; e < vn; e++) {
    const px = pos[e * 3], py = pos[e * 3 + 1], pz = pos[e * 3 + 2], i = clamp(Math.round(px + 1), 0, N - 1), k = clamp(Math.round(pz + 1), 0, N - 1), q = k * N + i, c = cols[q]; nr[0] = nor[e * 3]; nr[1] = nor[e * 3 + 1]; nr[2] = nor[e * 3 + 2];
    let open = c.h; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = i + a, Y = k + b; if (X >= 0 && Y >= 0 && X < N && Y < N) open = Math.min(open, cols[Y * N + X].h); }
    const dep = c.h0 - py, sky = py >= open - 1.6 ? 1 : 1 / (1 + 0.3 * (open - 1.6 - py)); const wx = x0 + i - 1, wz = z0 + k - 1;
    if (tones[q] === undefined) { Object.assign(world.S, c); tones[q] = world.landBiome(wx, wz, 1); }
    if (dep < 1.7 && nr[1] > 0.3) paint(world, wx, wz, 1, nr[1], tones[q], c);
    else {
      // Soil, with a little of what the land is made of here, and below it bare rock. The pick asks the same question (mortal/ore.js).
      const wob = world.n2(world.s2 + 60, wx, wz, 23) * 3, n = Math.floor((py + wob) / 3.2) & 3, hard = rocky(world, wx, wz, dep), f = 0.9 + 0.2 * hash2(hashInt(world.s2, Math.round(py)), wx, wz), s = BIOMES[tones[q]].side, own = 0.18 + 0.67 * smooth(2, 0.8, dep), tone = [0, 1, 2].map((e) => { const soil = SOILS[n][e] + (s[e] - SOILS[n][e]) * own; return (soil + (STONE[n][e] - soil) * hard) * f; });
      out.r = tone[0]; out.g = tone[1]; out.b = tone[2]; out.w0 = 0; out.w1 = 0.25 + 0.75 * hard; out.w2 = 0.75 * (1 - hard); out.glow = 0; for (const p of deep) if (p.k !== 'mine' && py > p.y0 - 0.8 && py < p.y1 + 0.8 && partDist(p, x0 + px, py, z0 + pz) < 0.7) { const c = p.k === 'grotto' ? (nr[1] > 0.7 ? [206, 190, 150] : [78, 108, 116]) : p.k === 'crypt' ? (nr[1] > 0.7 ? [150, 142, 136] : [122, 114, 116]) : nr[1] > 0.7 ? [126, 142, 146] : [96, 112, 122], b = 0.84 + 0.24 * hash2(11, Math.round((wx + (Math.round(py) & 1)) / 2), Math.round(py) * 7 + Math.round(wz / 2)); out.r = c[0] * b; out.g = c[1] * b; out.b = c[2] * b; out.w1 = 0.6; break; }
      if (py < world.floor + 0.8) { const F = world.wrap ? [92, 40, 26] : CARD; out.r = F[0]; out.g = F[1]; out.b = F[2]; out.w1 = 0.2; if (world.wrap) out.glow = 1; }
    } put(o, e, nr, clamp(sky * 255, 26, 255));
  }
  const Big = vn > 65535 ? Uint32Array : Uint16Array, idx = new Big(shown.length + hid.length); idx.set(shown); idx.set(hid, shown.length);
  // From afar its shadow is cast by a coarse sheet over the ground.
  let cast = null; if (!enclosed) { const g = RES / 2 + 1; cast = new Float32Array(g * g * 3); for (let k = 0; k < g; k++) for (let i = 0; i < g; i++) { const e = (k * g + i) * 3; cast[e] = i * 2; cast[e + 1] = cols[(k * 2 + 1) * N + i * 2 + 1].h - 0.35; cast[e + 2] = k * 2; } }
  // How high it is solid without a gap (render/sight.js): not at all where daylight goes down into it, or where somebody dug.
  const low = new Float32Array(64).fill(1e9), b4 = RES / 8; for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const h = Math.min(cols[k * N + i].h, cols[k * N + i].h0), q = at(i, 0, k); let y = h - 0.7; for (let j = Math.min(ny - 1, Math.floor(h - 0.75 - y0)); j > 1; j--) if (seen[q + j] || (ops.length && D[q + j] < 0)) { y = -1e9; break; } for (let b = Math.max(0, Math.ceil((k - 2) / b4) - 1); b <= Math.min(7, Math.floor(k / b4)); b++) for (let a = Math.max(0, Math.ceil((i - 2) / b4) - 1); a <= Math.min(7, Math.floor(i / b4)); a++) if (y < low[b * 8 + a]) low[b * 8 + a] = y; }
  return { low, lit, pos: Float32Array.from(pos), nrm: o.nrm, col: o.col, mat: o.mat, idx, hidden: shown.length, H, W, F, bottom: y0, cast };
}
// cube edges: corner a, corner b, start xyz, direction xyz. Corner bits: 1 = x, 2 = y, 4 = z
const EDGES = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) EDGES.push([a, a | b, a & 1, (a >> 1) & 1, (a >> 2) & 1, b === 1 ? 1 : 0, b === 2 ? 1 : 0, b === 4 ? 1 : 0]);
