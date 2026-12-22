import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
import { World } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
import { Life } from '../src/life/life.js';
import { Crowd } from '../src/life/crowd.js';
import { SPECIES } from '../src/creatures/species.js';
import { Rng } from '../src/core/rng.js';
const w = new World(generateMacro({ ...defaultParams(), seed: 'x3', size: 'medium' }), new Edits());
const setup = (years = 120) => { const l = new Life(w); l.seed({ peoples: 'many', beasts: 'all' }); for (let i = 0; i < years * 12; i++) l.advance(1 / 12); const r = new Rng(4), c = new Crowd({ ground: (x, z) => { const s = w.sample(x, z, 1); return { h: s.h, water: s.water }; }, trees: (x, z) => [[x + 40, z], [x, z + 38]], random: () => r.next() }); c.setLife(l); c.limit = 60; const t = l.towns.slice().sort((a, b) => b.pop - a.pop)[0]; l.ensure(t); return { l, c, t }; };
const live = (c, t, secs, hour, step = 0.1) => { for (let i = 0; i < secs / step; i++) c.update(step, t.x, t.z, hour, true); };
test('a town in view fills with its people, who go about their trades by day and sleep at night', () => {
  const { c, t } = setup(); live(c, t, 40, 10); const p = c.list.filter((a) => a.town === t); assert.ok(p.length > 12, `${p.length}`); const acts = new Set(p.map((a) => a.act)); assert.ok(acts.size >= 4, [...acts].join()); assert.ok(new Set(p.map((a) => a.job)).size >= 5); live(c, t, 90, 1); const awake = c.list.filter((a) => a.town === t && !a.hide && a.job !== 'guard'); assert.ok(awake.length < p.length * 0.35, `${awake.length} of ${p.length} awake at one in the morning`);
});
test('nobody walks into the sea, through a house or off the world', () => {
  const { c, t } = setup(); for (let i = 0; i < 900; i++) { c.update(0.1, t.x, t.z, 9 + i / 200, true); if (i % 10) continue; for (const a of c.list) { assert.ok([a.x, a.y, a.z, a.yaw, a.sp].every(Number.isFinite), a.key); assert.ok(Math.abs(a.x) <= w.half && Math.abs(a.z) <= w.half); if (a.type === 'p' && a.town && !a.pier && i > 100) { const g = w.sample(a.x, a.z, 1); assert.ok(g.water < g.h + 1.6, `${a.job} in ${g.water - g.h} m of water`); for (const b of t.b) if (a.town === t && ['home', 'keep', 'hall'].includes(b.t) && b.p >= 1 && !a.hide) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1.5, `${a.job} ${a.act} inside ${b.t}`); } if (a.type === 'b' && SPECIES[a.spec].realm === 'land' && !a.dead) { const g = w.sample(a.x, a.z, 1); assert.ok(g.water < g.h + 2.5, `${a.spec} swims`); } } }
});
test('the same slot is the same person for years, then somebody new', () => { const { l, c, t } = setup(); const a = c.who(t, 3); l.year += 0.5; const b = c.who(t, 3); assert.equal(b.name, a.name); l.year += 70; assert.notEqual(c.who(t, 3).roll, a.roll); });
test('danger scatters the crowd, wonder makes it kneel, and a blow kills within its circle', () => {
  const { c, t } = setup(); live(c, t, 20, 10); const p = c.list.filter((a) => a.type === 'p' && Math.hypot(a.x - t.x, a.z - t.z) < 30), d = () => p.reduce((s, a) => s + Math.hypot(a.x - t.x, a.z - t.z), 0) / p.length, before = d(); c.stir(t.x, t.z, 60, 'fear'); live(c, t, 4, 10); assert.ok(d() > before + 4, `${before} -> ${d()}`); live(c, t, 40, 10); c.stir(t.x, t.z, 60, 'awe'); live(c, t, 2, 10); assert.ok(c.list.some((a) => a.act === 'pray' || a.act === 'cheer')); const n = c.hit(t.x, t.z, 25, 1, 8); assert.ok(n > 0); assert.ok(c.list.filter((a) => a.dead).every((a) => Math.hypot(a.x - t.x, a.z - t.z) < 27)); live(c, t, 3, 10); assert.ok(c.list.filter((a) => a.dead).every((a) => a.act === 'dead')); live(c, t, 25, 10); assert.equal(c.list.filter((a) => a.dead).length, 0, 'the dead do not lie there for ever');
});
test('an army marches in ranks and fights at the gates', () => {
  const { l, c } = setup(); const [a, b] = l.realms; l.war(a.id, b.id); const u = l.units.find((q) => q.kind === 'army'); assert.ok(u); for (let i = 0; i < 100; i++) { l.advance(0.1 / 60 / 96, 0.1); c.update(0.1, u.x, u.z, 10, true); } const m = c.list.filter((q) => q.unit === u); assert.ok(m.length >= Math.min(u.n * 0.7, 10), `${m.length} of ${u.n}`); for (const q of m) assert.ok(Math.hypot(q.x - u.x, q.z - u.z) < 26); u.state = 'siege'; u.t = 0; const t = l.town(u.to); u.x = t.x; u.z = t.z; l.ensure(t); for (let i = 0; i < 150; i++) c.update(0.1, t.x, t.z, 10, true); assert.ok(c.list.some((q) => ['sword', 'stab', 'shoot'].includes(q.act)));
});
test('hunters chase and the herd loses one', () => { const { l, c } = setup(5); l.herds.length = 0; const land = l.towns[0], x = land.x + 60, z = land.z; const p = l.addHerd('deer', x, z, 8), h = l.addHerd('wolf', x + 12, z, 3); void h; c.near = 200; c.update(0.1, x, z, 12, true); for (const a of c.list) if (a.spec === 'wolf') a.meal = -1; let killed = false; c.onDeath = (a) => { if (a.spec === 'deer') killed = true; }; for (let i = 0; i < 900 && !killed; i++) { c.update(0.1, x, z, 12, true); for (const a of c.list) if (a.spec === 'wolf' && !a.prey && a.meal > 0) a.meal = -1; } assert.ok(killed); assert.ok(p.n < 8); });
