// Things that can be attached to a body. Each one looks at the untouched body it is put on and picks its own place and
// measure; from then on it follows the body like the parts the creature was born with. twist: what the second slider does.
import { clamp } from '../core/noise.js';
export const HEADED = new Set(['ears', 'flap', 'horn', 'antlers', 'trunk', 'frill', 'crest', 'comb', 'beak', 'beard', 'feelers', 'armour', 'mane']);
const IVORY = [228, 216, 188], KERATIN = [112, 94, 74];
// Measures of a body: head length, its half width and height at the brow, trunk length, half width and height, and colours.
const size = (P) => { const b = P.base, st = b.head.st, S = b.spine, i = Math.min(1, st.length - 1), l = st[st.length - 1][0] || 0.1, big = S.reduce((q, s) => (s[3] > q[3] ? s : q)), L = S[S.length - 1][0] - S[0][0], mark = P.col.mark || P.col.back.map((v) => v * 0.6), z = (S[0][0] + S[S.length - 1][0]) / 2, neck = (b.neck || []).length ? b.neck[b.neck.length - 1] : S[S.length - 1]; return { l, w: st[i][2], g: st[i][3], y: st[i][1], d: st[i][0], L, W: big[2], H: big[3], Y: big[1], z, S, mark, back: P.col.back, belly: P.col.belly || P.col.back, tip: st[st.length - 1], nr: Math.max(neck[2], neck[3]), on: (f) => share(layout(b), 1, f) }; };
// How many rings the skin has along tail, trunk and neck (as body.js lays them), and the way between a share of the whole
// and a spot on one of the three.
export const layout = (g) => { const r = g.rings || 1, t = (g.tail || []).length, n = (g.neck || []).length; return [t ? Math.max(2, Math.round((t + 1) * r)) : 0, Math.max(2, Math.round((g.spine.length - 1) * 1.25 * r)), n ? Math.max(2, Math.round(n * 1.4 * r)) : 0]; };
export const local = ([t, s, n], q) => { const i = q * (t + s + n); return i < t ? [0, i / t] : i <= t + s ? [1, (i - t) / s] : [2, (i - t - s) / n]; };
export const share = ([t, s, n], part, q) => { const i = part === 0 ? (t ? q * t : 0) : part === 1 ? t + q * s : t + s + (n ? q * n : 0); return clamp(i / (t + s + n), 0, 1); };
export const EXTRAS = {
  ears: { name: 'Ears', k: 'ears', make: (q) => ({ at: [q.d * 0.4, q.y + q.g * 0.8, q.w * 0.6], l: q.l * 0.42, w: q.l * 0.24, out: 0.35, lean: 0.1, in: [220, 180, 160] }), twist: 'Spread' },
  flaps: { name: 'Floppy ears', k: 'flap', make: (q) => ({ at: [q.d, q.y, q.w * 0.92], l: q.l * 0.62 }) },
  horns: { name: 'Horns', k: 'horn', make: (q) => ({ at: [q.d, q.y + q.g * 0.8, q.w * 0.55], l: q.l * 0.75, r: q.l * 0.085, up: 1.1, bend: 1, out: 0.5, seg: 5, col: IVORY }), twist: 'Curl' },
  spiral: { name: 'Ram horns', k: 'horn', make: (q) => ({ at: [q.d * 0.8, q.y + q.g * 0.75, q.w * 0.6], l: q.l * 1.5, r: q.l * 0.13, up: 2.2, bend: 5, out: 0.35, seg: 8, col: KERATIN }), twist: 'Curl' },
  nose: { name: 'Nose horn', k: 'horn', make: (q) => ({ at: [q.l * 0.78, q.tip[1] + q.tip[3] * 0.8 + q.g * 0.12, 0], one: true, l: q.l * 0.6, r: q.l * 0.11, up: 1.15, bend: 0.5, seg: 4, col: KERATIN }), twist: 'Curl' },
  unicorn: { name: 'Brow horn', k: 'horn', make: (q) => ({ at: [q.d * 1.2, q.y + q.g * 0.85, 0], one: true, l: q.l * 1.1, r: q.l * 0.06, up: 0.75, bend: 0.1, seg: 4, col: [244, 238, 226] }), twist: 'Curl' },
  tusks: { name: 'Tusks', k: 'horn', make: (q) => ({ at: [q.l * 0.7, q.tip[1] - q.g * 0.35, q.w * 0.5], l: q.l * 0.6, r: q.l * 0.06, up: -0.4, bend: 1.3, out: 0.25, seg: 5, col: IVORY }), twist: 'Curl' },
  antlers: { name: 'Antlers', k: 'antlers', make: (q) => ({ at: [q.d * 0.6, q.y + q.g * 0.85, q.w * 0.45], l: q.l * 1.4, r: q.l * 0.055, col: [178, 148, 108] }) },
  palms: { name: 'Broad antlers', k: 'antlers', make: (q) => ({ at: [q.d * 0.6, q.y + q.g * 0.85, q.w * 0.45], l: q.l * 1.7, r: q.l * 0.07, palm: true, col: [196, 166, 122] }) },
  trunk: { name: 'Trunk', k: 'trunk', make: (q) => ({ at: [q.l * 0.9, q.tip[1]], l: q.l * 1.7, r: Math.max(q.tip[2], q.tip[3], q.l * 0.1) }) },
  beak: { name: 'Beak', k: 'beak', make: (q) => ({ at: [q.l * 0.84, q.tip[1]], l: q.l * 0.6, r: Math.max(q.tip[3] * 1.1, q.l * 0.12), hook: 0.7, col: [236, 180, 64] }), twist: 'Hook' },
  crest: { name: 'Head crest', k: 'crest', make: (q) => ({ at: [q.d * 0.8, q.y + q.g * 0.6], l: q.l * 0.95, r: q.g * 0.42, rise: 0.45, col: q.mark }), twist: 'Rise' },
  comb: { name: 'Comb', k: 'comb', make: (q) => ({ at: [q.d * 1.2, q.y + q.g * 0.9], l: q.l * 0.34, col: [206, 50, 44] }) },
  frill: { name: 'Frill', k: 'frill', make: (q) => ({ at: [q.d * 0.4, q.y + q.g * 0.1], r: Math.max(q.g, q.w) * 1.9, col: q.mark }) },
  mane: { name: 'Mane', k: 'mane', make: (q) => ({ r: Math.max(q.nr * 1.55, q.g * 1.9), deep: true, col: q.mark }) },
  beard: { name: 'Beard', k: 'beard', make: (q) => ({ at: [q.l * 0.6, q.tip[1] - q.g * 0.5], l: q.l * 0.45, col: q.mark }) },
  feelers: { name: 'Feelers', k: 'feelers', make: (q) => ({ at: [q.d * 1.3, q.y + q.g * 0.8, q.w * 0.3], l: q.l * 0.9, r: q.l * 0.04, col: q.mark }) },
  mohawk: { name: 'Crested neck', k: 'crestmane', make: (q) => ({ h: 0.55, col: q.mark }) },
  hump: { name: 'Hump', k: 'hump', make: (q) => ({ at: [q.on(0.55)], r: [q.W * 0.7, q.H * 0.75, q.L * 0.2], col: q.back }) },
  plates: { name: 'Back plates', k: 'plates', make: (q) => ({ n: 11, from: q.on(0) * 0.4, to: Math.min(0.97, q.on(1) + 0.05), h: q.H * 1.1, col: q.mark }), twist: 'Breadth' },
  sail: { name: 'Back sail', k: 'sail', make: (q) => ({ from: q.on(0), to: q.on(0.95), h: q.H * 2.4, col: q.mark }), twist: 'Shape' },
  spikes: { name: 'Spikes', k: 'spikes', make: (q) => ({ n: 7, from: q.on(0) * 0.6, to: q.on(0.95), l: q.H * 0.8, r: q.H * 0.16, side: 1, col: IVORY }), twist: 'Side' },
  shell: { name: 'Shell', k: 'shell', make: (q) => ({ at: [q.z, q.Y + q.H * 0.05], r: [q.W * 1.4, q.H * 1.45, q.L * 0.6], col: [120, 96, 58], pat: [156, 128, 74], rim: [128, 106, 62], bump: 0.03 }) },
  ribs: { name: 'Armour rings', k: 'ribs', make: (q) => ({ l: q.L * 0.075, w: 1.25, col: q.mark }) },
  wool: { name: 'Wool', k: 'wool', make: (q) => ({ r: Math.max(q.H, q.W) * 0.72, col: [240, 232, 214] }) },
  shag: { name: 'Shaggy coat', k: 'shag', make: (q) => ({ l: 1, col: q.back }) },
  feathers: { name: 'Feathered wings', k: 'wings', make: (q) => ({ kind: 'bird', at: [q.z + q.L * 0.24, q.Y + q.H * 0.55, q.W * 0.6], span: q.L * 1.7, chord: q.L * 0.55, rake: 0.9, kink: 0.4, col: q.back, under: q.belly, tip: q.mark }), twist: 'Breadth' },
  leather: { name: 'Leather wings', k: 'wings', make: (q) => ({ kind: 'skin', at: [q.z + q.L * 0.24, q.Y + q.H * 0.55, q.W * 0.6], span: q.L * 1.9, chord: q.L * 0.62, rake: 1.4, kink: 0.5, col: q.back, under: q.mark }), twist: 'Breadth' },
  glassy: { name: 'Insect wings', k: 'wings', make: (q) => ({ kind: 'bug', at: [q.z + q.L * 0.2, q.Y + q.H * 0.9, q.W * 0.4], span: q.L * 1.5, chord: q.L * 0.3, col: [196, 224, 226], under: [196, 224, 226] }), twist: 'Breadth' },
  fins: { name: 'Side fins', k: 'paddles', make: (q) => ({ at: [q.z + q.L * 0.22, q.Y - q.H * 0.25, q.W * 0.85], l: q.L * 0.42, w: q.L * 0.2, sweep: 0.5, col: q.back }), twist: 'Droop' },
  dorsal: { name: 'Back fin', k: 'dorsal', make: (q) => ({ t: q.on(0.6), h: q.H * 1.3, l: q.L * 0.3, sweep: 0.45, col: q.back }), twist: 'Sweep' },
  fluke: { name: 'Tail fin', k: 'fluke', tail: true, make: (q) => ({ l: q.L * 0.3, w: q.H * 1.6, col: q.back }) },
  fan: { name: 'Tail fan', k: 'fan', make: (q) => ({ l: q.L * 0.6, w: 0.6, up: 0.2, n: 6, col: q.mark, alt: q.back }), twist: 'Spread' },
  tuft: { name: 'Tail tuft', k: 'tuft', tail: true, make: (q) => ({ r: q.H * 0.28, col: q.mark }) },
  club: { name: 'Tail club', k: 'club', tail: true, make: (q) => ({ r: q.H * 0.45, col: [130, 108, 80] }) },
  manylegs: { name: 'Many small legs', k: 'crawlers', make: (q) => ({ n: 9, l: Math.max(q.W, q.H) * 0.9, r: q.H * 0.11, bones: true, col: q.mark }) },
};
export const extraOf = (e) => (e.x ? EXTRAS[e.x] : Object.values(EXTRAS).find((q) => q.k === e.k)) || { name: { stubs: 'Small wings', armour: 'Head armour' }[e.k] || e.k, k: e.k };
// Puts one more thing on a plan. A tail part brings a tail along.
export function addExtra(P, x) { const E = EXTRAS[x], q = size(P), p = E.make(q); for (const k of Object.keys(p)) if (p[k] === undefined) delete p[k]; if (E.tail && !(P.m.tail > 0.04)) P.m.tail = 1; if (E.k === 'wings') P.parts = P.parts.filter((e) => e.k !== 'wings'); P.parts.push({ k: E.k, x, p: { k: E.k, ...p }, s: 1, e: 0 }); if (E.k === 'crawlers' && !(P.m.pairs > 0) && P.life.realm === 'land') P.m.pairs = 0; return P; }
// The second slider, from -1 to 1.
export function bend(p, e) {
  const v = e.e || 0; if (!v) return p; switch (p.k) { case 'horn': p.bend = (p.bend || 0) + v * 1.8; break; case 'ears': p.out = clamp((p.out === undefined ? 0.5 : p.out) + v * 0.6, -0.1, 1); break; case 'beak': p.hook = clamp((p.hook || 0) + v, -0.6, 1.8); break; case 'crest': p.rise = (p.rise || 0.42) + v * 0.6; break; case 'plates': p.w = (p.w || 0.48) * (1 + v * 0.6); break; case 'sail': p.pow = clamp((p.pow || 0.6) * Math.pow(3, v), 0.15, 2.4); break; case 'spikes': if (!p.tail) p.side = clamp((p.side === undefined ? 0.8 : p.side) - v * 0.8, 0.05, 1.5); break; case 'wings': p.chord *= 1 + v * 0.6; break; case 'paddles': p.drop = (p.drop === undefined ? 0.35 : p.drop) + v * 0.7; break; case 'dorsal': p.sweep = (p.sweep || 0.3) + v * 0.6; break; case 'fan': p.w = clamp((p.w || 0.5) * (1 + v * 0.8), 0.1, 1.5); break; default: } return p;
}
