// Magic that belongs to the ground. Wells of six elements rise where the land suits them; who drinks learns what they know,
// and the same land lends its strength when the spell is cast.
import { B } from '../world/biomes.js';
import { Rng, hashInt } from '../core/rng.js';
import { clamp } from '../core/noise.js';
export const ELEMENTS = {
  ember: { n: 'Ember', c: [255, 132, 48], lands: [B.DESERT, B.BADLANDS, B.ASH, B.SAVANNA], well: ['Cinder', 'Ember', 'Kiln', 'Scorched'] }, frost: { n: 'Frost', c: [150, 214, 255], lands: [B.SNOW, B.TUNDRA, B.TAIGA], well: ['Rime', 'Still', 'White', 'Winter'] }, root: { n: 'Root', c: [120, 230, 96], lands: [B.FOREST, B.JUNGLE, B.AUTUMN], well: ['Moss', 'Root', 'Elder', 'Green'] },
  storm: { n: 'Storm', c: [190, 170, 255], lands: [B.ALPINE, B.GRASS], well: ['Thunder', 'High', 'Gale', 'Lark'] }, tide: { n: 'Tide', c: [70, 200, 214], lands: [B.BEACH, B.SWAMP], well: ['Brine', 'Drowned', 'Reed', 'Mirror'] }, star: { n: 'Star', c: [255, 214, 250], lands: [B.GLOAM, B.GLASS], well: ['Night', 'Fallen', 'Hush', 'Violet'] },
};
export const SPELLS = {
  bolt: { n: 'Firebolt', el: 'ember', cost: 14, note: 'A ball of fire that bursts where it lands.' }, blaze: { n: 'Ring of fire', el: 'ember', cost: 34, note: 'Flames leap out all around you.' }, lance: { n: 'Ice lance', el: 'frost', cost: 15, note: 'Pierces one enemy and freezes it for a while.' }, winter: { n: 'Breath of winter', el: 'frost', cost: 32, note: 'Freezes everything near you.' }, mend: { n: 'Mend', el: 'root', cost: 24, note: 'Closes wounds, yours and those of your friends.' }, bond: { n: 'Beast bond', el: 'root', cost: 28, note: 'Calms a beast and makes it easier to win over.' },
  thunder: { n: 'Call lightning', el: 'storm', cost: 44, note: 'Lightning strikes where you look. Not under the ground.' }, leap: { n: 'Wind leap', el: 'storm', cost: 16, note: 'The wind throws you high and sets you down gently.' }, mist: { n: 'Mist', el: 'tide', cost: 26, note: 'Nobody sees you for a while.' }, shoal: { n: 'Walk on water', el: 'tide', cost: 18, note: 'Water carries you like a floor.' }, wisp: { n: 'Wisp', el: 'star', cost: 10, note: 'A light that follows you.' }, blink: { n: 'Blink', el: 'star', cost: 18, note: 'You are there before you have left.' },
};
export const spellsOf = (el) => Object.keys(SPELLS).filter((k) => SPELLS[k].el === el);
// land: biome under the feet, strange: 0..1 of the world (an Age of Wonder adds to it), skill: magic
export const costOf = (s, land, strange, skill) => Math.max(3, Math.round(s.cost * (ELEMENTS[s.el].lands.includes(land) ? 0.62 : 1) * (1 - 0.25 * clamp(strange, 0, 1)) * (1 - skill * 0.006)));
export const mightOf = (strange, skill) => (1 + skill * 0.025) * (1 + 0.5 * clamp(strange, 0, 1));
export function planWells(w, towns = []) {
  const side = w.m.side, r = new Rng(hashInt(w.m.seed, 717)), want = clamp(Math.round(6 * Math.pow(side / 512, 0.55)), 6, 24), out = [], H = w.inner - 24, gap = clamp(side * 0.07, 45, 400), near = clamp(side * 0.06, 65, 260), order = Object.keys(ELEMENTS); for (let k = 0; k < want; k++) { const el = order[k % order.length], E = ELEMENTS[el]; for (let i = 0; i < 260; i++) { const x = Math.round(r.range(-H, H)), z = Math.round(r.range(-H, H)), s = w.sample(x, z, 1), h = s.h; if (h < s.water + 1.2) continue; const b = w.landBiome(x, z, 1); if (!E.lands.includes(b) && !(i > 200 && out.length < 4)) continue; if (Math.abs(w.height(x + 4, z) - h) > 1.8 || Math.abs(w.height(x, z + 4) - h) > 1.8 || w.open(x, z) || (w.deep && w.deep.gate(x, z, 26))) continue; if (out.some((o) => Math.hypot(o.x - x, o.z - z) < gap) || towns.some((t) => Math.hypot(t.x - x, t.z - z) < near)) continue; out.push({ id: `w${k}`, el, x, z, name: `${E.well[r.int(E.well.length)]} Well` }); break; } } return out;
}
