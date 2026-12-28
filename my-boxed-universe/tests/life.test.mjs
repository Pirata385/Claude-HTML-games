import test from 'node:test';
import assert from 'node:assert/strict';
import { generateMacro, defaultParams } from '../src/world/worldgen.js';
import { World } from '../src/world/world.js';
import { Edits } from '../src/world/edits.js';
import { Rng } from '../src/core/rng.js';
import { CULTURES, personName, townName, realmName } from '../src/life/names.js';
import { ERAS, AGES } from '../src/life/eras.js';
import { Land } from '../src/life/land.js';
import { findPath } from '../src/life/path.js';
import { planTown } from '../src/life/layout.js';
import { Life } from '../src/life/life.js';
import { SPECIES } from '../src/creatures/species.js';

const macros = {}, macro = (seed, size = 'small') => macros[seed + size] || (macros[seed + size] = generateMacro({ ...defaultParams(), seed, size })), world = (seed = 'lamp', size = 'small') => new World(macro(seed, size), new Edits());
const born = (seed = 'lamp', size = 'medium', opt = {}) => { const l = new Life(world(seed, size)); l.seed({ peoples: 'few', beasts: 'all', ...opt }); return l; };
const run = (l, years) => { for (let i = 0; i < years * 12; i++) l.advance(1 / 12); return l; };
const dry = (w, x, z) => { const s = w.sample(x, z, 1); return s.water <= s.h; };

test('names are pronounceable, varied and repeat for the same seed', () => {
  const make = (s) => { const r = new Rng(s); return CULTURES.flatMap((c, i) => [personName(i, r), townName(i, r), realmName(i, 'Ash', 2, 1, r)]); }; assert.deepEqual(make(5), make(5)); assert.notDeepEqual(make(5), make(6));
  const r = new Rng(9), all = new Set(); for (let i = 0; i < 300; i++) { const n = townName(i % CULTURES.length, r); assert.match(n, /^[A-Z][a-z' -]{2,15}$/i, n); all.add(n); } assert.ok(all.size > 230, `${all.size} different`);
});
test('the land grid knows water, fertility and slopes, and follows the brush', () => {
  const w = world(), g = new Land(w); assert.equal(g.fert.length, g.R * g.R); let wet = 0, good = 0; for (let i = 0; i < g.fert.length; i++) { assert.ok(g.fert[i] >= 0 && g.fert[i] <= 1); if (g.wet[i]) { wet++; assert.equal(g.fert[i], 0); } else if (g.fert[i] > 0.4) good++; } assert.ok(wet > 50 && good > 50, `${wet} ${good}`);
  let i = 0; while (g.wet[i] !== 2 || i % g.R < 8 || i % g.R > g.R - 8) i++; const [x, z] = g.at(i); w.edits.begin(); for (let k = 0; k < 60; k++) w.edits.stamp(w, 'raise', x, z, 40, 1, {}); w.edits.commit(); g.refresh(x - 50, z - 50, x + 50, z + 50); assert.equal(g.wet[i], 0, 'raised out of the sea');
});
test('paths go round the sea without boats and take short cuts with them', () => {
  const w = world('lamp', 'medium'), g = new Land(w), cells = []; for (let i = 0; i < g.wet.length; i += 7) if (!g.wet[i] && g.slope[i] < 0.5) cells.push(i); let ok = 0, blocked = 0;
  for (let k = 0; k < 40; k++) { const a = g.at(cells[(k * 131) % cells.length]), b = g.at(cells[(k * 397 + 50) % cells.length]), p = findPath(g, a[0], a[1], b[0], b[1], false), q = findPath(g, a[0], a[1], b[0], b[1], true); assert.ok(q, 'boats reach everything'); if (!p) { blocked++; continue; } ok++; assert.deepEqual([p[0], p[1]], a); assert.deepEqual(p.slice(-2), b); for (let i = 0; i < p.length - 2; i += 2) for (let t = 0; t <= 1; t += 0.1) assert.notEqual(g.wet[g.cellOf(p[i] + (p[i + 2] - p[i]) * t, p[i + 1] + (p[i + 3] - p[i + 1]) * t)], 2, 'walks into the sea'); }
  assert.ok(ok > 10, `${ok} found, ${blocked} blocked`);
});
test('a town plan keeps houses dry, level and apart', () => {
  const l = born('lamp', 'medium'); let n = 0; for (const t of l.towns) { const p = planTown(l.w, t.x, t.z, 77 + t.id); assert.ok(p.slots.length >= 8, `${p.slots.length} house places`); const all = [...p.big, ...p.slots]; for (const [x, z] of all) { assert.ok(dry(l.w, t.x + x, t.z + z)); n++; } for (let i = 0; i < p.slots.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(p.slots[i][0] - p.slots[j][0], p.slots[i][1] - p.slots[j][1]) > 6.5); } assert.ok(n > 20);
});
test('a new world has peoples on dry land and beasts of several eras in their habitats', () => {
  const l = born('lamp', 'medium'); assert.ok(l.towns.length >= 2); assert.equal(l.realms.length, l.towns.length); for (const t of l.towns) { assert.ok(dry(l.w, t.x, t.z)); assert.ok(t.pop > 5); } for (let i = 0; i < l.towns.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(l.towns[i].x - l.towns[j].x, l.towns[i].z - l.towns[j].z) >= l.minDist);
  assert.ok(l.herds.length > 15); const eras = new Set(l.herds.map((h) => SPECIES[h.s].era)); assert.ok(eras.size >= 3, [...eras].join()); for (const h of l.herds) { const s = SPECIES[h.s], q = l.w.sample(h.x, h.z, 1), wet = q.water > q.h; if (s.realm === 'sea') assert.ok(wet, s.id); if (s.realm === 'land') assert.ok(!wet, s.id); }
  const none = born('lamp', 'small', { peoples: 'none', beasts: 'none' }); assert.equal(none.towns.length + none.herds.length + none.realms.length, 0); run(none, 5); const only = born('lamp', 'medium', { beasts: 'dinosaurs' }); assert.ok(only.herds.every((h) => ['Triassic', 'Jurassic', 'Cretaceous'].includes(SPECIES[h.s].era)));
});
test('three centuries bring growth, new towns, new eras, wars and a readable history', () => {
  let wars = 0, founded = 0; for (const seed of ['lamp', 'crate', 'atlas']) {
    const l = born(seed, 'medium', { peoples: 'many' }), start = l.population; run(l, 300); assert.ok(l.population > start * 2, `${seed}: ${start} -> ${l.population}`); assert.ok(l.towns.length <= l.cap); assert.ok(Math.max(...l.realms.map((r) => r.era)) >= 2, 'someone reached iron');
    for (const t of l.towns) { assert.ok(Number.isFinite(t.pop) && t.pop > 0 && t.pop < 2000, `${t.name} ${t.pop}`); assert.ok(l.realm(t.k), 'every town belongs to a realm'); } for (const r of l.realms) { assert.ok(l.towns.some((t) => t.k === r.id), `${r.name} has a town`); assert.ok(l.town(r.capital) && l.town(r.capital).k === r.id); assert.ok(ERAS[r.era]); }
    for (const h of l.herds) assert.ok(h.n >= Math.min(1, SPECIES[h.s].group * 0.6) /* those that live alone */ && Math.abs(h.x) <= l.w.half && Math.abs(h.z) <= l.w.half); assert.ok(l.log.length > 20 && l.log.length <= 500); for (const e of l.log) { assert.ok(e.t.length > 8 && !/undefined|NaN|null/.test(e.t), e.t); assert.ok(e.y >= 0 && e.y <= l.year); } wars += l.log.filter((e) => e.k === 'war').length; founded += l.log.filter((e) => e.k === 'town').length;
  } assert.ok(wars > 2, `${wars} wars`); assert.ok(founded > 10, `${founded} towns founded`);
});
test('saving and loading continues the very same history', () => {
  const a = run(born('crate', 'medium', { peoples: 'many' }), 90); for (const t of a.towns.slice(0, 3)) a.ensure(t); const text = JSON.stringify(a.serialize()), b = Life.parse(world('crate', 'medium'), JSON.parse(text)); assert.equal(JSON.stringify(b.serialize()), text); run(a, 60); run(b, 60); assert.equal(JSON.stringify(b.serialize()), JSON.stringify(a.serialize())); assert.ok(text.length < 400000, `${text.length} characters`);
});
test('a damaged or foreign life record is refused, not half loaded', () => { for (const bad of [null, 5, {}, { v: 1 }, { v: 1, towns: 'x' }, { v: 99 }]) assert.equal(Life.parse(world(), bad), null); });
test('buildings go up in hours, follow the population and change with the era', () => {
  const l = born('lamp', 'medium'), t = l.towns[0]; l.ensure(t); const homes = () => t.b.filter((b) => b.t === 'home' && b.p >= 1).length, a = homes(); assert.ok(a >= 1 && t.b.some((b) => b.t === 'fire')); t.pop = 120; for (let i = 0; i < 60; i++) l.advance(1 / 96); assert.ok(homes() > a + 3, `${a} -> ${homes()}`);
  l.realm(t.k).era = 2; for (let i = 0; i < 200; i++) l.advance(1 / 96); assert.ok(t.b.some((b) => b.l >= 2), 'rebuilt in the new style'); for (const b of t.b) assert.ok(dry(l.w, b.x, b.z) || b.t === 'dock', b.t);
});
test('a strike breaks houses and people inside its circle only', () => {
  const l = run(born('lamp', 'medium', { peoples: 'many' }), 120), t = l.towns.slice().sort((a, b) => b.pop - a.pop)[0], others = l.towns.filter((q) => q !== t).map((q) => q.pop); l.ensure(t); const pop = t.pop, n = t.b.filter((b) => b.p > 0).length, r = l.strike(t.x, t.z, 25, { power: 1, cause: 'meteor' });
  assert.ok(r.dead > 0 && t.pop < pop, `${pop} -> ${t.pop}`); assert.ok(r.houses > 0 && t.b.filter((b) => b.p > 0).length < n); assert.deepEqual(l.towns.filter((q) => q !== t).map((q) => q.pop), others); assert.ok(l.log.at(-1).t.includes(t.name)); for (let i = 0; i < 6; i++) l.strike(t.x, t.z, 90, { power: 1, cause: 'meteor' }); assert.ok(!l.towns.includes(t), 'nothing left'); assert.ok(l.realms.every((q) => l.towns.some((w) => w.k === q.id)));
});
test('the god can plant a people, set realms against each other, reconcile and inspire them', () => {
  const l = born('lamp', 'medium', { peoples: 'none' }); const s = l.herds.find((h) => SPECIES[h.s].realm === 'land'), k = l.tribe(s.x, s.z); assert.ok(k, 'a tribe appears'); for (let i = 0; i < 400 && !l.towns.length; i++) l.advance(1 / 96); assert.equal(l.towns.length, 1, 'and settles'); assert.equal(l.tribe(1e9, 0), null);
  const m = born('crate', 'medium', { peoples: 'many' }), [a, b] = m.realms; m.war(a.id, b.id); assert.ok(m.atWar(a.id, b.id)); assert.ok(m.units.some((u) => u.kind === 'army'), 'armies set out'); m.peace(a.id, b.id); assert.ok(!m.atWar(a.id, b.id)); const e = a.era; m.inspire(a.id); assert.equal(a.era, e + 1);
});
test('world ages change by themselves and can be held', () => { const l = born('lamp', 'small'); const seen = new Set(); for (let i = 0; i < 400; i++) { run(l, 1); seen.add(l.age.id); } assert.ok(seen.size >= 4, [...seen].join()); l.setAge('ice', true); run(l, 200); assert.equal(l.age.id, 'ice'); assert.ok(AGES.ice.temp < 0); });
test('most kinds of beast live through two centuries', () => { for (const seed of ['lamp', 'x3']) { const l = born(seed, 'medium'), a = new Set(l.herds.map((h) => h.s)).size; run(l, 200); const b = new Set(l.herds.map((h) => h.s)).size; assert.ok(b >= a * 0.7, `${seed}: ${a} kinds -> ${b}`); assert.ok(l.herds.length > 12 && l.herds.length <= l.herdCap); } });
test('no town is built over a cave mouth, no plant hangs over one, and nobody walks on air', async () => {
  const { buildTile, leafLevel } = await import('../src/terrain/tile.js'), { PROP_COUNT } = await import('../src/plants/types.js'), w = world('bud', 'medium'); let holes = 0; for (let i = 0; i < 6000; i++) { const x = ((i * 0.618034) % 1 - 0.5) * 1000, z = ((i * 0.381966 * 7) % 1 - 0.5) * 1000, s = { ...w.sample(x, z, 1) }; if (w.open(x, z)) { holes++; assert.ok(w.density(x, s.h0 - 0.8, z) < 0); assert.ok(w.footing(x, z) < s.h0 - 0.5, 'the footing lies deeper'); } else assert.equal(w.footing(x, z), w.sample(x, z, 1).h); } assert.ok(holes > 20, `${holes} open spots`);
  const l = new Life(w); l.seed({ peoples: 'many', beasts: 'none' }); run(l, 200); for (const t of l.towns) { l.ensure(t); for (const b of t.b) if (b.t !== 'dock') for (const [a, c] of [[0, 0], [2, 2], [-2, 2], [2, -2], [-2, -2]]) assert.ok(!w.open(b.x + a, b.z + c), `${b.t} of ${t.name} over a cave`); }
  const L = leafLevel(1024); let n = 0; for (let j = 0; j < 32; j += 2) for (let i = 0; i < 32; i++) { const t = buildTile(w, L, i, j, { grass: 2 }); for (let q = 0; q < t.start[PROP_COUNT]; q++) { n++; assert.ok(!w.open(t.props[q * 8], t.props[q * 8 + 2]), 'a plant in the air'); } } assert.ok(n > 2000);
});
test('one realm over everything does not last for ever', () => { for (const seed of ['lamp', 'x3']) { const l = born(seed, 'small', { beasts: 'none' }); let run = 0, most = 0; for (let y = 0; y < 330; y++) { for (let i = 0; i < 12; i++) l.advance(1 / 12); if (l.realms.length < 2) most = Math.max(most, ++run); else run = 0; } assert.ok(most < 150, `${seed}: ${most} years of one realm`); } });
