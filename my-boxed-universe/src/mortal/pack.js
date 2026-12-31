// What a mount carries: a saddle, and bags that somebody has made or bought and hung over its back. The larger the beast,
// the more bags; four different things go into each. Kept with the animal itself (self.js, m.pets):
//   p.saddle: 1, p.bags: how many hang there, p.load: [[id, n, slot], ...], four slots to a bag, p.worn: how worn its stones are
// Pure rules: no drawing. The page is ui/packs.js, the bags on the body are made in creatures/tack.js.
import { SPECIES } from '../creatures/species.js';
import { OLD, divide } from '../craft/stow.js';
import { BAG, inSlot, settleSlots } from '../craft/slots.js';
import { ridable } from './saddle.js';
import { ITEMS } from './items.js';
import { cleanWorn } from './heat.js';
export const KINDS = 4, MOST = 6;
// Height alone says too much of a giraffe and too little of a rhinoceros.
const OWN = { rhino: 4, terrorbird: 3, pteranodon: 3, giraffe: 4 };
export function bagsOf(id) { if (!SPECIES[id] || !ridable(id)) return 0; const b = SPECIES[id].big; return OWN[id] || (b < 1.5 ? 2 : b < 2.2 ? 3 : b < 2.8 ? 4 : b < 3.3 ? 5 : MOST); }
export const roomOf = (p) => (p.bags || 0) * KINDS;
// As craft/slots.js wants to have it.
export function hold(p) { p.load = p.load || []; p.worn = p.worn || {}; settleSlots(p.load, Math.max(roomOf(p), p.load.length), BAG); return { id: 'box', l: p.load, k: BAG, room: roomOf(p), worn: p.worn }; }
// ---- bags on and off
export function hang(p, m) { if ((p.bags || 0) >= bagsOf(p.s) || !m.take('saddlebag', 1)) return false; p.bags = (p.bags || 0) + 1; return true; }
// Bag i comes off and goes into the player's own. What was in it moves to the others. Returns '' or why not: 'load', 'bag'
export function unhang(p, m, i = p.bags - 1) {
  if (!(p.bags > 0) || !(i >= 0 && i < p.bags)) return 'load'; if ((p.load || []).length > (p.bags - 1) * KINDS) return 'load'; if (!m.add('saddlebag', 1)) return 'bag'; const l = p.load || []; p.bags--; for (const e of l) { const b = Math.floor(e[BAG] / KINDS); if (b === i) e[BAG] = -1; else if (b > i) e[BAG] -= KINDS; } settleSlots(l, roomOf(p), BAG); if (!p.bags) { delete p.bags; delete p.load; delete p.worn; } return '';
}
// Everything it had on its back, as stacks for a chest: { bag: [[id, n], ...], worn }. It carries nothing afterwards.
export function unload(p, { saddle = true } = {}) { const bag = (p.load || []).map((e) => [e[0], e[1]]), worn = { ...(p.worn || {}) }; if (p.bags) bag.push(['saddlebag', p.bags]); if (saddle && p.saddle) bag.push(['saddle', 1]); delete p.load; delete p.worn; delete p.bags; if (saddle) delete p.saddle; return { bag, worn }; }
export const laden = (p) => !!(p.load && p.load.length);
export const slotFree = (p) => { const n = roomOf(p); for (let s = 0; s < n; s++) if (!inSlot(p.load || [], s, BAG)) return s; return -1; };
// ---- out of a save
export function cleanPack(p) {
  const n = Math.min(bagsOf(p.s), Math.max(0, Math.floor(Number.isFinite(p.bags) ? p.bags : 0))); if (!n) { delete p.bags; delete p.load; delete p.worn; return p; } p.bags = n; const l = []; for (const e of Array.isArray(p.load) ? p.load : []) if (Array.isArray(e) && ITEMS[e[0]] && ITEMS[e[0]].k !== 'quest' && Number.isFinite(e[1]) && e[1] >= 1 && l.length < n * KINDS) l.push([e[0], Math.min(OLD, Math.floor(e[1])), ...(Number.isInteger(e[2]) ? [e[2]] : [])]); divide(l, n * KINDS); for (const e of l) if (e.length < 3) e.push(-1); settleSlots(l, n * KINDS, BAG); p.load = l; p.worn = cleanWorn(p.worn); return p;
}
