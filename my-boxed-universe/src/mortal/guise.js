// What protects somebody is one thing, and what one sees of it another. Before a wardrobe of one's own, something else can be shown
// on the head, the trunk, the legs and the feet than what is worn there: a straw hat where there is an iron helmet. The guise is
// kept by place, so that it outlasts the next helmet; nothing but the look depends on it. Pure rules: no drawing.
import { ITEMS } from './items.js';
import { refusal } from './wearing.js';
export const SPOTS = { head: 'Head', body: 'Body', legs: 'Legs', feet: 'Feet' };
// Where a thing would be shown, or ''. Shirts and coats and breastplates all belong to the trunk.
export const spotOf = (I) => (!I ? '' : I.k === 'body' || (I.k === 'wear' && I.on === 'top') ? 'body' : I.k === 'wear' && SPOTS[I.on] ? I.on : '');
// What is really worn there. Armour comes before the shirt under it.
export const wornThere = (gear, s) => gear[s] || (s === 'body' && gear.top) || null;
// What is seen there in its place, or '' where everything is as it is. Nobody is seen in a thing when they wear nothing.
export function shownAt(gear, guise, s) { const id = guise && guise[s], on = wornThere(gear, s); return id && on && id !== on && spotOf(ITEMS[id]) === s ? id : ''; }
// What the body looks like it wears: { place: id }.
export function seenIn(gear, guise) { const g = { ...gear }; for (const s in SPOTS) { const id = shownAt(gear, guise, s); if (!id) continue; if (s === 'body' && ITEMS[id].k !== 'body') { g.body = null; g.top = id; } else g[s] = id; } return g; }
// Whether it is armour and not a hat or a shirt.
const arms = (id) => (ITEMS[id].suit || ITEMS[id].k === 'body' ? 1 : 0);
// What there is to choose from: all that fits there, in the bag, on the body and in boxes (lists of stacks), and what was chosen before.
export function choices(m, boxes = []) {
  const have = new Set([...Object.values(m.gear).filter(Boolean), ...[m.bag, ...boxes].flatMap((l) => l.map((e) => e[0])), ...Object.values(m.guise)]), all = Object.keys(ITEMS).filter((id) => have.has(id) && spotOf(ITEMS[id]) && !refusal(m, id)).sort((a, b) => arms(a) - arms(b)) /* clothes come first */, o = {}; for (const s in SPOTS) o[s] = all.filter((id) => spotOf(ITEMS[id]) === s && id !== wornThere(m.gear, s)); return o;
}
export function cleanGuise(q) { const o = {}; if (q && typeof q === 'object') for (const s in SPOTS) if (typeof q[s] === 'string' && spotOf(ITEMS[q[s]]) === s) o[s] = q[s]; return o; }
