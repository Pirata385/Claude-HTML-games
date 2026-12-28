// Who sells what, and for how much. A stall changes with the season; what people can make follows from their era.
import { ITEMS } from './items.js';
import { hash2, seedFrom } from '../core/rng.js';
import { clamp } from '../core/noise.js';
const TIER = ['stone', 'bronze', 'iron', 'steel'];
const WARES = {
  trader: (e) => [...(e > 4 ? [['bullet', 40], ['shell', 20], ['powder', 8], ['revolver', 1]] : []), ['cloth', 5], ['honey', 3], ['arrow', 24], ['bread', 5], ['torch', 4], ['rod', 1], ['antidote', 2], ['potion_heal', 1], ['armour_fur', 1], ['bow', 1], ['ring', 1], ['crystal', 2], ...(e ? [['book_empty', 2]] : []), ['saddle', 1]], farmer: () => [['bread', 6], ['wheat', 12], ['honey', 2], ['berries', 9], ['hide', 3], ['saddle', 2], ['cabbage', 8]], gatherer: () => [['berries', 12], ['herb', 8], ['mushroom', 8], ['hide', 5], ['feather', 6], ['spear_stone', 1]], woodcutter: (e) => [['wood', 24], ['stick', 18], [`axe_${TIER[Math.min(3, e)]}`, 1], ['torch', 5]], builder: () => [['wood', 14], ['stone', 24], ['workbench', 1], ['chest', 2], ['tent', 1]],
  fisher: (e) => [['fish', 8], ['fish_cooked', 4], ['rod', 2], ['raft', 1], ...(e > 1 ? [['boat', 1]] : []), ...(e > 4 ? [['steamer', 1]] : [])], priest: () => [['potion_heal', 4], ['antidote', 3], ['herb', 10], ['potion_vigor', 2], ['crystal', 1], ['book_empty', 1]],
  // The smithy of the old ages is the garage and gunsmith of the new ones.
  smith: (e) => { const l = e > 5 ? [['bullet', 60], ['car', 1], ['pistol', 1], ['rifle', 1], ['shotgun', 1], ['shell', 30], ['plane', 1], ['motor', 1]] : e > 4 ? [['bullet', 40], ['motor', 1], ['revolver', 1], ['rifle', 1], ['shotgun', 1], ['shell', 20], ['plane', 1]] : [['coal', 10]]; if (e > 4) l.push(['coal', 10], ['powder', 8]); for (let t = e > 4 ? 2 : 1; t <= Math.min(3, Math.max(1, e)); t++) { const n = TIER[t]; l.push([n, 5 - t], [`sword_${n}`, 1], [`spear_${n}`, 1], [`axe_${n}`, 1], [`pick_${n}`, 1], [`armour_${n}`, 1]); } if (e > 1) l.push(['shield_iron', 1]); if (e > 1 && e < 5) l.push(['k_rapier1', 1], ['k_greatsword1', 1], ['k_scythe1', 1]); if (e > 2 && e < 6) l.push(['k_greatsword2', 1], ['k_chain1', 1]); return l; }, elder: () => [['herb', 5], ['antidote', 1]], librarian: () => [['book_empty', 4]], mage: () => [['crystal', 9], ['potion_heal', 1], ['book_empty', 1]], doctor: () => [['potion_heal', 5], ['antidote', 4], ['potion_vigor', 2]], worker: () => [['coal', 14], ['iron', 5], ['steel', 2]],
};
export const TRADERS = Object.keys(WARES);
// p: { key, job }, year: decides the season. Returns [[id, how many]].
export function stockOf(t, p, era, year) { const f = WARES[p.job]; if (!f) return []; const s = seedFrom(p.key), q = Math.floor(year * 4), l = f(era).filter((_, i) => i < 2 || hash2(s, i, q) < 0.72); return l.map(([id, n], i) => [id, Math.max(1, Math.round(n * (0.5 + hash2(s + 7, i, q) * 0.8)))]); }
export const purseOf = (p, era) => ({ trader: 190, smith: 130, ruler: 260, priest: 60, fisher: 45 }[p.job] || 28) + era * ({ trader: 90, smith: 60, doctor: 30, clerk: 25 }[p.job] || 8) + (era > 4 ? 120 : 0);
export const buyPrice = (id, tie, speech) => Math.max(1, Math.ceil(ITEMS[id].v * clamp(1.5 - tie * 0.0025 - speech * 0.006, 1, 1.9)));
export const sellPrice = (id, tie, speech) => (ITEMS[id].k === 'quest' || ITEMS[id].issued || !ITEMS[id].v ? 0 : Math.floor(ITEMS[id].v * clamp(0.5 + tie * 0.0015 + speech * 0.005, 0.3, 0.88)));
