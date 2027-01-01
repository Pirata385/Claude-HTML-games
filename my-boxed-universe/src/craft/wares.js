// What an anvil makes, sorted for whoever looks for something in it. Pure rules: no drawing.
import { ITEMS } from '../mortal/items.js';
import { CLASSES } from '../mortal/classes.js';
// [id, its name, a thing that stands for it]
export const SORTS = [['tools', 'Tools', 'pick_iron'], ['swords', 'Swords', 'sword_iron'], ['spears', 'Spears', 'spear_iron'], ['bows', 'Bows', 'bow_iron'], ['guns', 'Guns', 'rifle'], ['armour', 'Armour', 'armour_iron'], ['bands', 'Bands', 'band_iron'], ['class', 'Class', 'k_rapier1'], ['other', 'Other', 'ring']];
const HELD = { SPEAR: 'spears', BOW: 'bows', PISTOL: 'guns', REVOLVER: 'guns', SHOTGUN: 'guns', RIFLE: 'guns' };
// What belongs to one class lies together, whatever it is.
const KINDS = Object.keys(CLASSES); export const together = (l) => (l.some((r) => ITEMS[r.out].cls) ? l.slice().sort((a, b) => KINDS.indexOf(ITEMS[a.out].cls) - KINDS.indexOf(ITEMS[b.out].cls)) : l);
export function sortOf(id) { const I = ITEMS[id]; if (I.cls) return 'class'; if (I.chop || I.mine || I.knife) return 'tools'; if (I.k === 'hand') return HELD[I.hold] || 'swords'; if (I.k === 'ammo') return 'guns'; if (I.k === 'body' || I.k === 'off' || I.suit) return 'armour'; return I.k === 'band' ? 'bands' : 'other'; }
