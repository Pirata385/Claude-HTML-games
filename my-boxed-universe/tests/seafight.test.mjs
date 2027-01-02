// Guns and boarding at sea, the coves of the pirates, letters of marque, and what lies on the sea bed.
import test from 'node:test'; import assert from 'node:assert/strict';
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
import { World } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
import { Life } from '../src/life/life.js';
import { SHIPS, floorAt, halfAt } from '../src/life/ships.js';
import { seaOf, ports } from '../src/life/seaways.js';
import { shipsOf, sink, mendFleet } from '../src/life/fleets.js';
import { rouse, calm, think, volley, struckAt, harm, yields, load, ready, bears, seen, lead, hasGuns, FALL, RELOAD, REACH } from '../src/life/duel.js';
import { covesOf, coveNear, rise, piratesOf, bountyOf, prowl, slink } from '../src/life/pirates.js';
import { launchOwn, stow, unload, hotIn, aboardOf, roomIn } from '../src/life/captain.js';
import { CARGO } from '../src/life/cargo.js';
import { Boards, figures } from '../src/mortal/boarding.js';
import { RANKS, bars, enter, offers, accept, drop, event, moored, tick, cleanMarque, rankIn, wordsOf, fits } from '../src/mortal/marque.js';
import { fenced, paperFor, FENCE } from '../src/mortal/coves.js';
import { cleanSea } from '../src/mortal/sailor.js';
import { lie } from '../src/life/shipping.js';
import { DAY } from '../src/life/calendar.js';
const box = (() => { let l = null; return () => { if (l) return l; l = new Life(new World(generateMacro({ ...defaultParams(), seed: 'b', size: 'medium', gen: 2 }), new Edits())); l.seed({ peoples: 'many', beasts: 'none', epoch: 4 }); for (const t of l.towns) l.ensure(t); for (let i = 0; i < 60; i++) l.advance(1 / 12); return l; }; })();
const bare = () => { let n = 1; const l = { ships: [], live: new Set(), year: 1, id: () => n++, town: () => null, realm: () => null }; return l; };
const ship = (l, c, r, more = {}) => { const s = { id: l.id(), c, r, k: r === 'pirate' ? 0 : 1, cul: 0, name: `T${l.nextId || ''}`, hp: 1, x: 0, z: 0, yaw: 0, st: 'sea', from: 0, to: 0, nth: 0, gone: 0, ...more }; l.ships.push(s); return s; };
const me = () => ({ gold: 500, law: {}, sea: cleanSea({}) });
test('a broadside points to the side, and turrets everywhere', () => {
  const l = bare(), s = ship(l, 'brig', 'war'); rouse(l, s); assert.equal(Math.abs(bears(s, 50, 0)), 1); assert.equal(bears(s, 50, 0), -bears(s, -50, 0)); assert.equal(bears(s, 0, 50), null); const d = { ...s, c: 'destroyer' }; assert.equal(bears(d, 0, 50), 't'); assert.ok(hasGuns(s)); assert.ok(!hasGuns({ ...s, c: 'trawler' }));
});
test('balls fly in an arc, hit the hull they were meant for, and guns take time to load', () => {
  const l = bare(), s = ship(l, 'brig', 'war'); rouse(l, s); s.guns = { 1: 0, '-1': 0, t: 0 }; const q = ship(l, 'brig', 'trade', { x: 45, z: 4 }), side = bears(s, 45, 4); assert.ok(ready(s, side)); let n = 0, all = 0; for (let k = 0; k < 6; k++) { s.guns[side] = 0; for (const b of volley(s, side, lead(s, q), 0.95, 0, (() => { let i = k * 31; return () => ((i = (i * 1103515245 + 12345) % 2147483648) / 2147483648); })())) { all++; for (let t = 0; t < 8; t += 0.01) { b.vy -= FALL * 0.01; b.x += b.vx * 0.01; b.y += b.vy * 0.01; b.z += b.vz * 0.01; if (struckAt(SHIPS.brig, b.x - 45, b.z - 4, b.y)) { n++; break; } if (b.y < 0) break; } } } assert.ok(all >= 24 && n / all > 0.5, `${n} of ${all}`); assert.ok(!ready(s, side)); for (let t = 0; t < RELOAD * 2.2; t += 0.1) load(s, 0.1); assert.ok(ready(s, side));
});
test('a hull holds only so much, and who has no chance strikes the flag', () => {
  const l = box(), a = ship(l, 'brig', 'own', { own: 1, mine: true, crew: 12 }), b = ship(l, 'sloop', 'trade', { x: 30 }); rouse(l, b); let t = 0; for (let i = 0; i < 400 && !b.struck && b.hp > 0; i++) { harm(b, i % 4 ? 'hull' : 'rig', 8, () => 0.5); yields(l, b, a, () => (i < 3 ? 0.9 : 0.05)); t++; } assert.ok(b.struck || b.hp <= 0); assert.ok(t > 2); assert.ok(b.rig < 1); assert.ok(l.live.has(b.id)); calm(l, b); for (const s of [a, b]) l.ships.splice(l.ships.indexOf(s), 1);
});
test('captains turn a side to a foe, come closer when they are far, and merchants run', () => {
  const l = box(), P = ports(l)[0], S = seaOf(l); let k = -1; for (let i = 0; i < S.of.length; i++) if (S.near[i] === 3) { k = i; break; } assert.ok(k >= 0 && P); const [x, z] = S.at(k), a = ship(l, 'brig', 'pirate', { x, z }), b = ship(l, 'sloop', 'trade', { x: x + 160, z }); rouse(l, a); rouse(l, b); const e = think(l, a, b, 0.05); assert.ok(Math.abs(e.rud) > 0 || a.sails >= 2); assert.ok(!e.side, 'too far to shoot'); think(l, b, a, 0.05); assert.equal(b.mood, 'flee'); for (const s of [a, b]) { calm(l, s); assert.ok(!l.live.has(s.id)); l.ships.splice(l.ships.indexOf(s), 1); }
});
test('pirates lie where no road leads, and come back there', () => {
  const l = box(), C = covesOf(l); assert.ok(C.length >= 1); for (const c of C) { for (const t of l.towns) assert.ok(Math.hypot(t.x - c.x, t.z - c.z) > 100); const g = { ...l.w.sample(c.sx, c.sz, 1) }, h = { ...l.w.sample(c.x, c.z, 1) }; assert.ok(g.water - g.h > 1.8, `ships float there: ${(g.water - g.h).toFixed(2)} at ${c.sx}, ${c.sz}`); assert.ok(h.h > h.water, 'the camp is dry'); assert.ok(coveNear(l, c.x, c.z)); } const s = rise(l, 4); assert.ok(s && piratesOf(l).includes(s)); assert.ok(SHIPS[s.c]); assert.ok(bountyOf(s) >= 150); const p = prowl(l, s); if (p) { assert.ok(p.length >= 4); [s.x, s.z] = p.slice(-2); const q = slink(l, s); assert.ok(q && Math.hypot(q.at(-2) - C.find((c) => c.id === s.cove).sx, 0) < 40); } l.ships.splice(l.ships.indexOf(s), 1);
});
test('somebody can walk from everywhere to everywhere on the deck of every ship that has guns', () => {
  for (const c of Object.keys(SHIPS)) { const S = SHIPS[c]; if (!S || S.L < 7) continue; const G = new Boards(S), k = [...G.y.keys()].filter((i) => G.y[i] > -90); assert.ok(k.length > 20, c); const F = G.flow(0, 0), reached = k.filter((i) => F[i] >= 0).length; assert.ok(reached / k.length > 0.75, `${c}: ${reached} of ${k.length}`); /* and the way gets there */ const far = k.filter((i) => F[i] >= 0).sort((a, b) => F[b] - F[a])[0]; let [u, w] = G.spot(far), n = 0; while (F[G.near(u, w)] > 0 && n++ < 400) [u, w] = G.next(F, u, w); assert.ok(n < 400, c); assert.equal(F[G.near(u, w)], 0); for (const i of k) { const [a, b] = G.spot(i); assert.ok(Math.abs(a) < halfAt(S, b)); assert.ok(floorAt(S, a, b) !== null); } }
  assert.deepEqual(figures(20, 8), [8, 2.5]); assert.deepEqual(figures(3, 8), [3, 1]); assert.deepEqual(figures(0, 8), [0, 0]);
});
test('plundered crates are remembered, and the honest ones go first', () => {
  const l = box(), t = ports(l).find((q) => l.realm(q.t.k).era >= 4).t, s = launchOwn(l, t, 'brig', 'Test'); assert.ok(s); stow(s, 'cloth', 4); stow(s, 'cloth', 3); s.hot = { cloth: 3 }; assert.equal(hotIn(s, 'cloth'), 3); const all = fenced(s, 'cloth', 7); assert.equal(all, Math.round(CARGO.cloth.v * (3 * FENCE.hot + 4 * FENCE.clean))); unload(s, 'cloth', 4); assert.equal(hotIn(s, 'cloth'), 3); unload(s, 'cloth', 2); assert.equal(hotIn(s, 'cloth'), 1); fenced(s, 'cloth', 9, true); assert.equal(aboardOf(s, 'cloth'), 0); assert.ok(!s.hot.cloth); assert.ok(paperFor(100) > 100); l.ships.splice(l.ships.indexOf(s), 1);
});
test('a letter of marque: who gets one, orders, pay and ranks', () => {
  const l = box(), P = ports(l).filter((q) => l.realm(q.t.k).era >= 4), t = P[0].t, m = me(); assert.equal(bars(m, l, t, 0), 'ship'); m.law[t.k] = 60; assert.equal(bars(m, l, t, 1), 'wanted'); m.law = {}; assert.equal(bars(m, l, t, 1), null); const q = enter(m, l, t); assert.equal(rankIn(q), RANKS[0]); assert.equal(bars(m, l, t, 1), null); const other = P.find((e) => e.t.k !== t.k); if (other) assert.equal(bars(m, l, other.t, 1), 'other');
  const all = new Map(); const y = l.year; for (let d = 0; d < 20; d++) { l.year = y + d * DAY; for (const o of offers(l, m, t)) all.set(o.k, o); assert.ok(offers(l, m, t).length <= 3); } l.year = y; assert.ok(all.size >= 2, [...all.keys()].join()); for (const o of all.values()) { const [a, b] = wordsOf(l, o); assert.ok(a.length > 5 && b.length > 10 && !/undefined|NaN|null/.test(a + b), a + b); assert.ok(o.pay >= 40); }
  const o = all.get('haul'); assert.ok(o); const s = launchOwn(l, t, 'brig', 'Crown'); assert.ok(fits(o, s)); assert.ok(accept(l, m, { ...o, due: l.year + DAY }, s)); assert.equal(aboardOf(s, o.id), o.n); assert.ok(!accept(l, m, o, s), 'one at a time'); assert.equal(moored(m, l, t, s), null); assert.match(moored(m, l, l.town(o.to), s), /carried out/); assert.equal(aboardOf(s, o.id), 0); assert.equal(m.sea.owed, o.pay); assert.ok(q.pts >= 10 && !q.order && q.done === 1);
  const p = rise(l, 4), h = { k: 'hunt', key: 'x', s: p.id, name: p.name, n: 1, got: 0, pay: 300, pts: 30, due: l.year + 9 }; q.order = h; assert.match(event(m, l, { k: 'sunk', s: p }), /carried out/); assert.ok(rankIn(q).pay > 0, 'a captain of the crown'); const owed = m.sea.owed; q.day -= 2; tick(m, l); assert.equal(m.sea.owed, owed + 2 * rankIn(q).pay); q.order = { ...h, due: l.year - 1 }; const was = q.pts; assert.match(tick(m, l), /late/); assert.ok(q.pts < was); q.order = { ...h }; drop(l, m); assert.equal(q.order, null); /* goods of the realm are not a present */ q.order = { ...o }; stow(s, o.id, o.n - 1); assert.match(drop(l, m), /1 crate/); assert.equal(aboardOf(s, o.id), 0); assert.equal(m.law[q.k], CARGO[o.id].v);
  const c = cleanMarque(JSON.parse(JSON.stringify(q))); assert.deepEqual(c, q); assert.equal(cleanMarque({ k: 'x' }), null); assert.equal(cleanMarque({ k: 1, order: { k: 'nonsense' } }).order, null); for (const e of [s, p]) if (l.ships.includes(e)) l.ships.splice(l.ships.indexOf(e), 1);
});
test('who goes down takes the cargo along, and it lies on the bed', () => {
  const l = box(), S = seaOf(l); let k = -1; for (let i = 0; i < S.of.length; i++) if (S.near[i] === 3 && S.deep[i] > 6) { k = i; break; } const [x, z] = S.at(k), s = ship(l, 'galleon', 'trade', { x, z }); s.left = [['silk', 10], ['grain', 1]]; sink(l, s); const q = l.wrecks.at(-1); assert.equal(q.id, s.id); assert.deepEqual(q.left, [['silk', 6], ['grain', 1]]); assert.ok(q.gold > 20); const g = l.w.sample(x, z, 1), P = lie(l.w, q); assert.ok(P[1] > g.h && P[1] < g.water); l.wrecks.push({ id: 5, c: 'brig', x: 0, z: 0 }); mendFleet(l); assert.deepEqual(l.wrecks.at(-1).left, []); assert.equal(l.wrecks.at(-1).gold, 0); assert.ok(shipsOf(l).every((e) => e.id !== s.id));
});
test('what somebody has at sea is kept clean', () => { const q = cleanSea({ black: 400, seen: ['w1', 5, 'c2'], marque: { k: 3, pts: 50 } }); assert.equal(q.black, 99); assert.deepEqual(q.seen, ['w1', 'c2']); assert.equal(rankIn(q.marque).n, 'Captain of the realm'); assert.equal(cleanSea(null).marque, null); assert.ok(REACH > 60 && roomIn({ c: 'brig', load: [] }) > 0); });
