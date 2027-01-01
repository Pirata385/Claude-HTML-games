// A whole suit of armour: helmet, breastplate, greaves and boots of one making. Each piece stops its part of a blow and does its
// part of what the material does (metals.js); whoever wears all four has more of it than the parts add up to. Pure rules.
import { ITEMS } from './items.js';
import { CAP, YES } from './metals.js';
export const SUIT = ['head', 'body', 'legs', 'feet'], BONUS = 0.5, HARDER = 0.05; // half as much again; and what it is worth where there is nothing left to gain
const at = (gear, s) => (gear[s] ? ITEMS[gear[s]] : null), fine = (v) => Math.round(v * 1e6) / 1e6;
// How much of a blow all of it stops, 0..1. A robe or a uniform is one piece from neck to foot: nothing beside it adds to that.
export function guardOf(gear) { const g = (s) => { const I = at(gear, s); return (I && I.guard) || 0; }, b = at(gear, 'body'), rest = g('head') + g('legs') + g('feet'); return fine(b && b.whole ? Math.max(g('body'), rest) : g('body') + rest); }
// What the pieces belong to, when all four do, or ''.
export function suitOf(gear) { const b = at(gear, 'body'), s = b && b.suit; return s && SUIT.every((p) => { const I = at(gear, p); return I && I.suit === s; }) ? s : ''; }
export const wornOf = (gear, suit) => SUIT.filter((p) => { const I = at(gear, p); return !!I && !!suit && I.suit === suit; }).length;
// Armour, and not a hat or a pair of sandals.
export const isArmour = (I) => !!I && (I.k === 'body' || !!I.suit), armourIn = (gear) => SUIT.map((p) => at(gear, p)).filter(isArmour);
// How much of the armour somebody wears is metal: 0 none of it, 1 all.
const WEIGHT = { head: 0.2, body: 0.4, legs: 0.2, feet: 0.2 }; export const metalOn = (gear) => fine(SUIT.reduce((n, p) => { const I = at(gear, p); return n + (I && I.metal ? WEIGHT[p] : 0); }, 0));
// What a whole suit gives beyond its pieces. sum: what everything does together (sumOf), light: 'day' or 'night'. Returns { perk: more of it }.
export function bonusOf(gear, light, sum) {
  if (!suitOf(gear)) return {}; const all = {}, o = {}; for (const p of SUIT) { const I = at(gear, p); for (const q of [I.perk, I.hours === light ? I.wake : null]) for (const [k, v] of Object.entries(q || {})) all[k] = (all[k] || 0) + v; }
  for (const [k, v] of Object.entries(all)) { if (YES.has(k) || v <= 0) continue; const top = CAP[k] === undefined ? 1e9 : CAP[k], had = sum[k] || 0; if (had >= top - 1e-6) o.guard = Math.max(o.guard || 0, HARDER); else if (k === 'guard') o.guard = Math.max(o.guard || 0, fine(v * BONUS)); else o[k] = fine(Math.min(top - had, v * BONUS)); } return o;
}
// The four pieces of the suit that a piece belongs to, of the same quality: { head, body, legs, feet }, each an id.
export function piecesOf(I) { const o = {}; if (I && I.suit) for (const q of Object.values(ITEMS)) if (q.suit === I.suit && (!I.cls || q.fine === I.fine) && !o[q.part]) o[q.part] = q.id; return o; }
