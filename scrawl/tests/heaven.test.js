'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./harness');
const G = load(['core', 'materials', 'world', 'structures', 'sim', 'particles', 'destruction', 'render', 'rig', 'spritegen', 'creature', 'powers', 'enemies', 'pickups', 'items', 'places', 'bosses', 'heaven', 'angel', 'save', 'input', 'game']);

const SEED = 12345;
const fakeR = () => ({ vw: 400, vh: 240, scale: 2, shake: 0, flash: 0, decay() {}, light: { addPoint() {}, addRadial() {} } });
const NOIN = { mx: 0, my: 0, jump: false, jumpPressed: false, down: false, cast: false, castPressed: false, melee: false, meleePressed: false };
const tick = (game, n) => { for (let i = 0; i < n; i++) game.update(1 / 60, NOIN); };
const H = () => G.Heaven;
function world() { return new G.Game(fakeR(), { seed: SEED, design: G.PRESETS[0].make(), noDirector: true }); }
function events(game) { const ev = []; game.on((t, d) => ev.push([t, d])); return ev; }
function toHeaven(game, x) {
  const p = game.player;
  game.placeOnGround(p, x, H().floorAt(x));
  game.cam.x = p.cx; game.cam.y = p.cy;
}
// Kills every living body of the current fight, the way a player would.
function slay(game) { for (const c of game.bossFight.bodies) if (!c.dead) { c.invuln = 0; c.hurt(1e7, { type: 'holy', source: game.player }); } }

test('Heaven is a closed court of cloud and light, far above the origin', () => {
  const game = world(), w = game.world, h = H();
  const seen = [];
  game.world.onObjects = (objs) => { for (const o of objs) seen.push(o); game.onObjects(objs); };
  for (const x of [-500, -200, 0, 150, 450]) {
    const f = h.floorAt(x);
    assert.ok(f < -4000, 'far above the world');
    assert.ok(G.STAND[w.get(x, f + 2)], `solid floor at ${x}`);
    assert.strictEqual(w.get(x + 3, f - 50), G.M.AIR, `open sky above the floor at ${x}`);
    assert.strictEqual(w.get(x, f + 40), G.M.AETHER, 'nothing digs through to the world below');
    assert.ok(G.HARD[G.M.AETHER] >= 600);
  }
  for (const x of [h.X0 + 2, h.X1 - 2]) assert.strictEqual(w.get(x, h.FLOOR - 200), G.M.AETHER, 'walls close the court');
  assert.strictEqual(w.get(0, h.CEIL - 4), G.M.AETHER, 'and a roof');
  for (let cx = h.X0 >> 6; cx <= h.X1 >> 6; cx++) for (let cy = (h.CEIL >> 6) - 1; cy <= (h.FLOOR >> 6) + 1; cy++) w.chunk(cx, cy);
  assert.ok(seen.some((o) => o.type === 'altar' && o.name === 'Altar of Heaven'), 'an altar to return to');
  assert.ok(seen.some((o) => o.type === 'gate'), 'the gate');
  assert.ok(G.STAND[w.get(h.GATE_X, h.floorAt(h.GATE_X) - 30)], 'the gate is shut');
});

test('seven keys open a beam of light at the Altar of Beginnings that lifts you to Heaven', () => {
  const game = world();
  const ev = events(game);
  tick(game, 2);
  const origin = [...game.objects.values()].find((o) => o.type === 'altar' && o.name === 'Altar of Beginnings');
  assert.ok(origin, 'the altar of beginnings');
  const p = game.player;
  p.x += origin.x - p.cx;
  tick(game, 200);
  assert.ok(p.cy > H().FLOOR + 1000, 'no keys, no beam');
  assert.ok(!G.Heaven.beam(game), 'no beam yet');
  p.keys = [0, 1, 2, 3, 4, 5, 6];
  assert.ok(G.Heaven.beam(game), 'the beam stands open');
  p.x += origin.x - p.cx;
  tick(game, 600);
  assert.ok(game.ascended, 'ascended');
  assert.ok(p.cy < H().FLOOR + 10 && p.cy > H().CEIL, 'standing in Heaven');
  assert.ok(ev.some(([t]) => t === 'ascend'));
  assert.ok(/Altar of Heaven/.test([...game.altars.values()].map((a) => a.name).join()), 'the altar of heaven is known');
  assert.ok(game.lastAltar && game.lastAltar.startsWith('altar:' + H().ALTAR_X), 'death returns you to Heaven');
  assert.ok(Math.abs(game.spawnPoint.y - H().floorAt(H().ALTAR_X)) < 30, 'with a spawn point in Heaven, not on the world below');
});

test('the angel appears with "BE NOT AFRAID" and shows three forms in turn', () => {
  const game = world();
  const ev = events(game);
  game.ascended = true;
  toHeaven(game, H().ALTAR_X + 20);
  tick(game, 30);
  assert.ok(!game.bossFight, 'the court is quiet by the altar');
  toHeaven(game, 0);
  tick(game, 2);
  let F = game.bossFight;
  assert.ok(F && F.angel, 'the angel comes');
  assert.ok(ev.some(([t, d]) => t === 'bossStart' && /BE NOT AFRAID/.test(d.title)));
  assert.strictEqual(F.form, 0);
  assert.match(F.def.name, /Ophanim/);
  assert.ok(F.bodies.length >= 12, 'rims full of eyes');
  assert.ok(F.bodies.every((c) => c.rig.parts.some((q) => q.type === 'eye' || q.type === 'torso')));
  assert.ok(game.calm, 'nothing else stirs in Heaven');
  slay(game); tick(game, 3);
  F = game.bossFight;
  assert.ok(F && F.form === 1, 'the cherub');
  assert.match(F.def.name, /Cherub/);
  slay(game); tick(game, 3);
  F = game.bossFight;
  assert.ok(F && F.form === 2, 'the seraph');
  assert.match(F.def.name, /Seraph/);
  slay(game); tick(game, 3);
  assert.ok(!game.bossFight, 'it is over');
  assert.ok(game.angelSlain);
  assert.ok(ev.some(([t]) => t === 'angelSlain'));
  assert.strictEqual(game.world.get(H().GATE_X, H().floorAt(H().GATE_X) - 30), G.M.AIR, 'the gate opens');
});

test('the forms keep to Scripture', () => {
  const game = world();
  game.ascended = true;
  toHeaven(game, 0);
  tick(game, 2);
  const F = game.bossFight;
  // Ezekiel 1:16-18: a wheel in the middle of a wheel; their rims full of eyes
  assert.ok(F.def.verse.includes('Ezekiel 1'));
  assert.strictEqual(new Set(F.bodies.map((c) => c.ring)).size, 2, 'two wheels, one within the other');
  slay(game); tick(game, 3);
  const ch = game.bossFight.bodies[0];
  assert.ok(game.bossFight.def.verse.includes('Ezekiel 1'));
  const faces = Array.from(ch.rig.parts.filter((q) => q.type === 'head'), (q) => q.def.face).sort();
  assert.deepStrictEqual(faces, ['eagle', 'lion', 'man', 'ox'], 'four faces (Ezekiel 1:10)');
  assert.strictEqual(ch.rig.parts.filter((q) => q.def.wing).length, 4, 'four wings (1:6)');
  assert.ok(ch.rig.parts.filter((q) => q.type === 'arm').length >= 2, 'the hands of a man under their wings (1:8)');
  const legs = ch.rig.parts.filter((q) => q.type === 'leg');
  assert.ok(legs.length === 2 && legs.every((q) => q.def.calf), 'straight feet like a calf\'s, burnished bronze (1:7)');
  slay(game); tick(game, 3);
  const se = game.bossFight.bodies[0];
  assert.ok(game.bossFight.def.verse.includes('Isaiah 6'));
  const wings = se.rig.parts.filter((q) => q.def.wing);
  assert.strictEqual(wings.length, 6, 'six wings (Isaiah 6:2)');
  assert.strictEqual(wings.filter((q) => q.def.cover === 'face').length, 2, 'with twain he covered his face');
  assert.strictEqual(wings.filter((q) => q.def.cover === 'feet').length, 2, 'with twain he covered his feet');
  assert.strictEqual(wings.filter((q) => q.type === 'wing').length, 2, 'and with twain he did fly');
});

test('the Seraph cries "Holy, holy, holy" and at the last uncovers its face', () => {
  const game = world();
  const ev = events(game);
  game.ascended = true;
  game.angelForm = 2;
  toHeaven(game, 0);
  game.player.mods.armor = 0.95;
  tick(game, 2);
  const se = game.bossFight.bodies[0];
  let cried = false;
  for (let i = 0; i < 60 * 25 && !cried; i++) { tick(game, 1); game.player.hp = game.player.maxHp; cried = ev.some(([t, d]) => t === 'holy'); }
  assert.ok(cried, 'the cry is heard');
  const face = se.rig.parts.filter((q) => q.def.cover === 'face');
  assert.ok(face.every((q) => !(q.open > 0.5)), 'face covered');
  se.hp = se.maxHp * 0.3;
  tick(game, 120);
  assert.ok(face.every((q) => q.open > 0.9), 'face revealed');
});

test('every form of the angel fights back', () => {
  for (let form = 0; form < 3; form++) {
    const game = world();
    game.ascended = true;
    game.angelForm = form;
    toHeaven(game, 0);
    const p = game.player;
    p.mods.armor = 0.2;
    tick(game, 2);
    let hurt = false;
    for (let i = 0; i < 60 * 20 && !hurt; i++) { tick(game, 1); hurt = p.hp < p.maxHp || p.dead; }
    assert.ok(hurt, `form ${form} hurts the player`);
  }
});

test('dying keeps the form you reached; the gate stays open across saves', () => {
  const mem = new Map();
  G.Save.storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const game = world();
  game.ascended = true;
  toHeaven(game, 0);
  tick(game, 2);
  slay(game); tick(game, 3);
  assert.strictEqual(game.bossFight.form, 1);
  game.player.hurt(1e7, { type: 'holy' });
  tick(game, 60 * 4);
  assert.ok(!game.bossFight, 'the angel withdraws while you are gone');
  toHeaven(game, 0);
  tick(game, 2);
  assert.strictEqual(game.bossFight && game.bossFight.form, 1, 'the cherub waits for you');
  slay(game); tick(game, 3); slay(game); tick(game, 3);
  assert.ok(game.angelSlain);
  assert.ok(G.Save.write(game, 2));
  const g2 = G.Save.read(2, fakeR(), { noDirector: true });
  assert.ok(g2.ascended && g2.angelSlain, 'remembered');
  assert.strictEqual(g2.world.get(H().GATE_X, H().floorAt(H().GATE_X) - 30), G.M.AIR, 'the gate is still open');
});

test('walking through the open gate brings the ending once, and a holy gift', () => {
  const game = world();
  const ev = events(game);
  game.ascended = true;
  game.angelForm = 2;
  toHeaven(game, 0);
  tick(game, 2);
  slay(game); tick(game, 3);
  assert.ok(game.angelSlain);
  toHeaven(game, H().GATE_X + 40);
  tick(game, 5);
  assert.ok(game.endingSeen);
  assert.strictEqual(ev.filter(([t]) => t === 'ending').length, 1);
  const p = game.player;
  assert.ok([...p.powers, ...(p.grimoire || [])].some((pw) => pw && pw.rarity === 'holy'), 'a holy power');
  tick(game, 30);
  assert.strictEqual(ev.filter(([t]) => t === 'ending').length, 1, 'only once');
});
