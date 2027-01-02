// Trades that a mortal can take up at a town hall: what each one makes, what its workshop needs, and who may have it.
// Numbers and words only. How a workshop earns its living: inside/shops.js.
import { CLOTHES } from '../craft/clothes.js';
import { ITEMS, RECIPES } from './items.js';
import { METALS } from './metals.js';
import { madeBy, pieceOf, PEOPLE } from './regalia.js';
import { raceOf, refuses } from '../life/races.js';
import { isBook } from '../books/own.js';
import { hash2 } from '../core/rng.js';
import { isOne } from './citizen.js';
import { dayIn } from '../life/calendar.js';
import { anyFish } from './fish.js';
// n: name, shop: what the sign says, t: what one does all day, era: the age it takes, sign: the picture over the door (glyphs.js),
// at: what stands in the workshop, raw: what it lives on, makes: which things are its own
const arms = /^(sword|spear|axe|pick|armour|helm|greaves|boots|bow|knife)_(?!stone|fur|leather|bone)/, set = (...l) => { const S = new Set(l); return (id) => S.has(id); }, also = (trade, ...l) => { const S = new Set(l); return (id) => S.has(id) || madeBy(id, trade); }, inBar = new Set(RECIPES.filter((r) => r.at === 'furnace').map((r) => r.out));
// A trade that deals in things need not make them itself.
const deals = (...l) => ({ goods: l, makes: set(...l) });
const SEAGOODS = ['fish', 'fish_cooked', 'rod', 'net', 'creel', 'lure', 'harpoon', 'rod_reel', 'divedress', 'scuba', 'chowder', 'searolls', 'seaweed', 'seashell', 'starfish', 'sponge', 'coral', 'pearl'];
export const CALLINGS = {
  smith: { n: 'Smith', shop: 'Smithy', era: 1, sign: 'anvil', at: ['FURNACE', 'ANVIL', 'WORKBENCH'], raw: ['coal', 'copper_ore', 'tin_ore', 'iron_ore', 'silver_ore', 'gold_ore', 'stick', 'hide', 'bone'], t: 'Smelts ore, and forges tools, arms and armour.', makes: (id) => arms.test(id) || inBar.has(id) || id === 'shield_iron' || id === 'anvil' || madeBy(id, 'smith') },
  carpenter: { n: 'Carpenter', shop: 'Joinery', era: 0, sign: 'made_chair', at: ['WORKBENCH', 'WORKBENCH'], raw: ['wood', 'stick', 'hide', 'cloth', 'horn', 'feather', 'iron', 'rope'], t: 'Works in wood: bows, furniture, looms, chests and boats.', makes: also('carpenter', 'club', 'torch', 'arrow', 'bow', 'longbow', 'rod', 'shield_wood', 'chest', 'workbench', 'loom', 'raft', 'boat', 'claim', 'cup', 'comb', 'bugle', 'made_stool', 'made_chair', 'made_table', 'made_bed', 'made_wardrobe', 'made_cradle') },
  tailor: { n: 'Tailor', shop: 'Sewing room', era: 0, sign: 'shirt', at: ['LOOM', 'WORKBENCH'], raw: ['wool', 'flax', 'hide', 'cloth', 'feather', 'stick', 'wood'], t: 'Weaves wool and flax, and makes clothes, coats, leather armour, saddles, saddlebags and tents of it.', makes: also('tailor', 'cloth', 'rope', 'blanket', ...Object.keys(CLOTHES), ...['fur', 'leather'].flatMap((t) => ['helm', 'armour', 'greaves', 'boots'].map((k) => `${k}_${t}`)), 'saddle', 'saddlebag', 'tent') },
  jeweller: { n: 'Jeweller', shop: 'Jewellery', era: 1, sign: 'ring', at: ['ANVIL', 'FURNACE'], raw: ['silver_ore', 'gold_ore', 'gem', 'crystal', 'coal', 'pearl', 'seashell'], t: 'Rings, brooches, necklaces, and bands of every metal.', makes: (id) => id.startsWith('band_') || madeBy(id, 'jeweller') || ['ring', 'necklace', 'brooch', 'earrings', 'mirror', 'pearls', 'shellbox'].includes(id) },
  alchemist: { n: 'Alchemist', shop: 'Apothecary', era: 0, sign: 'potion_heal', at: ['WORKBENCH', 'HEARTH'], raw: ['herb', 'honey', 'berries', 'mushroom', 'hide'], t: 'Draughts, salves and soap, and an answer to every cough.', makes: set('potion_heal', 'potion_vigor', 'antidote', 'salve', 'potion_warm', 'soap') },
  cook: { n: 'Cook', shop: 'Cookshop', era: 0, horns: 2, sign: 'stew', at: ['HEARTH', 'HEARTH'], raw: ['wheat', 'meat', 'fish', 'mushroom', 'berries', 'honey', 'herb', 'bone', 'cabbage', 'flax'], t: 'Bread, roasts, soups and cakes. Never short of friends.', makes: set('bread', 'meat_cooked', 'fish_cooked', 'stew', 'soup', 'broth', 'pie', 'cake', 'porridge', 'rolls', 'biscuits', 'salad', 'wanderpot', 'flowertea', 'chowder', 'searolls') },
  binder: { n: 'Bookbinder', shop: 'Bindery', era: 1, sign: 'book_empty', at: ['WORKBENCH', 'DESK'], raw: ['cloth', 'hide', 'feather'], t: 'Paper, ledgers and almanacs, empty books, and copies of full ones.', makes: (id) => madeBy(id, 'binder') || isBook(id) || ['book_empty', 'paper', 'ledger', 'almanac'].includes(id) },
  mechanic: { n: 'Mechanic', shop: 'Machine shop', era: 5, sign: 'revolver', at: ['WORKBENCH', 'ANVIL', 'FURNACE'], raw: ['iron', 'steel', 'silver', 'coal', 'wood', 'cloth', 'hide'], t: 'Firearms, cartridges, watches, lanterns, cars, planes and machines of war.', makes: (id) => !!(ITEMS[id] && (ITEMS[id].gun || ITEMS[id].war)) || madeBy(id, 'mechanic') || ['powder', 'bullet', 'shell', 'round', 'rocket', 'lantern', 'watch', 'motor', 'car', 'plane', 'steamer'].includes(id) },
  // Those who bring in what others work with. goods: what they deal in; nobody has to make it, only to fetch it
  farmer: { n: 'Farmer', shop: 'Farm shop', era: 0, horns: 2, sign: 'wheat', at: ['WORKBENCH', 'HEARTH'], raw: ['stick', 'wood', 'cloth', 'stone', 'bonemeal'], t: 'Works fields of their own outside the town: sows, hoes and brings in the harvest.', goods: ['wheat', 'cabbage', 'flax', 'wool', 'meat', 'hide'], makes: set('wheat', 'cabbage', 'flax', 'wool', 'meat', 'hide') },
  gatherer: { n: 'Gatherer', shop: 'Wild pantry', era: 0, horns: 2, sign: 'berries', at: ['WORKBENCH', 'HEARTH'], raw: ['stick', 'wood', 'cloth', 'hide'], t: 'Knows where berries, herbs and mushrooms grow, and finds more of them than others.', goods: ['berries', 'mushroom', 'herb', 'honey', 'feather', 'stick', 'flax'], makes: set('berries', 'mushroom', 'herb', 'honey', 'feather', 'stick', 'flax') },
  woodcutter: { n: 'Woodcutter', shop: 'Timber yard', era: 0, horns: 2, sign: 'axe_iron', at: ['WORKBENCH', 'WORKBENCH'], raw: ['iron', 'stone', 'hide', 'bread'], t: 'Fells trees, and leaves no log behind. Sells by the stack.', ...deals('wood', 'stick', 'coal', 'torch') },
  miner: { n: 'Miner', shop: 'Ore shed', era: 0, horns: 2, sign: 'pick_iron', at: ['WORKBENCH'], raw: ['wood', 'stick', 'iron', 'bread'], t: 'Knows where a rock wants to break. Ore, coal and stone by the load.', ...deals('stone', 'coal', 'copper_ore', 'tin_ore', 'iron_ore', 'lead_ore', 'silver_ore', 'gold_ore', 'titanium_ore', 'crystal', 'gem', 'cobalt_ore', 'chromium_ore', 'tungsten_ore', 'platinum_ore') },
  hunter: { n: 'Hunter', shop: 'Hunter’s lodge', era: 0, horns: 2, sign: 'bow', at: ['WORKBENCH', 'HEARTH'], raw: ['stick', 'feather', 'iron', 'cloth'], t: 'Brings home more from every beast, and wastes nothing of it.', ...deals('meat', 'hide', 'bone', 'feather', 'horn', 'knife_bone', 'knife_stone', 'knife_bronze', 'knife_iron', 'knife_steel') },
  fisher: { n: 'Fisher', shop: 'Fish stall', era: 0, horns: 2, sign: 'fish', at: ['WORKBENCH', 'HEARTH'], raw: ['stick', 'wood', 'cloth', 'bread', 'rope', 'feather', 'bone'], t: 'The fish bite sooner, run larger and seldom come alone. Sells them by name, and whatever else the water gives.', goods: SEAGOODS, makes: (id) => anyFish(id) || SEAGOODS.includes(id) },
  // Those who neither make nor fetch much, and live on what they know
  trader: { n: 'Trader', shop: 'Trading house', era: 1, sign: 'parcel', at: ['DESK', 'BOOKS'], raw: ['cloth', 'honey', 'hide', 'wood', 'silver', 'herb', 'coral', 'sponge'], t: 'Buys where things are cheap, sells where they are dear, and sends caravans of their own.', ...deals('cloth', 'honey', 'wheat', 'bread', 'wood', 'stone', 'coal', 'hide', 'feather', 'herb', 'horn', 'iron', 'bronze', 'silver', 'gold', 'gem', 'crystal', 'soap', 'blanket', 'hat', 'ring', 'brooch', 'mirror', 'powder', 'lantern', 'watch', 'wool', 'flax', 'rope', 'pearl', 'coral', 'sponge', 'pearls', 'shellbox') },
  healer: { n: 'Healer', shop: 'House of healing', era: 0, sign: 'herb', at: ['BED', 'WORKBENCH', 'BENCH'], raw: ['herb', 'honey', 'berries', 'mushroom', 'cloth'], t: 'Listens to what hurts, and finds the right remedy for it.', ...deals('salve', 'antidote', 'potion_warm', 'potion_heal', 'potion_vigor', 'honey', 'herb', 'soap') },
  builder: { n: 'Builder', shop: 'Builder’s yard', era: 0, horns: 2, sign: 'stone', at: ['WORKBENCH', 'DESK'], raw: ['wood', 'stone', 'iron', 'stick', 'cloth'], t: 'Raises what the town needs: brings the material, puts it up, and is paid for it.', ...deals('stone', 'wood', 'stick') },
  diplomat: { n: 'Diplomat', shop: 'Chancery', era: 1, horns: 8, sign: 'treaty', at: ['DESK', 'BOOKS', 'WORKBENCH'], raw: ['paper', 'cloth', 'silver', 'gem'], t: 'Carries gifts and good words between the realms, and now and then a peace.', ...deals('paper', 'ledger', 'almanac', 'book_empty') },
};
export const ORDER = Object.keys(CALLINGS), signOf = (id) => ORDER.indexOf(id);
// ---- who may have which
// Among the Azhurans the horns decide. Returns '' when somebody may, else why not: 'era', 'horns', 'young'
export const SEATS = { noble: 8, middle: 5, common: 2 }, seatOf = (id) => CALLINGS[id].horns || SEATS.middle; // horns: what a trade asks for, five where nothing else is written
export function closed(id, m, era) { const C = CALLINGS[id]; if (!C) return 'none'; if (C.era > era) return 'era'; if (m.age < 14 && !m.divine) return 'young'; if (raceOf(m.cul).id === 'azhuran' && m.blood && m.blood.horns !== 1 && m.blood.horns < seatOf(id)) return 'horns'; return ''; }
// What the licence costs. Nothing for those who belong to the realm.
export const feeFor = (m, l, k) => (m.divine || (k && isOne(m, l, k.id)) ? 0 : 30 + (k ? k.era : 0) * 20);
export const takeUp = (m, id, t, year) => { m.calling = { id, t: t ? t.id : 0, y: Math.round(year * 1000) / 1000 }; };
export const cleanCalling = (c) => (c && typeof c === 'object' && CALLINGS[c.id] ? { id: c.id, t: Number.isFinite(c.t) ? c.t : 0, y: Number.isFinite(c.y) ? c.y : 0 } : null);
// ---- its goods
const kept = new Map();
// Everything it can make: recipes, the simple ones first. known: the latest age a people has reached
export function recipesOf(id, known = 9) { let l = kept.get(id); if (!l) kept.set(id, (l = CALLINGS[id] && CALLINGS[id].goods ? CALLINGS[id].goods.map((out) => ({ out, need: {}, at: '', n: 1, lvl: 0, ...(ITEMS[out].era ? { era: ITEMS[out].era } : {}) })) : CALLINGS[id] ? RECIPES.filter((r) => CALLINGS[id].makes(r.out)).sort((a, b) => a.lvl - b.lvl) : [])); return l.filter((r) => !(r.era > known)); }
export const isWare = (id, item) => !!(CALLINGS[id] && ITEMS[item] && CALLINGS[id].makes(item));
// Metals that people of an age have heard of. Nobody orders a sword of something no one has ever seen.
const HEARD = [1, 1, 2, 3, 5, 6, 7], FINE = [1, 3, 4]; // and the age in which somebody asks for the gear of a class, by its quality
// What somebody could ask of this workshop: things that can be made in this age by hands as good as these, or nearly.
const DEEP = { silver_ore: 1, gold_ore: 1, lead_ore: 1, crystal: 1, gem: 1, titanium_ore: 2, cobalt_ore: 3, chromium_ore: 3, tungsten_ore: 4, platinum_ore: 4, silver: 1, gold: 1, iron: 2, mirror: 2 }; // the age in which people begin to ask for it
const suits = (id, cul) => { const P = pieceOf(id), who = P && PEOPLE[P.cls]; return !who || cul === undefined || raceOf(cul).id === who; };
export function asked(id, era, craft, cul) { const known = era; return recipesOf(id, known).filter((r) => !(CALLINGS[id].goods && DEEP[r.out] > era) && !ITEMS[r.out].war /* nobody orders those by letter */).filter((r) => r.lvl <= craft + 3 && !(inBar.has(r.out) && r.out === 'bronze' && era > 2) && !(ITEMS[r.out].of && METALS[ITEMS[r.out].of] && METALS[ITEMS[r.out].of].rank > HEARD[era]) && !(pieceOf(r.out) && FINE[pieceOf(r.out).i] > era) && suits(r.out, cul) && !refuses(cul, ITEMS[r.out])); }
// Three things that a town is short of this season, and pays more for: [id]
export function wanted(t, id, era, year) { const l = [...new Set(recipesOf(id, era).filter((r) => !(CALLINGS[id].goods && DEEP[r.out] > era) && !ITEMS[r.out].war && r.lvl <= 20 && !(ITEMS[r.out].of && METALS[ITEMS[r.out].of].rank > HEARD[era]) && !(pieceOf(r.out) && FINE[pieceOf(r.out).i] > era) && suits(r.out, t.cul) && !refuses(t.cul, ITEMS[r.out])).map((r) => r.out))], s = dayIn(year), o = []; for (let i = 0; i < 9 && o.length < Math.min(3, l.length); i++) { const q = l[Math.floor(hash2(t.seed ^ (signOf(id) * 977), s, i) * l.length)]; if (!o.includes(q)) o.push(q); } return o; }
// Hands that do nothing else all day are better at it, at their own bench: levels of craft on top.
export const KNACK = 2;
