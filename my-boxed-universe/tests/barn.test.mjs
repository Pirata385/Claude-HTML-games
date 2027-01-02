import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import { Life } from '../src/life/life.js';
import { Homes, cleanHomes } from '../src/inside/homes.js';
import { STABLE, placeFor, stalls, inside } from '../src/inside/barn.js';
import { standing } from '../src/life/honour.js';
import { solidsOf, doorOf, gapTo } from '../src/build/foot.js';
import { CULTURES } from '../src/life/names.js';
import { SPECIES } from '../src/creatures/species.js';
import { Keep, sits, cleanPet } from '../src/mortal/keep.js';
import { cleanMortal, Mortal } from '../src/mortal/self.js';
import { ITEMS } from '../src/mortal/items.js';
import { cleanBook } from '../src/mortal/book.js';
const towns = (seed, epoch) => { const w = makeWorld(seed, 'medium'), l = new Life(w); l.seed({ peoples: 'many', beasts: 'none', past: 200, epoch }); for (const t of l.towns) l.ensure(t); return l; };
const house = (l, t, H, level = 1) => { const h = H.claim(t, H.plots(t)[0]); for (let i = 0; i < level; i++) { H.raise(h); H.building(h).p = 1; H.sync(); } return h; };
test('a stable finds room beside nearly every house, touches nothing and leaves the doors free', () => {
  let n = 0, snug = 0; for (const [seed, ep] of [['x3', 1], ['tarn', 3], ['b7', 5]]) { const l = towns(seed, ep); for (const t of l.towns.slice(0, 7)) { const style = CULTURES[t.cul].style, used = new Set(t.b.map((b) => b.s)), free = t.plan.slots.map((q, s) => [q, s]).filter(([, s]) => !used.has(s)); for (const [q, s] of [free[0], free[free.length - 1]].filter(Boolean)) for (const lv of [1, 4]) {
    const b = { t: 'home', s, x: t.x + q[0], z: t.z + q[1], r: q[2], p: 1, l: lv, own: lv }; t.b.push(b); const p = placeFor(l, t, b); n++; assert.ok(p, `${t.name}: no room`); const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < 6) snug++; const me = { ...p, t: 'stable', l: lv, s, p: 1 }, S = solidsOf(me, t.seed, style); assert.ok(S.length > 3);
    for (const o of standing(t)) for (const e of solidsOf(o, t.seed, style)) { if (e.low > 1.7) continue; for (const [u, v] of [[-2.7, -1.5], [2.7, -1.5], [2.7, 1.5], [-2.7, 1.5], [0, 0]]) { const c = Math.cos(p.r), z = Math.sin(p.r); assert.ok(gapTo(e, p.x + u * c - v * z, p.z + u * z + v * c).d > 0, `${t.name}: inside the ${o.t}`); } } for (const o of standing(t)) { const D = doorOf(o, t.seed, style); if (D) assert.ok(!inside(p, ...D, 0.9), `${t.name}: before a door`); } const g = l.w.sample(p.x, p.z, 1); assert.ok(g.h > g.water); assert.equal(JSON.stringify(placeFor(l, t, b)), JSON.stringify(p), 'the same place every time'); t.b.pop(); } } }
  assert.ok(n > 40 && snug > n * 0.7, `${snug} of ${n} against the wall`);
});
test('it is built from the first level on, takes a few hours, stays when the house grows, and falls with it', () => {
  const l = towns('x3', 3), t = l.towns.slice().sort((a, b) => b.pop - a.pop)[0], book = cleanBook(null), H = new Homes(book, l), h = H.claim(t, H.plots(t)[0]); assert.equal(H.yard(h), null, 'not before there is a house'); assert.equal(H.shelter(h), false); H.raise(h); H.building(h).p = 1; H.sync(); const v = t.v; assert.ok(H.shelter(h)); assert.ok(t.v > v); assert.equal(H.shelter(h), false, 'one is enough'); assert.ok(t.barns.length === 1 && standing(t).includes(t.barns[0])); assert.ok(h.barn.p < 0.1);
  assert.equal(H.stable(h.barn.x, h.barn.z), null, 'not yet'); let hours = 0, told = 0; while (h.barn.p < 1 && hours < 30) { l.advance(1 / 96, 0); hours++; } told = H.sync().filter((e) => e.k === 'barned').length; assert.ok(hours >= STABLE.hours - 1 && hours <= STABLE.hours + 2, `${hours} hours`); assert.equal(told, 1); assert.equal(H.sync().length, 0, 'told once'); assert.equal(H.stable(h.barn.x + 1, h.barn.z), h);
  assert.ok(!JSON.stringify(l.serialize()).includes('barn'), 'the town does not save it'); const saved = cleanHomes(JSON.parse(JSON.stringify(book.homes))); assert.deepEqual(saved[0].barn, h.barn); const H2 = new Homes({ homes: saved }, l); H2.open(); assert.equal(t.barns[0].x, saved[0].barn.x); H.sync();
  for (let i = 0; i < 3; i++) { H.raise(h); H.building(h).p = 1; H.sync(); assert.ok(h.barn && h.barn.p === 1, `level ${h.l}`); const style = CULTURES[t.cul].style; for (const e of solidsOf(H.building(h), t.seed, style)) if (!(e.low > 1.7)) assert.ok(gapTo(e, h.barn.x, h.barn.z).d > 1.2, `level ${h.l}: the house has grown into it`); }
  l.strike(h.barn.x, h.barn.z, 1, { power: 1 }); assert.ok(h.barn.p < 0); const e = H.sync().find((q) => q.k === 'barn'); if (h.l) { assert.ok(e.bag.some(([k, n]) => k === 'wood' && n === 9)); assert.equal(h.barn, undefined); assert.ok(!t.barns); } H.shelter(h); l._break(t, H.building(h)); H.sync(); assert.equal(h.barn, undefined, 'no house, no stable'); for (const k of Object.keys(STABLE.need)) assert.ok(ITEMS[k]);
  assert.equal(cleanHomes([{ town: 1, s: 1, x: 0, z: 0, l: 1, barn: { x: NaN, z: 1, r: 0, p: 1 } }])[0].barn, undefined);
});
test('three of ordinary size stand under the roof, the others in front, nobody on top of another', () => {
  const o = { x: 10, z: -4, r: 0.8, p: 1 }, P = ['horse', 'wolf', 'brachiosaurus', 'elephant', 'horse', 'lion'].map((s) => ({ s, size: 1 })), m = stalls(o, P), at = P.map((p) => m.get(p)); assert.ok(at.every((q) => q.every(Number.isFinite))); assert.equal(at.filter((q) => inside(o, q[0], q[1])).length, 3); assert.ok(!inside(o, ...at[2]) && !inside(o, ...at[3]));
  for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) { const d = Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]), big = (SPECIES[P[i].s].big + SPECIES[P[j].s].big) * 0.33; assert.ok(d > Math.min(big, 1.7), `${P[i].s} and ${P[j].s}: ${d.toFixed(1)} m`); }
});
// ---- animals that wait
const field = () => { const crowd = { list: [], dismiss(a) { a.gone = 0.001; } }, H = { h: { x: 0, y: 0, z: 0 }, w: { way: (a, b) => b - a, sample: () => ({ h: 2, water: -9 }) }, hosts: [], m: { pets: [] }, F: { me: { cave: false, aloft: false } }, r: { visit: { on: false }, depth: 0 }, S: { homes: { list: [], stable: () => null } }, L: { crowd, life: { town: () => ({ name: 'Ome' }) } }, told2: {}, app: { changed() {}, sound: { call() {} } }, mount: null, said: [], say(t) { this.said.push(t); }, dragon: {}, dismount() { this.mount = null; }, _bring(p) { const a = { type: 'b', spec: p.s, pet: p, x: H.h.x + 2, y: 0, z: H.h.z, yaw: 0 }; H.hosts.push(a); return a; } }; H.L._voice = () => 1; H.keep = new Keep(H); return H; };
test('told to wait it keeps to its place, is put away out of reach and found there again', () => {
  const H = field(), p = { s: 'wolf', n: 'Asha' }, K = H.keep; H.m.pets.push(p); const a = H._bring(p); a.x = 5; a.z = 3; assert.equal(K.staying(p), false); K.wait(p); assert.deepEqual([p.wait.x, p.wait.z], [5, 3]); assert.ok(a.stay && a.sits && a.post.kind === 'wait'); assert.match(K.words(p), /Waits/); H.h.x = 400; K.second(); assert.ok(a.gone, 'nobody plays it out there'); assert.equal(H.hosts.length, 0); assert.equal(K.hears(p), false); H.h.x = 40; K.second(); const b = H.hosts[0]; assert.ok(Math.hypot(b.x - 5, b.z - 3) < 4 && b.post.x === 5, 'somewhere about its place'); assert.ok(b.stay && K.hears(p)); K.come(p); assert.ok(!p.wait && !b.stay && !b.post); K.second(); assert.equal(H.hosts.length, 1);
});
test('one that lives in a stable goes there, and waits in the ruins when it falls', () => {
  const H = field(), p = { s: 'horse', n: 'Rufus' }, K = H.keep, h = { town: 4, x: 20, z: 0, barn: { x: 20, z: 0, r: 0, p: 1 } }; H.m.pets.push(p); H.S.homes.list.push(h); const a = H._bring(p); K.stable(p, h); assert.equal(p.barn, 4); assert.equal(a.post.kind, 'barn'); assert.ok(inside(h.barn, a.post.x, a.post.z)); K.second(); assert.equal(H.hosts.length, 1); h.barn.x += 3; K.second(); assert.ok(inside(h.barn, a.post.x, a.post.z), 'the stable was moved, and so is its place'); delete h.barn; K.second(); assert.ok(p.wait && p.barn === undefined); K.come(p); assert.equal(K.staying(p), false);
  // while the player is behind a door nobody is conjured up
  H.r.visit.on = true; H.hosts.length = 0; h.barn = { x: 20, z: 0, r: 0, p: 1 }; K.stable(p, h); K.second(); assert.equal(H.hosts.length, 0); H.r.visit.on = false; K.second(); assert.equal(H.hosts.length, 1);
});
test('those with paws sit, the others lie down, and all of it is saved', () => { for (const s of ['wolf', 'fox', 'bear', 'lion', 'smilodon']) assert.ok(sits(s), s); for (const s of ['horse', 'cow', 'elephant', 'trex', 'eagle', 'dragon']) assert.ok(!sits(s), s); const m = Mortal.born({ name: 'Tam', sex: 0, age: 20, cul: 0, job: 'stranger', roll: 0.3 }); m.pets.push({ s: 'wolf', n: 'A', wait: { x: 1, y: 2, z: 3, yaw: 0.5 } }, { s: 'horse', n: 'B', barn: 7 }, { s: 'fox', n: 'C', home: 7 }); const o = cleanMortal(JSON.parse(JSON.stringify(m.serialize()))); assert.deepEqual(o.pets, m.pets); assert.deepEqual(cleanPet({ s: 'wolf', wait: { x: 1 }, barn: 'x', home: null }), { s: 'wolf' }); });
test('one that follows and has lost its way starts again beside the player; whoever has a reason to be far is left alone', () => {
  const H = field(), p = { s: 'wyvern', n: 'Ash' }, K = H.keep, go = (n) => { for (let i = 0; i < n; i++) K.second(); }; H.m.pets.push(p); let a = H._bring(p); H.h.x = 300; go(8); assert.equal(H.hosts[0], a, 'it is given time to catch up'); go(6); assert.ok(a.gone); assert.equal(H.hosts.length, 1); a = H.hosts[0]; assert.ok(Math.abs(a.x - 300) < 5);
  /* on the way, in the air or stunned: not lost */ for (const [o, v] of [[H.h, { mode: 'fly' }], [H.F.me, { aloft: true }], [H.F.me, { cave: true }], [a, { stun: 3 }], [a, { fin: true }]]) { const was = Object.fromEntries(Object.keys(v).map((k) => [k, o[k]])); H.h.x = 700; Object.assign(o, v); go(30); assert.equal(H.hosts[0], a, JSON.stringify(v)); Object.assign(o, was); a.x = 700; go(1); a.x = 300; }
  /* nowhere at all: at once */ a.y = NaN; go(1); assert.ok(a.gone); assert.equal(H.hosts.length, 1);
});
