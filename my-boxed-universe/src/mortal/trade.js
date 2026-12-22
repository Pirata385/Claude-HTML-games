// Who sells what, and for how much. A stall changes with the season; what people can make follows from their era.
import { ITEMS } from './items.js';
import { hash2, seedFrom } from '../core/rng.js';
import { clamp } from '../core/noise.js';
const TIER = ['stone', 'bronze', 'iron', 'steel'];
const WARES = {
  trader: () => [['cloth', 5], ['honey', 3], ['arrow', 24], ['bread', 5], ['torch', 4], ['rod', 1], ['antidote', 2], ['potion_heal', 1], ['armour_fur', 1], ['bow', 1], ['ring', 1], ['crystal', 2]], farmer: () => [['bread', 6], ['wheat', 12], ['honey', 2], ['berries', 9], ['hide', 3]], gatherer: () => [['berries', 12], ['herb', 8], ['mushroom', 8], ['hide', 5], ['feather', 6], ['spear_stone', 1]], woodcutter: (e) => [['wood', 24], ['stick', 18], [`axe_${TIER[Math.min(3, e)]}`, 1], ['torch', 5]], builder: () => [['wood', 14], ['stone', 24], ['workbench', 1], ['chest', 2], ['tent', 1]],
  fisher: (e) => [['fish', 8], ['fish_cooked', 4], ['rod', 2], ['raft', 1], ...(e > 1 ? [['boat', 1]] : [])], priest: () => [['potion_heal', 4], ['antidote', 3], ['herb', 10], ['potion_vigor', 2], ['crystal', 1]],
  smith: (e) => { const l = [['coal', 10]]; for (let t = 1; t <= Math.min(3, Math.max(1, e)); t++) { const n = TIER[t]; l.push([n, 5 - t], [`sword_${n}`, 1], [`spear_${n}`, 1], [`axe_${n}`, 1], [`pick_${n}`, 1], [`armour_${n}`, 1]); } if (e > 1) l.push(['shield_iron', 1]); return l; }, elder: () => [['herb', 5], ['antidote', 1]],
};
export const TRADERS = Object.keys(WARES);
// p: { key, job }, year: decides the season. Returns [[id, how many]].
export function stockOf(t, p, era, year) { const f = WARES[p.job]; if (!f) return []; const s = seedFrom(p.key), q = Math.floor(year * 4), l = f(era).filter((_, i) => i < 2 || hash2(s, i, q) < 0.72); return l.map(([id, n], i) => [id, Math.max(1, Math.round(n * (0.5 + hash2(s + 7, i, q) * 0.8)))]); }
export const purseOf = (p, era) => ({ trader: 190, smith: 130, ruler: 260, priest: 60, fisher: 45 }[p.job] || 28) + era * ({ trader: 90, smith: 60 }[p.job] || 8);
export const buyPrice = (id, tie, speech) => Math.max(1, Math.ceil(ITEMS[id].v * clamp(1.5 - tie * 0.0025 - speech * 0.006, 1, 1.9)));
export const sellPrice = (id, tie, speech) => (ITEMS[id].k === 'quest' ? 0 : Math.floor(ITEMS[id].v * clamp(0.5 + tie * 0.0015 + speech * 0.005, 0.3, 0.88)));
