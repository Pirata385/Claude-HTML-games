'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load, flatGen } = require('./harness');
const G = load(['core', 'materials', 'world', 'sim', 'particles', 'destruction', 'render', 'rig', 'spritegen', 'creature', 'powers', 'enemies', 'pickups', 'input', 'game']);

const FLOOR = 200;
const fakeR = () => ({ vw: 400, vh: 240, scale: 2, shake: 0, flash: 0, decay() {}, light: { addPoint() {}, addRadial() {} } });
const NOIN = { mx: 0, my: 0, jump: false, jumpPressed: false, down: false, cast: false, castPressed: false, melee: false, meleePressed: false };
function arena(o) {
  const game = new G.Game(fakeR(), Object.assign({ seed: 3, gen: flatGen(G, FLOOR), design: G.PRESETS[0].make(), spawn: { x: 0, y: FLOOR }, noDirector: true }, o || {}));
  return game;
}
const tick = (game, n) => { for (let i = 0; i < n; i++) game.update(1 / 60, NOIN); };

test('every enemy kind builds a body that stands or hovers without NaNs', () => {
  for (const id of Object.keys(G.ENEMIES)) {
    const game = arena();
    const e = G.Enemies.spawn(game, id, 120, FLOOR - 30, { tier: 2, seed: 9 });
    assert.ok(G.Design.valid(e.design), id + ' design');
    tick(game, 150);
    assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y), id + ' position');
    assert.ok(e.y < FLOOR + 40, id + ' did not fall through the world: ' + e.y);
    assert.ok(e.family === G.ENEMIES[id].family);
  }
});

test('a wolf hunts and bites the player', () => {
  const game = arena();
  const p = game.player;
  G.Enemies.spawn(game, 'wolf', 140, FLOOR - 20, { tier: 1, seed: 1 });
  const hp = p.hp;
  tick(game, 600);
  assert.ok(p.hp < hp, 'player bitten');
});

test('a skeleton archer shoots the player from range', () => {
  const game = arena();
  const p = game.player;
  const s = G.Enemies.spawn(game, 'skeleton', 130, FLOOR - 30, { tier: 1, seed: 2 });
  const hp = p.hp;
  let shots = 0;
  game.on((t, d) => { if (t === 'cast' && d.who === s) shots++; });
  tick(game, 720);
  assert.ok(shots > 0, 'it shot');
  assert.ok(p.hp < hp, 'player hit by arrows');
});

test('fire hurts the undead more than beasts', () => {
  const game = arena();
  const z = G.Enemies.spawn(game, 'zombie', 100, FLOOR - 30, { tier: 1, seed: 4 });
  const w = G.Enemies.spawn(game, 'wolf', -100, FLOOR - 30, { tier: 1, seed: 4 });
  const dz = z.hurt(10, { type: 'fire', x: z.cx, y: z.cy });
  const dw = w.hurt(10, { type: 'fire', x: w.cx, y: w.cy });
  assert.ok(dz > dw, `zombie ${dz} vs wolf ${dw}`);
});

test('kills drop soul shards that the player collects; death leaves them behind', () => {
  const game = arena();
  const p = game.player;
  const e = G.Enemies.spawn(game, 'zombie', 30, FLOOR - 30, { tier: 1, seed: 5 });
  tick(game, 30);
  e.hurt(1e6, { type: 'physical', x: e.cx, y: e.cy });
  tick(game, 240);
  assert.ok(p.shards > 0, 'collected ' + p.shards);
  const carried = p.shards;
  p.x += 300; // die away from the altar, so the respawned body doesn't land on the cache
  p.hurt(1e6, { type: 'physical' });
  tick(game, 200);
  assert.strictEqual(game.player.shards, 0, 'respawned empty-handed');
  const cache = game.pickups.list.find((k) => k.kind === 'cache');
  assert.ok(cache && cache.value === carried, 'a cache holds the lost shards');
});

test('the director spawns enemies around the player and clears faraway ones', () => {
  const game = arena({ noDirector: false });
  game.played = 600; // past the calm first minute of a journey
  for (let i = 0; i < 60 * 40; i++) { game.player.invuln = 1; game.update(1 / 60, NOIN); }
  const foes = game.creatures.filter((c) => c.team === 'enemy');
  assert.ok(foes.length >= 2, 'spawned ' + foes.length);
  for (const f of foes) assert.ok(Math.abs(f.x - game.player.x) < 900);
  const far = G.Enemies.spawn(game, 'wolf', 3000, FLOOR - 30, { tier: 1 });
  for (let i = 0; i < 120; i++) game.update(1 / 60, NOIN);
  assert.ok(!game.creatures.includes(far), 'despawned');
});

test('a necromancer raises skeletons', () => {
  const game = arena();
  const n = G.Enemies.spawn(game, 'necromancer', 120, FLOOR - 30, { tier: 2, seed: 6 });
  game.player.mods.armor = 0.75;
  tick(game, 60 * 12);
  assert.ok(game.creatures.some((c) => c.master === n), 'minion raised');
});

test('champions are tougher and named', () => {
  const game = arena();
  const a = G.Enemies.spawn(game, 'wolf', 100, FLOOR - 30, { tier: 1, seed: 8 });
  const b = G.Enemies.spawn(game, 'wolf', -100, FLOOR - 30, { tier: 1, seed: 8, champion: true });
  assert.ok(b.maxHp > a.maxHp * 2);
  assert.ok(b.champion && b.displayName !== a.displayName);
});
