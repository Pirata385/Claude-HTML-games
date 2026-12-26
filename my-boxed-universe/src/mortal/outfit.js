// What the enemies of a mortal carry: weapon, armour and band, from none to a full set. How many follows from how rough the
// life is, how good from what the mortal owns. Pure numbers; edge.js makes them count, hero/look.js puts them on.
import { ITEMS } from './items.js';
import { METALS, NAMES, sumOf } from './metals.js';
import { clamp } from '../core/noise.js';
// shift: how much better or worse than the mortal's own (ranks of metals.js), n: pieces of a common foe, chief: of its leader
export const ARMS = { gentle: { shift: -1.2, n: [0, 1], chief: [1, 2] }, fair: { shift: -0.2, n: [1, 2], chief: [2, 3] }, harsh: { shift: 0.7, n: [2, 3], chief: [3, 3] } };
const STONE = new Set(['stone', 'colossus']), rankOf = (id) => { const I = ITEMS[id]; return !I ? 0 : I.of ? METALS[I.of].rank : I.gun ? 4 : id === 'blade_old' ? 4 : 0; };
// How well a mortal is equipped: the mean of the best weapon and the best armour in the bag, worn or not.
export function rankIn(bag) { let hand = 0, body = 0; for (const [id] of bag) { const I = ITEMS[id], r = rankOf(id); if (I && I.k === 'hand' && (I.of === undefined || /^(sword|spear|bow)_/.test(id))) hand = Math.max(hand, r); else if (I && I.k === 'body') body = Math.max(body, r); } return (hand + body) / 2; }
// k: which foe (lairs.js), rank: rankIn() of the mortal, hard: how rough the life is. Returns { hand, body, band }, each an item or missing.
export function outfit(k, rank, hard, chief, rnd = Math.random) {
  const A = ARMS[hard] || ARMS.fair, want = rank + A.shift + (chief ? 0.8 : 0) - 1 + 1.6 * rnd(), [lo, hi] = chief ? A.chief : A.n; if (rnd() > want) return {}; let n = lo + Math.floor(rnd() * (hi - lo + 1)); const top = clamp(Math.round(want), 1, chief && hard === 'harsh' ? 8 : 7), l = NAMES.filter((t) => METALS[t].rank === top), of = l.length ? l : NAMES.filter((t) => METALS[t].rank === top - 1), one = of[Math.floor(rnd() * of.length)], o = {};
  const slots = STONE.has(k) ? ['body', 'band'] : ['hand', 'body', 'band']; n = Math.min(n, slots.length); while (n-- > 0) { const s = slots.splice(Math.floor(rnd() * slots.length), 1)[0], t = lo === 3 || rnd() < 0.7 ? one : of[Math.floor(rnd() * of.length)]; o[s] = s === 'body' ? `armour_${t}` : s === 'band' ? `band_${t}` : `${k === 'archer' ? 'bow' : k === 'captain' || k === 'king' || k === 'knight' || rnd() < 0.55 ? 'sword' : 'spear'}_${t}`; } return o;
}
// Makes the pieces count for a foe that is about to appear. base: { hp, dmg, fast, hard, job } as it would be without them.
export function strengthen(base, kit, light) {
  const I = Object.values(kit).map((id) => ITEMS[id]); if (!I.length) return base; const hand = kit.hand && METALS[ITEMS[kit.hand].of], body = kit.body && ITEMS[kit.body], perks = sumOf(I, light), best = Math.max(...I.map((q) => METALS[q.of].rank)), own = base.hard || (base.job === 'captain' ? 0.4 : 0.25);
  return { ...base, kit, perks, hp: Math.round(base.hp * (1 + 0.03 * best + 0.013 * best * best)), dmg: base.dmg * (hand ? 1 + 0.12 * hand.rank : 1) * (1 + (perks.dmg || 0) + (perks.heavy || 0) * 0.5), hard: body ? 1 - (1 - own) * (1 - body.guard * 0.75) : base.hard, fast: base.fast * (1 + (perks.fast || 0)), quick: 1 - (perks.rate || 0) };
}
// What one reads above its head.
export function kitWords(kit) { const l = Object.values(kit || {}).map((id) => ITEMS[id]); if (!l.length) return ''; const of = new Set(l.map((q) => q.of)), what = (q) => q.n.toLowerCase().replace(`${METALS[q.of].n.toLowerCase()} `, ''); return of.size === 1 ? `${METALS[l[0].of].n.toLowerCase()} ${l.length === 3 ? 'set' : l.map(what).join(' and ')}` : l.map((q) => q.n.toLowerCase()).join(', '); }
