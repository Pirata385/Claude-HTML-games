// The two dresses for the deep. One is as heavy as its wearer and walks on the bottom; the other swims like a seal.
import { ITEMS } from './items.js';
// What somebody has on for it, or null. Nobody dives in it while another body is on: a horse or a dragon.
export const gearOf = (m) => { const I = m && !m.formed && m.gear && m.gear.body ? ITEMS[m.gear.body] : null; return I && I.air ? I : null; };
// How much longer the air lasts with what one wears.
export const airIn = (m) => { const G = gearOf(m); return G ? G.air : 1; };
