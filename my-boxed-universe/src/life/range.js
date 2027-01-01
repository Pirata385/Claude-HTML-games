// Whose land is it? Every herd, pack and shoal has room of its own around it. How much follows from size, teeth and numbers,
// and between two of them it follows from what they are to one another: bands of deer graze within sight of each other, a hare hardly
// bothers a stag, and nobody grazes where wolves live. The herds of the whole box (web.js) and those near the camera (wilds.js) keep
// to the same rules.
import { SPECIES } from '../creatures/species.js';
import { clamp } from '../core/noise.js';
import { eats } from './web.js';
export const WIDEST = 230; // nobody asks for more than this between two herds, metres
// Metres around the middle of a herd in which it wants to be alone.
export function roomOf(s) {
  if (s.realm === 'air') return s.low ? 34 : clamp(48 + s.big * 10, 50, 85); const hunts = s.diet !== 'plant' && s.fang >= 2;
  if (s.realm === 'sea') return clamp(16 + s.big * 12, 18, 60) * (hunts ? 1.5 : 1);
  if (s.big < 0.8 && !hunts) return s.diet === 'meat' ? 38 : 27; return clamp(34 + s.big * 11, 36, 84) * (hunts ? 1.4 : 1);
}
// How much of all that room they insist on: hunters on all of it, those who graze together on half.
const teeth = (s) => s.diet !== 'plant' && s.fang >= 2, close = (a, b) => (eats(a, b) > 0 || eats(b, a) > 0 ? 1.2 : teeth(a) || teeth(b) ? (a.id === b.id ? 1.1 : 0.85) : a.realm !== 'land' ? 0.85 : a.id === b.id ? 0.62 : Math.min(a.big, b.big) < 0.8 ? 0.42 : 0.52);
const kept = new WeakMap();
// How far apart the middles of two herds are at the least. 0: they do not meet, one flies or swims and the other does not.
export function gapOf(a, b) { if (a.realm !== b.realm || a.dragon || b.dragon) return 0; let m = kept.get(a); if (!m) kept.set(a, (m = new WeakMap())); let v = m.get(b); if (v === undefined) m.set(b, (v = clamp((roomOf(a) + roomOf(b)) * close(a, b), 30, WIDEST))); return v; }
// How crowded a place is for a herd of kind s, 0 when everybody else is far enough. w: the world, skip: itself
// Asked very often: whoever is further away than any two herds could mind is left out before anything else.
export function crowded(w, s, x, z, herds, skip = null) {
  let v = 0; const S = w.wrap ? w.m.side : 0; for (const h of herds) { if (!h || h === skip) continue; let dx = x - h.x, dz = z - h.z; if (S) { dx -= S * Math.round(dx / S); dz -= S * Math.round(dz / S); } if (dx > WIDEST || dx < -WIDEST || dz > WIDEST || dz < -WIDEST) continue; const g = gapOf(s, SPECIES[h.s] || s), d2 = dx * dx + dz * dz; if (d2 < g * g) v = Math.max(v, 1 - Math.sqrt(d2) / g); } return v;
}
