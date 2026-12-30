// How a beast leaps, and how it strikes with somebody on its back: one way for each kind of body. A horse rears and comes
// down with its hoofs, a cat springs, an elephant swings its trunk. Only sums on the bones: pose.js calls for them, and
// what a blow does to whoever stands there is written beside it (mortal/saddle.js).
import { clamp, lerp, smooth } from '../core/noise.js';
import { SPECIES } from './species.js';
import { GENOMES } from './genomes.js';
import { LOC, POS } from './bones.js';
// secs: how long it takes, hit: at which share of it the blow lands, k: how hard, many: how many it can reach, wide: the
// cosine of how far to the side, far: metres it goes beyond its own length, push, stun: what it does besides
export const WAYS = {
  rear: { n: 'rears up', secs: 1, hit: 0.68, k: 1.15, many: 2, wide: 0.5, far: 0.5, push: 6, stun: 0.9 }, butt: { n: 'lowers its head', secs: 0.75, hit: 0.5, k: 1, many: 1, wide: 0.6, far: 0.4, push: 9, stun: 1 },
  pounce: { n: 'springs', secs: 0.8, hit: 0.52, k: 1, many: 1, wide: 0.5, far: 1.4, push: 3, stun: 0.8 }, swipe: { n: 'swings a paw', secs: 0.85, hit: 0.5, k: 1.05, many: 3, wide: 0, far: 0.4, push: 7, stun: 0.8 },
  trunk: { n: 'swings its trunk', secs: 1.1, hit: 0.6, k: 1.1, many: 3, wide: 0.2, far: 0.8, push: 9, stun: 1.1 }, neck: { n: 'swings its neck', secs: 1.1, hit: 0.56, k: 1.05, many: 4, wide: -0.1, far: 0.4, push: 8, stun: 1 },
  tail: { n: 'swings its tail', secs: 1.1, hit: 0.52, k: 0.9, many: 6, wide: -2, far: 0.6, push: 9, stun: 1 }, bite: { n: 'bites', secs: 0.75, hit: 0.5, k: 1, many: 1, wide: 0.5, far: 0.5, push: 2, stun: 0.5 },
  peck: { n: 'strikes with its beak', secs: 0.6, hit: 0.5, k: 1, many: 1, wide: 0.6, far: 0.3, push: 2, stun: 0.4 }, ram: { n: 'rams', secs: 0.8, hit: 0.5, k: 1, many: 1, wide: 0.5, far: 1, push: 7, stun: 0.8 },
};
const OWN = { horse: 'rear', zebra: 'rear', camel: 'rear', deer: 'butt', ibex: 'butt', megaloceros: 'butt', cow: 'butt', rhino: 'butt', triceratops: 'butt', lion: 'pounce', smilodon: 'pounce', bear: 'swipe', megatherium: 'swipe', elephant: 'trunk', mammoth: 'trunk', giraffe: 'neck', brachiosaurus: 'tail', parasaurolophus: 'tail', trex: 'bite', terrorbird: 'peck', pteranodon: 'peck' };
const walks = (G) => (G.legs || []).filter((l) => l.foot && !l.arm), known = new Map();
// What a body of another world does follows from what it is made of.
export function wayOf(id) {
  if (OWN[id]) return OWN[id]; const G = GENOMES[id], s = SPECIES[id]; if (!G || !s) return 'bite'; let w = known.get(G); if (w) return w; const has = (...k) => (G.parts || []).some((p) => k.includes(p.k)), L = walks(G), foot = L.length ? L[0].foot : '';
  w = s.dragon ? 'bite' : s.realm === 'sea' ? 'ram' : s.realm === 'air' || has('beak') ? 'peck' : has('trunk') ? 'trunk' : has('horn', 'antlers', 'frill') ? 'butt' : L.length < 2 ? 'bite' : foot === 'hoof' ? 'rear' : foot === 'paw' ? (s.big < 1.5 ? 'pounce' : 'swipe') : foot === 'pad' ? 'butt' : 'bite'; known.set(G, w); return w;
}
// ---- the leap. How somebody goes over a fence: 'hoof', 'paw' (stretched like a cat), 'heavy' or 'two' legs.
export const gaitOf = (id) => { const G = GENOMES[id], L = G ? walks(G) : []; if (!L.length) return ''; if (L.length < 2 || (G.legs || []).some((l) => l.arm) || !L.some((l) => l.on === 'chest' || l.front)) return 'two'; return L[0].foot === 'pad' || SPECIES[id].big > 5 ? 'heavy' : L[0].foot === 'paw' ? (SPECIES[id].big < 1.5 ? 'paw' : 'heavy') : 'hoof'; };
// Metres a second upwards. The heavier, the less of it.
export const springOf = (id) => { const g = gaitOf(id), s = SPECIES[id]; if (s.realm === 'sea') return clamp(11.5 - s.big * 1.2, 6.4, 10); return g === 'paw' ? 9.6 : g === 'hoof' ? clamp(10 - s.big * 0.8, 6.4, 9.4) : g === 'two' ? 7.4 : g === 'heavy' ? clamp(6.8 - s.big * 0.5, 3.4, 6.2) : 8; };
// ---- on the bones. Both return what the legs do afterwards, or null: { w: how much of it counts, fore, hind: (leg) => [thigh, shin, foot, sideways] }
const bump = (e, a, b, c, d) => smooth(a, b, e) * (1 - smooth(c, d, e)), add = (b, x, y = 0, z = 0) => { LOC[b * 3] += x; LOC[b * 3 + 1] += y; LOC[b * 3 + 2] += z; }, each = (l, x, y = 0) => { for (const b of l) add(b, x / l.length, y / l.length); }, jaw = (rig, x) => { if (rig.jaw >= 0) LOC[rig.jaw * 3] += x; };
const O = { w: 0, fore: null, hind: null }, out = (w, fore, hind = null) => { O.w = w; O.fore = fore; O.hind = hind; return O; };
// arc: 1 on the way up, 0 at the top, -1 on the way down. k: 0..1
export function bound(rig, g, k, arc) {
  const R = rig.hips, leg = rig.leg, up = Math.max(0, arc), down = Math.max(0, -arc), t = (a, b, c) => (arc > 0 ? lerp(b, a, arc) : lerp(b, c, -arc)); if (g === 'two') { add(R, k * t(-0.12, 0.05, 0.02)); each(rig.tail, k * t(-0.1, -0.35, -0.5)); each(rig.neck, k * 0.2); return out(k, null, (L) => (L.side > 0 ? [t(-0.5, -0.9, -0.6), t(0.6, 1.1, 0.3), t(-0.1, -0.2, 0.2), 0] : [t(0.6, 0.1, -0.5), t(0.3, 0.9, 0.4), t(0.6, 0.3, 0.1), 0])); }
  if (g === 'heavy') { add(R, k * t(-0.16, -0.02, 0.1)); each(rig.neck, k * t(-0.1, 0.05, 0.1)); rig.trunk.forEach((b) => add(b, -0.75 * k)); return out(k * 0.9, () => [t(-0.6, -0.6, -0.35), t(0.95, 0.85, 0.2), t(0.5, 0.4, 0), 0], () => [t(0.42, 0.2, -0.3), t(0.05, 0.4, 0.45), t(0.35, 0.2, 0), 0]); }
  if (g === 'paw') { add(R, k * t(-0.36, -0.06, 0.28)); POS[R * 3 + 1] -= k * leg * 0.1; add(rig.chest, k * t(0.06, -0.02, -0.12)); each(rig.neck, k * t(0.25, 0.15, -0.15)); each(rig.tail, k * t(-0.2, -0.5, -0.8)); return out(k, (L) => [t(-1.05, -1.3, -0.95) + 0.08 * L.side, t(0.35, 0.1, 0.05), t(0.3, 0.25, -0.1), 0], (L) => [t(0.85, 0.95, -0.2) + 0.06 * L.side, t(-0.15, -0.1, 0.35), t(0.5, 0.6, 0.1), 0]); }
  add(R, k * t(-0.34, -0.03, 0.26)); add(rig.chest, k * t(-0.05, 0.06, 0.02)); each(rig.neck, k * (t(0.1, 0.38, -0.05) + 0.12 * down)); each(rig.tail, k * t(-0.25, -0.55, -0.7)); void up; return out(k, (L) => [t(-0.85, -0.95, -0.62) + 0.09 * L.side, t(1.35, 1.25, 0.12), t(0.7, 0.6, 0.05), 0], (L) => [t(0.62, 0.72, -0.18) + 0.07 * L.side, t(-0.1, 0.05, 0.45), t(0.35, 0.55, 0.1), 0]);
}
// e: 0..1, how far the blow has gone, side: 1 or -1
export function blow(rig, way, e, side) {
  const R = rig.hips, leg = rig.leg, P = R * 3, n = Math.max(1, rig.neck.length), on = smooth(0, 0.12, e) * (1 - smooth(0.85, 1, e));
  if (way === 'rear') { const r = bump(e, 0.02, 0.36, 0.56, 0.76), slam = bump(e, 0.56, 0.7, 0.76, 1), paw = Math.sin(e * 26); add(R, -0.82 * r + 0.07 * slam); POS[P + 1] -= leg * (0.05 * r + 0.05 * slam); POS[P + 2] += leg * (0.12 * r + 0.16 * slam); each(rig.neck, 0.42 * r + 0.3 * slam); add(rig.head, 0.25 * r); each(rig.tail, 0.25 * r); jaw(rig, 0.3 * r); return out(clamp(r * 1.6, 0, 1), (L) => [-0.72 + 0.34 * paw * L.side, 1.15 - 0.5 * paw * L.side, 0.55, 0]); }
  if (way === 'butt') { const b = bump(e, 0, 0.3, 0.38, 0.52), t = bump(e, 0.36, 0.52, 0.58, 0.95); add(R, 0.1 * b - 0.09 * t); POS[P + 2] += leg * (-0.2 * b + 0.5 * t); POS[P + 1] -= leg * 0.07 * b; each(rig.neck, 0.85 * b + 0.15 * t); add(rig.head, 0.55 * b - 0.4 * t); each(rig.tail, -0.3 * (b + t)); return null; }
  if (way === 'pounce') { const c = bump(e, 0, 0.2, 0.24, 0.36), f = bump(e, 0.26, 0.46, 0.6, 0.86); add(R, 0.1 * c - 0.42 * bump(e, 0.26, 0.4, 0.46, 0.66) + 0.16 * bump(e, 0.5, 0.66, 0.7, 0.9)); POS[P + 1] += leg * (0.5 * f - 0.24 * c); POS[P + 2] += leg * (1.15 * f - 0.2 * c); each(rig.neck, 0.2 * f); jaw(rig, 0.75 * bump(e, 0.2, 0.4, 0.56, 0.72)); each(rig.tail, -0.5 * f); return out(f, (L) => [-1.25 + 0.12 * L.side, 0.15, 0.15, -0.12 * L.side], (L) => [0.75 + 0.1 * L.side, -0.05, 0.5, 0]); }
  if (way === 'swipe') { const r = bump(e, 0, 0.3, 0.62, 0.92), s = smooth(0.34, 0.6, e); add(R, -0.62 * r, side * (0.22 - 0.5 * s) * r); POS[P + 1] -= leg * 0.08 * r; each(rig.neck, 0.35 * r); jaw(rig, 0.55 * r); return out(clamp(r * 1.5, 0, 1), (L) => (L.side * side > 0 ? [lerp(-2.2, -0.5, s), lerp(0.75, 0.1, s), lerp(-0.3, 0.5, s), -side * lerp(-0.6, 0.75, s)] : [-0.6, 0.85, 0.4, 0])); }
  if (way === 'trunk') { const u = bump(e, 0, 0.36, 0.44, 0.62), d = bump(e, 0.46, 0.62, 0.7, 1), l = rig.trunk; add(R, -0.12 * u + 0.05 * d); POS[P + 2] += leg * (-0.08 * u + 0.22 * d); each(rig.neck, -0.3 * u + 0.24 * d); add(rig.head, -0.25 * u + 0.22 * d, side * (0.25 * u - 0.3 * d)); l.forEach((b, i) => add(b, (-1.25 * u - 0.55 * d) * (i ? 0.85 : 1), side * (0.35 * u - 0.45 * d))); jaw(rig, 0.35 * u); return null; }
  if (way === 'neck') { const s = lerp(-1, 1, smooth(0.36, 0.64, e)); add(R, 0, -side * s * 0.1 * on); each(rig.neck, (0.75 + 0.2 * Math.abs(s)) * on, side * s * 1.05 * on); add(rig.head, -0.2 * on, side * s * 0.3 * on); return null; }
  if (way === 'tail') { const s = lerp(-1, 1, smooth(0.32, 0.64, e)), l = rig.tail; add(R, 0, side * s * 0.42 * on); add(rig.chest, 0, -side * s * 0.3 * on); each(rig.neck, 0, -side * s * 0.5 * on); l.forEach((b, i) => add(b, 0.06 * on, -side * s * (0.32 + 0.1 * i) * on)); return null; }
  if (way === 'peck') { const u = bump(e, 0, 0.26, 0.32, 0.5), d = bump(e, 0.34, 0.5, 0.56, 0.95); add(R, -0.12 * u + 0.28 * d); POS[P + 2] += leg * 0.12 * d; each(rig.neck, -0.35 * u + 0.75 * d); add(rig.head, 0.3 * u + 0.1 * d); jaw(rig, 0.4 * u); return null; }
  { const b = bump(e, 0, 0.28, 0.34, 0.5), t = bump(e, 0.34, 0.5, 0.58, 0.95), k = Math.min(1.2, 3 / n); add(R, -0.06 * b + 0.1 * t); POS[P + 2] += leg * (-0.14 * b + 0.42 * t); rig.neck.forEach((q, i) => add(q, ((i < n / 2 ? -0.4 : 0.35) * b + (i < n / 2 ? 0.6 : -0.15) * t) * k / Math.max(1, n / 2))); add(rig.head, -0.15 * b); jaw(rig, 0.85 * bump(e, 0.05, 0.34, 0.46, 0.54)); each(rig.tail, 0, 0.3 * side * (b - t)); return null; }
}
// Without legs, in the water: the whole body goes forward.
export function ram(rig, e) { const b = bump(e, 0, 0.26, 0.32, 0.46), t = bump(e, 0.32, 0.5, 0.58, 1), P = rig.hips * 3; POS[P + 2] += rig.long * (-0.05 * b + 0.17 * t); add(rig.hips, -0.12 * b + 0.05 * t); jaw(rig, 0.6 * bump(e, 0.1, 0.36, 0.48, 0.58)); }
