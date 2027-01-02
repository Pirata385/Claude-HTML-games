// Every kind of fish is a thing of its own in the bag: what it is called, weighs, costs and looks like follows from its
// species. The id says everything ("fish:trout", "fish:reefkin.1x8k3fz.0.25" for one that only this world has, a + behind a
// large one and ++ behind a trophy), so bags, chests, markets and gates to other boxes need no list beside them. Who counts,
// wants or takes plain "fish" means any of them. Rules only; the line itself is angling.js.
import { ITEMS, strangers } from './items.js';
import { SPECIES } from '../creatures/species.js';
import { GENOMES } from '../creatures/genomes.js';
import { breed, ORDERS } from '../creatures/orders.js';
import { B } from '../world/biomes.js';
import { clamp } from '../core/noise.js';
import { seedFrom } from '../core/rng.js';
export const LARGE = 1.6, TROPHY = 3.2;
const kinds = new Map(), isFish = (id) => typeof id === 'string' && id.startsWith('fish:');
// What a native is bred from again. Everything a fish of another world needs is in these three.
export const rootOf = (order, seed, strange) => `${order}.${(seed >>> 0).toString(36)}.${Math.round(strange * 1000) / 1000}`;
export const bredAs = (root) => { const q = /^([a-z]+)\.([0-9a-z]{1,7})\.(-?[0-9.]{1,7})$/.exec(root); return q && ORDERS[q[1]] && ORDERS[q[1]].realm === 'sea' ? { order: q[1], seed: parseInt(q[2], 36) >>> 0, strange: Number(q[3]) || 0 } : null; };
// Length, height and width of a body in metres.
function spanOf(g) { const R = [...(g.tail || []), ...g.spine], z = R.map((q) => q[0]), nose = g.head && g.head.st ? g.head.st[g.head.st.length - 1][0] : 0, core = [...g.spine], top = (i) => Math.max(...core.map((q) => q[i])); return [Math.max(...z) - Math.min(...z) + nose, top(3) * 2, top(2) * 2]; }
// { s, g, t, L, kg, v, sort }: what there is to know about one kind, or null. sort: fin, shell or soft
export function kindOf(id) {
  if (!isFish(id)) return null; const k = id.replace(/\++$/, ''); if (kinds.has(k)) return kinds.get(k); const name = k.slice(5); let s = SPECIES[name], g = GENOMES[name]; if (!s || !s.teem) { const r = bredAs(name); s = null; if (r) { const q = breed(r.order, { seed: r.seed, home: B.OCEAN, lands: { [B.OCEAN]: 1 }, strange: r.strange, id: `x-${name}` }); q.f.root = name; s = q.f; g = q.g; } }
  if (!s || !s.teem || !g) return null; const t = s.teem, [L, H, W] = spanOf(g), soft = /octopus|squid/.test(name) || s.order === 'softarm', kg = clamp(L * H * W * 450 * (soft ? 0.12 : g.wave === 'up' ? 0.32 : 1), 0.01, 900) /* arms weigh little, and wings are thin */, rare = clamp(1.5 / Math.max(0.3, t.w), 0.85, 2.1) * (t.under || t.glow ? 1.45 : 1) * (t.love === 'coral' ? 1.15 : 1), sort = t.mode === 3 ? 'shell' : soft ? 'soft' : 'fin';
  const o = { id: k, s, g, t, L, kg, v: Math.max(1, Math.round((1.4 + 4.6 * Math.pow(kg, 0.52)) * rare)), sort, salt: seedFrom(s.root || s.id) }; kinds.set(k, o); return o;
}
// The thing in the bag for a species of the water, or null when nobody would put it there.
export const KEEP = (s) => !!(s && s.teem && !['turtle', 'manta', 'moonjelly', 'giantsquid'].includes(s.id) && s.order !== 'driftbell' && !(s.big > 3.4));
export const fishId = (s, grade = 0) => (KEEP(s) ? `fish:${s.root || s.id}${'+'.repeat(grade)}` : null);
export const gradeOf = (id) => (/\++$/.exec(id) || [''])[0].length, plainOf = (id) => id.replace(/\++$/, '');
export const fleshOf = (kg) => clamp(Math.round(0.8 + 1.15 * Math.pow(kg, 0.55)), 1, 20); // how many pieces a cook gets out of it
function item(id) {
  const g = gradeOf(id), q = g < 3 && kindOf(id); if (!q || !KEEP(q.s)) return undefined; const k = [1, LARGE, TROPHY][g], kg = q.kg * [1, 1.5, 2.3][g];
  return { id, n: `${['', 'Large ', 'Trophy '][g]}${g ? q.s.name[0].toLowerCase() + q.s.name.slice(1) : q.s.name}`, k: 'food', v: Math.max(1, Math.round(q.v * k)), food: clamp(Math.round(3 + 3.4 * Math.pow(kg, 0.4)), 3, 20), ill: 0.2, flesh: 1, sort: 'fish', wild: 1, cuts: fleshOf(kg), kg, grade: g };
}
strangers('fish:', item);
// ---- any of them: what people mean who just say fish
export const anyFish = (id) => id === 'fish' || isFish(id);
export const inOrder = (bag) => [...new Set(bag.map((e) => e[0]).filter(anyFish))].sort((a, b) => ITEMS[a].v - ITEMS[b].v || (a < b ? -1 : 1));
// ---- what bites: bait, depth, hour and season
// Who likes it: plant eaters, hunters; much: how well it works at all; kept: it is not eaten off the hook
export const BAIT = { '': { n: 'Nothing', plant: 0.34, hunt: 0.3, much: 0.55, say: 'A bare hook. Something curious may still take it.' }, bread: { n: 'Bread', plant: 1.3, hunt: 0.25, much: 1, say: 'For those that graze: carp, minnows, reef fish.' }, wheat: { n: 'Wheat', plant: 1.2, hunt: 0.15, much: 0.95, say: 'For those that graze.' }, berries: { n: 'Berries', plant: 1, hunt: 0.15, much: 0.85, say: 'For those that graze.' }, seaweed: { n: 'Seaweed', plant: 1.5, hunt: 0.1, much: 1, say: 'For those that graze in the sea.' }, mushroom: { n: 'Mushrooms', plant: 0.9, hunt: 0.3, much: 0.8, say: 'For those that graze, a little.' }, meat: { n: 'Raw meat', plant: 0.15, hunt: 1.3, much: 1.05, big: 0.3, say: 'For hunters: pike, cod, barracuda.' }, fish: { n: 'A small fish', plant: 0.05, hunt: 1.5, much: 1.1, big: 0.6, say: 'For large hunters: tuna, swordfish, grouper.' }, lure: { n: 'Lure', plant: 0.35, hunt: 1.15, much: 1, big: 0.2, kept: 1, say: 'Shines and turns in the water. Nothing eats it off the hook.' } };
export const DEPTHS = ['near the top', 'halfway down', 'at the bottom'];
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'], seasonOf = (year) => Math.floor((((year % 1) + 1) % 1) * 4) % 4;
const dice = (salt, n) => { let h = Math.imul(salt ^ (n * 374761393), 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Every kind has a season in which it bites best and one in which it hardly does.
export const bestSeason = (q) => Math.floor(dice(q.salt, 5) * 4), moodOf = (q, season) => { const d = Math.abs(season - bestSeason(q)) % 4; return [1.5, 1, 0.7, 1][d]; };
// Where in the water it swims, as depths [from, to] under the surface where the water is d deep.
export const reachOf = (t, d) => (t.lift ? [Math.max(0.2, d - t.lift[1] - 0.6), d] : t.dive ? [t.dive[0], Math.min(d, t.dive[1])] : [0.3, d]);
export const lineAt = (d, k, most) => Math.min(most, [Math.min(1.4, d * 0.6), d * 0.5, d - 0.3][k]);
// How likely each of them is on this hook: [[kind of waters.js, weight]]. at: how deep the hook hangs, d: how deep the water is.
export function bites(table, { bait = '', at = 1, d = 3, season = 0, strong = 1 }) {
  const b = BAIT[bait] || BAIT[''], o = []; for (const [e, w] of table) { if (!KEEP(e.s) || e.t.mode === 3) continue; const q = kindOf(fishId(e.s)); if (!q) continue; const [a, z] = reachOf(e.t, d), off = at < a ? a - at : at > z ? at - z : 0, near = Math.exp(-off / (1 + d * 0.07)), hunt = e.s.diet === 'plant' ? 0 : e.s.diet === 'both' ? 0.5 : 1, like = b.plant * (1 - hunt) + b.hunt * hunt, size = b.big && q.L > 1 ? 1 + b.big * 1.6 : 1, heavy = q.kg > 25 * strong ? 0.25 : 1; const v = w * near * like * size * heavy * moodOf(q, season) * (near < 0.05 ? 0 : 1); if (v > 0.002) o.push([e, v]); } return o;
}
// Seconds until something takes it. sum: of the weights above
export const waitFor = (sum, bait, lv, u) => (1.6 + 6.5 * u) * clamp(1.5 / (0.4 + sum), 0.5, 2.6) * (1 - lv * 0.008) / Math.sqrt((BAIT[bait] || BAIT['']).much);
// How large this one is beside others of its kind: [weight, 0 ordinary, 1 large, 2 trophy]. a, b: dice, more: luck and skill
export function sizeUp(q, a, b, more = 0) { const g = a < 0.03 + more * 0.05 ? 2 : a < 0.19 + more * 0.2 ? 1 : 0; return [Math.round(q.kg * [0.55 + b * 0.8, 1.35 + b * 0.5, 1.95 + b * 1.1][g] * 1000) / 1000, g]; }
export const kgText = (kg) => (kg < 1 ? `${Math.max(5, Math.round(kg * 1000 / 5) * 5)} g` : kg < 10 ? `${kg.toFixed(1)} kg` : `${Math.round(kg)} kg`);
// How long a fish of this weight is, in metres.
export const longOf = (q, kg) => q.L * Math.cbrt(kg / q.kg), cmText = (m) => (m < 1 ? `${Math.max(1, Math.round(m * 100))} cm` : `${m.toFixed(1)} m`);
// ---- the book of catches: { id: [how many, heaviest, year of it, place] }
export const PAGES = 120;
export function note(album, id, kg, year, place = '', n = 1) { const k = plainOf(id), e = album[k], first = !e, best = first || kg > e[1]; if (first) { if (Object.keys(album).length >= PAGES) return { first: false, best: false }; album[k] = [n, kg, Math.round(year * 100) / 100, place]; } else { e[0] += n; if (best) { e[1] = kg; e[2] = Math.round(year * 100) / 100; e[3] = place; } } return { first, best: best && !first }; }
export function cleanAlbum(q) { const o = {}; if (q && typeof q === 'object' && !Array.isArray(q)) for (const [k, e] of Object.entries(q).slice(0, PAGES)) if (isFish(k) && Array.isArray(e) && Number.isFinite(e[0]) && Number.isFinite(e[1]) && ITEMS[k]) o[k] = [clamp(Math.round(e[0]), 1, 1e6), clamp(e[1], 0.001, 5000), Number.isFinite(e[2]) ? e[2] : 0, typeof e[3] === 'string' ? e[3].slice(0, 40) : '']; return o; }
// ---- what the people of a town catch: the commonest of their water first, worth of the whole list beside it
export function localCatch(W, x, z, much = 6) {
  const sum = new Map(); let n = 0; for (let r = 20; r <= 260; r += 30) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + r, p = W.place(x + Math.sin(a) * r, z + Math.cos(a) * r); if (!p) continue; n++; for (const [e, w] of W.table(p, i & 1 ? 12 : 21)) { const id = fishId(e.s); if (id) sum.set(id, (sum.get(id) || 0) + w / (1 + r / 160)); } } return n < 2 ? [] : [...sum].sort((a, b) => b[1] - a[1]).slice(0, much).map(([id, w]) => [id, w]);
}
