// Peoples. Each culture has its own sounds, building style and looks. Nothing here copies a real people.
const words = (s) => s.split(' ');
// style: which family of houses it builds. warm, wet: the climate it feels at home in (-1..1).
export const CULTURES = [
  { name: 'Halen', style: 'timber', warm: 0.1, wet: 0.2, on: words('b br d dr f g h l m n r s t th w st'), v: words('a e o i ea ou'), co: words('l n r rn ld th m s ck'), town: words('ford ham wick stead ton brook dale well'), cloth: [[150, 60, 48], [86, 104, 66], [176, 140, 74]] },
  { name: 'Norru', style: 'timber', warm: -0.5, wet: 0, on: words('k h j sk v t r n b g s sn'), v: words('a o u y i ei'), co: words('r k rn l lf nd g v'), town: words('heim vik fell gard borg nes'), cloth: [[70, 92, 124], [120, 66, 54], [124, 118, 108]] },
  { name: 'Sahir', style: 'adobe', warm: 0.7, wet: -0.6, on: words('z s r n k h m d j q t'), v: words('a i u aa'), co: words('r n l m sh d b'), town: words('ar im esh ad ur ira'), cloth: [[222, 206, 170], [54, 104, 138], [192, 106, 48]] },
  { name: 'Okanu', style: 'reed', warm: 0.6, wet: 0.6, on: words('o m k t n p y l b w ch'), v: words('a o e i u'), co: words('n l k m t'), town: words('ani oko ato ulu emba ira'), cloth: [[204, 72, 58], [226, 168, 56], [58, 130, 96]] },
  { name: 'Veshti', style: 'adobe', warm: 0.35, wet: -0.1, on: words('v p l c f g t r s m'), v: words('e i a o ia'), co: words('n r l s st ll'), town: words('ia ona essa ora enza alis'), cloth: [[232, 226, 210], [118, 58, 98], [90, 126, 150]] },
  { name: 'Tiyeh', style: 'timber', warm: -0.05, wet: 0.45, on: words('sh t y k h m s l x n'), v: words('i u e a ai'), co: words('n ng m h k'), town: words('shan yu kai lin mori to'), cloth: [[60, 66, 96], [168, 52, 62], [202, 178, 128]] },
  // Not human: see races.js.
  { name: 'Archaen', race: 'astran', style: 'star', warm: 0, wet: 0, on: words('l v s z th n el c ph r q m'), v: words('ae ei i ia e a y o'), co: words('n l r s th nd x'), town: words('ael iath orin elys ira une aris'), cloth: [[214, 220, 234], [66, 74, 132], [136, 116, 178]] },
  { name: 'Azhuran', race: 'azhuran', style: 'azhur', warm: 0, wet: 0, on: words('z r k v dr sh th g kh n m az vr'), v: words('a u e o ae ai y'), co: words('r n zh k th l sh rr'), town: words('azhar urak dren vael khor oth zhur ramis'), cloth: [[96, 44, 54], [48, 60, 88], [72, 66, 60]] },
  { name: 'Hyran', race: 'hyran', style: 'plains', warm: 0.12, wet: -0.05, on: words('h r y br gr l n m s w th hr al'), v: words('a e i ai ea y ei'), co: words('n l r nn ll st nd rr'), town: words('mare wind fold reach lea vale rein trod'), cloth: [[220, 208, 184], [132, 92, 60], [108, 108, 82]] },
  { name: 'Harpin', race: 'harpin', style: 'aerie', warm: 0.02, wet: 0.3, on: words('k r f ph sk t w l s fl kr tw j'), v: words('a i ee e u ia o'), co: words('k r ll n rk t ss f'), town: words('roost bough crag loft perch nest spar quill'), cloth: [[58, 96, 70], [134, 86, 58], [92, 84, 112]] },
];
// skin, hair: shared by everyone; a culture only leans towards one end of the skin list.
export const SKIN = [[244, 208, 180], [232, 188, 154], [214, 164, 124], [190, 136, 96], [158, 106, 72], [122, 80, 56], [92, 60, 44]];
export const HAIR = [[34, 28, 28], [58, 40, 30], [92, 60, 38], [140, 92, 50], [196, 154, 84], [160, 78, 42], [120, 116, 114]];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const syl = (c, r, end) => r.pick(c.on) + r.pick(c.v) + (end || r.next() < 0.45 ? r.pick(c.co) : '');
const join = (a, b) => { const l = a[a.length - 1]; if (l === b[0]) return a + b.slice(1); return /[aeiouy]$/.test(a) && /^[aeiouy]/.test(b) ? a.slice(0, -1) + b : a + b; };
const tidy = (s) => s.replace(/(.)\1\1+/g, '$1$1').replace(/[^a-z]{4,}/g, (q) => q.slice(0, 3)).slice(0, 12);
export function personName(cul, r) { const c = CULTURES[cul]; let s = syl(c, r, false); s = join(s, r.next() < 0.7 ? syl(c, r, true) : r.pick(c.v)); if (s.length < 3) s += 'n'; return cap(tidy(s)); }
export function townName(cul, r) { const c = CULTURES[cul]; let s = syl(c, r, r.next() < 0.6); if (r.next() < 0.45) s = join(s, syl(c, r, true)); s = join(s, r.pick(c.town)); if (s.length < 4) s += 'en'; return cap(tidy(s)); }
// towns: how many it holds. The same people call their state something else as it grows.
export function realmName(cul, seat, era, towns, r) {
  if (CULTURES[cul].race === 'azhuran') return `${r.pick(era === 0 ? ['Brood of', 'Hold of'] : towns >= 5 ? ['High Crown of', 'Dominion of'] : ['Crown of', 'Throne of', 'Dominion of'])} ${seat}`; if (CULTURES[cul].race === 'hyran') return `${r.pick(era < 3 ? ['Clan of'] : towns >= 5 ? ['Great Plains of', 'High Clans of'] : ['Plains of', 'Free Clans of', 'Realm of'])} ${seat}`; if (CULTURES[cul].race === 'harpin') return `${r.pick(era === 0 ? ['Flock of', 'Roost of'] : towns >= 5 ? ['Great Canopy of', 'High Flight of'] : ['Canopy of', 'Flock of', 'Treetops of'])} ${seat}`; if (CULTURES[cul].race) return `Kin of ${seat}`; if (era === 0) return `${CULTURES[cul].name} of ${seat}`; const big = towns >= 6 && era >= 2 && era < 6 ? ['Empire of', 'High Realm of'] : era === 1 ? ['Chiefdom of', 'League of'] : era < 4 ? ['Kingdom of', 'Crown of', 'Duchy of'] : era === 4 ? ['Kingdom of', 'Republic of', 'Free Cities of'] : era === 5 ? ['Kingdom of', 'Republic of', 'Union of'] : ['Republic of', 'Federation of', 'United Cities of']; return `${r.pick(big)} ${seat}`;
}
export const BANNERS = [[196, 52, 44], [48, 96, 176], [226, 170, 42], [58, 138, 80], [132, 66, 150], [230, 116, 40], [44, 150, 160], [222, 214, 196], [60, 58, 70], [214, 96, 134], [128, 160, 52], [120, 74, 44], [96, 112, 214], [168, 32, 78], [140, 196, 196], [196, 144, 96]];
export const TRAITS = {
  bold: { name: 'the Bold', war: 0.35, tech: 1, loyal: 0 }, wise: { name: 'the Wise', war: -0.15, tech: 1.35, loyal: 0.02 }, kind: { name: 'the Kind', war: -0.3, tech: 1, loyal: 0.05 }, cruel: { name: 'the Cruel', war: 0.25, tech: 0.9, loyal: -0.05 },
  pious: { name: 'the Pious', war: 0, tech: 0.95, loyal: 0.03 }, builder: { name: 'the Builder', war: -0.1, tech: 1.15, loyal: 0.02 }, idle: { name: 'the Idle', war: -0.2, tech: 0.75, loyal: -0.03 }, restless: { name: 'the Restless', war: 0.1, tech: 1.05, loyal: 0 },
};
