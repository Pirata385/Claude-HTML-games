// Trades that a mortal can take up at a town hall: what each one makes, what its workshop needs, and who may have it.
// Numbers and words only. How a workshop earns its living: inside/shops.js.
import { ITEMS, RECIPES } from './items.js';
import { METALS } from './metals.js';
import { raceOf } from '../life/races.js';
import { isBook } from '../books/own.js';
import { hash2 } from '../core/rng.js';
import { isOne } from './citizen.js';
// n: name, shop: what the sign says, t: what one does all day, era: the age it takes, sign: the picture over the door (glyphs.js),
// at: what stands in the workshop, raw: what it lives on, makes: which things are its own
const arms = /^(sword|spear|axe|pick|armour|bow)_(?!stone|fur|leather)/, set = (...l) => { const S = new Set(l); return (id) => S.has(id); }, inBar = new Set(RECIPES.filter((r) => r.at === 'furnace').map((r) => r.out));
export const CALLINGS = {
  smith: { n: 'Smith', shop: 'Smithy', era: 1, sign: 'anvil', at: ['FURNACE', 'ANVIL', 'WORKBENCH'], raw: ['coal', 'copper_ore', 'tin_ore', 'iron_ore', 'silver_ore', 'gold_ore', 'stick', 'hide'], t: 'Smelts ore, and forges tools, arms and armour.', makes: (id) => arms.test(id) || inBar.has(id) || id === 'shield_iron' || id === 'anvil' },
  carpenter: { n: 'Carpenter', shop: 'Joinery', era: 0, sign: 'made_chair', at: ['WORKBENCH', 'WORKBENCH'], raw: ['wood', 'stick', 'hide', 'cloth', 'horn', 'feather', 'iron'], t: 'Works in wood: bows, furniture, chests and boats.', makes: set('club', 'torch', 'arrow', 'bow', 'longbow', 'rod', 'shield_wood', 'chest', 'workbench', 'raft', 'boat', 'claim', 'made_stool', 'made_chair', 'made_table', 'made_bed', 'made_wardrobe', 'made_cradle') },
  tailor: { n: 'Tailor', shop: 'Sewing room', era: 0, sign: 'shirt', at: ['LOOM', 'WORKBENCH'], raw: ['cloth', 'hide', 'feather', 'stick', 'wood'], t: 'Clothes, coats, leather armour, saddles and tents.', makes: set('hat', 'blanket', 'shirt', 'cloak', 'dress', 'armour_fur', 'armour_leather', 'saddle', 'tent') },
  jeweller: { n: 'Jeweller', shop: 'Jewellery', era: 1, sign: 'ring', at: ['ANVIL', 'FURNACE'], raw: ['silver_ore', 'gold_ore', 'gem', 'crystal', 'coal'], t: 'Rings, brooches, necklaces, and bands of every metal.', makes: (id) => id.startsWith('band_') || ['ring', 'necklace', 'brooch', 'earrings', 'mirror'].includes(id) },
  alchemist: { n: 'Alchemist', shop: 'Apothecary', era: 0, sign: 'potion_heal', at: ['WORKBENCH', 'HEARTH'], raw: ['herb', 'honey', 'berries', 'mushroom', 'hide'], t: 'Draughts, salves and soap, and an answer to every cough.', makes: set('potion_heal', 'potion_vigor', 'antidote', 'salve', 'potion_warm', 'soap') },
  cook: { n: 'Cook', shop: 'Cookshop', era: 0, sign: 'stew', at: ['HEARTH', 'HEARTH'], raw: ['wheat', 'meat', 'fish', 'mushroom', 'berries', 'honey', 'herb'], t: 'Bread, roasts, soups and cakes. Never short of friends.', makes: set('bread', 'meat_cooked', 'fish_cooked', 'stew', 'soup', 'pie', 'cake') },
  binder: { n: 'Bookbinder', shop: 'Bindery', era: 1, sign: 'book_empty', at: ['WORKBENCH', 'DESK'], raw: ['cloth', 'hide', 'feather'], t: 'Paper, ledgers and almanacs, empty books, and copies of full ones.', makes: (id) => isBook(id) || ['book_empty', 'paper', 'ledger', 'almanac'].includes(id) },
  mechanic: { n: 'Mechanic', shop: 'Machine shop', era: 5, sign: 'revolver', at: ['WORKBENCH', 'ANVIL', 'FURNACE'], raw: ['iron', 'steel', 'silver', 'coal', 'wood', 'cloth', 'hide'], t: 'Firearms, cartridges, watches, lanterns, cars and planes.', makes: (id) => !!(ITEMS[id] && ITEMS[id].gun) || ['powder', 'bullet', 'shell', 'lantern', 'watch', 'motor', 'car', 'plane', 'steamer'].includes(id) },
  // Those who bring in what others work with. goods: what they deal in; nobody has to make it, only to fetch it
  farmer: { n: 'Farmer', shop: 'Farm shop', era: 0, sign: 'wheat', at: ['WORKBENCH', 'HEARTH'], raw: ['stick', 'wood', 'cloth', 'stone'], t: 'Works fields of their own outside the town: sows, hoes and brings in the harvest.', goods: ['wheat', 'cabbage', 'meat', 'hide'], makes: set('wheat', 'cabbage', 'meat', 'hide') },
  gatherer: { n: 'Gatherer', shop: 'Wild pantry', era: 0, sign: 'berries', at: ['WORKBENCH', 'HEARTH'], raw: ['stick', 'wood', 'cloth', 'hide'], t: 'Knows where berries, herbs and mushrooms grow, and finds more of them than others.', goods: ['berries', 'mushroom', 'herb', 'honey', 'feather', 'stick'], makes: set('berries', 'mushroom', 'herb', 'honey', 'feather', 'stick') },
};
export const ORDER = Object.keys(CALLINGS), signOf = (id) => ORDER.indexOf(id);
// ---- who may have which
// Among the Azhurans the horns decide. Returns '' when somebody may, else why not: 'era', 'horns', 'young'
export const SEATS = { noble: 8, middle: 5, common: 2 }, LOW = new Set(['cook', 'farmer', 'gatherer']); // what those with few horns may do
export function closed(id, m, era) { const C = CALLINGS[id]; if (!C) return 'none'; if (C.era > era) return 'era'; if (m.age < 14 && !m.divine) return 'young'; if (raceOf(m.cul).id === 'azhuran' && m.blood && m.blood.horns !== 1 && m.blood.horns < SEATS.middle && !LOW.has(id)) return 'horns'; return ''; }
// What the licence costs. Nothing for those who belong to the realm.
export const feeFor = (m, l, k) => (m.divine || (k && isOne(m, l, k.id)) ? 0 : 30 + (k ? k.era : 0) * 20);
export const takeUp = (m, id, t, year) => { m.calling = { id, t: t ? t.id : 0, y: Math.round(year * 1000) / 1000 }; };
export const cleanCalling = (c) => (c && typeof c === 'object' && CALLINGS[c.id] ? { id: c.id, t: Number.isFinite(c.t) ? c.t : 0, y: Number.isFinite(c.y) ? c.y : 0 } : null);
// ---- its goods
const kept = new Map();
// Everything it can make: recipes, the simple ones first. known: the latest age a people has reached
export function recipesOf(id, known = 9) { let l = kept.get(id); if (!l) kept.set(id, (l = CALLINGS[id] && CALLINGS[id].goods ? CALLINGS[id].goods.map((out) => ({ out, need: {}, at: '', n: 1, lvl: 0 })) : CALLINGS[id] ? RECIPES.filter((r) => CALLINGS[id].makes(r.out)).sort((a, b) => a.lvl - b.lvl) : [])); return l.filter((r) => !(r.era > known)); }
export const isWare = (id, item) => !!(CALLINGS[id] && ITEMS[item] && CALLINGS[id].makes(item));
// Metals that people of an age have heard of. Nobody orders a sword of something no one has ever seen.
const HEARD = [1, 1, 2, 3, 5, 6, 7];
// What somebody could ask of this workshop: things that can be made in this age by hands as good as these, or nearly.
export function asked(id, era, craft) { const known = era; return recipesOf(id, known).filter((r) => r.lvl <= craft + 3 && !(inBar.has(r.out) && r.out === 'bronze' && era > 2) && !(ITEMS[r.out].of && METALS[ITEMS[r.out].of] && METALS[ITEMS[r.out].of].rank > HEARD[era])); }
// Three things that a town is short of this season, and pays more for: [id]
export function wanted(t, id, era, year) { const l = [...new Set(recipesOf(id, era).filter((r) => r.lvl <= 20 && !(ITEMS[r.out].of && METALS[ITEMS[r.out].of].rank > HEARD[era])).map((r) => r.out))], s = Math.floor(year * 4), o = []; for (let i = 0; i < 9 && o.length < Math.min(3, l.length); i++) { const q = l[Math.floor(hash2(t.seed ^ (signOf(id) * 977), s, i) * l.length)]; if (!o.includes(q)) o.push(q); } return o; }
// Hands that do nothing else all day are better at it, at their own bench: levels of craft on top.
export const KNACK = 2;
