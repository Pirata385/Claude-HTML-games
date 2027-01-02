// What a dead beast still has to give, and what a good knife adds to it. Rules only: hands.js bends down and takes it.
import { SPECIES } from '../creatures/species.js';
import { GENOMES } from '../creatures/genomes.js';
import { clamp } from '../core/noise.js';
// The chance of one more of each thing that comes off a carcass, with such a knife in the hand.
export const EDGES = { bone: 0.12, stone: 0.15, bronze: 0.2, iron: 0.25, steel: 0.3 };
// spec, size: whose body, how: how well somebody knows this work (1 for anybody), roast: it is done already, knife: the chance
// from the knife in the hand, fish: what its kind is called in a bag, if it has a name there, rnd: only asked when there is one. Returns [[id, how many]].
export function lootOf(spec, size = 1, { how = 1, roast = false, knife = 0, fish = '' } = {}, rnd = Math.random) {
  const s = SPECIES[spec], big = s.big * size, parts = (GENOMES[spec] || {}).parts || [], has = (...l) => parts.some((p) => l.includes(p.k)), o = [], add = (id, v, most) => o.push([id, clamp(Math.round(v * how), 1, most) + (knife && rnd() < knife ? 1 : 0)]), done = roast ? '_cooked' : '';
  if (fish && !roast) o.push([fish, 1]); else if (s.realm === 'sea' && !s.dragon) add(`fish${done}`, big * 3, 14); else { add(`meat${done}`, big * 1.5, 14); if (big > 0.4) add('hide', big * 1.1, 10); } if (big > 0.8) add('bone', big, 8); if (!s.dragon && (s.realm === 'air' || has('stubs', 'fan', 'wings'))) add('feather', 2 + big * 2, 14); if (has('horn', 'antlers')) add('horn', big * 0.5, 4); return o;
}
// ---- the hunting horn. How far those hear it that belong to whoever blows it, and how far those run that do not
export const CALLS = 320, SHOOS = 38, BREATH = 9;
export const shies = (spec) => { const s = SPECIES[spec]; return !!s && !s.dragon && s.realm === 'land' && s.big < 1.1 && s.fang < 4; };
