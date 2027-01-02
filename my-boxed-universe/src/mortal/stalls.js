// What the shops of the townspeople (life/firms.js) have on their racks, what they pay for, and what a healer takes.
// The racks change with the season. A shop pays well for what it works with, less for what it makes itself, and does not want
// anything else. Rules only.
import { ITEMS } from './items.js';
import { CALLINGS, asked, isWare } from './callings.js';
import { pieceOf } from './regalia.js';
import { sellPrice, landed } from './trade.js';
import { anyFish } from './fish.js';
import { shopOf } from '../life/firms.js';
import { hash2 } from '../core/rng.js';
import { clamp } from '../core/noise.js';
import { refuses } from '../life/races.js';
import { dayIn } from '../life/calendar.js';
const TIER = ['stone', 'bronze', 'iron', 'steel'], best = (e) => TIER[Math.min(3, Math.max(1, e))];
// Knives of the age and of the one before it.
const KNIVES = (e) => (e < 1 ? ['bone', 'stone'] : e < 2 ? ['bone', 'bronze'] : e < 3 ? ['bronze', 'iron'] : ['iron', 'steel']).map((k, i) => [`knife_${k}`, 2 - i]);
const HUNT = (e) => [['meat', 8], ['hide', 6], ['bone', 9], ['horn', 3], ['feather', 8], ...KNIVES(e)], BLOCK = (e) => [['meat', 16], ['meat_cooked', 6], ['hide', 8], ['bone', 12], ['horn', 4], ['feather', 4], ['broth', 3], ['pie', 2], ...KNIVES(e)];
// What a forager of the plains has: whatever grows, and a dish or two.
const FORAGE = (e) => [['berries', 12], ['mushroom', 7], ['herb', 9], ['honey', 3], ['flax', 6], ['cabbage', 6], ['stick', 8], ['feather', 5], ['salad', 3], ['biscuits', 5], ...KNIVES(e)];
// What is always there. Everything else is a matter of the season.
const ALWAYS = {
  smith: (e) => [`pick_${best(e)}`, `axe_${best(e)}`, `knife_${best(e)}`, e > 1 ? 'iron' : 'bronze'], carpenter: () => ['arrow', 'bow', 'chest'], tailor: () => ['cloth', 'rope'], jeweller: () => ['ring'], alchemist: () => ['potion_heal', 'salve'], cook: () => ['bread', 'meat_cooked', 'stew', 'porridge'], binder: () => ['paper', 'book_empty'], mechanic: () => ['bullet', 'powder'], farmer: () => ['wheat', 'cabbage', 'flax', 'wool'], gatherer: () => ['berries', 'herb', 'mushroom'], woodcutter: () => ['wood', 'stick'], miner: () => ['stone', 'coal', 'copper_ore', 'tin_ore'], fisher: () => ['fish', 'rod', 'net', 'creel'], trader: () => ['honey', 'wool', 'rope'], healer: () => ['salve', 'antidote', 'herb'], builder: () => ['stone', 'wood', 'stick'], diplomat: () => ['paper', 'ledger'],
};
const RICH = { trader: 240, jeweller: 200, mechanic: 190, diplomat: 190, smith: 160, fisher: 150, tailor: 130, butcher: 130 }, HANDS = 15; // coins in the box, and how skilled the owner is
// The best gear of a class and the rare metals one has to get from a master, or make.
const COMMON = new Set(['stone', 'bronze', 'iron', 'steel', 'silver', 'gold', 'copper', 'tin']), plain = (id) => !(pieceOf(id) && pieceOf(id).i > 1) && !(ITEMS[id].of && !COMMON.has(ITEMS[id].of)) && !COMMON_NOT.test(id), COMMON_NOT = /^(cobalt|chromium|titanium|tungsten|platinum|corblue|corred|vesperite|dawndosite)$/;
const many = (v) => (v < 5 ? 14 : v < 12 ? 8 : v < 30 ? 4 : v < 90 ? 2 : 1);
// What is on the racks this season: [[id, how many]]
// haul: what the boats of this town bring home (haul.js)
export function goodsOf(t, f, era, year, haul = null) {
  const shop = shopOf(f.id, era, f.h), q = dayIn(year), salt = t.seed ^ (f.s * 7919), some = (n, i) => Math.max(1, Math.round(n * (0.55 + 0.8 * hash2(salt, i, q)))); if (f.id === 'hunter') return ({ butcher: BLOCK, forager: FORAGE }[shop] || HUNT)(era).map(([id, n], i) => [id, some(n, i)]);
  const first = ALWAYS[f.id](era).filter((id) => ITEMS[id] && isWare(f.id, id) && !refuses(t.cul, ITEMS[id])), rest = [...new Set(asked(f.id, era, HANDS + era, t.cul).map((r) => r.out))].filter((id) => !first.includes(id) && ITEMS[id].v > 0 && plain(id)).map((id, i) => [hash2(salt, i, q + 40) * (ITEMS[id].v > 60 ? 1.5 : 1), id]).sort((a, b) => a[0] - b[0]).slice(0, 3 + f.l * 3).map((e) => e[1]); const own = f.id === 'fisher' && haul && haul.length ? landed(haul, salt, q, 3 + f.l * 2, 12).map(([id, n], i) => [id, some(n, i + 60)]) : []; return [...own, ...[...first, ...rest].filter((id) => !(own.length && id === 'fish')).map((id, i) => [id, some(many(ITEMS[id].v), i)])];
}
// How many coins there are in the box.
export const boxOf = (t, f, era) => Math.round((RICH[shopOf(f.id, era, f.h)] || 90) + era * 45 + Math.min(300, t.pop) * 0.4);
const RAW = { forager: ['berries', 'mushroom', 'herb', 'honey', 'wheat', 'flax', 'stick', 'cloth'], hunter: ['meat', 'hide', 'bone', 'horn', 'feather', 'stick', 'iron'] }; // game that others have shot is what a hunter's shop lives on
export const needs = (id) => RAW[id] || CALLINGS[id].raw;
// What the shop pays for a thing, 0 when it has no use for it.
export function payFor(id, item, tie, speech) { const I = ITEMS[item]; if (!I || I.k === 'quest' || I.issued || !I.v) return 0; if (needs(id).includes(anyFish(item) ? 'fish' : item)) return Math.max(1, Math.round(I.v * clamp(0.74 + tie * 0.0012 + speech * 0.003, 0.5, 0.92))); return id === 'trader' || isWare(id === 'forager' ? 'gatherer' : id, item) ? sellPrice(item, tie, speech) : 0; }
// A healer closes wounds and drives out what one has caught: how many coins, 0 when nothing is wrong.
export const careFor = (m, era) => { const hurt = Math.max(0, m.maxHp - m.hp); return hurt < 3 && !(m.ill > 0) ? 0 : Math.max(3, Math.round(hurt * 0.22 + (m.ill > 0 ? 8 : 0) + era * 2)); };
