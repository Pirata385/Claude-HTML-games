// What the ground holds: soil down to a certain depth, then rock, and in both of them veins of ore. A vein is a handful of
// boulders with the ore in them. Page and workers ask the same functions, so what one sees is what a pick brings out.
// Where those boulders come to light is worked out in lodes.js. Pure numbers.
import { hashInt } from '../core/rng.js';
import { smooth } from '../core/noise.js';
// c: its colour, from, to: depth in metres where it is found, core: from here on it is as common as it gets, above that rare (the
// better ores want to be dug for), w: how common, tier: weakest pick that breaks it. geode: a
// closed stone that gives nothing until it is broken open. late: lies in veins of its own (see veinOf). lot: [boulders in a
// vein, from, to, how much is in one, from, to]. few: it keeps to its own number of boulders; all others have one to five. thin: the share of its veins that hold nothing after
// all; the others stay where they are. lit: shines by itself, and its
// colour falls on the rock around it, so many metres far. crest: large crystals, turned to where somebody can stand.
export const ORES = {
  coal: { n: 'Coal', c: [44, 42, 48], from: 1.5, to: 40, w: 3.2, tier: 0 }, copper_ore: { n: 'Copper', c: [206, 112, 62], from: 1.5, to: 26, w: 2.6, tier: 0 }, tin_ore: { n: 'Tin', c: [196, 200, 206], from: 2, to: 30, w: 1.9, tier: 0 }, iron_ore: { n: 'Iron', c: [168, 78, 52], from: 7, core: 16, to: 70, w: 3, tier: 1 }, silver_ore: { n: 'Silver', c: [226, 232, 244], from: 14, core: 28, to: 80, w: 1.1, tier: 1 }, gold_ore: { n: 'Gold', c: [250, 200, 70], from: 20, core: 36, to: 120, w: 1, tier: 2 }, gem: { n: 'Gems', c: [92, 226, 190], from: 26, core: 42, to: 160, w: 0.7, tier: 3, thin: 0.25, lot: [1, 1, 4, 9], few: 1 }, crystal: { n: 'Crystal', c: [178, 130, 250], from: 12, core: 26, to: 120, w: 0.8, tier: 2, thin: 0.2, geode: 1 },
  lead_ore: { n: 'Lead', c: [122, 128, 152], from: 8, core: 18, to: 60, w: 2.2, tier: 1, late: 1 }, titanium_ore: { n: 'Titanium', c: [206, 212, 226], from: 14, core: 28, to: 80, w: 2, tier: 2, late: 1 }, cobalt_ore: { n: 'Cobalt', c: [70, 104, 236], from: 20, core: 36, to: 90, w: 1.7, tier: 2, late: 1 }, chromium_ore: { n: 'Chromium', c: [216, 236, 240], from: 22, core: 38, to: 100, w: 1.5, tier: 2, late: 1 }, platinum_ore: { n: 'Platinum', c: [240, 234, 214], from: 26, core: 42, to: 110, w: 1.3, tier: 2, late: 1, lot: [3, 5, 4, 7] }, tungsten_ore: { n: 'Tungsten', c: [150, 150, 168], from: 30, core: 44, to: 120, w: 1.5, tier: 3, late: 1, lot: [3, 6, 4, 8] },
  corblue_ore: { n: 'Blue corundum', c: [84, 132, 255], from: 32, core: 46, to: 130, w: 0.9, tier: 4, late: 1, lot: [2, 4, 3, 7], few: 1 }, corred_ore: { n: 'Red corundum', c: [255, 74, 96], from: 32, core: 46, to: 130, w: 0.9, tier: 4, late: 1, lot: [2, 4, 3, 7], few: 1 }, nephrite_ore: { n: 'Nephrite', c: [104, 196, 132], from: 34, core: 48, to: 140, w: 0.9, tier: 4, late: 1, lot: [2, 4, 3, 7], few: 1 }, vesperite_ore: { n: 'Vesperite', c: [84, 150, 255], from: 40, core: 52, to: 200, w: 1.2, tier: 4, late: 1, lot: [2, 3, 3, 6], few: 1, lit: 7, crest: 1 }, dawndosite_ore: { n: 'Dawndosite', c: [255, 156, 56], from: 40, core: 52, to: 200, w: 1.2, tier: 4, late: 1, lot: [2, 3, 3, 6], few: 1, lit: 7, crest: 1 },
  // The Calorisites: stones that grow hot beside others of their kind.
  emberite: { n: 'Emberite', c: [255, 72, 52], from: 4, to: 40, w: 2, tier: 0, late: 1, lot: [4, 7, 4, 9], lit: 3 }, incendite: { n: 'Incendite', c: [255, 146, 40], from: 12, core: 24, to: 52, w: 1.7, tier: 1, late: 1, lot: [4, 6, 4, 7], lit: 3.4 }, ignisite: { n: 'Ignisite', c: [64, 140, 255], from: 20, core: 34, to: 70, w: 1.4, tier: 2, late: 1, lot: [3, 5, 3, 6], lit: 3.8 }, thermorite: { n: 'Thermorite', c: [70, 236, 110], from: 28, core: 42, to: 90, w: 1.1, tier: 2, late: 1, lot: [2, 4, 2, 4], few: 1, lit: 4.2 }, ardorite: { n: 'Ardorite', c: [255, 96, 196], from: 36, core: 48, to: 110, w: 0.9, tier: 3, late: 1, lot: [2, 3, 2, 3], few: 1, lit: 4.6 }, pyrodite: { n: 'Pyrodite', c: [255, 250, 236], from: 44, core: 54, to: 200, w: 1.5, tier: 3, late: 1, lot: [1, 2, 1, 2], few: 1, lit: 5.5 },
};
export const PICKS = ['stone', 'bronze', 'iron', 'steel', 'tungsten'];
// ---- soil and rock
export const SOIL = 11; // metres of brown earth under the grass; below it is grey rock
// 0: soil, 1: rock, between: where one turns into the other. dep: metres below the grass.
export const rocky = (w, x, z, dep) => (dep < SOIL - 0.9 ? 0 : dep > SOIL + 0.9 ? 1 : smooth(-0.5, 0.5, dep - SOIL + 0.4 * w.n2(w.s2 + 61, w.at(x), w.at(z), 9)));

// ---- veins. The ground is divided into large cells; some of them hold one, a crooked lens: long one way, thin another.
// The ores of the second kind (late) came later. Their veins lie where the first ones left a cell empty, so that nothing
// anybody has already found in a box is something else now.
export const CELL = 11; const EARLY = Object.keys(ORES).filter((k) => !ORES[k].late), LATE = Object.keys(ORES).filter((k) => ORES[k].late);
export function veinOf(seed, i, j, k) {
  const h = hashInt(seed ^ 0x51ab, i, j, k), late = (h & 255) > 104; if (late && (hashInt(seed ^ 0x7c3d, i, j, k) & 255) > 80) return null; const u = (n) => ((hashInt(seed + n, i, j, k) & 0xffff) / 65536), r = 2 + u(1) * 1.5, m = r + 0.6, a = u(5) * 3.1416;
  return { id: h, late, key: `${i}.${j}.${k}`, u, r, x: (i * CELL) + m + u(2) * (CELL - 2 * m), y: (j * CELL) + m + u(3) * (CELL - 2 * m), z: (k * CELL) + m + u(4) * (CELL - 2 * m), c: Math.cos(a), s: Math.sin(a) };
}
// What belongs into it, by the depth of its middle. Null where it is too near the grass for anything.
export function oreAt(v, depth) {
  const mid = Math.max(1.6, depth), KEYS = v.late ? LATE : EARLY; let sum = 0; const w = KEYS.map((n) => { const o = ORES[n], g = mid < o.from ? 0 : mid > o.to ? Math.max(0, 1 - (mid - o.to) / 40) : Math.min(1, 0.35 + (mid - o.from) / 12); sum += g * o.w; return g * o.w; }); if (sum <= 0) return null; let t = v.u(6) * sum; for (let n = 0; n < KEYS.length; n++) { t -= w[n]; if (t <= 0) return KEYS[n]; } return null;
}
// How many veins of an ore there are at a depth, for every one that there could be: few where it begins, all of them from its core
// on. down: metres from the grass to the floor of the world, so that a flat box has some of everything as well.
export function wealth(k, depth, down = 1e9) { const o = ORES[k], core = Math.min(o.core || 0, down - 12); if (!(core > o.from) || depth >= core) return 1; const f = Math.max(0, (depth - o.from) / (core - o.from)); return 0.3 + 0.7 * f * f; }
// What it really holds: nothing for some of the rare ones, and for many that lie too high.
export function kindOf(v, depth, down) { const k = oreAt(v, depth); return !k || ORES[k].thin > v.u(77) || v.u(78) > wealth(k, Math.max(1.6, depth), down) ? null : k; }
// Two veins of the same ore side by side would be one large one: of such a pair only the first stays. kind(v): what another one holds
export function crowded(seed, v, k, kind) { const [i, j, m] = v.key.split('.').map(Number); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { if (!a && !b && !c) continue; const q = veinOf(seed, i + a, j + b, m + c); if (q && q.late === v.late && (q.id < v.id || (q.id === v.id && q.key < v.key)) && Math.hypot(q.x - v.x, q.y - v.y, q.z - v.z) < q.r + v.r + 3 && kind(q) === k) return true; } return false; }
// How many boulders: two or three as a rule, never more than five.
const HEAPS = [0.12, 0.48, 0.8, 0.93];
export function heap(v, kind) { const o = kind ? ORES[kind] : null, L = o && o.lot, u = v.u(7); if (o && o.few) return L[0] + Math.floor(u * (L[1] - L[0] + 0.99)); if (o && o.geode) return Math.min(5, 4 + Math.floor(u * 3.6)); let n = 1; for (const h of HEAPS) if (u > h) n++; return n; }
// The boulders of a vein, as they lie in the untouched ground: { id, x, y, z, r: radius, full: how much is in it, turn }.
// kind: what the vein holds; some are poorer than others.
export function bouldersOf(v, kind, n = heap(v, kind)) {
  const L = kind && ORES[kind].lot, o = []; for (let t = 0; t < 50 && o.length < n; t++) {
    const e = (m) => v.u(100 + t * 5 + m), a = e(0) * 6.2832, h = e(1) * 2 - 1, f = Math.cbrt(e(2)) * 0.85, q = Math.sqrt(1 - h * h) * f, p = Math.cos(a) * q * v.r * 1.15, w = Math.sin(a) * q * v.r * 0.72, dx = p * v.c - w * v.s, dz = p * v.s + w * v.c, x = v.x + dx, y = v.y + h * f * v.r * 0.65 - dx * 0.3, z = v.z + dz; if (o.some((b) => Math.hypot(b.x - x, b.y - y, b.z - z) < 1.4)) continue; const big = e(3); o.push({ id: `${v.key}.${o.length}`, x, y, z, r: 0.5 + 0.35 * big, full: L ? Math.round(L[2] + (L[3] - L[2]) * big) : Math.round(4 + 5 * big), turn: e(4) * 6.2832 });
  } return o;
}

// ---- what a pick does. Holes grow with it: 1.7 m wide with a stone pick, and about a quarter of a metre more with every better one.
export const BITE = [0.95, 1.1, 1.25, 1.4, 1.55]; // radius in metres
// The hole for a blow at p in the direction d.
export function biteAt(p, d, tier) { const r = BITE[tier], [x, y, z] = p.map((v, e) => v + d[e] * r * 0.45); return { x, y, z, r }; }
// One bite out of the ground. what: 'soil' or 'stone'. tier: of the pick, -1 for bare hands. Soil hardly ever holds a stone.
export function yieldOf(what, tier, rnd = Math.random) { if (tier < 0) return []; if (what === 'soil') return rnd() > 0.97 ? [['stone', 1]] : []; return [['stone', 1 + (rnd() < tier * 0.2 ? 1 : 0)]]; }
// One blow at a boulder: how much ore comes loose, 0 when the pick is too soft for it. Of what is rare, one piece at a time.
const scarce = (k) => !!ORES[k].lot && ORES[k].lot[3] < 7;
export const takeOf = (k, tier, rnd = Math.random, luck = 0) => (tier < ORES[k].tier ? 0 : scarce(k) ? 1 : 1 + (rnd() < 0.15 + 0.2 * tier + luck ? 1 : 0) + (tier > 2 && rnd() < 0.4 ? 1 : 0));
// What lies about when it falls apart.
export const wreckOf = (k, rnd = Math.random) => (ORES[k].geode ? [[k, 3 + Math.floor(rnd() * 4)], ['stone', 1 + Math.floor(rnd() * 2)]] : [[k, 1 + Math.floor(rnd() * (scarce(k) ? 1.5 : 3))], ['stone', 2 + Math.floor(rnd() * 3)]]);
