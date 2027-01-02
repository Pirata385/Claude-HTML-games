// What grows under water, and where. Depth decides first: sunlit down to 12 m, dim to 30, dark below that. Then the climate:
// corals want it warm, forests of kelp cool; sand between them carries meadows of seagrass. Lakes and rivers have plants of
// their own. All of it is chance that depends on the place alone, so every level of detail and every visit agrees.
import { P } from '../plants/types.js';
import { clamp, smooth } from '../core/noise.js';
import { SUNLIT, DUSKY } from '../world/seabed.js';
const HUES = { coral: [[238, 112, 150], [126, 204, 112], [214, 164, 84], [176, 126, 226], [250, 146, 70], [84, 204, 196], [236, 218, 178], [226, 84, 92]], stone: [[186, 140, 92], [150, 176, 96], [214, 184, 132], [170, 112, 120], [120, 168, 158]], star: [[62, 96, 226], [240, 128, 48], [214, 58, 62], [244, 204, 96]], feather: [[146, 30, 46], [40, 120, 74], [236, 196, 62], [58, 52, 70]], anemone: [[168, 116, 220], [96, 206, 190], [236, 150, 176], [220, 226, 150]], weed: [[178, 62, 74], [104, 166, 62], [156, 128, 52], [66, 132, 88]], fan: [[214, 72, 150], [244, 168, 60], [132, 76, 190], [226, 92, 60]], sponge: [[246, 196, 60], [170, 92, 190], [232, 112, 66], [110, 180, 206]] };
const LISTS = {
  reef: [[P.STAG, 5], [P.BRAIN, 3.6], [P.TABLE, 3], [P.TUBE, 1.4], [P.ANEMONE, 1.2], [P.FAN, 1]], wall: [[P.FAN, 4], [P.TUBE, 2.4], [P.TABLE, 2], [P.BRAIN, 1.2]], dim: [[P.FAN, 3], [P.TUBE, 2.6], [P.BRAIN, 1], [P.ROCK, 2]], cool: [[P.TUBE, 1.4], [P.ROCK, 2.4], [P.ANEMONE, 1.4], [P.WEED, 2]], dark: [[P.GLOW, 6], [P.ROCK, 2], [P.TUBE, 0.6]],
  floor: [[P.WEED, 2.4], [P.ANEMONE, 1.8], [P.FEATHER, 1.7], [P.STAG, 1.7], [P.STAR, 0.8], [P.BRAIN, 1], [P.TUBE, 0.7]], chill: [[P.WEED, 5], [P.STAR, 0.8], [P.ANEMONE, 0.8], [P.ROCK, 0.8]], low: [[P.FEATHER, 2], [P.STAR, 1], [P.TUBE, 1], [P.ROCK, 1]],
};
const TINT = { [P.STAG]: 'coral', [P.BRAIN]: 'stone', [P.TABLE]: 'stone', [P.FAN]: 'fan', [P.TUBE]: 'sponge', [P.ANEMONE]: 'anemone', [P.STAR]: 'star', [P.FEATHER]: 'feather', [P.WEED]: 'weed' };
export const SEA_LIFE = new Set([P.STAG, P.BRAIN, P.TABLE, P.FAN, P.TUBE, P.ANEMONE, P.STAR, P.FEATHER, P.KELP, P.SEAGRASS, P.WEED, P.GLOW, P.BOMMIE]), SMALL = new Set([P.ANEMONE, P.STAR, P.FEATHER, P.SEAGRASS, P.WEED]), FRESH = new Set([P.PONDWEED, P.LILY]);
const pick = (list, h) => { let s = 0; for (const q of list) s += q[1]; h *= s; for (const q of list) { h -= q[1]; if (h <= 0) return q[0]; } return list[0][0]; };
// How much of a place belongs to corals, kelp, meadows or pondweed, each 0..1. d: depth in metres, warm: -1..1, salt: is it the sea?
export function growth(world, x, z, d, warm, salt) {
  const n = (s, w) => world.n2(world.s2 + 700 + s, x, z, w); if (!salt) { const k = smooth(0.45, 0.9, d) * smooth(-0.6, -0.25, warm); return { coral: 0, kelp: 0, meadow: 0, pond: k * smooth(-0.25, 0.3, n(5, 26)) * (1 - smooth(6, 10, d)), lily: k * smooth(0.1, 0.4, n(6, 19)) * (1 - smooth(2.2, 3.4, d)) }; }
  const heat = smooth(-0.1, 0.16, warm), coral = heat * smooth(-0.06, 0.34, n(0, 48) + 0.45 * n(1, 15)) * smooth(1, 2.6, d) * (1 - 0.9 * smooth(SUNLIT, 27, d)), kelp = (1 - smooth(-0.02, 0.24, warm)) * smooth(-0.9, -0.55, warm) * smooth(-0.02, 0.3, n(3, 50)) * smooth(3.6, 6, d) * (1 - smooth(18, 25, d));
  return { coral, kelp, meadow: smooth(0.02, 0.36, n(2, 58)) * clamp(1 - coral * 2.2, 0, 1) * smooth(0.5, 1.3, d) * (1 - smooth(7, 13, d)) * smooth(-0.8, -0.4, warm), pond: 0, lily: 0 };
}
// The colour of the ground itself: [r, g, b, how much], or null where it stays sand.
export function bedColor(world, x, z, d, warm, salt) {
  if (!salt) return [96, 88, 62, 0.45 * smooth(0.8, 4, d)]; const g = growth(world, x, z, d, warm, true), q = Math.max(g.coral, g.kelp * 0.9), ooze = smooth(SUNLIT, DUSKY + 8, d); if (ooze > 0.02 && ooze >= q) return [112, 116, 118, 0.8 * ooze]; if (q > 0.04) return g.coral > g.kelp ? [150, 118, 104, 0.72 * q] : [96, 92, 74, 0.78 * q]; return g.meadow > 0.1 ? [150, 156, 92, 0.45 * g.meadow] : null;
}
// Called for a square with water in it. lattice and add are those of tile.js. small: the near squares also carry the little things.
export function growUnder(world, { lattice, add, taken, packRGB, tintOf, step, T, lean }) {
  const own = world.m.params.planet || {}; if (own.dead || own.molten || own.kind === 'lava' || world.dry) return;
  const seat = (x, z) => { const S = world.sample(x, z, 1), h = S.h, w = S.water, i = S.mi, bank = S.bank; if (!(w > h + 0.45) || world.open(x, z) || (world.deep && world.deep.caves && world.deep.mouth(x, h, z))) return null; const s = { h, w, d: w - h, warm: world.m.T[i] / 127, salt: w < 0.05 && !(bank > 0.02), still: !(bank > 0.02) }, hx = world.height(x + 1, z, 1) - h, hz = world.height(x, z + 1, 1) - h; s.steep = Math.hypot(hx, hz); s.face = Math.atan2(hx, -hz); if (step > 1) { s.h = world.sample(x, z, step).h; if (s.w - s.h < 0.3) return null; } return s; };
  const tone = (t, u, q) => { const l = HUES[TINT[t]]; if (!l) return tintOf(t, u); const patch = Math.floor(((u * 7.31 + q * 3.7) % 1) * 2.2), c = l[(Math.abs(world.m.seed) + Math.floor(u * 97) * (patch ? 1 : 0) + Math.floor(q * 31) % 3) % l.length], f = 0.9 + 0.2 * ((u * 53) % 1); const [r, g, b] = own.leaf ? lean(c, own.leaf) : c; return packRGB(r * f, g * f, b * f); };
  const put = (t, s, x, z, scale, u, q, sink = 0.06) => add(t, x, s.h - sink, z, scale, t === P.FAN && s.steep > 0.5 ? s.face : u * 40, -1, tone(t, u, q), q);
  lattice(2.4, T > 64 ? 1 : 0, 720, (x, z, r, q, t, u) => {
    const s = seat(x, z); if (!s || s.steep > 2.6 || taken(x, z, 0, 0.8)) return; const g = growth(world, x, z, s.d, s.warm, s.salt), size = 0.78 + 0.5 * u;
    if (!s.salt) { if (q < g.lily * 0.5 && s.still) add(P.LILY, x, s.w + 0.03, z, size, u * 40, -1, tintOf(P.LILY, u), q); else if (q < g.pond * 0.8) add(P.PONDWEED, x, s.h - 0.05, z, Math.min(size * 1.25, (s.d - 0.1) / 1.9), u * 40, -1, tintOf(P.PONDWEED, u), q); return; }
    if (q < g.coral * 0.86) { if (t < 0.09 && s.d > 4.4 && s.steep < 1.2) { put(P.BOMMIE, s, x, z, Math.min(size * 1.2, (s.d - 1.4) / 2.6), u, q, 0.35); return; } const k = pick(s.steep > 1 ? LISTS.wall : LISTS.reef, (t * 7.7) % 1); put(k, s, x, z, size * (k === P.FAN || k === P.TABLE ? 1 : 0.82 + 0.5 * ((t * 31) % 1)), u, q); return; }
    if (q < g.kelp * 0.8) { add(P.KELP, x, s.h - 0.1, z, clamp((s.d - 0.5) / 10 * (0.72 + 0.34 * u), 0.3, 1.9), u * 40, -1, tintOf(P.KELP, u), q); return; }
    const some = s.d > DUSKY ? 0.13 : s.d > SUNLIT ? 0.17 : 0.035 + 0.05 * g.kelp; if (1 - q < some) put(pick(s.d > DUSKY ? LISTS.dark : s.warm > 0 ? LISTS.dim : LISTS.cool, t), s, x, z, size, u, q);
  });
  if (T <= 32) lattice(1.3, 0, 760, (x, z, r, q, t, u) => {
    const s = seat(x, z); if (!s || s.steep > 2.2 || taken(x, z, 0, 0.3)) return; const g = growth(world, x, z, s.d, s.warm, s.salt), size = 0.78 + 0.5 * u; if (!s.salt) { if (q < g.pond * 0.3) add(P.WEED, x, s.h - 0.05, z, size * 0.7, u * 40, -2, tintOf(P.PONDWEED, u), q); return; }
    if (q < g.meadow * 0.95) { add(P.SEAGRASS, x, s.h - 0.03, z, size, u * 40, -2, tintOf(P.SEAGRASS, u), q); return; } const much = Math.max(g.coral * 0.55, g.kelp * 0.4, s.d > DUSKY ? 0.02 : s.d > SUNLIT ? 0.05 : 0.03); if (1 - q < much) { const k = pick(s.d > SUNLIT + 6 ? LISTS.low : g.coral > 0.05 || s.warm > 0.1 ? LISTS.floor : LISTS.chill, t); put(k, s, x, z, size * (SMALL.has(k) ? 1 : 0.42), u, q); }
  });
}
