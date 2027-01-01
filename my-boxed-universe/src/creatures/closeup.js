// How somebody looks from close by: which of the plain parts of the body are put away, and which small meshes go over it instead:
// hair, beard (hair.js) and clothes (attire.js). From afar the plain body does.
import { G, bits, pack } from './human.js';
import { BARE, HATTED, buildHair, buildBeard } from './hair.js';
import { A, attireOf, buildAttire, LINEN } from './attire.js';
import { partsOf } from './folk.js';
const S = 1 << G.SHORT, PLAIN = bits(G.SHORT, G.LONG, G.BUN)[0], HATS = bits(G.HELM, G.STRAW, G.TOPHAT, G.HARDHAT, G.PEAK, G.HELMET)[0], HOOD = 1 << G.HOOD, CAP = bits(G.CAP)[1], CROWN = 1 << G.CROWN, BALD = new Set([13, 14]), TALL = new Set([7, 8, 13]), HAT = bits(A.HAT, A.STRAW, A.BERET)[1], RING = bits(A.GARLAND)[1], kept = new WeakMap();
// w: what dress() and its like return. locks, beard: numbers of the styles (styles.js); without them the short hair is the messy
// one. garb: clothes of the crowd, wear: clothes of the player. hold: what the hands and the head carry just now.
export function closeUp(w, hold = w.hold) {
  const cap = hold & CAP, c = kept.get(w); if (c && c.cap === cap && c.from === w.mask) return c; let mask = w.mask, tints = w.tints, hair = -1, top = BARE; const wear = []; if (w.wear) wear.push(w.wear);
  if (w.garb) { const { on, tone } = w.garb, sex = mask & 1 << G.WOMAN ? 1 : 0; for (const s in on) { const W = attireOf({ [s]: on[s] }, sex, w.tints[0], w.folk === 'harpin' ? 2 : false, tone); if (W) wear.push(W); } if (on.top) mask &= ~bits(G.TUNIC, G.ROBE)[0]; if (on.top === 'waistcoat') { tints = tints.slice(); tints[1] = pack(LINEN); mask |= 0; } }
  const head = wear.reduce((q, W) => (W.mask & 1 << A.HOOD ? 'hood' : W.hold & HAT ? 'hat' : q), ''), n = w.locks === undefined ? (mask & S ? 0 : -1) : w.locks, hood = head === 'hood' || mask & HOOD, on = hood || head || mask & HATS || cap || w.hat || ((mask & CROWN || wear.some((W) => W.hold & RING)) && TALL.has(n));
  if (hood && n >= 0 && n !== 3) { if (n !== 1 && n !== 2) mask = (mask & ~PLAIN) | S; } else if (n === 0 || n > 3) { hair = n; top = on ? HATTED : BARE; mask &= ~PLAIN; if (on && !BALD.has(n)) mask |= S; }
  const b = w.beard || 0; if (b > 1) mask &= ~(1 << G.BEARD); const o = { cap, from: w.mask, mask, tints, hair, top, beard: b > 1 ? b : 0, wear }; kept.set(w, o); return o;
}
// All that goes over the body, one after the other. actors: who draws it, put(kind, tints, mask, hold, casts a shadow). own: the
// player's things are kinds of their own, for the eyes that see warmth.
export function trim(actors, w, put, own = '', c = closeUp(w)) {
  if (w.folk) put(partsOf(actors, w.folk, own), w.tints, 0, 0, true); if (c.hair >= 0) put(actors.kind(`${own}hair~${c.hair}`, () => [buildHair(c.hair), null]), w.tints, c.top, 0, false); if (c.beard) put(actors.kind(`${own}beard~${c.beard}`, () => [buildBeard(c.beard), null]), w.tints, 2, 0, false);
  for (const W of c.wear) put(own ? wardrobe(actors, W) : actors.kind(`garb~${W.mask}.${W.hold}`, () => [buildAttire(1, W), null]), W.tints, W.mask, W.hold, true);
}
// What the player wears, built of nothing else. The last two sets are kept.
function wardrobe(actors, W) { const id = `hero~wear${W.mask}.${W.hold}`; if (!actors.kinds.has(id)) for (const k of [...actors.kinds.keys()].filter((q) => q.startsWith('hero~wear')).slice(0, -1)) actors.drop(k); return actors.kind(id, () => [buildAttire(1, W), null]); }
