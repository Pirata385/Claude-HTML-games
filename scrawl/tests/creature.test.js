'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load, flatGen } = require('./harness');
const G = load(['core', 'materials', 'world', 'sim', 'particles', 'destruction', 'rig', 'spritegen', 'creature']);

const FLOOR = 100;
function setup(design) {
  const world = new G.World(1, flatGen(G, FLOOR));
  const game = { world, particles: new G.Particles(2000), gibs: new G.Gibs(), events: [] };
  game.emit = (type, data) => game.events.push([type, data]);
  const c = new G.Creature(game, design || G.PRESETS[0].make(), { team: 'player', isPlayer: true, x: 0, y: 40 });
  return { world, game, c };
}
function run(c, frames, input) {
  for (let i = 0; i < frames; i++) {
    Object.assign(c.input, input || {});
    c.update(1 / 60);
    c.input.jumpPressed = false;
  }
}
const feet = (c) => c.y + c.rig.box.y1;

test('a creature falls onto the ground and stands on it', () => {
  const { c } = setup();
  run(c, 120);
  assert.ok(c.grounded, 'grounded');
  assert.ok(Math.abs(feet(c) - FLOOR) <= 1.01, 'feet at ' + feet(c));
  assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y));
});

test('every preset walks right, faces its direction and jumps', () => {
  for (const P of G.PRESETS) {
    const { c } = setup(P.make());
    run(c, 90);
    const x0 = c.x;
    run(c, 90, { mx: 1 });
    assert.ok(c.x - x0 > c.stats.speed * 0.8, P.name + ' moved ' + (c.x - x0));
    assert.strictEqual(c.f, 1);
    run(c, 30, { mx: -1 });
    assert.strictEqual(c.f, -1, P.name + ' turns');
    run(c, 60, { mx: 0 });
    const y0 = c.y;
    c.input.jumpPressed = true; c.input.jump = true;
    let minY = y0;
    for (let i = 0; i < 40; i++) { c.update(1 / 60); c.input.jumpPressed = false; minY = Math.min(minY, c.y); }
    assert.ok(y0 - minY > 8, P.name + ' jump height ' + (y0 - minY));
    c.input.jump = false;
    run(c, 120);
    assert.ok(c.grounded, P.name + ' lands');
  }
});

test('walls stop the creature and low steps are climbed', () => {
  const { c, world } = setup();
  run(c, 90);
  const fx = Math.round(feet(c));
  for (let y = FLOOR - 60; y < FLOOR; y++) for (let x = 40; x < 46; x++) world.set(x, y, G.M.STONE); // tall wall
  for (let x = -40; x < -20; x++) for (let y = FLOOR - 2; y < FLOOR; y++) world.set(x, y, G.M.STONE); // 2px step
  run(c, 200, { mx: 1 });
  const b = c.rig.box;
  assert.ok(c.x + c.f * b.cx + b.hw <= 40.6, 'stopped by the wall at ' + c.x);
  for (let i = 0; i < 600 && c.x > -30; i++) run(c, 1, { mx: -1 });
  run(c, 20, { mx: 0 });
  assert.ok(c.x < -25 && c.x > -45, 'walked onto the step: ' + c.x);
  assert.ok(feet(c) <= fx - 1.5, 'climbed the step');
});

test('flight: winged bodies climb while jump is held and spend stamina', () => {
  const { c } = setup(G.PRESETS[1].make());
  assert.strictEqual(c.stats.flight, 'fly');
  run(c, 90);
  const y0 = c.y, s0 = c.stamina;
  c.input.jumpPressed = true;
  run(c, 90, { jump: true });
  assert.ok(y0 - c.y > 40, 'climbed ' + (y0 - c.y));
  assert.ok(c.stamina < s0, 'stamina spent');
  assert.ok(c.flying || c.stamina <= 0);
});

test('water makes the creature swim and lava hurts it', () => {
  const { c, world } = setup();
  for (let y = 20; y < FLOOR; y++) for (let x = -30; x < 30; x++) world.set(x, y, G.M.WATER);
  for (let y = 20; y < FLOOR; y++) { world.set(-31, y, G.M.STONE); world.set(30, y, G.M.STONE); }
  run(c, 30);
  assert.ok(c.swimming, 'swimming');
  const { c: d, world: w2 } = setup();
  run(d, 90);
  const hp = d.hp;
  for (let y = FLOOR - 30; y < FLOOR; y++) for (let x = -20; x < 20; x++) w2.set(x, y, G.M.LAVA);
  run(d, 60);
  assert.ok(d.hp < hp, 'lava hurts');
});

test('damage removes pixels, severs limbs, and flight is lost with the wings', () => {
  const { c, game } = setup(G.PRESETS[1].make());
  run(c, 60);
  c.hp = 1e6;
  const wings = c.rig.parts.filter((p) => p.type === 'wing');
  assert.ok(wings.length >= 2);
  for (const w of wings) {
    const s = w.segs[0];
    for (let k = 0; k < 80 && !w.lost; k++, c.hp = c.maxHp, c.invuln = 0) c.hurt(12, { x: s.wx + (Math.random() - 0.5) * 8, y: s.wy + (Math.random() - 0.5) * 8, part: w, radius: 3 });
    c.invuln = 0;
  }
  assert.ok(wings.every((w) => w.lost), 'wings severed');
  assert.notStrictEqual(c.stats.flight, 'fly');
  assert.ok(game.gibs.list.length > 0, 'gibs spawned');
  assert.strictEqual(c.maxHp, c.baseStats.maxHp, 'max hp keeps the drawn body');
  c.regrow();
  assert.strictEqual(c.stats.flight, 'fly');
});

test('fall damage from a great height', () => {
  const { c } = setup();
  c.y = -900;
  const hp = c.hp;
  run(c, 300);
  assert.ok(c.grounded);
  assert.ok(c.hp < hp, 'fall hurts');
});

test('melee digs soft terrain in front of the creature', () => {
  const { c, world } = setup();
  run(c, 90);
  const x = Math.round(c.x + 14);
  for (let y = FLOOR - 40; y < FLOOR; y++) for (let xx = x; xx < x + 10; xx++) world.set(xx, y, G.M.DIRT);
  const count = () => { let n = 0; for (let y = FLOOR - 40; y < FLOOR; y++) for (let xx = x; xx < x + 10; xx++) if (world.get(xx, y) === G.M.DIRT) n++; return n; };
  const n0 = count();
  c.aim = 0;
  for (let i = 0; i < 6; i++) { c.melee(); run(c, 40); }
  assert.ok(count() < n0, 'dug ' + (n0 - count()));
});

test('tails and tentacles rest on the terrain instead of sinking into it', () => {
  for (const P of G.PRESETS) {
    const { c } = setup(P.make());
    run(c, 150);
    run(c, 60, { mx: 1 });
    for (const p of c.rig.parts) if (p.pts) for (let i = 1; i < p.pts.length; i += 2) assert.ok(p.pts[i] <= FLOOR + 1, `${P.name} ${p.type} point at y=${p.pts[i].toFixed(1)}`);
  }
});
