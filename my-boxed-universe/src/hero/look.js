// How the demigod looks: a handful of choices that turn into the same wearable groups and tints everybody else uses.
import { G, bits, pack, LEGION } from '../creatures/human.js';
import { webOf } from '../creatures/azhuran.js';
import { LOOKS, lookOf } from '../creatures/regalia.js';
import { SKIN, HAIR, BANNERS } from '../life/names.js';
import { numberOf } from '../mortal/metals.js';
import { WEAR } from '../craft/clothes.js';
import { colourOf } from '../craft/dyes.js';
import { attireOf, LINEN } from '../creatures/attire.js';
export const HUES = [...HAIR, [238, 234, 228], [250, 212, 108], [92, 150, 222], [196, 84, 150], [104, 128, 222], [156, 108, 212], [88, 194, 190], [206, 214, 255]];
export const BODIES = ['Broad', 'Slender'], HAIRS = ['Short', 'Long', 'Bun', 'Shaved'], OUTFITS = ['Tunic', 'Robe', 'Armour', 'Shirt', 'Suit'], HEADS = ['Bare', 'Crown', 'Hood', 'Helm', 'Straw hat', 'Top hat', 'Cap', 'Hard hat'], CLOTHS = [...BANNERS, [246, 242, 232], [30, 28, 34]];
export const LOOK = { body: 0, skin: 2, hair: 1, hue: 1, beard: false, outfit: 0, main: 16, second: 2, cape: true, head: 1 };
const LIMIT = { body: BODIES, skin: SKIN, hair: HAIRS, hue: HUES, outfit: OUTFITS, main: CLOTHS, second: CLOTHS, head: HEADS };
export function cleanLook(o) { const l = { ...LOOK }; if (!o || typeof o !== 'object') return l; for (const k in LIMIT) if (Number.isInteger(o[k]) && o[k] >= 0 && o[k] < LIMIT[k].length) l[k] = o[k]; for (const k of ['beard', 'cape', 'stars']) if (typeof o[k] === 'boolean') l[k] = o[k]; return l; }
export function randomLook(r = Math.random) { const l = {}; for (const k in LIMIT) l[k] = Math.floor(r() * LIMIT[k].length); l.beard = r() < 0.4; l.cape = r() < 0.7; return l; }
// The clothes somebody has on (creatures/attire.js), and the body made ready for them. Armour covers what is under it.
function worn(w, gear, { show = false, wings = false }) {
  const has = (s) => (gear[s] ? gear[s].id : ''); if (!WEAR.some(has)) return null; let b = gear.body; if (show && b && b.look !== 'legion') b = null; const L = b && b.look === 'kit' ? LOOKS[b.piece] : null, robe = b && (b.look === 'robe' || (L && L.wear.includes(G.ROBE))), cape = b && (b.look === 'fur' || b.look === 'legion' || (b.look === 'robe' && b.cape) || (L && L.wear.includes(G.CAPE))), helm = b && (b.metal || b.look === 'fur' || (L && L.hood)), on = { top: b ? '' : has('top'), legs: robe ? '' : has('legs'), feet: has('feet'), back: cape ? '' : has('back'), head: helm ? '' : has('head') };
  if (on.top === 'dress') on.legs = ''; const t = w.tints.slice(), sex = w.mask & (1 << G.WOMAN) ? 1 : 0; let mask = w.mask; const off = (...g) => { mask &= ~bits(...g)[0]; };
  if (b && has('top')) { t[1] = pack(colourOf(has('top')) || LINEN); if (b.metal && !['tunic', 'dress'].includes(has('top'))) off(G.TUNIC, G.ROBE, G.COAT, G.SKIRT); } if (on.top) { off(G.TUNIC, G.ROBE, G.COAT, G.SKIRT); t[1] = pack(on.top === 'waistcoat' || on.top === 'coat' ? LINEN : colourOf(on.top)); } if (on.legs) { off(G.ROBE, G.SKIRT, ...(on.legs === 'skirt' ? [G.TUNIC] : [])); if (on.legs === 'trousers') t[2] = pack(colourOf('trousers').map((v) => v * 0.9)); if (!has('top') && on.legs === 'trousers') mask |= 1 << G.TUNIC; } if (on.back) off(G.SCARF, G.CAPE); if (on.head) { off(G.HOOD, G.STRAW, G.TOPHAT, G.PEAK, G.HARDHAT, G.HELMET, G.CROWN); if (on.head === 'hood' && mask & ((1 << G.LONG) | (1 << G.BUN))) { off(G.LONG, G.BUN); mask |= 1 << G.SHORT; } }
  return { w: { ...w, mask, tints: t, wear: attireOf(on, sex, w.tints[0], wings) }, gear: { ...gear, body: b } };
}
// A mortal wears what it owns over the clothes of its trade. w: what dress() or dressHero() returned, gear: item records.
// how: show (the clothes are to be seen, not the armour over them), wings
export function dressMortal(w, gear, how = {}) {
  const on = worn(w, gear, how); if (on) { w = on.w; gear = on.gear; }
  const kit = [], drawn = (I) => { if (I && I.piece) kit.push(`${I.piece}${I.fine}`); return !!(I && I.piece); };
  let mask = w.mask & ~((1 << G.HELM) | (1 << G.ARMOUR) | (1 << G.CAPE) | (1 << G.CROWN) | (1 << G.PACK)); const t = w.tints.slice(), b = gear.body, hold = []; if (b) { if (b.metal) { mask |= (1 << G.ARMOUR) | (1 << G.HELM); mask &= ~(bits(G.HOOD, G.STRAW, G.TOPHAT, G.PEAK, G.HARDHAT, G.HELMET, G.COAT)[0]); } if (b.look === 'fur') { mask |= (1 << G.CAPE) | (1 << G.HOOD); t[1] = pack([124, 92, 64]); t[2] = pack([146, 116, 84]); } if (b.look === 'robe') { mask = (mask | (1 << G.ROBE) | (b.cape ? 1 << G.CAPE : 0)) & ~((1 << G.TUNIC) | bits(G.COAT, G.SKIRT, G.SCARF)[0]); t[1] = pack(b.tone || [86, 78, 116]); t[2] = pack(b.trim || [74, 62, 66]); } if (b.look === 'legion') { mask = (mask | (1 << G.TUNIC) | (1 << G.ARMOUR) | (1 << G.CAPE)) & ~((1 << G.ROBE) | bits(G.COAT, G.SKIRT, G.SCARF, G.HOOD)[0]); t[1] = pack(LEGION.cloth); t[2] = pack(b.high ? LEGION.cape : LEGION.trim); } if (b.look === 'kit') { const L = LOOKS[b.piece]; mask = (mask & ~bits(G.TUNIC, G.ROBE, G.COAT, G.SKIRT, G.SCARF, G.STRAW, ...(L.hood ? [G.TOPHAT, G.PEAK, G.HARDHAT, G.HELMET] : [G.HOOD]))[0]) | bits(...L.wear)[0]; t[1] = pack(lookOf(L.main || L.trim, b.fine)); t[2] = pack(lookOf(L.second || L.cloth, b.fine)); if (L.hood && mask & ((1 << G.LONG) | (1 << G.BUN))) mask = (mask & ~((1 << G.LONG) | (1 << G.BUN))) | (1 << G.SHORT); /* under a hood */ drawn(b); } if (b.look === 'leather') { t[1] = pack([112, 74, 48]); t[2] = pack([84, 58, 42]); } } const h = gear.hand, o = gear.off, like = []; if (h && h.hold) (drawn(h) ? like : hold).push(G[h.hold]); else if (h && h.glove) drawn(h); /* on both hands, and nothing in them */ drawn(gear.aide); if (o && o.hold) hold.push(o.light ? G.LIGHT : G[o.hold]); return { mask, hold: bits(...hold)[1], ...(w.wear ? { wear: w.wear } : {}), ...(kit.length ? { kit: kit.join('|'), like: bits(...hold, ...like)[1] /* how the arms carry what is drawn elsewhere (creatures/regalia.js) */ } : {}), tints: t, scale: w.scale, metal: numberOf(h && h.of) + 32 * numberOf(b && b.of) + 1024 * numberOf(gear.band && gear.band.of) };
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
