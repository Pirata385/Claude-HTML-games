// A whole suit of armour: how a blow and what a metal does are divided among helmet, breastplate, greaves and boots, what all
// four are worth together, who may wear them, and what becomes of an armour that was still one piece.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, RECIPES } from '../src/mortal/items.js';
import { METALS, NAMES, PARTS, YES, CAP, cutUp, sumOf } from '../src/mortal/metals.js';
import { SUIT, guardOf, suitOf, wornOf, bonusOf, piecesOf, metalOn, isArmour } from '../src/mortal/suits.js';
import { Mortal, cleanMortal, placeOf } from '../src/mortal/self.js';
import { refusal, numbersOf, changes } from '../src/mortal/wearing.js';
import { laden } from '../src/mortal/classes.js';
import { spoils, strengthen } from '../src/mortal/outfit.js';
import { larder } from '../src/inside/loot.js';
import { treasure } from '../src/mortal/lairs.js';
import { recipesOf } from '../src/mortal/callings.js';
import { sortOf } from '../src/craft/wares.js';
import { stepsOf, TOOLS, ACTS } from '../src/craft/steps.js';
import { shapeOf } from '../src/render/goods.js';
import { hasGlyph } from '../src/ui/glyphs.js';
import { RACES, raceOf } from '../src/life/races.js';
import { CULTURES } from '../src/life/names.js';
import { dressMortal, dressHero, LOOK } from '../src/hero/look.js';
import { buildKit } from '../src/creatures/regalia.js';
import { G, humanRig } from '../src/creatures/human.js';
const ALL = [...NAMES, 'fur', 'leather'], four = (t) => ({ head: `helm_${t}`, body: `armour_${t}`, legs: `greaves_${t}`, feet: `boots_${t}` }), man = (...ids) => { const m = new Mortal({ name: 'A' }); for (const id of ids) { m.add(id, 1); assert.ok(m.wear(id), id); } return m; }, whole = (t) => man(...Object.values(four(t))), near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`), cul = (r) => CULTURES.findIndex((c) => (c.race || 'human') === r);
test('sixteen metals, fur and leather have four pieces each, and somebody makes every one of them', () => {
  for (const t of ALL) for (const [p, id] of Object.entries(four(t))) { const I = ITEMS[id]; assert.ok(I, id); assert.equal(placeOf(I), p); assert.deepEqual([I.suit, I.part], [t, p]); assert.ok(hasGlyph(id), id); assert.equal(sortOf(id), 'armour'); const r = RECIPES.filter((q) => q.out === id); assert.equal(r.length, 1, id); const S = stepsOf(r[0]); assert.ok(S.length, id); for (const s of S) assert.ok(!ACTS[s.id].tool || TOOLS[r[0].at].includes(ACTS[s.id].tool), `${id}: no ${ACTS[s.id].tool} at the ${r[0].at}`); assert.ok([...recipesOf('smith'), ...recipesOf('tailor')].some((q) => q.out === id), `nobody makes ${id}`); assert.notEqual(shapeOf(id).way, 'picture', id); assert.ok(I.v > 0); }
  for (const t of NAMES) { const need = Object.values(four(t)).map((id) => RECIPES.find((q) => q.out === id).need); assert.equal(need.reduce((n, q) => n + q[t], 0), 7); assert.equal(need.reduce((n, q) => n + (q.hide || 0), 0), 2); }
});
test('the four pieces together stop just what the armour stopped, and do what it did', () => {
  for (const t of NAMES) { const m = whole(t); near(guardOf(m.gear), METALS[t].guard); for (const [coat, light] of [[METALS[t].coat, 'x'], ...(METALS[t].hours ? [[METALS[t].coat2, METALS[t].hours]] : [])]) { const sum = sumOf(SUIT.map((p) => ITEMS[m.gear[p]]), light); for (const [k, v] of Object.entries(coat)) near(sum[k], v, 1e-5); } }
  const c = cutUp(0.44); assert.deepEqual([c.body, c.legs, c.head, c.feet].map((v) => Math.round(v * 100)), [18, 11, 9, 6]); near(PARTS.head.perk + PARTS.body.perk + PARTS.legs.perk + PARTS.feet.perk, 1); near(guardOf(whole('leather').gear), 0.2); near(guardOf(whole('fur').gear), 0.1);
});
test('all four of one making give half as much again; three do not, and neither do four of two kinds', () => {
  const m = whole('iron'); assert.equal(suitOf(m.gear), 'iron'); near(m.perks.save, 0.45 * 1.5, 1e-5); m.wear('boots_iron'); assert.equal(suitOf(m.gear), ''); assert.equal(wornOf(m.gear, 'iron'), 3); near(m.perks.save, 0.45 * 0.8, 1e-5); m.add('boots_gold', 1); m.wear('boots_gold'); assert.equal(suitOf(m.gear), ''); near(m.perks.save, 0.36, 1e-5); near(m.perks.price, 0.02, 1e-5);
  for (const t of NAMES) { const g = four(t), light = METALS[t].hours || 'day', sum = sumOf(SUIT.map((p) => ITEMS[g[p]]), light), more = bonusOf(g, light, sum); assert.ok(Object.keys(more).length, t); for (const [k, v] of Object.entries(more)) { assert.ok(v > 0 && !YES.has(k), `${t} ${k}`); if (CAP[k] !== undefined) assert.ok((sum[k] || 0) + v <= CAP[k] + 0.06, `${t} ${k}`); } }
});
test('where there is nothing left to gain it is a harder shell, and what weighs one down does not weigh more', () => {
  for (const t of ['tungsten', 'nephrite']) { const m = whole(t); near(m.perks.guard, 0.05); near(numbersOf(m).guard, Math.round(100 * (METALS[t].guard + 0.05))); } assert.ok(whole('tungsten').perks.fire >= 1 && whole('nephrite').perks.pure >= 1); near(whole('lead').perks.fast, -0.08, 1e-5); assert.ok(whole('lead').perks.ward > 0.5);
  const m = whole('vesperite'); m.light = 'day'; assert.ok(!m.perks.see && !m.perks.dmg); m.light = 'night'; assert.equal(m.perks.see, 1); near(m.perks.dmg, 0.225, 1e-5); m.wear('armour_vesperite'); assert.ok(!m.perks.see, 'eyes for the dark are a matter of the breastplate'); near(m.perks.dmg, 0.09, 1e-5);
});
test('a robe and a uniform cover everything: nothing beside them adds to that', () => { const m = man('robe_mage', 'helm_iron', 'boots_iron'); near(guardOf(m.gear), 0.15); m.wear('helm_iron'); near(guardOf(m.gear), 0.12); m.add('uniform_legion', 1); m.wear('uniform_legion'); m.wear('helm_iron'); near(guardOf(m.gear), 0.3); });
test('everybody can wear a whole suit, horns and talons or not; a hat still goes over no horns', () => { for (const r of Object.keys(RACES)) { const m = new Mortal({ name: 'A', cul: cul(r), ...(r === 'azhuran' ? { blood: { horns: 5, els: ['fire'], wings: true, body: 'dragon', coat: 1 } } : {}) }); for (const t of ALL) for (const id of Object.values(four(t))) assert.equal(refusal(m, id), '', `${r} ${id}`); } const h = new Mortal({ name: 'A', cul: cul('harpin') }); assert.ok(refusal(h, 'boots')); assert.ok(raceOf(h.cul).glides); });
test('any of it is armour to those who have to be free, and a battlemage minds each piece of metal', () => {
  const m = new Mortal({ name: 'A', cul: cul('hyran') }); m.cls = { id: 'bred', xp: {}, hand: [], souls: 0 }; assert.ok(!laden(m)); for (const id of ['helm_fur', 'greaves_iron', 'boots_leather']) { m.add(id, 1); m.wear(id); assert.ok(laden(m), id); m.wear(id); } m.add('hat', 1); m.wear('hat'); assert.ok(!laden(m), 'a hat is none');
  const g = new Mortal({ name: 'B' }); g.cls = { id: 'mage', xp: {}, hand: [], souls: 0 }; const was = g.perks.art; g.add('helm_gold', 1); g.wear('helm_gold'); near(was - g.perks.art, 0.25 * 0.2, 1e-5); near(metalOn(four('gold')), 1); near(metalOn(four('fur')), 0); assert.ok(isArmour(ITEMS.helm_fur) && !isArmour(ITEMS.hat));
});
test('one is told what becomes of the suit before anything is taken off', () => { const m = whole('steel'); assert.ok(changes(m, 'helm_steel').some((q) => !q.up && /no longer complete/.test(q.t))); m.wear('helm_steel'); assert.ok(changes(m, 'helm_steel').some((q) => q.up && /is complete/.test(q.t))); });
test('whoever wore an armour of one piece is given the rest of it, once', () => {
  const old = (gear, bag = []) => { const q = JSON.parse(JSON.stringify(new Mortal({ name: 'A' }).serialize())); delete q.parted; q.gear = { ...q.gear, ...gear }; q.bag = bag; return q; }, c = cleanMortal(old({ body: 'armour_iron' })); assert.deepEqual([c.gear.head, c.gear.legs, c.gear.feet, c.bag.length], ['helm_iron', 'greaves_iron', 'boots_iron', 0]); near(guardOf(c.gear), 0.44);
  const d = cleanMortal(old({ body: 'armour_steel', feet: 'sandals', head: 'hat' })); assert.equal(d.gear.feet, 'sandals'); assert.deepEqual(d.bag.map((e) => e[0]).sort(), ['boots_steel', 'helm_steel']); const again = new Mortal(cleanMortal(JSON.parse(JSON.stringify(new Mortal(d).serialize())))); assert.equal(again.everything.length, d.bag.length + 4, 'not a second time'); again.wear('greaves_steel'); again.take('greaves_steel', 1); const later = cleanMortal(JSON.parse(JSON.stringify(again.serialize()))); assert.ok(!later.gear.legs && !later.bag.some((e) => e[0] === 'greaves_steel'), 'what was given away stays away');
  const e = cleanMortal(old({ body: 'robe_mage' })); assert.ok(!e.gear.head && !e.bag.length); const f = cleanMortal(old({}, [['armour_gold', 2]])); assert.deepEqual(f.bag, [['armour_gold', 2]], 'only what was worn');
});
test('a foe in armour is as hard as before, and leaves a piece or two of it', () => {
  const b = { hp: 58, dmg: 16, fast: 2.9, hard: 0.25, job: 'soldier' }, s = strengthen(b, { body: 'armour_chromium' }, 'day'); near(s.hard, 1 - 0.75 * (1 - 0.57 * 0.75)); near(s.perks.mirror, 0.3); let seed = 5; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, n = {}; let none = 0; for (let i = 0; i < 4000; i++) { const l = spoils({ body: 'armour_gold', hand: 'sword_gold' }, true, r); if (!l.length) none++; assert.ok(l.length < 3 && new Set(l).size === l.length); for (const id of l) n[id] = (n[id] || 0) + 1; } assert.ok(none > 1400 && none < 1800, `${none}`); assert.deepEqual(Object.keys(n).sort(), ['armour_gold', 'boots_gold', 'greaves_gold', 'helm_gold', 'sword_gold']); assert.deepEqual(spoils({}, true), []);
  let suits = 0; for (let i = 0; i < 60; i++) { const T = treasure(i, 'crypt', true).items.map((e) => e[0]); if (T.includes('armour_iron')) { suits++; for (const id of Object.values(four('iron'))) assert.ok(T.includes(id)); } } assert.ok(suits > 5);
});
test('the pieces of a suit find each other', () => { assert.deepEqual(piecesOf(ITEMS.boots_cobalt), four('cobalt')); assert.deepEqual(piecesOf(ITEMS.hat), {}); });
test('one sees each piece in its own metal, and bodies with horns or talons have their own shapes of it', () => {
  const rec = (g) => Object.fromEntries(Object.entries(g).map(([s, id]) => [s, ITEMS[id] || null])), bare = dressHero({ ...LOOK, cape: false, head: 2 }), d = dressMortal(bare, rec({ ...four('gold'), head: 'helm_cobalt' })); const num = (t) => NAMES.indexOf(t) + 1; assert.equal(d.plates, num('gold') + 32 * num('cobalt') + 1024 * num('gold')); assert.match(d.kit, /helm1\|greaves0\|fauld0\|boots0/); assert.ok(d.hat && !(d.mask & (1 << G.HOOD)) && d.mask & (1 << G.ARMOUR) && !(d.mask & (1 << G.HELM)));
  const alone = dressMortal(bare, rec({ body: 'armour_gold' })); assert.ok(!alone.kit && !alone.hat && alone.mask & (1 << G.HOOD), 'a breastplate brings no helmet with it'); assert.match(dressMortal(bare, rec(four('iron')), { horns: true }).kit, /browband0/); assert.match(dressMortal({ ...bare, folk: 'harpin' }, rec(four('iron'))).kit, /shanks0/); const coat = dressMortal(bare, rec({ top: 'coat', legs: 'greaves_iron' })); assert.ok(!/fauld/.test(coat.kit)); assert.ok(!dressMortal(bare, rec({ body: 'robe_mage', legs: 'greaves_iron' })).kit, 'nothing shows through a robe');
  for (const k of ['helm', 'browband', 'greaves', 'fauld', 'boots', 'shanks', 'furhelm', 'browfur', 'furgreaves', 'furboots', 'furshanks', 'hidehelm', 'browhide', 'hidegreaves', 'hideboots', 'hideshanks']) for (const i of [0, 1, 2]) for (const far of [0, 1]) { const s = buildKit(`${k}${i}`, far); assert.ok(s.count > 50 && s.count < 2100, `${k}${i} ${s.count}`); assert.ok(s.p.every(Number.isFinite)); for (let v = 0; v < s.count; v++) assert.ok(s.b[v * 4] < humanRig.bones.length && s.b[v * 4 + 1] < humanRig.bones.length); }
});
test('nobody finds meat or fish in the chests and on the shelves of the Hyrans, and others keep theirs', () => {
  const HY = cul('hyran'); for (const name of ['house', 'hall', 'store', 'castle', 'fort']) for (let e = 0; e < 7; e++) { const l = larder(name, e, HY).map((q) => q[0]); assert.ok(l.length > 7 && l.every((id) => ITEMS[id] && !ITEMS[id].flesh), name); assert.ok(l.includes('berries')); } const h = larder('house', 0, 0).map((q) => q[0]); assert.ok(h.includes('meat_cooked') && !h.includes('berries'));
});
