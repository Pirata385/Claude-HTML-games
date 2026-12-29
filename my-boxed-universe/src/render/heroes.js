// The player's own body: a human one that can wear anything, or one made for the Azhuran whose life this is, with the
// horns, the tail and the wings it was born with.
import { buildHuman, humanRig, HUMAN_FLESH } from '../creatures/human.js';
import { buildAttire } from '../creatures/attire.js';
import { buildAzhuran, azRig, AZ_FLESH } from '../creatures/azhuran.js';
const nameOf = (b) => (b ? `hero~${b.horns}${b.tail}${b.wings ? 'w' : ''}` : 'hero');
// Returns { kind, rig, flesh } from the actors that draw it.
export function heroBody(A, blood) { const id = nameOf(blood); if (blood) for (const k of [...A.kinds.keys()]) if (k.startsWith('hero~') && !k.startsWith('hero~wear') && k !== id) A.drop(k); return { id, kind: A.kind(id, () => [blood ? buildAzhuran(1, blood) : buildHuman(1), null]), rig: blood ? azRig : humanRig, flesh: blood ? AZ_FLESH : HUMAN_FLESH }; }
export const isHero = (id) => id === 'hero' || id.startsWith('hero~');
// What the player wears (creatures/attire.js), built of nothing else. The last two sets are kept.
export function wardrobe(A, W) { const id = `hero~wear${W.mask}.${W.hold}`; if (!A.kinds.has(id)) for (const k of [...A.kinds.keys()].filter((q) => q.startsWith('hero~wear')).slice(0, -1)) A.drop(k); return A.kind(id, () => [buildAttire(1, W), null]); }
