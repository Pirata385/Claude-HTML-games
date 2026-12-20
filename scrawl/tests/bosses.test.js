'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load, flatGen } = require('./harness');
const G = load(['core', 'materials', 'world', 'sim', 'particles', 'destruction', 'render', 'rig', 'spritegen', 'creature', 'powers', 'enemies', 'pickups', 'items', 'places', 'bosses', 'save', 'input', 'game']);

const FLOOR = 200;
const fakeR = () => ({ vw: 400, vh: 240, scale: 2, shake: 0, flash: 0, decay() {}, light: { addPoint() {}, addRadial() {} } });
const NOIN = { mx: 0, my: 0, jump: false, jumpPressed: false, down: false, cast: false, castPressed: false, melee: false, meleePressed: false };
const tick = (game, n) => { for (let i = 0; i < n; i++) game.update(1 / 60, NOIN); };
const lairOf = (i, x) => ({ type: 'lair', boss: i, x: x === undefined ? 160 : x, y: FLOOR - 60, r: 170, floorY: FLOOR });
function arena(o) {
  return new G.Game(fakeR(), Object.assign({ seed: 5, gen: flatGen(G, FLOOR), design: G.PRESETS[0].make(), spawn: { x: 0, y: FLOOR }, noDirector: true }, o || {}));
}
function fight(i, o) {
  const game = arena(o);
  const lair = lairOf(i);
  game.onObjects([lair]);
  game.player.mods.armor = 0.6; // a sturdy witness
  tick(game, 2);
  return { game, lair, F: game.bossFight };
}

test('seven guardians, each a real body that holds together', () => {
  assert.strictEqual(G.GUARDIANS.length, 7);
  const names = G.GUARDIANS.map((g) => g.name);
  for (const n of ['The Mother Worm', 'The Ossuary King', 'The Eye Hive', 'The Magma Behemoth', 'The Drowned Bride', 'The Geometer', 'The Ash Dragon']) assert.ok(names.includes(n), n);
  for (let i = 0; i < 7; i++) {
    const game = arena();
    const c = G.Bosses.spawn(game, i, lairOf(i));
    assert.ok(G.Design.valid(c.design), i + ' design');
    assert.strictEqual(c.boss, i);
    assert.ok(c.maxHp >= 300, i + ' hp ' + c.maxHp);
    tick(game, 120);
    assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y), i + ' position');
    assert.ok(c.y < FLOOR + 120, i + ' stays in its lair: ' + c.y);
  }
});

test('walking into a lair wakes its guardian; walking away puts it back to sleep', () => {
  const { game, F } = fight(1);
  assert.ok(F && F.i === 1 && F.bodies.length === 1, 'fight started');
  assert.ok(game.calm, 'no wandering foes during a guardian fight');
  const boss = F.bodies[0];
  game.player.x += 1400;
  tick(game, 5);
  assert.ok(!game.bossFight, 'fight over');
  assert.ok(!game.creatures.includes(boss), 'guardian gone back to sleep');
  assert.ok(!game.calm);
});

test('guardians change phase as they weaken', () => {
  const { game, F } = fight(3);
  const phases = [];
  game.on((t, d) => { if (t === 'bossPhase') phases.push(d.phase); });
  const b = F.bodies[0];
  b.hp = b.maxHp * 0.6; tick(game, 2);
  b.hp = b.maxHp * 0.3; tick(game, 2);
  assert.deepStrictEqual(phases, [1, 2]);
  assert.strictEqual(game.bossFight.phase, 2);
});

test('a slain guardian leaves its key; the key is kept and the lair stays quiet', () => {
  const { game, lair, F } = fight(0);
  const b = F.bodies[0];
  b.hurt(1e7, { type: 'physical', source: game.player });
  tick(game, 3);
  assert.ok(!game.bossFight, 'fight won');
  assert.ok(game.defeated.has(0));
  const key = game.pickups.list.find((k) => k.kind === 'key');
  assert.ok(key && key.boss === 0, 'key dropped');
  assert.ok(game.pickups.list.some((k) => k.kind === 'tome'), 'a power to learn');
  const p = game.player;
  p.x += key.x - p.cx; p.y += key.y - p.cy;
  assert.ok(G.Places.use(game));
  assert.deepStrictEqual(Array.from(p.keys), [0]);
  tick(game, 10);
  assert.ok(!game.bossFight, 'no second fight');
  assert.ok(Math.abs(lair.x - p.cx) < 400);
});

test('the Geometer splits into smaller copies; only the last copy ends the fight', () => {
  const { game, F } = fight(5);
  const g = F.bodies[0];
  g.hurt(g.maxHp * 0.6, { type: 'physical', source: game.player, noKnock: true });
  const before = g.hp / g.maxHp;
  tick(game, 3);
  const copies = game.bossFight.bodies.filter((c) => !c.dead);
  assert.strictEqual(copies.length, 3, 'three copies');
  assert.ok(game.bossFight.frac <= before + 0.02, `dividing does not heal the guardian (${before.toFixed(2)} → ${game.bossFight.frac.toFixed(2)})`);
  assert.ok(copies.every((c) => c.gen === 1 && c.maxHp < g.maxHp));
  for (const c of copies.slice(0, 2)) c.hurt(1e7, { type: 'physical', source: game.player });
  tick(game, 3);
  assert.ok(game.bossFight, 'still fighting');
  for (const c of game.bossFight.bodies.filter((q) => !q.dead)) { c.invuln = 0; c.hurt(1e7, { type: 'physical', source: game.player }); }
  tick(game, 3);
  for (let k = 0; k < 4 && game.bossFight; k++) { for (const c of game.bossFight.bodies.filter((q) => !q.dead)) { c.invuln = 0; c.hurt(1e7, { type: 'physical', source: game.player }); } tick(game, 3); }
  assert.ok(!game.bossFight && game.defeated.has(5));
});

test('the Eye Hive is shielded by its eyes: each one lost lets more damage through', () => {
  const { game, F } = fight(2);
  const h = F.bodies[0];
  const hit = () => { h.invuln = 0; h.hp = h.maxHp; return h.hurt(50, { type: 'physical', noKnock: true }); };
  const before = hit();
  const eye = h.rig.parts.find((q) => q.type === 'eye' && !q.lost);
  assert.ok(eye, 'has eyes');
  eye.lost = true; h.refreshStats(false);
  tick(game, 2);
  assert.ok(hit() > before, 'less shielded');
});

test('The Calling points to the nearest living guardian', () => {
  const game = arena();
  const lairs = [{ boss: 0, x: 900, cy: FLOOR + 100 }, { boss: 1, x: -2000, cy: FLOOR + 300 }];
  game.gen.lairs = lairs;
  let c = G.Bosses.calling(game);
  assert.strictEqual(c.i, 0);
  assert.ok(Math.abs(c.ang - Math.atan2(FLOOR + 100 - game.player.cy, 900 - game.player.cx)) < 1e-6);
  game.defeated.add(0);
  c = G.Bosses.calling(game);
  assert.strictEqual(c.i, 1);
  game.defeated.add(1);
  assert.strictEqual(G.Bosses.calling(game), null);
});

test('every guardian fights back', () => {
  for (let i = 0; i < 7; i++) {
    const { game } = fight(i);
    const p = game.player;
    p.mods.armor = 0.2;
    const hp0 = p.hp;
    let hurt = false;
    for (let t = 0; t < 60 * 30 && !hurt; t++) { game.update(1 / 60, NOIN); if (p.hp < hp0 || p.dead || game.player !== p) hurt = true; }
    assert.ok(hurt, G.GUARDIANS[i].name + ' never touched the player');
  }
});

test('a saved journey remembers slain guardians and keys still on the ground', () => {
  const mem = new Map();
  G.Save.storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const { game, F } = fight(0);
  F.bodies[0].hurt(1e7, { type: 'physical', source: game.player });
  tick(game, 3);
  assert.ok(game.defeated.has(0));
  assert.ok(G.Save.write(game, 3));
  const g2 = G.Save.read(3, fakeR(), { gen: flatGen(G, FLOOR), noDirector: true });
  assert.ok(g2.defeated.has(0), 'still slain');
  const key = g2.pickups.list.find((k) => k.kind === 'key');
  assert.ok(key && key.boss === 0, 'the key waits where it fell');
  g2.onObjects([lairOf(0)]);
  tick(g2, 5);
  assert.ok(!g2.bossFight, 'the lair stays quiet');
});

test('a key lying at your feet can be taken, however tall you are', () => {
  for (const preset of G.PRESETS) {
    const game = arena({ design: preset.make() });
    tick(game, 30);
    const p = game.player;
    const k = game.pickups.add('key', p.cx + 8, p.feet - 2, { boss: 3, still: true });
    tick(game, 2);
    assert.ok(game.prompt && game.prompt.pickup === k, `${preset.name}: prompt offered (height ${Math.round(p.feet - p.cy)})`);
    assert.ok(G.Places.use(game));
    assert.deepStrictEqual(Array.from(p.keys), [3]);
  }
});

test('the key falls at the heart of the lair and is taken before the altar', () => {
  const { game, lair, F } = fight(0);
  const w = F.bodies[0];
  w.x += lair.x - 150 - w.cx; w.y += FLOOR + 40 - w.cy; // slain deep in the rock, far to one side
  w.hurt(1e7, { type: 'physical', source: game.player });
  tick(game, 3);
  const key = game.pickups.list.find((k) => k.kind === 'key');
  assert.ok(Math.abs(key.x - lair.x) < 20 && key.y < FLOOR, `key at the lair's heart (${Math.round(key.x)}, ${Math.round(key.y)})`);
  tick(game, 120); // let the spoils settle
  const altar = { type: 'altar', x: Math.round(key.x) + 10, y: FLOOR - 1, name: 'Altar of the Threshold' };
  game.onObjects([altar]);
  const p = game.player;
  p.x += key.x - p.cx; p.y += FLOOR - 1 - p.feet; p.vx = p.vy = 0;
  tick(game, 5);
  assert.ok(game.prompt && game.prompt.pickup === key, 'the key is offered first');
});

test('a guardian sleeps while you walk over the ground above its deep chamber', () => {
  const game = arena();
  // like the Mother Worm's: the chamber's heart 120 px under the ground the player walks on
  const deep = { type: 'lair', boss: 0, x: 160, y: FLOOR + 120, r: 170, floorY: FLOOR + 180 };
  game.objects.set('lair:deep', deep);
  game.player.x += 160 - game.player.cx;
  tick(game, 60);
  assert.ok(!game.bossFight, 'no fight from the surface');
  game.player.x += 0; game.player.y = deep.y - game.player.bb; // down in the chamber
  tick(game, 2);
  assert.ok(game.bossFight && game.bossFight.i === 0, 'it wakes in its chamber');
});
