// What the enemies of a mortal carry: weapon, armour and band, from none to a full set. How many follows from how rough the
// life is, how good from how long the player has lived in this world, whatever the mortal owns. Pure numbers; edge.js makes them count, hero/look.js puts them on.
import { ITEMS } from './items.js';
import { METALS, NAMES, sumOf } from './metals.js';
import { clamp } from '../core/noise.js';
// shift: how much better or worse than usual at that time (ranks of metals.js), n: pieces of a common foe, chief: of its leader
export const ARMS = { gentle: { shift: -1.2, n: [0, 1], chief: [1, 2] }, fair: { shift: -0.2, n: [1, 2], chief: [2, 3] }, harsh: { shift: 0.7, n: [2, 3], chief: [3, 3] } };
const STONE = new Set(['stone', 'colossus']);
// How good it is after so many minutes: [minutes, rank]. From nothing over bronze, iron and steel to the crystals after eight hours.
const COURSE = [[0, 0], [20, 1], [50, 2], [90, 3], [140, 4], [200, 5], [270, 6], [360, 7], [480, 8]];
// secs: how long the player has lived as a mortal in this world, all lives together (book.played).
export function rankAt(secs) { const m = Math.max(0, secs || 0) / 60; for (let i = 1; i < COURSE.length; i++) { const [a, x] = COURSE[i - 1], [b, y] = COURSE[i]; if (m < b) return x + (y - x) * (m - a) / (b - a); } return 8; }
// k: which foe (lairs.js), rank: rankAt() of the world, hard: how rough the life is. Returns { hand, body, band }, each an item or missing.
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
