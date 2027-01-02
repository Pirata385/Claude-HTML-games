// Where things lie in a chest and stand on a shelf. A stack in a chest is [id, n, x, z, r]: millimetres from the middle of its
// floor, and sixteenths of a turn. A thing on a shelf is [id, 1, x, board, r, up]: up: 1 it leans against the back, 0 it lies.
// The order of the list is the order in which things were laid down: what came later lies on top. Pure rules: no drawing.
import { ITEMS } from '../mortal/items.js';
import { STONES, blend } from '../mortal/heat.js';
import { inOrder } from '../mortal/fish.js';
export const TURNS = 16, STACK = 64, OLD = 99 /* as many as there were in one before 2.7.2 */, TRUNK = { w: 0.88, d: 0.44, most: 60, big: 0.18 };
// w: half of the board, y: the boards from below, z: where things stand on them, front: the edge of the boards, h, d: of the piece of furniture
export const SHELVES = {
  SHELF: { w: 0.56, y: [0.075, 0.525, 0.975, 1.425, 1.875], z: 0.02, front: 0.18, room: 0.4, big: 0.3, most: 40, h: 1.9, half: 0.65 },
  WARES: { w: 0.74, y: [0.09, 0.44, 0.93, 1.42], z: 0.03, front: 0.22, room: 0.42, big: 0.34, most: 9, h: 1.88, half: 0.85 },
  RACK: { w: 0.62, y: [0.1], z: 0.09, front: 0.2, room: 1.7, big: 1, most: 9, h: 1.8, half: 0.75, arms: 1 },
};
const fin = Number.isFinite, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (r) => ((Math.round(r) % TURNS) + TURNS) % TURNS, mm = (v) => Math.round(v * 1000);
// ---- how many. The same kind may lie in several places.
export const countIn = (l, id) => l.reduce((n, e) => n + (e[0] === id ? e[1] : 0), 0);
// The same for whoever means any kind by fish (mortal/fish.js).
export const anyIn = (l, id) => (id === 'fish' ? inOrder(l).reduce((n, k) => n + countIn(l, k), 0) : countIn(l, id));
export function takeAny(l, id, n) { if (id !== 'fish') return takeOut(l, id, n); let got = takeOut(l, 'fish', n); for (const k of inOrder(l)) if (got < n) got += takeOut(l, k, n - got); return got; }
// Takes n of a kind out, from where it was laid last. Returns how many there were.
export function takeOut(l, id, n) { let left = n; for (let i = l.length - 1; i >= 0 && left > 0; i--) { const e = l[i]; if (e[0] !== id) continue; const k = Math.min(left, e[1]); e[1] -= k; left -= k; if (!e[1]) l.splice(i, 1); } return n - left; }
// Out of an old save: what is more than a stack goes beside it as long as there is room. What finds none stays, so that nothing is
// lost, and takes no more. rest: what a new stack has after its number
export function divide(l, room, rest = () => []) { for (let i = 0; i < l.length; i++) for (const e = l[i]; e[1] > STACK && l.length < room;) { const k = Math.min(STACK, e[1] - STACK); e[1] -= k; l.push([e[0], k, ...rest(e)]); } return l; }
// Puts n of a kind in: to its like where there is room, the rest beside it. at: { x, z, r } for a new stack. Returns how many found room.
export function putIn(l, id, n, most = TRUNK.most, at = null) { let left = Math.floor(n); if (!at) for (const e of l) if (e[0] === id && e[1] < STACK && left > 0) { const k = Math.min(left, STACK - e[1]); e[1] += k; left -= k; } while (left > 0 && l.length < most) { const k = Math.min(left, STACK); l.push(at ? [id, k, ...placed(at.x, at.z, at.r)] : [id, k]); left -= k; } return Math.floor(n) - left; }
const placed = (x, z, r) => [clamp(mm(x), -mm(TRUNK.w / 2), mm(TRUNK.w / 2)), clamp(mm(z), -mm(TRUNK.d / 2), mm(TRUNK.d / 2)), turn(r || 0)];
export const hasPlace = (e) => e.length >= 5 && [e[2], e[3], e[4]].every(fin);
// Out of a save: what is not a place is forgotten, and the thing is laid somewhere when the chest is opened.
export const cleanStack = (e, n) => (hasPlace(e) ? [e[0], n, clamp(Math.round(e[2]), -mm(TRUNK.w / 2), mm(TRUNK.w / 2)), clamp(Math.round(e[3]), -mm(TRUNK.d / 2), mm(TRUNK.d / 2)), turn(e[4]), ...(Number.isInteger(e[5]) && e[5] >= 0 && e[5] < TRUNK.most ? [e[5]] /* its slot: slots.js */ : [])] : [e[0], n]);
// ---- how it lies. size(id) -> { w, d, h } in metres, as large as it is in the chest
const wide = (s) => (s.w + s.d) / 4;
// Where each stack is, and how high: things that lie over each other lie upon each other. [{ e, x, y, z, r }]
export function lies(l, size) { const o = []; for (const e of l) { if (!hasPlace(e)) { o.push(null); continue; } const s = size(e[0]), x = e[2] / 1000, z = e[3] / 1000, h = Math.max(0.012, s.h * (e[1] >= 12 ? 1.5 : e[1] >= 4 ? 1.25 : 1)); let y = 0; for (const q of o) if (q && Math.hypot(q.x - x, q.z - z) < (q.b + wide(s)) * 0.82) y = Math.max(y, q.y + q.h * 0.86); o.push({ e, x, y, z, r: e[4] / TURNS * Math.PI * 2, h, b: wide(s) }); } return o; }
// The emptiest place for one more: low, and from the back to the front, from the left to the right.
export function freeSpot(l, id, size) { const O = lies(l, size).filter(Boolean), s = size(id), nx = 5, nz = 3; let best = null; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = (i / (nx - 1) - 0.5) * (TRUNK.w - 0.12), z = (j / (nz - 1) - 0.5) * (TRUNK.d - 0.06); let y = 0; for (const q of O) if (Math.hypot(q.x - x, q.z - z) < (q.b + wide(s)) * 0.7) y = Math.max(y, q.y + q.h); if (!best || y < best.y - 0.02) best = { x, z, y }; } return { x: best.x, z: best.z, r: 0 }; }
// Everything that has no place yet gets one. Returns whether something was laid down.
export function settle(l, size) { let any = false; for (let i = 0; i < l.length; i++) { const e = l[i]; if (hasPlace(e)) continue; const at = freeSpot(l.filter((q) => q !== e && hasPlace(q)), e[0], size); e.splice(2, 9, ...placed(at.x, at.z, 0)); any = true; } return any; }
// Tidied up: one stack of each kind, or as many as it takes, the large ones at the bottom, like beside like.
const ORDER = ['hand', 'off', 'body', 'wear', 'band', 'aide', 'charm', 'ammo', 'place', 'goods', 'mat', 'food', 'potion', 'misc', 'book', 'quest'];
export function tidy(l, size) { const m = new Map(); for (const e of l) m.set(e[0], (m.get(e[0]) || 0) + e[1]); const rank = (id) => { const i = ORDER.indexOf(ITEMS[id].k); return i < 0 ? 99 : i; }, ids = [...m.keys()].sort((a, b) => rank(a) - rank(b) || size(b).h - size(a).h || (a < b ? -1 : 1)); l.length = 0; for (const id of ids) putIn(l, id, m.get(id), 1e9); settle(l, size); return l; }
// ---- shelves
export const hasBoard = (k, e, i = 2) => SHELVES[k] && [e[i], e[i + 1], e[i + 2]].every(fin) && e[i + 1] >= 0 && e[i + 1] < SHELVES[k].y.length;
const stood = (k, x, b, r, up) => { const S = SHELVES[k]; return [clamp(mm(x), -mm(S.w), mm(S.w)), clamp(Math.round(b), 0, S.y.length - 1), turn(r || 0), up ? 1 : 0]; };
// What may stand there: on a rack for weapons only what one holds in the hand.
export const fitsOn = (k, id) => { const I = ITEMS[id]; return !!I && I.k !== 'quest' && (!SHELVES[k].arms || ((I.k === 'hand' || I.k === 'off') && !!(I.hold || I.glove))); };
export function cleanShelf(k, l) { const S = SHELVES[k], o = []; for (const e of Array.isArray(l) ? l : []) if (Array.isArray(e) && ITEMS[e[0]] && e[1] >= 1 && fitsOn(k, e[0]) && o.length < S.most) o.push(hasBoard(k, e) ? [e[0], 1, ...stood(k, e[2] / 1000, e[3], e[4], e[5])] : [e[0], 1]); return o; }
// Flat things lean against the back so that one sees them, round ones stand by themselves.
export const leans = (k, s) => (SHELVES[k].arms ? 1 : s.h < 0.36 * Math.max(s.w, s.d) ? 1 : 0);
// The first free place, boards at the height of the eyes first. i: where the place is written in an entry
export function freeBoard(k, l, i = 2) { const S = SHELVES[k], n = S.arms ? S.most : Math.max(3, Math.round(S.w * 2 / 0.36)), order = S.y.map((_, b) => b).sort((a, b) => Math.abs(S.y[a] - 1.15) - Math.abs(S.y[b] - 1.15)); let best = null; for (const b of order) for (let j = 0; j < n; j++) { const x = ((j + 0.5) / n * 2 - 1) * S.w, m = Math.min(9, ...l.filter((e) => hasBoard(k, e, i) && e[i + 1] === b).map((e) => Math.abs(e[i] / 1000 - x))); if (m >= S.w / n * 1.5) return { x, b }; if (!best || m > best.m) best = { x, b, m }; } return best; }
export function settleShelf(k, l, size) { let any = false; for (const e of l) if (!hasBoard(k, e)) { const at = freeBoard(k, l.filter((q) => q !== e)); e.splice(2, 9, ...stood(k, at.x, at.b, SHELVES[k].arms ? 4 /* the blade up */ : 0, leans(k, size(e[0])))); any = true; } return any; }
export const setBoard = (k, x, b, r, up) => stood(k, x, b, r, up);
// ---- the racks of a shop: [id, n, price, rack, x, board, r, up]. Whatever has no place of its own stands where the list says.
const ROWS = [3, 2, 1];
export const rackOf = (e, i, racks) => (hasBoard('WARES', e, 4) && fin(e[3]) && e[3] >= 0 && e[3] < racks ? { rack: e[3], x: e[4] / 1000, b: e[5], r: e[6], up: e[7] } : { rack: Math.floor(i / 9), x: [-0.53, 0, 0.53][i % 9 % 3], b: ROWS[Math.floor(i % 9 / 3)], r: 0, up: undefined });
export const cleanWare = (e) => (hasBoard('WARES', e, 4) && fin(e[3]) && e[3] >= 0 ? [clamp(Math.floor(e[3]), 0, 8), ...stood('WARES', e[4] / 1000, e[5], e[6], e[7])] : []);
// ---- into a box and out of it. Calorisites keep how worn they are. q: { bag, worn }
export function give(q, m, id, n, most, at) { const had = countIn(q.bag, id), w = m.worn[id] || 0, k = putIn(q.bag, id, Math.min(n, m.spare(id)), most, at); if (!k) return 0; m.take(id, k); if (STONES[id]) q.worn = { ...(q.worn || {}), [id]: blend(had, (q.worn || {})[id], k, w) }; return k; }
// The same, onto one certain stack.
export function giveTo(q, m, e, n) { const id = e[0], k = Math.min(n, STACK - e[1], m.spare(id)); if (k < 1) return 0; const had = countIn(q.bag, id), w = m.worn[id] || 0; e[1] += k; m.take(id, k); if (STONES[id]) q.worn = { ...(q.worn || {}), [id]: blend(had, (q.worn || {})[id], k, w) }; return k; }
export function fetch(q, m, id, n) { const k = m.add(id, Math.min(n, countIn(q.bag, id)), (q.worn || {})[id]); return k; }
