// What a station makes, put in order for whoever looks for something in its book: first by what kind of thing it is, then by what it
// is made of. Pure rules: no drawing.
import { ITEMS } from '../mortal/items.js';
import { METALS } from '../mortal/metals.js';
import { CLASSES } from '../mortal/classes.js';
// For each station the kinds of things: [id, its name, a thing that stands for it]
export const SORTS = {
  anvil: [['tools', 'Tools', 'pick_iron'], ['swords', 'Swords', 'sword_iron'], ['spears', 'Spears', 'spear_iron'], ['bows', 'Bows', 'bow_iron'], ['guns', 'Guns', 'rifle'], ['armour', 'Armour', 'armour_iron'], ['bands', 'Bands', 'band_iron'], ['class', 'Class', 'k_rapier1'], ['other', 'Other', 'ring']],
  bench: [['tools', 'Tools', 'pick_stone'], ['arms', 'Weapons', 'bow'], ['armour', 'Armour', 'armour_leather'], ['class', 'Class', 'k_greatbow1'], ['clothes', 'Clothes', 'hat'], ['stations', 'Stations', 'workbench'], ['furniture', 'Furniture', 'made_chair'], ['travel', 'Travel', 'saddle'], ['draughts', 'Draughts', 'potion_heal'], ['paper', 'Paper', 'book_empty'], ['other', 'Other', 'rope']],
  loom: [['cloth', 'Cloth', 'cloth'], ['clothes', 'Clothes', 'shirt'], ['class', 'Class', 'k_duelcoat1']],
  fire: [['meat', 'Roasts', 'meat_cooked'], ['pot', 'Pots', 'stew'], ['bake', 'Baking', 'bread']],
  furnace: [['metal', 'Metals', 'iron'], ['stone', 'Stones', 'nephrite']],
};
SORTS.hand = SORTS.bench;
const HELD = { SPEAR: 'spears', BOW: 'bows', PISTOL: 'guns', REVOLVER: 'guns', SHOTGUN: 'guns', RIFLE: 'guns' }, KNOWN = { stick: 'other', rope: 'other', bonemeal: 'other', powder: 'draughts', soap: 'draughts', salad: 'other', paper: 'paper', ledger: 'paper', almanac: 'paper', saddle: 'travel', saddlebag: 'travel', torch: 'tools', rod: 'tools', rod_reel: 'tools', net: 'tools', creel: 'tools', lure: 'tools', harpoon: 'arms', shellbox: 'other', searolls: 'other', pearls: 'other', cup: 'other', comb: 'other', bugle: 'other', cloth: 'cloth', blanket: 'cloth' }, ROAST = new Set(['meat_cooked', 'fish_cooked']), POT = new Set(['stew', 'soup', 'broth', 'porridge', 'wanderpot', 'flowertea', 'chowder']), STONES = new Set(['corblue', 'corred', 'nephrite', 'vesperite', 'dawndosite']);
// Which kind something is at a station.
export function sortOf(id, st = 'anvil') {
  const I = ITEMS[id]; if (st === 'fire') return ROAST.has(id) ? 'meat' : POT.has(id) ? 'pot' : 'bake'; if (st === 'furnace') return STONES.has(id) ? 'stone' : 'metal'; if (I.cls) return 'class';
  if (st === 'anvil') { if (I.chop || I.mine || I.knife) return 'tools'; if (I.k === 'hand') return HELD[I.hold] || 'swords'; if (I.k === 'ammo') return 'guns'; if (I.k === 'body' || I.k === 'off' || I.suit) return 'armour'; return I.k === 'band' ? 'bands' : 'other'; }
  if (KNOWN[id]) return KNOWN[id]; if (I.air && st === 'loom') return 'clothes'; if (I.chop || I.mine || I.knife) return 'tools'; if (I.k === 'hand' || I.k === 'ammo') return 'arms'; if (I.k === 'body' || I.k === 'off' || I.suit) return 'armour'; if (I.k === 'wear') return 'clothes'; if (I.craft || I.boat) return 'travel'; if (I.kit || /^made_/.test(id)) return 'furniture'; if (I.k === 'place') return 'stations'; if (I.k === 'potion') return 'draughts'; return I.k === 'book' ? 'paper' : 'other';
}
// What a thing is made of, in the order of the row above the book; and what it is, whatever it is made of.
const STUFF = ['wood', 'stone', 'bone', 'leather', 'fur', ...Object.keys(METALS)], TYPES = ['pick', 'axe', 'knife', 'rod', 'torch', 'club', 'sword', 'spear', 'bow', 'longbow', 'arrow', 'pistol', 'revolver', 'shotgun', 'rifle', 'bullet', 'shell', 'round', 'rocket', 'hat', 'straw_hat', 'beret', 'garland', 'hood', 'shirt', 'tunic', 'waistcoat', 'coat', 'dress', 'trousers', 'skirt', 'scarf', 'cloak', 'helm', 'armour', 'greaves', 'boots', 'sandals', 'shield', 'band', 'campfire', 'workbench', 'loom', 'furnace', 'anvil', 'chest', 'tent', 'claim', 'stick', 'rope'], WHERE = { hand: 0, aide: 1, head: 2, body: 3, legs: 4, feet: 5 }, KINDS = Object.keys(CLASSES);
export const stuffOf = (id) => { const I = ITEMS[id] || {}, m = I.of || (STUFF.includes(id) ? id : (/_([a-z]+)$/.exec(id) || [])[1]), i = STUFF.indexOf(m); return i < 0 ? -1 : i; };
export const typeOf = (id) => { const t = stuffOf(id) >= 0 && !STUFF.includes(id) ? id.replace(/_[a-z]+$/, '') : id, i = TYPES.indexOf(t); return i < 0 ? TYPES.length : i; };
// The recipes of a station in that order. Of a class all that belongs together lies together, from the hand down to the feet.
export function arranged(l, st) {
  const at = new Map((SORTS[st] || []).map(([k], i) => [k, i])), key = (r, i) => { const I = ITEMS[r.out], k = at.get(sortOf(r.out, st)); return I.cls ? [k, KINDS.indexOf(I.cls), WHERE[I.part || I.k] === undefined ? 5 : WHERE[I.part || I.k], I.piece, I.fine, i] : [k, typeOf(r.out), 0, '', stuffOf(r.out), i]; };
  return l.map((r, i) => [key(r, i), r]).sort(([a], [b]) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return 0; }).map((q) => q[1]);
}
// What a heading over a few of them would say: the kind, or among the things of the classes the class. one: only one kind is shown
export const headOf = (id, st, one) => { const k = sortOf(id, st); if (k === 'class') return CLASSES[ITEMS[id].cls].n; return one ? '' : (SORTS[st].find((q) => q[0] === k) || ['', ''])[1]; };
// The stuffs one can choose between above the book: every metal at the anvil, elsewhere whatever goes into more than one thing, most
// of all first.
export function stuffsAt(st, l) { if (st === 'anvil') return Object.keys(METALS); const n = new Map(); for (const r of l) for (const k of Object.keys(r.need)) n.set(k, (n.get(k) || 0) + 1); return [...n].filter((q) => q[1] > 1).sort((a, b) => b[1] - a[1]).map((q) => q[0]); }
