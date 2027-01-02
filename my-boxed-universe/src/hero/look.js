// How the demigod looks: a handful of choices that turn into the same wearable groups and tints everybody else uses.
import { G, bits, pack, LEGION } from '../creatures/human.js';
import { webOf } from '../creatures/azhuran.js';
import { LOOKS, lookOf } from '../creatures/regalia.js';
import { SKIN, HAIR, BANNERS } from '../life/names.js';
import { numberOf } from '../mortal/metals.js';
import { WEAR, CLOTHES } from '../craft/clothes.js';
import { HAIRS, BEARDS } from '../creatures/styles.js';
import { plainOf } from '../creatures/hair.js';
import { colourOf } from '../craft/dyes.js';
import { attireOf, LINEN } from '../creatures/attire.js';
import { HORNED, CLAWED } from '../creatures/plate.js';
import { HOODED, OTHER } from '../creatures/garb.js';
export const HUES = [...HAIR, [238, 234, 228], [250, 212, 108], [92, 150, 222], [196, 84, 150], [104, 128, 222], [156, 108, 212], [88, 194, 190], [206, 214, 255]];
export const BODIES = ['Broad', 'Slender'], OUTFITS = ['Plain tunic', 'Robe', 'Armour', 'Plain shirt', 'Suit'], HEADS = ['Bare', 'Crown', 'Hood', 'Helm', 'Straw hat', 'Top hat', 'Cap', 'Hard hat'], CLOTHS = [...BANNERS, [246, 242, 232], [30, 28, 34]];
export { HAIRS, BEARDS };
// on: pieces of the wardrobe by place (craft/clothes.js) over or instead of the plain clothes, tone: their colours, as numbers of CLOTHS
export const LOOK = { body: 0, skin: 2, hair: 1, hue: 1, beard: 0, outfit: 0, main: 16, second: 2, cape: true, head: 1, on: {}, tone: {} };
const LIMIT = { body: BODIES, skin: SKIN, hair: HAIRS, beard: BEARDS, hue: HUES, outfit: OUTFITS, main: CLOTHS, second: CLOTHS, head: HEADS };
const fits = (v, l) => Number.isInteger(v) && v >= 0 && v < l.length;
export function cleanLook(o) {
  const l = { ...LOOK, on: {}, tone: {} }; if (!o || typeof o !== 'object') return l; for (const k in LIMIT) if (fits(o[k], LIMIT[k])) l[k] = o[k]; for (const k of ['cape', 'stars']) if (typeof o[k] === 'boolean') l[k] = o[k]; if (typeof o.beard === 'boolean') l.beard = o.beard ? 1 : 0; /* before 2.6 there was one beard, or none */ for (const s of WEAR) { const id = o.on && o.on[s]; if (CLOTHES[id] && CLOTHES[id].on === s) l.on[s] = id; if (o.tone && fits(o.tone[s], CLOTHS)) l.tone[s] = o.tone[s]; }
  for (const [n, id] of [[2, 'hood'], [4, 'straw_hat']]) if (l.head === n) { l.head = 0; if (!l.on.head) { l.on.head = id; l.tone.head = l.second; } } return l; /* the old hood and the old straw hat are of the wardrobe now */
}
export function randomLook(r = Math.random) {
  const l = { on: {}, tone: {} }, any = (n) => Math.floor(r() * n); for (const k in LIMIT) l[k] = any(LIMIT[k].length); l.beard = !l.body && r() < 0.45 ? 1 + any(BEARDS.length - 1) : 0; l.cape = r() < 0.4; for (const s of WEAR) { if (r() < (s === 'head' ? 0.25 : s === 'back' ? 0.2 : 0.55)) { const ids = Object.keys(CLOTHES).filter((id) => CLOTHES[id].on === s); l.on[s] = ids[any(ids.length)]; } l.tone[s] = any(CLOTHS.length); } return cleanLook(l);
}
// The pieces of a look as if they were things one wears: { place: { id, tone } }.
export const piecesOf = (l) => Object.fromEntries(Object.entries(l.on || {}).filter(([, id]) => id).map(([s, id]) => [s, { id, tone: CLOTHS[(l.tone || {})[s] === undefined ? l.main : l.tone[s]] }]));
// Another hair, beard or colour for a body that has clothes and a face already. cut: { hair, beard, hue }, each may be missing
export function barbered(w, cut) { const t = w.tints.slice(), o = { ...w, tints: t }; if (cut.hue !== undefined) t[3] = pack(HUES[cut.hue]); if (cut.hair !== undefined || cut.beard !== undefined) { o.locks = cut.hair === undefined ? w.locks : cut.hair; o.beard = cut.beard === undefined ? w.beard || 0 : cut.beard; o.mask = (w.mask & ~bits(G.SHORT, G.LONG, G.BUN, G.BEARD)[0]) | bits(...plainOf(o.locks, o.beard))[0]; } return o; }
export function cleanCut(o) { const c = {}; if (o && typeof o === 'object') for (const k of ['hair', 'beard', 'hue']) if (fits(o[k], LIMIT[k])) c[k] = o[k]; return Object.keys(c).length ? c : null; }
// What is worn on head, legs and feet of an armour or of the dress of a class: which shapes of creatures/plate.js and garb.js go over the
// body, and of what metal they are. o: { folk, horns, long: a garment hangs over the hips, open: it is open in front, gown: one that hides the legs, dress: of a
// class on the trunk, robed: that is a robe }. Returns { kit, no: what of the plain clothes is put away, hat: 1, or 2 for a hood, plates } or null.
function plated(gear, o) {
  const { head: h, legs: l, feet: f } = gear, on = (I) => !!(I && I.suit), kit = [], no = []; let hat = 0; if (!on(h) && !on(l) && !on(f)) return null;
  if (on(h)) { const p = o.horns ? HORNED[h.piece] || (OTHER.has(h.piece) ? `${h.piece}x` : h.piece) : h.piece; kit.push(`${p}${h.fine}`); hat = p !== h.piece || h.bare ? 0 : HOODED.has(h.piece) ? 2 : 1; no.push(G.HOOD, G.STRAW, G.TOPHAT, G.PEAK, G.HARDHAT, G.HELMET, G.CROWN, G.HELM); }
  if (on(l) && !o.gown) { kit.push(`${l.piece}${l.fine}`); no.push(G.ROBE, G.SKIRT); if ((l.cls || l.metal) && !o.robed) no.push(G.TUNIC); if (l.metal && !o.long && !o.dress) kit.push(`fauld${l.fine}`); if (o.open) kit.push('hips0'); }
  if (on(f)) kit.push(`${o.folk === 'harpin' ? CLAWED[f.piece] || (OTHER.has(f.piece) ? `${f.piece}x` : f.piece) : f.piece}${f.fine}`); const of = (I) => (on(I) ? numberOf(I.of) : 0); return { kit, no: bits(...no)[0], hat, plates: of(l) + 32 * of(h) + 1024 * of(f) };
}
// The clothes somebody has on (creatures/attire.js), and the body made ready for them. Armour covers what is under it.
function worn(w, gear, { show = false, wings = false }) {
  const has = (s) => (gear[s] && !gear[s].suit ? gear[s].id : ''), tone = Object.fromEntries(WEAR.filter((s) => gear[s] && gear[s].tone).map((s) => [s, gear[s].tone])), hue = (s) => tone[s] || colourOf(has(s)); if (!WEAR.some(has)) return null; let b = gear.body; if (show && b && b.look !== 'legion') b = null; const L = b && b.look === 'kit' ? LOOKS[b.piece] : null, robe = b && (b.look === 'robe' || (L && L.wear.includes(G.ROBE))), cape = b && (b.look === 'fur' || b.look === 'legion' || (b.look === 'robe' && b.cape) || (L && L.wear.includes(G.CAPE))), helm = L && L.hood, on = { top: b ? '' : has('top'), legs: robe ? '' : has('legs'), feet: has('feet'), back: cape ? '' : has('back'), head: helm ? '' : has('head') };
  if (on.top === 'dress') on.legs = ''; const t = w.tints.slice(), sex = w.mask & (1 << G.WOMAN) ? 1 : 0; let mask = w.mask; const off = (...g) => { mask &= ~bits(...g)[0]; };
  if (b && has('top')) { t[1] = pack(hue('top') || LINEN); if (b.metal && !['tunic', 'dress'].includes(has('top'))) off(G.TUNIC, G.ROBE, G.COAT, G.SKIRT); } if (on.top) { off(G.TUNIC, G.ROBE, G.COAT, G.SKIRT, G.ARMOUR); t[1] = pack(on.top === 'waistcoat' || on.top === 'coat' ? LINEN : hue('top')); } if (on.legs) { off(G.ROBE, G.SKIRT, ...(on.legs === 'skirt' ? [G.TUNIC] : [])); if (on.legs === 'trousers') t[2] = pack(hue('legs').map((v) => v * 0.9)); if (!has('top') && on.legs === 'trousers') mask |= 1 << G.TUNIC; } if (on.back) off(G.SCARF, G.CAPE); if (on.head) { off(G.HOOD, G.STRAW, G.TOPHAT, G.PEAK, G.HARDHAT, G.HELMET, G.CROWN, G.HELM); if (on.head === 'hood' && mask & ((1 << G.LONG) | (1 << G.BUN))) { off(G.LONG, G.BUN); mask |= 1 << G.SHORT; } }
  const W = attireOf(on, sex, w.tints[0], w.folk === 'harpin' ? 2 : wings, tone); if (W) { if (['tunic', 'coat', 'dress'].includes(on.top)) W.long = true; if (on.top === 'coat') W.open = true; if (on.top === 'dress') W.gown = true; } return { w: { ...w, mask, tints: t, wear: W }, gear: { ...gear, body: b } };
}
// A mortal wears what it owns over the clothes of its trade. w: what dress() or dressHero() returned, gear: item records.
// how: show (the clothes are to be seen, not the armour over them), wings
export function dressMortal(w, gear, how = {}) {
  if (gear.body && gear.body.air) gear = { ...gear, head: null, legs: null, feet: null }; /* under a diving dress nothing else is to be seen */ const on = worn(w, gear, how); if (on) { w = on.w; gear = on.gear; }
  /* a garment they had all along stays where nothing else is worn */ const left = w.garb && !gear.body && Object.keys(w.garb.on).filter((s) => !gear[s]), kept = left && left.length ? { on: Object.fromEntries(left.map((s) => [s, w.garb.on[s]])), tone: w.garb.tone } : null;
  const kit = [], drawn = (I) => { if (I && I.piece) kit.push(`${I.piece}${I.fine}`); return !!(I && I.piece); };
  let mask = w.mask & ~((1 << G.HELM) | (1 << G.ARMOUR) | (1 << G.CAPE) | (1 << G.CROWN) | (1 << G.PACK)); const t = w.tints.slice(), b = gear.body, hold = []; if (b) { if (b.metal) { mask |= 1 << G.ARMOUR; mask &= ~bits(G.COAT)[0]; } if (b.look === 'fur') { mask |= 1 << G.CAPE; t[1] = pack([124, 92, 64]); t[2] = pack([146, 116, 84]); } if (b.look === 'robe') { mask = (mask | (1 << G.ROBE) | (b.cape ? 1 << G.CAPE : 0)) & ~((1 << G.TUNIC) | bits(G.COAT, G.SKIRT, G.SCARF)[0]); t[1] = pack(b.tone || [86, 78, 116]); t[2] = pack(b.trim || [74, 62, 66]); } if (b.look === 'legion') { mask = (mask | (1 << G.TUNIC) | (1 << G.ARMOUR) | (1 << G.CAPE)) & ~((1 << G.ROBE) | bits(G.COAT, G.SKIRT, G.SCARF, G.HOOD)[0]); t[1] = pack(LEGION.cloth); t[2] = pack(b.high ? LEGION.cape : LEGION.trim); } if (b.look === 'kit') { const L = LOOKS[b.piece]; mask = (mask & ~bits(G.TUNIC, G.ROBE, G.COAT, G.SKIRT, G.SCARF, G.STRAW, ...(L.hood ? [G.TOPHAT, G.PEAK, G.HARDHAT, G.HELMET] : [G.HOOD]))[0]) | bits(...L.wear)[0]; t[1] = pack(lookOf(L.main || L.trim, b.fine)); t[2] = pack(lookOf(L.second || L.cloth, b.fine)); if (L.hood && mask & ((1 << G.LONG) | (1 << G.BUN))) mask = (mask & ~((1 << G.LONG) | (1 << G.BUN))) | (1 << G.SHORT); /* under a hood */ drawn(b); if (b.piece === 'overalls' && gear.legs && gear.legs.suit && gear.legs.piece !== 'chaps') kit[kit.length - 1] = `overallsx${b.fine}`; } if (b.look === 'leather') { t[1] = pack([112, 74, 48]); t[2] = pack([84, 58, 42]); } } const h = gear.hand, o = gear.off, like = []; if (h && h.hold) (drawn(h) ? like : hold).push(G[h.hold]); else if (h && h.glove) drawn(h); /* on both hands, and nothing in them */ drawn(gear.aide); if (!(gear.feet && gear.feet.suit)) drawn(gear.feet); const kitted = !!b && b.look === 'kit', A = plated(gear, { folk: w.folk, horns: how.horns, long: !!(w.wear && w.wear.long), open: !!(w.wear && w.wear.open), gown: !!(w.wear && w.wear.gown) || (!!b && b.look === 'robe'), dress: kitted, robed: kitted && !!(mask & (1 << G.ROBE)) }); if (A) { kit.push(...A.kit); if (mask & bits(G.ROBE)[0] && A.no & bits(G.ROBE)[0] && !(A.no & bits(G.TUNIC)[0])) mask |= 1 << G.TUNIC; mask &= ~A.no; if (A.hat > 1 && mask & ((1 << G.LONG) | (1 << G.BUN))) mask = (mask & ~((1 << G.LONG) | (1 << G.BUN))) | (1 << G.SHORT); } if (o && o.hold) hold.push(o.light ? G.LIGHT : G[o.hold]); if (w.folk === 'harpin') mask &= ~(1 << G.CAPE); return { mask, hold: bits(...hold)[1], ...(w.folk ? { folk: w.folk } : {}), ...(w.wear ? { wear: w.wear } : {}), ...(w.locks === undefined ? {} : { locks: w.locks, beard: w.beard || 0 }), ...(kept ? { garb: kept } : {}), ...(A && A.hat ? { hat: 1 } : {}), ...(A && A.plates ? { plates: A.plates } : {}), ...(kit.length ? { kit: kit.join('|'), like: bits(...hold, ...like)[1] /* how the arms carry what is drawn elsewhere (creatures/regalia.js) */ } : {}), tints: t, scale: w.scale, metal: numberOf(h && h.of) + 32 * numberOf(b && b.of) + 1024 * numberOf(gear.band && gear.band.of) };
}
// A foe with pieces of metal over what it wears anyway. It keeps its crown, its staff and its hammer.
export function dressFoe(w, gear) {
  let { mask, hold } = w; const { hand: h, body: b, band: d } = gear, bit = (g) => 1 << (g - 16); if (b) { mask |= 1 << G.ARMOUR; if (!(mask & (1 << G.CROWN))) mask = (mask | (1 << G.HELM)) & ~(1 << G.HOOD); } if (h) hold = (hold & ~(bit(G.SWORD) | bit(G.SPEAR) | bit(G.BOW) | bit(G.CLUB))) | bit(G[h.hold]); return { ...w, mask, hold, metal: numberOf(h && h.of) + 32 * numberOf(b && b.of) + 1024 * numberOf(d && d.of) };
}
// An Azhuran that the player made: nothing over the horns, and no cape over wings. Its horns and wings are built into the body.
export function dressSelf(l, blood) { const d = dressHero({ ...l, head: 0, stars: false, cape: l.cape && !blood.wings, on: { ...(l.on || {}), head: '' } }, !!blood.wings), leather = SKIN[l.skin].map((v, i) => v * 0.62 * 0.35 + webOf(blood.coat)[i] * 0.65); return { ...d, tints: [...d.tints, pack(leather)] }; }
export function dressHero(l, wings = false) {
  const hair = l.hair || 0, beard = +(l.beard || 0), g = [l.body ? G.WOMAN : G.MAN, [G.TUNIC, G.ROBE, G.TUNIC, 0, G.COAT][l.outfit], [0, G.CROWN, G.HOOD, G.HELM, G.STRAW, G.TOPHAT, G.PEAK, G.HARDHAT][l.head], ...plainOf(hair, beard)]; if (l.outfit === 2) g.push(G.ARMOUR); if (l.stars) g.push(G.STARS); if (l.cape) g.push(G.CAPE);
  const [mask, hold] = bits(...g), w = { mask, hold, tints: [pack(SKIN[l.skin]), pack(CLOTHS[l.main]), pack(CLOTHS[l.second]), pack(HUES[l.hue])], locks: hair, beard, scale: l.body ? 1 : 1.05 }, on = l.on ? worn(w, piecesOf(l), { wings }) : null; return on ? on.w : w;
}
// The avatar with what its bag has to wear over the look it was given. gear: records, null where there is nothing
export function dressSoul(l, gear) { const plain = dressHero({ ...l, on: null }), all = piecesOf(l); for (const s in gear) if (gear[s]) all[s] = gear[s]; const d = dressMortal(plain, all); const b = gear.body, hood = b && b.look === 'kit' && LOOKS[b.piece].hood; d.mask |= plain.mask & bits(...(all.head || hood ? [] : [G.CROWN, G.HELM]), ...(b || all.back ? [] : [G.CAPE]), ...(b || all.top ? [] : [G.ARMOUR]))[0]; return d; }
