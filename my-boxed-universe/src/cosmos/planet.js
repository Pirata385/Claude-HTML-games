// What a planet is like, and the orders it gives to the generator that also makes the finite boxes.
import { native, lairs, highborn, herders, flocks } from './kin.js';
import { clamp, lerp } from '../core/noise.js';
// life: [chance, least]. folk: chance of people where there is life. The colours are leanings, not final colours.
export const KINDS = {
  garden: { name: 'Garden world', air: true, life: [0.94, 0.6], folk: 0.55, land: [0.3, 0.7], hills: [0.25, 0.8], rain: [-0.2, 0.45], odd: [0, 0.3], sky: [[0.9, 1, 1.05], [1.05, 0.95, 0.9], [0.8, 1.05, 1.1]], sea: [[1, 1, 1], [0.7, 1.15, 0.95], [1.1, 0.9, 1.1]], bend: 0.22 },
  ocean: { name: 'Ocean world', air: true, life: [0.92, 0.5], folk: 0.3, land: [0.1, 0.2], hills: [0.35, 0.9], rain: [0.2, 0.7], odd: [0, 0.35], sky: [[0.8, 1.02, 1.12], [0.9, 1.1, 1]], sea: [[0.8, 1.1, 1.1], [0.6, 1.25, 0.9], [1.2, 0.8, 1.2]], bend: 0.25 },
  jungle: { name: 'Jungle world', air: true, life: [0.98, 0.8], folk: 0.35, land: [0.5, 0.8], hills: [0.2, 0.7], rain: [0.7, 1], odd: [0, 0.4], sky: [[0.95, 1.12, 0.85], [1.1, 1.05, 0.75]], sea: [[0.8, 1.2, 0.7], [0.9, 1, 0.8]], bend: 0.35 },
  desert: { name: 'Desert world', air: true, life: [0.6, 0.25], folk: 0.3, land: [0.92, 1], hills: [0.2, 0.85], rain: [-1, -0.75], odd: [0, 0.15], sky: [[1.3, 1, 0.72], [1.15, 1.02, 0.86], [1.25, 0.86, 0.8]], sea: [[0.9, 1.1, 1]], bend: 0.4 },
  ice: { name: 'Ice world', air: true, life: [0.6, 0.25], folk: 0.22, land: [0.35, 0.8], hills: [0.3, 0.95], rain: [-0.4, 0.5], odd: [0, 0.2], sky: [[0.86, 1, 1.18], [1, 0.95, 1.15]], sea: [[1, 1, 1.05]], bend: 0.3 },
  lava: { name: 'Volcanic world', air: true, life: [0.25, 0.2], folk: 0.12, land: [0.8, 0.95], hills: [0.6, 1], rain: [-1, -0.7], odd: [0, 0.05], sky: [[1.35, 0.7, 0.5], [1.1, 0.78, 0.7]], sea: [[1, 0.4, 0.1]], bend: 0.3 },
  strange: { name: 'Strange world', air: true, life: [0.9, 0.5], folk: 0.3, land: [0.35, 0.85], hills: [0.2, 0.9], rain: [-0.4, 0.7], odd: [0.75, 1], sky: [[1.2, 0.8, 1.25], [0.7, 1.2, 1.1], [1.25, 0.85, 1], [0.85, 0.8, 1.35]], sea: [[1.4, 0.7, 1.3], [0.5, 1.3, 1], [1.7, 0.6, 0.9]], bend: 0.7 },
  rock: { name: 'Dead rock', air: false, life: [0, 0], folk: 0, land: [1, 1], hills: [0.1, 0.55], rain: [-1, -1], odd: [0, 0], sky: [[0, 0, 0]], sea: [[1, 1, 1]], bend: 0.5 },
  gas: { name: 'Gas giant', air: false, life: [0, 0], folk: 0, land: [0, 0], hills: [0, 0], rain: [0, 0], odd: [0, 0], sky: [[1, 0.9, 0.8]], sea: [[1, 1, 1]], bend: 0 },
};
const hue = (h) => { const f = (n) => { const k = (n + h * 12) % 12; return 0.62 - 0.42 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }, wob = (c, r, d) => c.map((v) => clamp(v * r.range(1 - d, 1 + d), 0, 2));
// Fills in what the kind decides. tint: [r, g, b, how much], for ground and leaves.
export function dress(b, r) {
  const K = KINDS[b.kind], k = K.bend; b.land = r.range(...K.land); b.hills = r.range(...K.hills); b.rain = r.range(...K.rain); b.odd = b.first ? 0.2 : r.range(...K.odd); if (b.first) { b.land = 0.6; b.hills = 0.55; b.rain = 0.1; }
  if (b.kind === 'ice') b.heat = Math.min(b.heat, -0.55); if (b.kind === 'jungle') b.heat = Math.max(b.heat, 0.62); if (b.kind === 'desert') b.heat = Math.max(b.heat, 0.1); if (b.kind === 'lava') b.heat = Math.max(b.heat, 0.6); if (b.kind === 'garden') b.heat = clamp(b.heat, -0.25, 0.4);
  b.sky = b.first ? [1, 1, 1] : wob(r.pick(K.sky), r, 0.08); b.sea = b.first ? [1, 1, 1] : wob(r.pick(K.sea), r, 0.08); const g = r.next(), l = r.next(), u = r.next(); b.soil = b.first ? [1, 1, 1, 0] : b.kind === 'rock' ? [...[[1, 1, 1], [1.08, 0.98, 0.88], [0.92, 0.98, 1.08], [1.15, 0.9, 0.8]][Math.floor(g * 4)], 0.94] : [...hue(g).map((v) => v * 1.5), k * (0.35 + 0.65 * u)]; b.leaf = b.first ? [1, 1, 1, 0] : [...hue(l).map((v) => v * 1.5), k * (0.4 + 0.6 * u)]; b.bands = r.next(); return b;
}
// The world itself, in the words of a box. Null where there is no ground.
export function worldOf(seed, b, sun = [1, 1, 1]) {
  if (!b.land_ok) return null; const none = b.life <= 0;
  return { params: { seed: `${seed}/${b.id}`, size: b.size, land: b.land, mountains: b.hills, heat: b.heat, rain: b.rain, strange: b.odd, wrap: true, planet: { id: b.id, kind: b.kind, name: b.name, air: b.air, sky: b.sky, sea: b.sea, soil: b.soil, leaf: b.leaf, sun, molten: b.kind === 'lava', life: b.life, dead: none, ruins: b.ruins, craters: !b.air ? 1 : b.kind === 'desert' && b.bands > 0.6 ? 0.4 : 0 } }, peoples: b.folk, kin: native(seed, b), dragons: lairs(seed, b), azhurans: highborn(seed, b), hyrans: herders(seed, b), harpins: flocks(seed, b), beasts: b.first ? 'all' : 'native', past: b.folk === 'none' ? (b.ruins ? 40 : none ? 0 : 24) : Math.round(lerp(60, 130, b.bands)) };
}
// One line about the weather there.
export const climateWord = (b) => (!b.air ? 'No air' : b.heat < -0.6 ? 'Frozen' : b.heat < -0.25 ? 'Cold' : b.heat < 0.3 ? 'Mild' : b.heat < 0.62 ? 'Hot' : 'Scorching');
export const lifeWord = (b) => (b.folk === 'many' ? 'Realms of people' : b.folk === 'few' ? 'A few villages' : b.ruins ? (b.life > 0 ? 'Beasts among ruins' : 'Only ruins') : b.life > 0.75 ? 'Full of beasts' : b.life > 0 ? 'Few beasts' : 'Nothing lives here');
