// The player's own body: a human one that can wear anything, or one made for the Azhuran whose life this is, with the
// horns, the tail and the wings it was born with.
import { buildHuman, humanRig, HUMAN_FLESH } from '../creatures/human.js';
import { buildAzhuran, azRig, AZ_FLESH } from '../creatures/azhuran.js';
const nameOf = (b) => (b ? `hero~${b.horns}${b.tail}${b.wings ? 'w' : ''}` : 'hero');
// Returns { kind, rig, flesh } from the actors that draw it.
export function heroBody(A, blood) { const id = nameOf(blood); if (blood) for (const k of [...A.kinds.keys()]) if (k.startsWith('hero~') && !/^hero~(wear|hair|beard)/.test(k) && k !== id) A.drop(k); return { id, kind: A.kind(id, () => [blood ? buildAzhuran(1, blood) : buildHuman(1), null]), rig: blood ? azRig : humanRig, flesh: blood ? AZ_FLESH : HUMAN_FLESH }; }
export const isHero = (id) => id === 'hero' || id.startsWith('hero~');
