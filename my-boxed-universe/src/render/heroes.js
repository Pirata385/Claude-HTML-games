// The player's own body: a human one that can wear anything, or one made for the Azhuran whose life this is, with the
// horns, the tail and the wings it was born with.
import { buildHuman } from '../creatures/human.js';
import { buildAzhuran } from '../creatures/azhuran.js';
import { rigOf, fleshOf, baseOf, baseName } from '../creatures/folk.js';
const nameOf = (b, folk) => (b ? `hero~${b.horns}${b.tail}${b.wings ? 'w' : ''}` : `hero${baseName(folk)}`);
// Returns { kind, rig, flesh } from the actors that draw it.
export function heroBody(A, blood, folk = '') { const id = nameOf(blood, folk); if (blood) for (const k of [...A.kinds.keys()]) if (k.startsWith('hero~') && !/^hero~(wear|hair|beard|parts)/.test(k) && k !== id) A.drop(k); return { id, kind: A.kind(id, () => [blood ? buildAzhuran(1, blood) : baseOf(folk, buildHuman(1)), null]), rig: rigOf(blood, folk), flesh: fleshOf(rigOf(blood, folk)) }; }
export const isHero = (id) => id === 'hero' || id.startsWith('hero~');
