// Families of the Archaen between the worlds of an infinite box. Who leaves one world waits, as a plain number, on the
// next one until somebody looks at it.
import { Rng, seedFrom } from '../core/rng.js';
const MOST = 48;
// Do some of them live on this world from the beginning? The very first world always has them.
export const native = (seed, b) => !!(b.air && b.life > 0.25 && !b.ruins && (b.first || new Rng(seedFrom(`${seed}/${b.id}/kin`)).next() < 0.3));
// And dragons? On two of five worlds that are green enough, and on the very first.
export const lairs = (seed, b) => !!(b.air && b.life > 0.3 && !b.ruins && (b.first || new Rng(seedFrom(`${seed}/${b.id}/wyrms`)).next() < 0.4));
// And Azhurans? Among one in four of the worlds where people live.
export const highborn = (seed, b) => !!(b.folk && b.folk !== 'none' && !b.ruins && new Rng(seedFrom(`${seed}/${b.id}/horns`)).next() < 0.27);
// And Hyrans? Where people live, on one world in three, and on the very first.
export const herders = (seed, b) => !!(b.folk && b.folk !== 'none' && !b.ruins && (b.first || new Rng(seedFrom(`${seed}/${b.id}/hooves`)).next() < 0.33));
// And Harpins? The same, on other worlds.
export const flocks = (seed, b) => !!(b.folk && b.folk !== 'none' && !b.ruins && (b.first || new Rng(seedFrom(`${seed}/${b.id}/feathers`)).next() < 0.33));
// A world for those who leave. ways: what waysFrom() returns, the same system first. Returns { b } or null.
export function haven(ways, lit, r) { const l = ways.filter((q) => q.b.life > 0.25 && lit(q.b.id)), own = l.filter((q) => q.cost === 1), use = own.length && r.next() < 0.8 ? own : l; return use.length ? use[Math.floor(r.next() * use.length)].b : null; }
export function send(book, id, n) { book[id] = Math.min(MOST, (book[id] || 0) + n); const k = Object.keys(book); while (k.length > 60) delete book[k.shift()]; }
export const cleanKin = (o, ok) => { const l = {}; if (o && typeof o === 'object' && !Array.isArray(o)) for (const k of Object.keys(o).slice(-60)) if (ok(k) && o[k] >= 1) l[k] = Math.min(MOST, Math.floor(o[k])); return l; };
// Ties the life of the world that is open to all the others.
export function follow(life, S, id, ways, lit) {
  const own = life.own; life.abroad = !!(own && own.air && own.life > 0.25); life.onLeave = (n) => { const b = haven(ways(), lit, life.rng); if (!b) return null; send(S.kin, b.id, n); return b.name; }; const n = S.kin[id]; if (n) { delete S.kin[id]; return life.arrive(n); } return null;
}
