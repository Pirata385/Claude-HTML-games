// Whose body is it? Every people that is not human has a skeleton of its own, and some have a small mesh over the common one.
import { humanRig, HUMAN_FLESH, buildHuman } from './human.js';
import { azRig, AZ_FLESH, buildAzhuran } from './azhuran.js';
import { hyRig, HY_FLESH, buildHyran, buildParts } from './hyran.js';
import { CULTURES } from '../life/names.js';
import { RACES } from '../life/races.js';
const FOLK = { hyran: { rig: hyRig, flesh: HY_FLESH, parts: buildParts, whole: buildHyran } };
// 'hyran' or '': the people whose parts somebody has. cul: number of a culture
export const folkOf = (cul) => { const r = cul === undefined || !CULTURES[cul] ? '' : CULTURES[cul].race; return FOLK[r] ? r : ''; };
// Whoever chose hair and clothes for themselves still has the body of their people: ears, a tail, and more height.
export const bodied = (d, cul) => { const F = folkOf(cul); return F ? { ...d, folk: F, scale: (d.scale || 1) * (RACES[F].tall || 1) } : d; };
export const rigOf = (blood, folk) => (blood ? azRig : folk ? FOLK[folk].rig : humanRig);
export const fleshOf = (rig) => (rig === azRig ? AZ_FLESH : rig === hyRig ? HY_FLESH : HUMAN_FLESH);
// The body as one mesh. id: 'human', 'azhuran', 'hyran'
export const wholeOf = (id, d) => (id === 'azhuran' ? buildAzhuran(d) : FOLK[id] ? FOLK[id].whole(d, 0) : buildHuman(d));
export const idOf = (a) => (a.az ? 'azhuran' : a.folk || 'human');
// What is drawn over the body of somebody of that people. own: as in closeup.js
export const partsOf = (actors, folk, own = '') => actors.kind(`${own}parts~${folk}`, () => [FOLK[folk].parts(1), FOLK[folk].parts(0)]);
