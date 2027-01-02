// The page of a box that remembers its mortals: the one who lives, those who died, what they built, opened and cleared.
import { cleanDrops } from './drops.js';
import { cleanKids, cleanDue } from './kin.js';
import { ITEMS } from './items.js';
import { cleanMortal } from './self.js';
import { cleanQuest } from './quests.js';
import { MOST } from './torch.js';
import { MACHINES } from './arsenal.js';
import { cleanWorks, cleanWorn } from './heat.js';
import { cleanHomes } from '../inside/homes.js';
import { cleanShops } from '../inside/shops.js';
import { cleanShorn } from './fleece.js';
import { cleanParcels } from './parcels.js';
import { cleanStack, divide, OLD, TRUNK } from '../craft/stow.js';
import { learnTexts, cleanGiven, booksIn, pack } from '../books/own.js';
import { trueAge } from '../life/ages.js';
export const PLACED = { campfire: 'CAMPFIRE', tent: 'TENT', workbench: 'WORKBENCH', loom: 'LOOM', furnace: 'FURNACE', anvil: 'ANVIL', chest: 'CHEST', raft: 'RAFT', boat: 'BOAT', creel: 'CREEL', motor: 'CRAFT', car: 'CRAFT', plane: 'CRAFT', steamer: 'CRAFT', ...Object.fromEntries(Object.keys(MACHINES).map((k) => [k, 'CRAFT'])) };
const fin = Number.isFinite, list = (v) => (Array.isArray(v) ? v : []), at = (q) => q && fin(q.x) && fin(q.y) && fin(q.z), bagOf = (b) => divide(list(b).filter((e) => Array.isArray(e) && ITEMS[e[0]] && e[1] >= 1).slice(0, TRUNK.most).map((e) => cleanStack(e, Math.min(OLD, Math.floor(e[1])))), TRUNK.most);
const MINED = 6000; // boulders that somebody has worked at
export function cleanBook(b) {
  const o = { v: 1, lives: [], placed: [], torches: [], graves: [], empty: {}, opened: {}, mined: {}, works: {}, done: {}, past: [], shorn: {}, homes: [], drops: [], shops: [], parcels: [], kids: [], due: [], played: 0 /* seconds somebody has lived here as a mortal */ }; if (!b || typeof b !== 'object') return o; /* first the books, so that bags and shelves know them */ learnTexts(b.texts); if (fin(b.played) && b.played > 0) o.played = Math.min(b.played, 1e9); for (const q of [...list(b.lives), b.me /* before 2.8 there was one, or none */]) { const m = cleanMortal(q); if (!m || o.lives.length >= 12) continue; m.uid = m.uid || 2 + Math.floor(Math.random() * 9e14); if (o.lives.some((e) => e.uid === m.uid)) continue; m.quests = m.quests.map(cleanQuest).filter(Boolean); if (!fin(m.left)) delete m.left; if (q.away) m.away = 1; else delete m.away; o.lives.push(m); }
  o.homes = cleanHomes(b.homes); o.shops = cleanShops(b.shops); o.parcels = cleanParcels(b.parcels); o.works = cleanWorks(b.works); o.drops = cleanDrops(b.drops); o.kids = cleanKids(b.kids); o.due = cleanDue(b.due); for (const q of list(b.torches)) if (Array.isArray(q) && q.length >= 4 && q.slice(0, 4).every(fin) && o.torches.length < MOST) o.torches.push([q[0], q[1], q[2], q[3], q[4] === 1 ? 1 : 0]);
  for (const q of list(b.placed)) if (at(q) && PLACED[q.k] && o.placed.length < 60) o.placed.push({ k: q.k, x: q.x, y: q.y, z: q.z, yaw: fin(q.yaw) ? q.yaw : 0, ...(q.k === 'creel' ? { at0: fin(q.at0) ? q.at0 : 0 } : {}), ...(q.k === 'chest' ? { bag: bagOf(q.bag), worn: cleanWorn(q.worn) } : {}), ...(MACHINES[q.k] && fin(q.hp) ? { hp: Math.max(0, Math.min(MACHINES[q.k].hull, q.hp)) } : {}) }); for (const q of list(b.graves)) if (at(q) && o.graves.length < 120) o.graves.push({ x: q.x, y: q.y, z: q.z, yaw: fin(q.yaw) ? q.yaw : 0, name: String(q.name || 'Somebody').slice(0, 40), age: fin(q.age) ? q.age : 0, by: String(q.by || '').slice(0, 60), gold: fin(q.gold) ? Math.max(0, Math.round(q.gold)) : 0, bag: bagOf(q.bag) });
  for (const n of ['empty', 'opened', 'done']) for (const [k, v] of Object.entries(b[n] && typeof b[n] === 'object' && !Array.isArray(b[n]) ? b[n] : {}).slice(0, 2000)) if (fin(v)) o[n][k] = v; for (const [k, v] of Object.entries(b.mined && typeof b.mined === 'object' && !Array.isArray(b.mined) ? b.mined : {}).slice(-MINED)) if (fin(v) && v >= 0 && v < 100 && /^-?\d+(\.-?\d+){3}$|^\d+:\d+$/.test(k)) o.mined[k] = Math.floor(v); for (const q of list(b.past)) if (q && typeof q.name === 'string' && o.past.length < 30) o.past.push({ name: q.name.slice(0, 40), age: fin(q.age) ? q.age : 0, by: String(q.by || '').slice(0, 60), y: fin(q.y) ? q.y : 0, done: fin(q.done) ? q.done : 0 }); const G = cleanGiven(b.given); if (G.length) o.given = G; if (b.took && typeof b.took === 'object') { const T = Object.entries(b.took).filter(([k, v]) => k.length < 60 && fin(v)).slice(-60); if (T.length) o.took = Object.fromEntries(T); } o.shorn = cleanShorn(b.shorn); const own = pack(booksIn(o)); if (own.length) o.texts = own; return o;
}
// Years somebody may reach.
// Whoever takes over the life of somebody old is granted a few (upto, set in Mortal.born).
export const lifespan = (m) => Math.max(trueAge(68 + m.roll * 26, m.cul), m.upto || 0);
// Somebody comes back to a life that was left waiting. One that was put away (away) comes back as it was: no time has passed for it.
export function lived(me, year) { if (me.away) { const o = { ...me }; delete o.left; delete o.away; return { me: o, dead: false }; } const d = fin(me.left) ? Math.max(0, year - me.left) : 0, o = { ...me, age: me.age + d }; if (d > 0.02) { o.hp = Math.max(o.hp, 70); o.food = Math.max(o.food, 50); o.breath = 400; o.ill = 0; } delete o.left; return { me: o, dead: o.age > lifespan(o) }; }
// How somebody's end is told.
export const endOf = (by) => ({ hunger: 'of hunger', 'the cold': 'of the cold', drowning: 'by drowning', fire: 'in the fire', 'a fall': 'of a fall', 'old age': 'of old age', 'the anger of the sky': 'when the sky came down', 'a wish': 'by their own wish', 'being forgotten': 'forgotten', 'a bad stomach': 'of a bad stomach', 'a fever': 'of a fever' }[by] || `killed by ${by}`);
