import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import { Life } from '../src/life/life.js';
import { Homes, cleanHomes } from '../src/inside/homes.js';
import { Shops, cleanShops } from '../src/inside/shops.js';
import { cleanBook } from '../src/mortal/book.js';
import { Ground, FREE, WHY, plotOf, cornersOf, blocked, numberIn } from '../src/life/lots.js';
import { solidsOf, gapTo } from '../src/build/foot.js';
import { standing } from '../src/life/honour.js';
import { CULTURES } from '../src/life/names.js';
import { STEAM } from '../src/life/eras.js';
const world = (seed = 'x3', years = 40, o = {}) => { const w = makeWorld(seed, 'medium'), l = new Life(w); l.seed({ peoples: 'many', beasts: 'none', ...o }); for (let i = 0; i < 12 * years; i++) l.advance(1 / 12); return l; }, A = world(), town = (l, k = 0) => l.ensure(l.towns.slice().sort((a, b) => b.pop - a.pop)[k]);
const spots = (l, t, what, G = new Ground(l, t)) => { const o = []; for (let i = 0; i < 1500; i++) { const a = i * 2.39996, d = 8 + Math.sqrt(i) * G.reach / 39, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d, r = (i % 24) * Math.PI / 12; if (!G.fits(what, x, z, r)) o.push([x, z, r]); } return o; };
// Do two buildings share ground? Points all over the one, asked of the solid parts of the other.
const clash = (l, t, b, o) => { const style = CULTURES[t.cul].style, S = plotOf(b.t, style), q = cornersOf(S, b.x, b.z, b.r), parts = solidsOf(o, t.seed, style); for (let u = S.x0; u <= S.x1; u += 0.6) for (let v = S.z0; v <= S.z1; v += 0.6) { const [x, z] = q.at(u, v); if (parts.some((p) => !(p.low > 1.7) && gapTo(p, x, z).d < 0)) return true; } return false; };
test('there is room to choose from in a town, for a house and for a workshop', () => { for (let k = 0; k < Math.min(6, A.towns.length); k++) { const t = town(A, k); for (const what of ['home', 'work']) assert.ok(spots(A, t, what).length > 12, `${t.name}: ${spots(A, t, what).length} places for a ${what}`); } });
test('what is allowed touches neither houses, streets, water, fields nor the square', () => {
  const t = town(A), l = spots(A, t, 'home'); for (const [x, z, r] of l.filter((_, i) => i % 5 === 0)) { const b = { t: 'home', s: FREE, x, z, r, l: 1, own: 1 }; for (const o of standing(t)) assert.ok(!clash(A, t, b, o), `${o.t} at ${Math.round(o.x - t.x)},${Math.round(o.z - t.z)}`); assert.ok(Math.hypot(x - t.x, z - t.z) > 8); const s = A.w.sample(x, z, 1); assert.ok(s.h > s.water); for (const S of t.plan.streets) for (let i = 0; i < S.length; i += 2) assert.ok(Math.hypot(t.x + S[i] - x, t.z + S[i + 1] - z) > 3); }
});
test('every reason has its words, and a house in the way is one', () => { const t = town(A), G = new Ground(A, t), b = t.b.find((q) => q.t === 'home'); assert.equal(G.fits('home', b.x, b.z, 0), 'house'); assert.equal(G.fits('home', t.x, t.z, 0), 'square'); assert.equal(G.fits('home', t.x + 400, t.z, 0) !== '', true); for (let x = -90; x <= 90; x += 6) for (let z = -90; z <= 90; z += 6) { const q = G.fits('work', t.x + x, t.z + z, 1); assert.ok(!q || WHY[q], q); } });
test('the raster for the green ground says nearly the same as a close look', () => { const t = town(A), G = new Ground(A, t); let same = 0, n = 0; for (let x = -50; x <= 50; x += 3) for (let z = -50; z <= 50; z += 3) { n++; if (!G.fits('home', t.x + x, t.z + z, 0.5) === !G.fits('home', t.x + x, t.z + z, 0.5, true)) same++; } assert.ok(same / n > 0.93, `${same} of ${n}`); });
test('a house stands where it was put, turned as it was, and the town grows round it', () => {
  const l = world('q2', 30), t = town(l), book = cleanBook(null), H = new Homes(book, l), S = new Shops(book, l, H), [x, z, r] = spots(l, t, 'home').sort((a, b) => Math.hypot(a[0] - t.x, a[1] - t.z) - Math.hypot(b[0] - t.x, b[1] - t.z))[3], p = H.stake(t, x, z, r); assert.ok(p.s >= FREE && p.price > 20 && p.price < 700); const h = H.claim(t, p); assert.ok(h); H.raise(h); const b = H.building(h); b.p = 1; H.sync(); assert.ok(Math.abs(b.x - x) < 0.02 && Math.abs(Math.atan2(Math.sin(b.r - r), Math.cos(b.r - r))) < 0.02);
  const q = spots(l, t, 'work')[2], k = S.claim(t, S.stake(t, ...q), 'smith', { name: 'Tam', uid: 7 }); assert.ok(k && k.s !== h.s); S.raise(k); S.building(k).p = 1; S.sync(); assert.equal(H.claim(t, p), null, 'one house to a town'); const mine = [H.building(h), S.building(k)]; assert.ok(!clash(l, t, mine[0], mine[1]));
  for (let i = 0; i < 12 * 90; i++) { l.advance(1 / 12); if (i % 60 === 0) { H.sync(); S.sync(); } } assert.ok(l.towns.includes(t), 'the town is still there'); l.ensure(t); for (const o of standing(t)) if (!mine.includes(o)) for (const m of mine) assert.ok(!clash(l, t, m, o), `${o.t} ${o.s} stands in a ${m.t}`); assert.ok(H.building(h) && S.building(k));
});
test('a town with factories lays its avenues round it, too', () => {
  const l = world('x3', 30), t = town(l), H = new Homes(cleanBook(null), l), far = spots(l, t, 'home').sort((a, b) => Math.hypot(b[0] - t.x, b[1] - t.z) - Math.hypot(a[0] - t.x, a[1] - t.z)).slice(0, 1)[0], h = H.claim(t, H.stake(t, ...far)), b = H.building(h); b.p = 1; l.realm(t.k).era = STEAM; const F = l.farOf(t); for (const r of F.r) for (let i = 0; i < r.length; i += 2) assert.ok(Math.hypot(t.x + r[i] - b.x, t.z + r[i + 1] - b.z) > 4, 'an avenue through the house'); const lost = blocked(t); F.slots.forEach((s, i) => { if (Math.hypot(t.x + s[0] - b.x, t.z + s[1] - b.z) < 7) assert.ok(lost.has(100 + i)); });
});
test('land for fields that nobody has sown makes way, and a farmer keeps the right ones', () => {
  const l = world('q2', 40), t = l.towns.map((q) => l.ensure(q)).find((q) => q.plan.plots.length > l.fields(q) + 3); assert.ok(t); const n = l.fields(t), i = n + 1, P = t.plan.plots, at = P[i], keep = P[i + 1], book = cleanBook(null), H = new Homes(book, l); book.shops.push({ town: t.id, fields: [{ i: i + 1 }] }); const near = P.filter((q, j) => j > n && j !== i && Math.hypot(q[0] - at[0], q[1] - at[1]) < 13).length; H.claim(t, H.stake(t, t.x + at[0], t.z + at[1], 0)); assert.ok(!P.includes(at)); if (!near) assert.equal(P[book.shops[0].fields[0].i], keep);
});
test('a saved house and a saved workshop keep their place and their turn', () => {
  const l = world('x3', 20), t = town(l), H = new Homes(cleanBook(null), l), [x, z, r] = spots(l, t, 'home')[1], h = H.claim(t, H.stake(t, x, z, r)), c = cleanHomes(JSON.parse(JSON.stringify(H.list)))[0]; assert.deepEqual([c.s, c.x, c.z, c.r], [h.s, h.x, h.z, h.r]); t.b = t.b.filter((b) => b.s !== h.s); H.sync(); assert.equal(H.building(h).r, h.r); assert.ok(numberIn(t) > h.s); const s = cleanShops([{ town: t.id, s: FREE + 3, x: 1, z: 2, r: 0.5, l: 1, trade: 'smith' }])[0]; assert.deepEqual([s.s, s.r], [FREE + 3, 0.5]);
});
