// The other body of an Azhuran whose life the player lives: how large, how fast and how strong it is, and where it fits.
// Numbers only; dragon.js moves it.
import { BODIES } from '../creatures/dragons.js';
import { SPECIES } from '../creatures/species.js';
import { gapTo } from '../build/foot.js';
// hp, dmg: times those of the human form. pain: share of a blow that is felt. mend: how fast wounds close. tire: what every effort costs. weary: seconds before a beaten dragon comes again.
export const FORM = { hp: 3, dmg: 3, pain: 0.5, mend: 0.4, tire: 1.5, left: 0.15, weary: 45 };
const WIDE = { drake: 0.85, wyvern: 1, dragon: 1.3, lung: 0.6, hydra: 1.3, basilisk: 1.25, serpent: 0.8 }, JAWS = { drake: 1, wyvern: 0.88, dragon: 1.12, lung: 0.92, hydra: 0.85, basilisk: 1.15, serpent: 1.1 }; // half the width of the trunk in metres, how hard it bites
// Beside a wild one of its kind: the more horns the larger, and the chosen the largest.
export const sizeOf = (b) => (b.horns === 1 ? 1.05 : 0.66 + (b.horns - 2) * 0.0333);
// What that means for teeth and wounds: 1 for seven horns.
export const bulkOf = (b) => sizeOf(b) / sizeOf({ horns: 7 });
const kept = new Map();
// Does it breathe under water? Serpents and hydras do, and a basilisk with water in its blood: it walks along the bottom.
export const gills = (b) => !!BODIES[b.body].swims || (b.body === 'basilisk' && b.els.includes('water'));
// What star.js and the physics want to know of a body.
export function formOf(b) {
  const key = `${b.body}${b.horns}${gills(b) ? 'w' : ''}`; let f = kept.get(key); if (f) return f; const D = BODIES[b.body], k = sizeOf(b), s = SPECIES[b.body], fly = !D.air ? 0 : b.body === 'lung' ? 50 : 42; f = { form: true, heir: true, lift: false, soar: 0, hp: 2.2 * FORM.hp, dmg: 1.8 * FORM.dmg, fly, flyMost: fly * 3.8, cruise: fly * 0.45, run: D.land, runMost: D.land * 1.9, fall: 40, wide: WIDE[b.body] * k, tall: s.big * k, swim: D.water ? 25 : D.swims ? 11 : gills(b) ? 9 : 3.4, gills: gills(b), bed: b.body === 'basilisk' && gills(b) }; kept.set(key, f); return f;
}
// The blow of a dragon as a weapon. heavy: the tail, turn: every second light one is a claw.
// pure: the chosen as their element.
export function blowOf(b, heavy = false, turn = 0, pure = false) {
  const s = SPECIES[b.body], k = sizeOf(b), dmg = 11 * FORM.dmg * JAWS[b.body] * bulkOf(b) * (pure ? 1.25 : 1), base = { id: '', skill: 'blades', claw: 1, blunt: 0, tire: 6, wyrm: true, chop: 0 }; if (heavy) return { ...base, n: 'Tail', act: 'sweep', claw: 0, blunt: 1, lash: 1, dmg: dmg * 0.75, reach: s.long * k * 0.42 + 1.4, rate: 0.95, tire: 9, floor: 2.4 }; if (turn && b.body !== 'wyvern' && b.body !== 'hydra' && b.body !== 'serpent') return { ...base, n: 'Claw', act: 'maul', dmg: dmg * 0.92, reach: s.front * k * 0.6 + 1.6, rate: 0.5, many: 3 };
  return { ...base, n: b.body === 'hydra' && turn ? 'Three heads' : turn ? 'Snap' : 'Bite', act: 'attack', dmg: turn ? dmg * 0.92 : dmg, reach: s.front * k + 1.3, rate: 0.62, many: b.body === 'hydra' ? 3 : 1 };
}
// Is there room to turn into it? density: rock above 0. near: walls and trunks, as the hero knows them.
export function fits(b, x, y, z, density, near) {
  const f = formOf(b), r = f.wide * 1.5, up = f.tall * 0.9; for (let h = 0.8; h < up; h += 0.6) if (density(x, y + h, z) > 0) return false; for (const h of [0.95, Math.max(1.4, up * 0.55)]) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; if (density(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r) > 0.25) return false; }
  for (const o of near) { if (y > o.top || y + 1 < o.low) continue; if (gapTo(o, x, z).d < (o.tree ? f.wide * 0.6 : r)) return false; } return true;
}
