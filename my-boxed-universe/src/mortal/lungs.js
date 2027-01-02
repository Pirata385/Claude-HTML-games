// Air under water. It is a store of its own, apart from the breath that running costs: somebody at rest down there uses it
// up as well, only more slowly. It comes back in a few breaths above, and who stays below without any drowns.
import { raceOf } from '../life/races.js';
import { airIn } from './divers.js';
export const AIR = 45, EASY = 0.7, HURRIED = 1.7, LOSS = 7; // seconds of a grown human; what rest and haste make of a second; health lost in each one without
export const gilled = (m) => !!(m.divine || m.perks.gills);
export const airMost = (m) => AIR * (raceOf(m.cul).lungs || 1) * (1 + m.skill('breath') * 0.02) * (1 + (m.perks.breath || 0)) * (m.charm.swim ? 2.5 : 1) * (m.blood && m.blood.body === 'serpent' ? 3 : 1) * airIn(m); // who carries a serpent inside has its lungs
// e.under: the mouth is under water. e.home: this body belongs there. Returns the health it costs.
export function breathe(m, dt, e, say) {
  const most = airMost(m); if (m.air === undefined || m.air > most) m.air = most; if (!e.under || e.home || gilled(m)) { m.air = Math.min(most, m.air + dt * most / 2.6); return 0; }
  m.air = Math.max(0, m.air - dt * (e.sprint ? HURRIED : e.still ? EASY : 1) * (e.borne || 1)); /* borne: on the back of one who belongs there, who does the work */ if (m.air <= 0) { say('drowning'); return LOSS * dt; } if (m.air < most * 0.3) say('airless'); return 0;
}
// What swimming costs the legs, in breath a second. Who lies still on the water is carried by it.
export const strokeOf = (e) => (e.still ? 0 : e.sprint ? 3.4 : 1.4) * (e.fins ? 0.5 : 1);
