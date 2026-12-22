// How the demigod looks: a handful of choices that turn into the same wearable groups and tints everybody else uses.
import { G, bits, pack } from '../creatures/human.js';
import { SKIN, HAIR, BANNERS } from '../life/names.js';
export const HUES = [...HAIR, [238, 234, 228], [250, 212, 108], [92, 150, 222], [196, 84, 150]];
export const BODIES = ['Broad', 'Slender'], HAIRS = ['Short', 'Long', 'Bun', 'Shaved'], OUTFITS = ['Tunic', 'Robe', 'Armour'], HEADS = ['Bare', 'Crown', 'Hood', 'Helm', 'Straw hat'], CLOTHS = [...BANNERS, [246, 242, 232], [30, 28, 34]];
export const LOOK = { body: 0, skin: 2, hair: 1, hue: 1, beard: false, outfit: 0, main: 16, second: 2, cape: true, head: 1 };
const LIMIT = { body: BODIES, skin: SKIN, hair: HAIRS, hue: HUES, outfit: OUTFITS, main: CLOTHS, second: CLOTHS, head: HEADS };
export function cleanLook(o) { const l = { ...LOOK }; if (!o || typeof o !== 'object') return l; for (const k in LIMIT) if (Number.isInteger(o[k]) && o[k] >= 0 && o[k] < LIMIT[k].length) l[k] = o[k]; for (const k of ['beard', 'cape']) if (typeof o[k] === 'boolean') l[k] = o[k]; return l; }
export function randomLook(r = Math.random) { const l = {}; for (const k in LIMIT) l[k] = Math.floor(r() * LIMIT[k].length); l.beard = r() < 0.4; l.cape = r() < 0.7; return l; }
export function dressHero(l) {
  const g = [l.body ? G.WOMAN : G.MAN, l.outfit === 1 ? G.ROBE : G.TUNIC, [G.SHORT, G.LONG, G.BUN, 0][l.hair], [0, G.CROWN, G.HOOD, G.HELM, G.STRAW][l.head]]; if (l.outfit === 2) g.push(G.ARMOUR); if (l.beard) g.push(G.BEARD); if (l.cape) g.push(G.CAPE);
  const [mask, hold] = bits(...g); return { mask, hold, tints: [pack(SKIN[l.skin]), pack(CLOTHS[l.main]), pack(CLOTHS[l.second]), pack(HUES[l.hue])], scale: l.body ? 1 : 1.05 };
}
