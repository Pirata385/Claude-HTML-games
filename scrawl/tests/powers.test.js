'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load, flatGen, count } = require('./harness');
const G = load(['core', 'materials', 'world', 'sim', 'particles', 'destruction', 'render', 'rig', 'spritegen', 'creature', 'input', 'game', 'powers']);

const FLOOR = 200;
const fakeR = () => ({ vw: 400, vh: 240, scale: 2, shake: 0, flash: 0, decay() {}, light: { addPoint() {}, addRadial() {} } });
function arena() {
  const game = new G.Game(fakeR(), { seed: 7, gen: flatGen(G, FLOOR) });
  const caster = new G.Creature(game, G.PRESETS[0].make(), { team: 'player', isPlayer: true, x: 0, y: FLOOR - 40 });
  game.creatures.push(caster);
  for (let i = 0; i < 60; i++) caster.update(1 / 60);
  caster.mana = caster.maxMana = 1e6;
  return { game, caster };
}
const NOIN = { mx: 0, my: 0, jump: false, jumpPressed: false, down: false, cast: false, castPressed: false, melee: false, meleePressed: false };
function tick(game, n) { for (let i = 0; i < n; i++) game.update(1 / 60, NOIN); }

test('1000 generated powers have names, formulas, finite trajectories and sane costs', () => {
  const rng = new G.RNG(99);
  for (let i = 0; i < 1000; i++) {
    const rar = G.RARITY[i % G.RARITY.length].id;
    const p = G.Powers.generate(rng, rar);
    assert.ok(p.name && p.name.length > 3, 'name');
    assert.ok(p.formula && p.formula.length > 3, 'formula');
    assert.ok(G.TRAJ[p.traj.kind] && G.PAYLOADS[p.payload.kind] && G.EMISSIONS[p.emission], 'components exist');
    for (const k of ['dmg', 'speed', 'life', 'radius', 'cooldown', 'mana', 'count']) assert.ok(Number.isFinite(p.stats[k]), k + ' finite: ' + JSON.stringify(p));
    assert.ok(p.stats.mana >= 3 && p.stats.mana <= 90, 'mana ' + p.stats.mana);
    assert.ok(p.stats.cooldown >= 0.05 && p.stats.cooldown <= 3, 'cooldown ' + p.stats.cooldown);
    assert.ok(p.stats.count >= 1 && p.stats.count <= 24, 'count');
    const pts = G.Powers.sampleTrajectory(p, 40);
    assert.ok(pts.length >= 2);
    for (const [x, y] of pts) assert.ok(Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) < 3000 && Math.abs(y) < 3000, `${p.traj.kind} point ${x},${y}`);
  }
});

test('generation is deterministic and rarity raises the budget', () => {
  const a = G.Powers.generate(new G.RNG(5), 'epic'), b = G.Powers.generate(new G.RNG(5), 'epic');
  assert.strictEqual(JSON.stringify(a), JSON.stringify(b));
  const avg = (rar) => { const r = new G.RNG(3); let s = 0; for (let i = 0; i < 200; i++) { const p = G.Powers.generate(r, rar); s += p.stats.dmg * p.stats.count; } return s / 200; };
  assert.ok(avg('legendary') > avg('common') * 1.8, 'legendary stronger');
});

test('every trajectory, emission and payload can be cast and runs without errors', () => {
  const rng = new G.RNG(42);
  for (const traj of Object.keys(G.TRAJ)) for (const em of Object.keys(G.EMISSIONS)) {
    const { game, caster } = arena();
    const pay = rng.pick(Object.keys(G.PAYLOADS));
    const p = G.Powers.generate(rng, 'rare', { traj, emission: em, payload: pay });
    caster.aim = -0.3;
    for (let k = 0; k < 30; k++) { G.Powers.cast(game, caster, p, { held: true, pressed: k === 0 }); tick(game, 2); }
    tick(game, 240);
    for (const pr of game.projectiles) assert.ok(Number.isFinite(pr.x) && Number.isFinite(pr.y), `${traj}/${em}`);
  }
  for (const pay of Object.keys(G.PAYLOADS)) {
    const { game, caster } = arena();
    const p = G.Powers.generate(rng, 'epic', { traj: 'straight', emission: 'single', payload: pay });
    caster.aim = 0.6;
    G.Powers.cast(game, caster, p, { held: true, pressed: true });
    tick(game, 300);
    assert.ok(caster.hp > 0 || pay === 'explode', pay + ' left the caster alive');
  }
});

test('an explosive power blows a crater in the ground', () => {
  const { game, caster } = arena();
  const p = G.Powers.generate(new G.RNG(1), 'epic', { traj: 'straight', emission: 'single', payload: 'explode' });
  const before = count(game.world, 20, FLOOR, 140, FLOOR + 40, G.M.STONE);
  caster.aim = Math.atan2(60, 70);
  G.Powers.cast(game, caster, p, { held: true, pressed: true });
  tick(game, 120);
  assert.ok(count(game.world, 20, FLOOR, 140, FLOOR + 40, G.M.STONE) < before, 'stone removed');
});

test('projectiles hurt enemies and a gravity well pulls them in', () => {
  const { game, caster } = arena();
  const foe = new G.Creature(game, G.PRESETS[2].make(), { team: 'enemy', x: 90, y: FLOOR - 40 });
  game.creatures.push(foe);
  tick(game, 60);
  const hp = foe.hp;
  const bolt = G.Powers.generate(new G.RNG(2), 'rare', { traj: 'straight', emission: 'single', payload: 'fire' });
  caster.aim = Math.atan2(foe.cy - caster.rig.castPoint().y, foe.cx - caster.rig.castPoint().x);
  G.Powers.cast(game, caster, bolt, { held: true, pressed: true });
  tick(game, 60);
  assert.ok(foe.hp < hp, 'foe hurt');
  const well = G.Powers.generate(new G.RNG(3), 'epic', { traj: 'straight', emission: 'single', payload: 'gravity' });
  game.fields.push(G.Powers.makeField('gravity', 40, FLOOR - 30, well));
  const d0 = Math.abs(foe.cx - 40);
  tick(game, 40);
  assert.ok(Math.abs(foe.cx - 40) < d0, 'pulled toward the well');
});

test('mana and cooldown gate casting; switching powers is free', () => {
  const { game, caster } = arena();
  caster.mana = 0;
  const p = G.Powers.generate(new G.RNG(9), 'common', { emission: 'single' });
  assert.strictEqual(G.Powers.cast(game, caster, p, { held: true, pressed: true }), false);
  caster.mana = 100;
  assert.strictEqual(G.Powers.cast(game, caster, p, { held: true, pressed: true }), true);
  assert.strictEqual(G.Powers.cast(game, caster, p, { held: true, pressed: true }), false, 'cooldown');
  const q = G.Powers.generate(new G.RNG(10), 'common', { emission: 'single' });
  assert.strictEqual(G.Powers.cast(game, caster, q, { held: true, pressed: true }), true, 'each power has its own cooldown');
});
