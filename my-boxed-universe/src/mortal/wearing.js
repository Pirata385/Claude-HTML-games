// What somebody wears, as a list of places on the body: what fits where, and what would change. Pure rules; the screen is
// ui/wardrobe.js, the clothes themselves are in craft/clothes.js.
import { raceOf } from '../life/races.js';
import { ITEMS } from './items.js';
import { GEAR, placeOf } from './self.js';
import { neat } from '../craft/clothes.js';
import { guardOf, suitOf } from './suits.js';
// Why a thing cannot be worn, or ''. Horns leave no room for a hat.
export const refusal = (m, id) => (ITEMS[id] && ITEMS[id].suit ? '' /* armour is made for whoever wears it */ : placeOf(ITEMS[id]) === 'head' && m.blood ? 'No hat goes over horns.' : !raceOf(m.cul).glides ? '' : placeOf(ITEMS[id]) === 'feet' ? 'No shoe goes over talons.' : placeOf(ITEMS[id]) === 'back' ? 'There are wings on that back already.' : '');
export const fits = (m, id, place) => placeOf(ITEMS[id]) === place && !refusal(m, id);
export const wornAt = (m, id) => GEAR.find((s) => m.gear[s] === id) || '';
// Everything one can say about somebody in numbers that clothes and arms change.
export function numbersOf(m) { const w = m.weapon(), p = m.perks, off = m.gear.off && ITEMS[m.gear.off]; return { guard: Math.round(100 * Math.min(0.85, guardOf(m.gear) + (p.guard || 0))), warm: Math.round(100 * m.warmth), dmg: Math.round(w.dmg * ((w.gun && w.gun.pellets) || 1)), pace: +(1 / w.rate).toFixed(1), block: Math.round(100 * ((off && off.block) || 0)), run: Math.round(100 * Math.min(0.95, p.sprint || 0)), hp: Math.round(m.maxHp), mana: Math.round(m.maxMana), talk: neat(m.gear), suit: suitOf(m.gear) ? 1 : 0 }; }
const NAMES = { guard: ['Stops', '% of a blow'], warm: ['Warmth', ' of 100'], dmg: ['Damage', ''], pace: ['Blows a second', ''], block: ['The shield stops', '%'], run: ['Running costs less breath', '%'], hp: ['Health', ''], mana: ['Magic', ''], talk: ['People listen', ''] };
const line = (k, a, b) => ({ k, up: b > a, t: k === 'suit' ? (b > a ? 'The suit is complete.' : 'The suit is no longer complete.') : k === 'talk' ? (b > a ? 'People will listen to you a little better.' : 'People will listen to you a little less.') : `${NAMES[k][0]}: ${a} → ${b}${NAMES[k][1]}` });
// What putting it on (or taking it off, when it is worn) changes: [{ k, up, t }]. The body stays as it was.
export function changes(m, id) { const was = m.gear, bag = m.bag, a = numbersOf(m); m.gear = { ...was }; m.bag = [...bag.map((e) => e.slice())]; let b = a; try { m.bag.length = Math.min(m.bag.length, m.room - 2); if (!m.has(id)) m.bag.push([id, 1]); if (m.wear(id)) b = numbersOf(m); } finally { m.gear = was; m.bag = bag; } return Object.keys(a).filter((k) => a[k] !== b[k]).map((k) => line(k, a[k], b[k])); }
// Into one of the five places at hand; whatever is there changes places with it.
export function atHand(m, id, i) { const was = m.quick.indexOf(id); if (was === i) return false; if (was >= 0) m.quick[was] = m.quick[i]; m.quick[i] = id; return true; }
export const goesAtHand = (id) => ['hand', 'off', 'food', 'potion', 'place', 'body'].includes(ITEMS[id].k) || !!ITEMS[id].blow;
