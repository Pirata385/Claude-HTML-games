// The small corrections after 2.7.0: birds on the shoulder and with letters, gathering, trunks with ends, shops that stay
// closed, and the running that stops when a dive has hit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './_world.mjs';
import { Life } from '../src/life/life.js';
import { Birds, carries, light, inPerson, hoursFor, cleanFly } from '../src/mortal/birds.js';
import { cleanPet } from '../src/mortal/keep.js';
import { moreOf } from '../src/mortal/hands.js';
import { Mortal } from '../src/mortal/self.js';
import { ITEMS, SKILLS } from '../src/mortal/items.js';
import { CALLINGS } from '../src/mortal/callings.js';
import { Shops, cleanShops } from '../src/inside/shops.js';
import { Homes } from '../src/inside/homes.js';
import { Parcels } from '../src/mortal/parcels.js';
import { Pad } from '../src/hero/pad.js';
import { Geo } from '../src/render/geo.js';
import { THINGS } from '../src/render/things.js';
import { P } from '../src/plants/types.js';
import { plantMesh } from '../src/plants/mesh.js';
import { makeFlora } from '../src/plants/flora.js';
import { defaultParams } from '../src/world/worldgen.js';
import { HOUR } from '../src/life/calendar.js';
import { gather, same } from '../src/mortal/atlas.js';
import { runDay } from '../src/life/derby.js';
import { keepTime } from '../src/life/calendar.js';
import { poseHuman, humanRig, G, HB } from '../src/creatures/human.js';
test('small flyers carry letters, those one can sit on do not, and nobody loads an anvil on a gull', () => { assert.ok(carries('gull') && carries('eagle')); for (const s of ['pteranodon', 'horse', 'dragon', 'wolf']) assert.ok(!carries(s), s); assert.ok(light('ring') && light('honey') && !light('anvil') && !light('saddle') && !light('armour_iron') && !light('sword_steel')); });
test('a diplomat may send a gift, but friendship, peace and whatever a ruler asks for need a face', () => { assert.ok(!inPerson({ k: 'mission', m: 'gift' })); for (const o of [{ m: 'pact' }, { m: 'peace' }, { m: 'gift', ruler: 1 }]) assert.ok(inPerson({ k: 'mission', ...o })); });
const setting = () => {
  const l = new Life(makeWorld('q2', 'medium')); l.seed({ peoples: 'many', beasts: 'none', epoch: 2 }); for (let i = 0; i < 240; i++) l.advance(1 / 12); for (const e of Object.values(l.rel)) e.war = 0; const book = { homes: [], shops: [], parcels: [], kids: [], due: [], placed: [], drops: [], torches: [] }, homes = new Homes(book, l), shops = new Shops(book, l, homes), parcels = new Parcels(book, l, homes, shops), m = new Mortal({ name: 'Tam', age: 30, cul: 0 }), T = l.towns.filter((t) => t.cul < 6 && l.realm(t.k).capital === t.id), [a, b] = T, said = []; l.ensure(a); l.ensure(b);
  const h = { x: a.x, y: 0, z: a.z, t: 0, mode: 'walk', speed: 0 }, H = { m, h, hosts: [], S: { shops, parcels }, L: { life: l, crowd: { dismiss() {} }, fx: { emit() {} }, _voice: () => null }, w: l.w, r: { visit: { on: false }, body: { yaw: 0, dress: {} }, first: false }, app: { sound: { play() {}, call() {} }, changed() {} }, hud: { fresh() {} }, keep: { body: () => null, hears: () => true, staying: (p) => !!p.fly || !!p.wait, post() {} }, dragon: {}, arms: {}, say: (t) => said.push(t), learn() {}, _bring: () => null, mount: null }; const B = (H.birds = new Birds(H)); return { l, m, a, b, H, B, shops, said };
};
test('a present flies to a friend in another town, and the bird is back with an answer', () => {
  const { l, m, b, H, B, said } = setting(), p = { s: 'gull', n: 'Pip' }; m.pets.push(p); m.bond(`t${b.id}.3`, 20, { who: { name: 'Bera', town: b.id, job: 'baker' } }); const e = B.errands().find((q) => q.k === 'gift'); assert.equal(e.who.name, 'Bera'); assert.equal(B.send(p, e, 'anvil'), null); const f = B.send(p, e, 'ring'), was = m.tie(e.who.key); assert.ok(f && Math.abs((f.y1 - f.y0) / HOUR - hoursFor(H.h, b)) < 0.05); assert.equal(B.ready().length, 0); assert.ok(!B.errands().some((q) => q.k === 'gift'), 'one present at a time'); assert.match(B.words(p), /On the wing to .* with a letter and .*ring/);
  l.year = f.y1 + 1e-5; B.second(); assert.ok(p.fly.got && m.tie(e.who.key) > was); assert.match(B.words(p), /way home/); l.year = f.y2 + 1e-5; B.second(); assert.equal(p.fly, undefined); assert.match(said.at(-1), /Pip is back/); assert.equal(m.count('ring'), 0);
  const g = B.send(p, B.errands().find((q) => q.k === 'gift'), 'ring'); H.S.parcels.lives = () => false; l.year = g.y2 + 1e-5; B.second(); assert.equal(m.count('ring'), 1, 'nobody there: it brings it home'); const q = cleanPet(JSON.parse(JSON.stringify({ s: 'gull', n: 'A', fly: g }))); assert.equal(q.fly.to, b.id); assert.equal(cleanPet({ s: 'gull', n: 'A', fly: { k: 'gift', to: 'x' } }).fly, undefined); assert.equal(cleanFly({ ...g, item: 'nonsense' }), null);
});
test('a bird with a letter is on the map, from the hand to the town and back to wherever one is', () => {
  const { l, m, b, H, B } = setting(), p = { s: 'gull', n: 'Pip' }, S = { book: {}, homes: { list: [] } }, at = () => gather(m, l, l.w, S).find((q) => q.bird !== undefined), far = (q, o) => Math.hypot(q.x - o.x, q.z - o.z); m.pets.push(p); m.x = H.h.x; m.z = H.h.z; m.add('ring', 1); assert.equal(at(), undefined); m.bond(`t${b.id}.3`, 20, { who: { name: 'Bera', town: b.id, job: 'baker' } }); const f = B.send(p, B.errands().find((q) => q.k === 'gift'), 'ring'), D = far(m, b), q0 = at(); assert.ok(far(q0, m) < 3); assert.equal(q0.n, 'Pip'); assert.match(q0.s, new RegExp(`^To ${b.name}, there in .*ring`));
  l.year = (f.y0 + f.y1) / 2; const q1 = at(); assert.ok(Math.abs(far(q1, m) - D / 2) < 3 && same(q0, q1)); l.year = f.y1; assert.ok(far(at(), b) < 2); B.second(); m.x += 100; l.year = f.y2 - 1e-6; const q2 = at(); assert.ok(far(q2, m) < 3, 'to where one is now'); assert.match(q2.s, /Home to you.*answer/); assert.ok(same(q0, q2)); l.year = f.y2; B.second(); assert.equal(at(), undefined); assert.equal(cleanFly(JSON.parse(JSON.stringify(f))).x, f.x); assert.ok(!same({ k: 'caravan', van: 1, x: 0, z: 0 }, { k: 'caravan', van: 2, x: 0, z: 0 }) && same({ k: 'town', n: 'A', x: 0, z: 0 }, { k: 'town', n: 'A', x: 0, z: 0 }) && !same({ k: 'town', n: 'A', x: 0, z: 0 }, { k: 'town', n: 'B', x: 0, z: 0 }));
});
test('the gift of a diplomat does its work without the diplomat, and the coins come home under a wing', () => {
  const { l, m, a, b, B, shops } = setting(), p = { s: 'eagle', n: 'Ada' }; m.pets.push(p); m.calling = { id: 'diplomat', t: a.id, y: l.year }; const q = shops.claim(a, shops.plots(a)[0], 'diplomat', m); q.l = 1; const o = { id: 'g1', k: 'mission', m: 'gift', a: a.k, b: b.k, far: b.id, worth: 20, pay: 60, item: 'necklace', n: 1, due: l.year + 1, who: { key: 'x', name: 'Ulf' } }, w = { ...o, id: 'g2', m: 'pact' }; q.orders.push(o, w); const E = B.errands(); assert.ok(E.find((e) => e.o === w).no && !E.find((e) => e.o === o).no); assert.equal(B.send(p, E.find((e) => e.o === w), 'ring'), null); const cheap = Object.keys(ITEMS).find((i) => light(i) && ITEMS[i].v < 20); assert.equal(B.send(p, E.find((e) => e.o === o), cheap), null);
  const tie = l.tie(a.k, b.k).v, gold = m.gold, f = B.send(p, E.find((e) => e.o === o), 'necklace'); assert.ok(f && o.sent.by === 'bird'); l.year = f.y1 + 1e-5; shops.run(q, 5); assert.ok(q.orders.includes(o), 'the couriers leave it alone'); B.second(); assert.ok(l.tie(a.k, b.k).v > tie + 10); assert.ok(!q.orders.includes(o)); assert.equal(m.gold, gold); l.year = f.y2 + 1e-5; B.second(); assert.equal(m.gold, gold + 60);
});
test('a shop can stay closed: nobody buys and nobody orders, and it is remembered', () => {
  const { l, m, a, shops } = setting(); m.calling = { id: 'trader', t: a.id, y: l.year }; const q = shops.claim(a, shops.plots(a)[0], 'trader', m); q.l = 1; q.fame = 60; shops.building(q).p = 1; shops.who = () => ({ key: 't1.3', name: 'Ulf' }); let s = 7; shops.rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; const fill = () => { q.goods = [['honey', 40, 0], ['rope', 40, 0]]; q.purse = 500; q.at = l.year; q.asks = []; }, day = () => { for (let i = 0; i < 24; i++) { l.year += HOUR; shops.run(q, 9); } return 80 - q.goods.reduce((n, e) => n + e[1], 0); };
  fill(); q.shut = 1; assert.equal(day(), 0); assert.equal(q.asks.length, 0); delete q.shut; fill(); assert.ok(day() > 0); q.shut = 1; assert.equal(cleanShops(JSON.parse(JSON.stringify([q])))[0].shut, 1);
});
test('the miner has no anvil before the counter, and a diplomat has a workbench', () => { assert.ok(!CALLINGS.miner.at.includes('ANVIL') && CALLINGS.miner.at.length); assert.ok(CALLINGS.diplomat.at.includes('WORKBENCH')); });
test('gathering is a skill of its own: more and more often there is one more', () => { assert.equal(SKILLS.gathering, 'Gathering'); const mean = (lv) => { let n = 0; for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) n += moreOf(lv, (i + 0.5) / 40, (j + 0.5) / 40); return n / 1600; }; const M = [0, 10, 25, 50].map(mean); assert.ok(M[0] < 0.08 && M.every((v, i) => !i || v > M[i - 1] * 1.3) && M[3] > 1 && M[3] < 1.4, M.join(' ')); });
// Every edge of a closed body belongs to two faces.
const open = (q, part = (y) => y > -1) => { const E = new Map(), k = (i) => [0, 1, 2].map((e) => Math.round(q.p[i * 3 + e] * 500)).join(); for (let i = 0; i < q.p.length / 3; i += 3) { if (![0, 1, 2].every((j) => part(q.p[(i + j) * 3 + 1]))) continue; for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const s = [k(i + a), k(i + b)].sort().join('|'); E.set(s, (E.get(s) || 0) + 1); } } return [...E.values()].filter((n) => n % 2).length; };
test('trunks have ends: one cannot look into them', () => { const tube = (cap) => new Geo().tube([0, 0, 0], [1, 0, 0], 0.2, 0.15, 6, [90, 70, 50], 0, cap); assert.equal(open(tube(2)), 0); assert.ok(open(tube(false)) > 0); assert.equal(open(THINGS.LOGSEAT()), 0); const F = makeFlora({ ...defaultParams(), seed: 'q2' }), L = plantMesh(F[P.LOG], 0, 2, 0); let ends = 0; for (let i = 0; i < L.p.length; i += 9) { const x = [L.p[i], L.p[i + 3], L.p[i + 6]]; if (x.every((v) => Math.abs(v + 1.9) < 0.12)) ends++; } assert.equal(ends, 6, 'the whole of the lower end'); });
test('after a dive that hit one glides, until the key is pressed once more', () => { const app = { ui: { hud: { sync() {} } }, settings: {} }, r = { hero: { mode: 'fly' }, powers: {} }, p = Object.create(Pad.prototype); Object.assign(p, { app, r, keys: new Set(), btn: new Set(), boost: true, looks: new Map(), stick: null }); p.keys.add('run'); assert.ok(p.read().run); p.calm(); assert.ok(!p.read().run && !p.boost); p.key('Shift', false); p.key('shift', false); p.key('ShiftLeft', false); assert.ok(!p.keys.has('run') && !p.rest); p.keys.add('run'); assert.ok(p.read().run); });
test('the runs of the Hyrans: once in summer and once in autumn, on the first day', () => { for (const n of [1, 3]) { keepTime(n); const D = Array.from({ length: 4 * n }, (_, d) => d).filter(runDay); assert.deepEqual(D, [n, 2 * n]); } keepTime(1); });
test('a light is held up in the left hand, upright, and the right arm stays down', () => {
  const at = (hold) => { const M = new Float32Array(16 * 12); poseHuman({ sp: 0, run: 0, ph: 0, t: 1, a: 0, act: '', seed: 1, hold }, M, 0); const tip = (b, y) => { const r = humanRig.bones[b], o = b * 12, v = [r.x, r.y + y, r.z, 1]; return [0, 1, 2].map((e) => M[o + e * 4] * v[0] + M[o + e * 4 + 1] * v[1] + M[o + e * 4 + 2] * v[2] + M[o + e * 4 + 3]); }; return tip; }; const t = at(1 << (G.LIGHT - 16)), foot = t(HB.OFF, 0), top = t(HB.OFF, 0.4), right = t(HB.TOOL, 0); assert.ok(foot[1] > 1.15 && top[1] - foot[1] > 0.37, `${foot[1]} ${top[1]}`); assert.ok(right[1] < 0.95, `${right[1]}`);
});
