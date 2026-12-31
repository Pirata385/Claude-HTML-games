// Numbered places, for the bag and for whoever prefers a chest as a list: every stack is in the slot one has put it into. The
// number is written at the end of a stack: [id, n, slot] in a bag, [id, n, x, z, r, slot] in a chest. Pure rules: no drawing.
import { STONES, blend } from '../mortal/heat.js';
import { STACK, countIn } from './stow.js';
export const BAG = 2, BOX = 5; // where the number is written
const good = (e, k, room) => Number.isInteger(e[k]) && e[k] >= 0 && e[k] < room;
export const inSlot = (l, s, k) => l.find((e) => e[k] === s) || null;
// Whatever has no slot, or one that is taken, gets the first free one. fill: what has to be written before the number
export function settleSlots(l, room, k) { const used = new Set(), wait = []; for (const e of l) if (good(e, k, room) && !used.has(e[k])) used.add(e[k]); else wait.push(e); let s = 0; for (const e of wait) { while (used.has(s)) s++; if (e.length < k) continue; e[k] = s; used.add(s); } return wait.length > 0; }
export const freeSlot = (l, room, k) => { for (let s = 0; s < room; s++) if (!inSlot(l, s, k)) return s; return -1; };
// A: where stack e lies, B: where n of it go to, into slot s. Both: { l: stacks, k, room, worn: { id: how worn }, lay(l): gives a
// new stack what stands before its number }. On its like it joins it, on an empty slot it lies down, on something else both change
// places, if all of it was taken. Returns how many were moved.
export function moveSlot(A, e, n, B, s) {
  if (!A.l.includes(e) || !(s >= 0 && s < B.room)) return 0; n = Math.max(0, Math.min(Math.floor(n), e[1])); const t = inSlot(B.l, s, B.k), same = A.l === B.l; if (!n || t === e) return 0; if (!t && !(same && n === e[1])) n = Math.min(n, STACK);
  const wear = (id, k, X, Y) => { if (same || !STONES[id]) return; const had = countIn(Y.l, id), w = blend(had, Y.worn[id], k, X.worn[id]); if (w > 0) Y.worn[id] = w; else delete Y.worn[id]; if (countIn(X.l, id) <= k) delete X.worn[id]; }, put = (X, id, k, slot) => { const q = [id, k]; X.l.push(q); if (X.lay) X.lay(X.l); q[X.k] = slot; };
  if (t && t[0] === e[0]) { const k = Math.min(n, STACK - t[1]); if (k < 1) return 0; wear(e[0], k, A, B); t[1] += k; e[1] -= k; if (!e[1]) A.l.splice(A.l.indexOf(e), 1); return k; }
  if (t) { if (n < e[1]) return 0; if (same) { t[B.k] = e[A.k]; e[A.k] = s; return n; } const was = e[A.k]; wear(e[0], e[1], A, B); wear(t[0], t[1], B, A); A.l.splice(A.l.indexOf(e), 1); B.l.splice(B.l.indexOf(t), 1); put(B, e[0], e[1], s); put(A, t[0], t[1], was); return n; }
  if (same && n === e[1]) { e[A.k] = s; return n; } if (B.l.length >= B.room) return 0; wear(e[0], n, A, B); if (n === e[1]) A.l.splice(A.l.indexOf(e), 1); else e[1] -= n; put(B, e[0], n, s); return n;
}
// Over to the other side without saying where: to its like first, then to the first free slots.
export function sendOver(A, e, n, B) { let left = Math.min(n, e[1]); const all = left, id = e[0]; for (const t of B.l.filter((q) => q[0] === id && q !== e).sort((p, q) => p[B.k] - q[B.k])) { if (!left) break; left -= moveSlot(A, e, left, B, t[B.k]); } while (left) { const s = freeSlot(B.l, B.room, B.k), k = s >= 0 ? moveSlot(A, e, left, B, s) : 0; if (!k) break; left -= k; } return all - left; }
// Sorted, one after the other from the first slot on. rank(id): what comes first
export function sortSlots(X, rank) { const m = new Map(); for (const e of X.l) { const q = m.get(e[0]) || []; q.push(e); m.set(e[0], q); } for (const q of m.values()) { let n = q.reduce((a, e) => a + e[1], 0); for (const e of q) { e[1] = Math.min(STACK, n); n -= e[1]; } for (; n > 0 && X.l.length < X.room; n -= STACK) X.l.push([q[0][0], Math.min(STACK, n)]); if (n > 0) q[q.length - 1][1] += n; /* no room for it: old stacks were larger */ } for (let i = X.l.length - 1; i >= 0; i--) if (X.l[i][1] < 1) X.l.splice(i, 1); const l = X.l.slice().sort((a, b) => rank(a[0]) - rank(b[0]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : b[1] - a[1])); l.forEach((e, i) => { if (e.length < X.k && X.lay) X.lay(X.l); e[X.k] = i; }); }
