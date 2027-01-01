// What lies in the chests and on the shelves of other people. Pure rules: who takes it, and who sees that, is in visit.js.
import { ITEMS } from '../mortal/items.js';
import { refuses } from '../life/races.js';
export const richOf = (name) => (name === 'castle' ? 3 : name === 'hall' || name === 'fort' || name === 'store' ? 1.7 : 1);
// [[id, most of it at once]]. name: which kind of building, e: era of the realm, cul: whose town it is. Nobody keeps what their people do not eat.
export function larder(name, e, cul) { const rich = richOf(name); return [['bread', 2], ['cloth', 1], ['herb', 2], ['meat_cooked', 1], ['berries', 3], ['wheat', 4], ['honey', 1], ['stick', 5], ['torch', 2], ...(e > 1 ? [['iron', 1], ['coal', 3], ['arrow', 6]] : []), ...(rich > 1.5 ? [['silver', 1], ['iron', 2]] : []), ...(rich > 2 ? [['gold', 1], ['gem', 1], ['ring', 1]] : [])].filter(([id]) => (id === 'berries' ? refuses(cul, ITEMS.meat_cooked) : !refuses(cul, ITEMS[id]))); }
