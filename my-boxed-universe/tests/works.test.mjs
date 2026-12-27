import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import { Life } from '../src/life/life.js';
import { Crowd } from '../src/life/crowd.js';
import { Hero } from '../src/hero/hero.js';
import { Visit, nameOf } from '../src/inside/visit.js';
import { shut, due, staff, census } from '../src/inside/folk.js';
import { Shops } from '../src/inside/shops.js';
import { Homes } from '../src/inside/homes.js';
import { cleanBook } from '../src/mortal/book.js';
import { Mortal } from '../src/mortal/self.js';
import { doorOf } from '../src/build/foot.js';
import { CULTURES } from '../src/life/names.js';
import { KIT } from '../src/inside/kit.js';
import { open } from '../src/inside/plan.js';
const w = makeWorld('x3', 'medium'), l = new Life(w); l.seed({ peoples: 'many', beasts: 'none', epoch: 6 }); for (let i = 0; i < 12 * 60; i++) l.advance(1 / 12); for (const t of l.towns) l.ensure(t); l.decks.sync(true);
const nop = () => {}, stage = (hour) => {
  const c = new Crowd({ ground: (x, z) => { const s = w.sample(x, z, 1); return { h: w.footing(x, z), water: s.water }; }, trees: () => [], density: (x, y, z) => w.density(x, y, z), random: Math.random }); c.setLife(l); const book = cleanBook(null), m = new Mortal({ name: 'Me', key: 'x', age: 30, gold: 10 }), said = [], crimes = [], h = new Hero(w); h.human = true;
  const hands = { m, hosts: [], _key: (a) => a.friendKey || a.key, say: (t) => said.push(t), _crime: (t, v, s) => crimes.push([v, s]), give: (id, n) => m.add(id, n), learn: nop, divine: false, asleep: false, hud: { puff: nop, work: nop, fresh: nop, mortal: nop }, act: {} }, rider = { hero: h, hands, powers: hands, gods: { id: 'fist' }, mortal: m, me: m, soul: null, near: {}, body: { st: {}, yaw: 0 }, pad: { reset: nop, read: () => ({ mx: 0, mz: 0 }) }, wield: nop, yaw: 0, pitch: 0, zoom: 5, dist: 3 };
  const app = { world: w, time: hour, god: {}, gfx: { cam: { position: { x: 0, y: 0, z: 0 } } }, sound: { play: nop }, changed: nop, ui: { toast: nop, hud: { pick: nop, sync: nop }, guide: {}, mortal: {} }, living: { life: l, crowd: c, stead: { homes: new Homes(book, l), shops: new Shops({ shops: [] }, l, null), book, lost: [] }, remains: {}, fx: { emit: nop } } }; app.rider = rider; const V = new Visit(app, rider); rider.visit = V; return { app, V, c, h, m, said, crimes, hands, rider };
};
const find = (name, no = 0) => { let n = 0; for (const t of l.towns) for (const b of t.b) if (nameOf(t, b) === name && n++ === no) return { t, b, at: doorOf(b, t.seed, CULTURES[t.cul].style), name }; return null; };
const go = (S, d) => { S.h.x = d.at[0]; S.h.z = d.at[1]; S.h.y = w.sample(...d.at, 1).h; S.V.enter(S.V.look(d)); for (let i = 0; i < 20 && !S.V.on; i++) S.V.update(0.1); assert.ok(S.V.on); };
const NAMES = ['home5', 'home6', 'factory', 'station', 'school', 'office', 'hospital', 'power', 'airport', 'garage', 'store'].filter((n) => find(n));
test('a modern town has every kind of new door, and each leads somewhere', () => { assert.ok(NAMES.length >= 10, NAMES.join()); for (const n of NAMES) { const S = stage(11), d = find(n); go(S, d); assert.ok(w.density(S.h.x, S.h.y + 1, S.h.z) < 0, `${n}: in a wall`); assert.ok(S.V.q.title && !/undefined/.test(S.V.q.title), n); S.V.leave(true); assert.ok(Math.hypot(S.h.x - d.at[0], S.h.z - d.at[1]) < 1.5); } });
test('by day there is work done in works, offices, schools and hospitals', () => {
  const did = new Map(); let walls = 0, seen = 0; for (const n of NAMES) { const S = stage(10), d = find(n); go(S, d); const H = S.V.hall; if (n !== 'home5' && n !== 'home6') assert.ok(S.V.folk.length > 0, `${n} is empty`); S.h.x = H.x + 0.4; S.c.below = true; for (let i = 0; i < 700; i++) { S.c.update(0.1, S.h.x, S.h.z, 10, true); if (i % 5 === 0) S.V.update(0.5); if (i % 10) continue; for (const a of S.V.folk) { seen++; const k = `${n}:${a.job}:${a.act || (a.at ? KIT[a.at.k].use : '')}`; did.set(k, (did.get(k) || 0) + 1); assert.ok(H.holds(a.x, a.y + 0.5, a.z), `${n}: out through the wall`); if (a.act !== 'sleep' && a.act !== 'seat' && a.way && a.way.length && H.solid(a.x, a.y + 1.2, a.z) > 0.12) walls++; } } S.V.leave(true); }
  const some = (p) => [...did.keys()].some((k) => k.startsWith(p)); assert.ok(walls < seen * 0.004, `${walls} of ${seen} in a wall`); for (const k of ['factory:worker:hammer', 'office:clerk:write', 'station:clerk:sell', 'school:teacher:talk', 'school:child:seat', 'hospital:doctor:talk']) assert.ok(some(k), `${k}: ${[...did.keys()].filter((e) => e.startsWith(k.split(':')[0]))}`);
});
test('children are taught in the morning, offices close at night, trains wait for everybody', () => { const kid = { i: 1, who: { job: 'child' }, guest: true }; assert.ok(due('school', kid, 10) && !due('school', kid, 16)); assert.ok(!due('office', { i: 2, who: { job: 'clerk' } }, 22)); assert.equal(shut('office', 23), true); assert.equal(shut('station', 23), false); assert.equal(shut('hospital', 3), false); assert.equal(shut('factory', 12, { wanted: true }), true); const t = l.towns[0], c = stage(12).c, all = census(c, t); for (const n of ['school', 'factory', 'office', 'hospital', 'station', 'airport', 'garage', 'power']) { const o = staff(t, n, all, 5); assert.ok(o.length, n); assert.equal(new Set(o.map((p) => p.key)).size, o.length, `${n}: somebody twice`); for (const p of o) assert.ok(n === 'school' || p.who.age >= 14, `${n}: ${p.who.age}`); } });
test('a house of one\'s own grows up to a penthouse where people know how to build it', () => {
  const t = l.towns.slice().sort((a, b) => b.pop - a.pop)[0], book = cleanBook(null), H = new Homes(book, l), P = H.plots(t); assert.ok(P.length > 0, 'land'); const h = H.claim(t, P[0]); for (let k = 1; k <= 6; k++) { assert.ok(H.knows(h) && H.raise(h), `level ${k}`); for (let n = 0; n < 60 && H.building(h).p < 1; n++) l.advance(1 / 96, 0); H.sync(); assert.equal(h.l, k); assert.equal(nameOf(t, H.building(h)), `home${k}`); const Q = H.plan(h); assert.ok(open(Q), `level ${k}: out of reach`); assert.ok(h.props.some((p) => KIT[p.k].use === 'sleep')); for (const q of Q.rooms) assert.ok(h.props.some((p) => p.room === q.id && KIT[p.k].light), `level ${k}: no light in the ${q.kind}`); } assert.equal(H.raise(h), false); const b = cleanBook(JSON.parse(JSON.stringify(book))); assert.equal(b.homes[0].l, 6); assert.equal(b.homes[0].props.length, h.props.length);
  const k = l.realm(t.k), e = k.era; k.era = 4; h.l = 4; try { assert.equal(H.knows(h), false); assert.equal(H.raise(h), false); } finally { k.era = e; h.l = 6; }
});
