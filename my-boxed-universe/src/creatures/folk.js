// Whose body is it? Every people that is not human has a skeleton of its own, and some have a small mesh over the common one.
import { humanRig, HUMAN_FLESH, buildHuman, plumeOf } from './human.js';
import { azRig, AZ_FLESH, buildAzhuran } from './azhuran.js';
import { hyRig, HY_FLESH, buildHyran, buildParts as mare } from './hyran.js';
import { hpRig, HP_FLESH, buildHarpin, buildParts as bird, unshod } from './harpin.js';
import { CULTURES } from '../life/names.js';
import { RACES } from '../life/races.js';
// base: what is left of the common body under those parts. hue: a fifth colour for them, from that of the hair
const FOLK = { hyran: { rig: hyRig, flesh: HY_FLESH, parts: mare, whole: buildHyran }, harpin: { rig: hpRig, flesh: HP_FLESH, parts: bird, whole: buildHarpin, base: unshod, hue: plumeOf } };
// 'hyran', 'harpin' or '': the people whose parts somebody has. cul: number of a culture
export const folkOf = (cul) => { const r = cul === undefined || !CULTURES[cul] ? '' : CULTURES[cul].race; return FOLK[r] ? r : ''; };
// Whoever chose hair and clothes for themselves still has the body of their people: ears, a tail, wings, and another height.
export const plumed = (d) => { const F = FOLK[d.folk]; return F && F.hue ? { ...d, tints: [...d.tints.slice(0, 4), F.hue(d.tints[3])] } : d; };
export const bodied = (d, cul) => { const F = folkOf(cul); return F ? plumed({ ...d, folk: F, scale: (d.scale || 1) * (RACES[F].tall || 1) }) : d; };
export const rigOf = (blood, folk) => (blood ? azRig : folk ? FOLK[folk].rig : humanRig);
export const fleshOf = (rig) => (rig === azRig ? AZ_FLESH : (Object.values(FOLK).find((F) => F.rig === rig) || { flesh: HUMAN_FLESH }).flesh);
// Has this people feet that go into boots, and a back that carries a cape?
export const winged = (folk) => folk === 'harpin';
// The common body as this people has it, and what to call it: [name, mesh]
export const baseOf = (folk, skin) => (FOLK[folk] && FOLK[folk].base ? FOLK[folk].base(skin) : skin), baseName = (folk) => (FOLK[folk] && FOLK[folk].base ? `~${folk}` : '');
// The body as one mesh. id: 'human', 'azhuran' or one of those above
export const wholeOf = (id, d) => (id === 'azhuran' ? buildAzhuran(d) : FOLK[id] ? FOLK[id].whole(d, 0) : buildHuman(d)), isWhole = (id) => id === 'human' || id === 'azhuran' || !!FOLK[id];
export const idOf = (a) => (a.az ? 'azhuran' : a.folk || 'human');
// What is drawn over the body of somebody of that people. own: as in closeup.js
export const partsOf = (actors, folk, own = '') => actors.kind(`${own}parts~${folk}`, () => [FOLK[folk].parts(1), FOLK[folk].parts(0)]);
