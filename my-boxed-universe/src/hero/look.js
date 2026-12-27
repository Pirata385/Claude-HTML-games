// How the demigod looks: a handful of choices that turn into the same wearable groups and tints everybody else uses.
import { G, bits, pack, LEGION } from '../creatures/human.js';
import { webOf } from '../creatures/azhuran.js';
import { SKIN, HAIR, BANNERS } from '../life/names.js';
import { numberOf } from '../mortal/metals.js';
export const HUES = [...HAIR, [238, 234, 228], [250, 212, 108], [92, 150, 222], [196, 84, 150], [104, 128, 222], [156, 108, 212], [88, 194, 190], [206, 214, 255]];
export const BODIES = ['Broad', 'Slender'], HAIRS = ['Short', 'Long', 'Bun', 'Shaved'], OUTFITS = ['Tunic', 'Robe', 'Armour', 'Shirt', 'Suit'], HEADS = ['Bare', 'Crown', 'Hood', 'Helm', 'Straw hat', 'Top hat', 'Cap', 'Hard hat'], CLOTHS = [...BANNERS, [246, 242, 232], [30, 28, 34]];
export const LOOK = { body: 0, skin: 2, hair: 1, hue: 1, beard: false, outfit: 0, main: 16, second: 2, cape: true, head: 1 };
const LIMIT = { body: BODIES, skin: SKIN, hair: HAIRS, hue: HUES, outfit: OUTFITS, main: CLOTHS, second: CLOTHS, head: HEADS };
export function cleanLook(o) { const l = { ...LOOK }; if (!o || typeof o !== 'object') return l; for (const k in LIMIT) if (Number.isInteger(o[k]) && o[k] >= 0 && o[k] < LIMIT[k].length) l[k] = o[k]; for (const k of ['beard', 'cape', 'stars']) if (typeof o[k] === 'boolean') l[k] = o[k]; return l; }
export function randomLook(r = Math.random) { const l = {}; for (const k in LIMIT) l[k] = Math.floor(r() * LIMIT[k].length); l.beard = r() < 0.4; l.cape = r() < 0.7; return l; }
// A mortal wears what it owns over the clothes of its trade. w: what dress() or dressHero() returned, gear: item records.
export function dressMortal(w, gear) {
  let mask = w.mask & ~((1 << G.HELM) | (1 << G.ARMOUR) | (1 << G.CAPE) | (1 << G.CROWN) | (1 << G.PACK)); const t = w.tints.slice(), b = gear.body, hold = []; if (b) { if (b.metal) { mask |= (1 << G.ARMOUR) | (1 << G.HELM); mask &= ~(bits(G.HOOD, G.STRAW, G.TOPHAT, G.PEAK, G.HARDHAT, G.HELMET, G.COAT)[0]); } if (b.look === 'fur') { mask |= (1 << G.CAPE) | (1 << G.HOOD); t[1] = pack([124, 92, 64]); t[2] = pack([146, 116, 84]); } if (b.look === 'cloak') { mask |= 1 << G.CAPE; t[2] = pack([70, 112, 78]); } if (b.look === 'robe') { mask = (mask | (1 << G.ROBE) | (b.cape ? 1 << G.CAPE : 0)) & ~((1 << G.TUNIC) | bits(G.COAT, G.SKIRT, G.SCARF)[0]); t[1] = pack(b.tone || [86, 78, 116]); t[2] = pack(b.trim || [74, 62, 66]); } if (b.look === 'legion') { mask = (mask | (1 << G.TUNIC) | (1 << G.ARMOUR) | (1 << G.CAPE)) & ~((1 << G.ROBE) | bits(G.COAT, G.SKIRT, G.SCARF, G.HOOD)[0]); t[1] = pack(LEGION.cloth); t[2] = pack(b.high ? LEGION.cape : LEGION.trim); } if (b.look === 'leather') { t[1] = pack([112, 74, 48]); t[2] = pack([84, 58, 42]); } } const h = gear.hand, o = gear.off; if (h && h.hold) hold.push(G[h.hold]); if (o && o.hold) hold.push(o.light ? G.LIGHT : G[o.hold]); return { mask, hold: bits(...hold)[1], tints: t, scale: w.scale, metal: numberOf(h && h.of) + 32 * numberOf(b && b.of) + 1024 * numberOf(gear.band && gear.band.of) };
}
// A foe with pieces of metal over what it wears anyway. It keeps its crown, its staff and its hammer.
export function dressFoe(w, gear) {
  let { mask, hold } = w; const { hand: h, body: b, band: d } = gear, bit = (g) => 1 << (g - 16); if (b) { mask |= 1 << G.ARMOUR; if (!(mask & (1 << G.CROWN))) mask = (mask | (1 << G.HELM)) & ~(1 << G.HOOD); } if (h) hold = (hold & ~(bit(G.SWORD) | bit(G.SPEAR) | bit(G.BOW) | bit(G.CLUB))) | bit(G[h.hold]); return { ...w, mask, hold, metal: numberOf(h && h.of) + 32 * numberOf(b && b.of) + 1024 * numberOf(d && d.of) };
}
// An Azhuran that the player made: nothing over the horns, and no cape over wings. Its horns and wings are built into the body.
export function dressSelf(l, blood) { const d = dressHero({ ...l, head: 0, stars: false, cape: l.cape && !blood.wings }), leather = SKIN[l.skin].map((v, i) => v * 0.62 * 0.35 + webOf(blood.coat)[i] * 0.65); return { ...d, tints: [...d.tints, pack(leather)] }; }
export function dressHero(l) {
  const g = [l.body ? G.WOMAN : G.MAN, [G.TUNIC, G.ROBE, G.TUNIC, 0, G.COAT][l.outfit], [G.SHORT, G.LONG, G.BUN, 0][l.hair], [0, G.CROWN, G.HOOD, G.HELM, G.STRAW, G.TOPHAT, G.PEAK, G.HARDHAT][l.head]]; if (l.outfit === 2) g.push(G.ARMOUR); if (l.stars) g.push(G.STARS); if (l.beard) g.push(G.BEARD); if (l.cape) g.push(G.CAPE);
  const [mask, hold] = bits(...g); return { mask, hold, tints: [pack(SKIN[l.skin]), pack(CLOTHS[l.main]), pack(CLOTHS[l.second]), pack(HUES[l.hue])], scale: l.body ? 1 : 1.05 };
}
