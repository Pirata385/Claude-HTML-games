// Wool. Whoever shears a sheep lets it live, and in a few days it can be shorn again. Rules only: which beasts have a
// fleece, how much of it one gets, and when it is back. Kept in the book of the box: shorn: { whose: the year it happened }.
import { HOURS_PER_YEAR } from '../life/eras.js';
import { BARE } from '../creatures/species.js';
export const REGROWS = 3, MOST = 200; // days until the fleece is whole again, and how many beasts are remembered
const fin = Number.isFinite, YEARS = REGROWS * 24 / HOURS_PER_YEAR;
export const hasFleece = (a) => !!a && a.type === 'b' && !!BARE[a.spec];
// A beast of a town goes by its place in the pen, one's own by its name.
export const keyOf = (a) => (a.pet ? `pet:${a.pet.s}:${a.pet.n}` : a.key);
export const isShorn = (shorn, a, year) => { const y = shorn[keyOf(a)]; return y !== undefined && year - y < YEARS && year >= y; };
export const daysLeft = (shorn, a, year) => (isShorn(shorn, a, year) ? Math.max(1, Math.ceil((YEARS - (year - shorn[keyOf(a)])) * HOURS_PER_YEAR / 24)) : 0);
// How many bundles come off: what hands can pull, or two or three with a knife. more: one on top for whoever does it all day
export const bundles = (knife, roll, more = 0) => (knife ? (roll < 0.5 ? 2 : 3) : 1) + more;
export function shear(shorn, a, year, knife, roll, more) {
  if (!hasFleece(a) || a.dead || isShorn(shorn, a, year)) return 0; for (const k of Object.keys(shorn)) if (!(year - shorn[k] < YEARS)) delete shorn[k]; shorn[keyOf(a)] = Math.floor(year * 1e5) / 1e5; /* never later than now */ const l = Object.keys(shorn); if (l.length > MOST) delete shorn[l[0]]; return bundles(knife, roll, more);
}
export const cleanShorn = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([k, v]) => k.length < 80 && fin(v)).slice(-MOST));
