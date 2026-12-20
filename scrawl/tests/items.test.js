'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load, flatGen, count } = require('./harness');
const G = load(['core', 'materials', 'world', 'sim', 'particles', 'destruction', 'render', 'rig', 'spritegen', 'creature', 'powers', 'enemies', 'pickups', 'items', 'places', 'save', 'input', 'game']);

const FLOOR = 200;
const fakeR = () => ({ vw: 400, vh: 240, scale: 2, shake: 0, flash: 0, decay() {}, light: { addPoint() {}, addRadial() {} } });
const NOIN = { mx: 0, my: 0, jump: false, jumpPressed: false, down: false, cast: false, castPressed: false, melee: false, meleePressed: false };
const arena = (o) => new G.Game(fakeR(), Object.assign({ seed: 3, gen: flatGen(G, FLOOR), design: G.PRESETS[0].make(), spawn: { x: 0, y: FLOOR }, noDirector: true }, o || {}));
const tick = (game, n) => { for (let i = 0; i < n; i++) game.update(1 / 60, NOIN); };
function memStore(limit) {
  const m = new Map();
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem(k, v) { if (String(v).length > (limit ? limit() : Infinity)) throw new Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k) };
}

test('equipment rolls for every slot and rarity, with finite stats, from a seed', () => {
  for (const slot of G.EQUIP_SLOTS) for (const r of G.RARITY) {
    const it = G.Items.equip(new G.RNG(5), slot, 3, r.id);
    assert.strictEqual(it.slot, slot);
    assert.strictEqual(it.rarity, r.id);
    assert.ok(it.name.length > 3, it.name);
    for (const [k, v] of Object.entries(it.stats)) if (typeof v === 'number') assert.ok(Number.isFinite(v), slot + ' ' + k);
  }
  const a = G.Items.equip(new G.RNG(9), 'head', 2, 'rare'), b = G.Items.equip(new G.RNG(9), 'head', 2, 'rare');
  assert.strictEqual(JSON.stringify(a), JSON.stringify(b));
  const lo = G.Items.equip(new G.RNG(4), 'torso', 1, 'common', 'cuirass'), hi = G.Items.equip(new G.RNG(4), 'torso', 8, 'legendary', 'cuirass');
  assert.ok(hi.stats.armor > lo.stats.armor, 'better tier and rarity, better armor');
});

test('worn armor softens blows; taking it off restores them; hands need arms', () => {
  const game = arena();
  const p = game.player;
  const hit = () => { p.invuln = 0; p.hp = p.maxHp; return p.hurt(20, { type: 'physical', noKnock: true }); };
  const before = hit();
  const plate = G.Items.equip(new G.RNG(1), 'torso', 5, 'epic');
  assert.ok(G.Items.wear(p, plate));
  assert.ok(hit() < before, 'armor works');
  G.Items.unwear(p, 'torso');
  assert.ok(p.bag.includes(plate), 'back in the bag');
  assert.ok(Math.abs(hit() - before) < 1e-9);
  assert.strictEqual(G.Items.handSlots(p), p.stats.arms);
  const blob = arena({ design: G.PRESETS[3].make() }).player;
  const blade = G.Items.equip(new G.RNG(2), 'hand', 1, 'common');
  if (blob.stats.arms === 0) assert.ok(!G.Items.wear(blob, blade), 'no arms, nothing to hold it');
});

test('artifacts do what they say, and only six can be carried at once', () => {
  assert.ok(G.ARTIFACTS.length >= 30, 'thirty relics');
  for (const a of G.ARTIFACTS) assert.ok(a.id && a.name && a.text, a.id);
  const game = arena();
  const p = game.player;
  const foe = G.Enemies.spawn(game, 'zombie', 80, FLOOR - 30, { tier: 1, seed: 1 });
  const strike = () => { foe.invuln = 0; foe.hp = foe.maxHp; return foe.hurt(10, { type: 'physical', source: p, noKnock: true }); };
  const base = strike();
  const mana = p.maxMana;
  G.Items.addArtifact(p, 'klein');
  assert.ok(p.maxMana > mana, 'Klein Bottle: more mana');
  G.Items.addArtifact(p, 'turing');
  assert.ok(Math.abs(p.cooldownMult - 0.8) < 1e-9, 'Turing Engine: faster cooldowns');
  G.Items.addArtifact(p, 'euler');
  assert.ok(strike() > base * 1.05, 'Euler: more damage dealt');
  for (const id of ['golden', 'hooke', 'galileo', 'zeno']) G.Items.addArtifact(p, id);
  assert.strictEqual(p.artifacts.length, 7);
  assert.strictEqual(p.artifacts.filter((a) => a.on).length, 6);
  const last = p.artifacts[6];
  assert.ok(!last.on && !G.Items.setArtifact(p, last.id, true), 'the seventh waits');
  G.Items.setArtifact(p, 'klein', false);
  assert.ok(G.Items.setArtifact(p, last.id, true));
  assert.strictEqual(p.maxMana, mana + 10, 'Klein taken off, Euler still on');
});

test('a chest opens once and spills loot that can be picked up', () => {
  const game = arena();
  const p = game.player;
  const chest = { type: 'chest', x: Math.round(p.cx) + 12, y: FLOOR - 1, tier: 2 };
  game.onObjects([chest]);
  assert.ok(G.Places.interact(game, chest));
  assert.ok(game.used.has(G.Places.key(chest)));
  assert.ok(!G.Places.interact(game, chest), 'already open');
  tick(game, 90);
  const item = game.pickups.list.find((k) => k.kind === 'item');
  assert.ok(item, 'an item fell out');
  p.x += item.x - p.cx; p.y += item.y - p.cy;
  const n = p.bag.length;
  assert.ok(G.Places.use(game), 'picked up');
  assert.strictEqual(p.bag.length, n + 1);
});

test('a tome teaches a power, into an empty slot first', () => {
  const game = arena();
  const p = game.player;
  const tome = { type: 'tome', x: Math.round(p.cx), y: FLOOR - 1 };
  game.onObjects([tome]);
  const known = p.powers.filter(Boolean).length + p.grimoire.length;
  const empty = p.powers.indexOf(null);
  assert.ok(G.Places.interact(game, tome));
  assert.strictEqual(p.powers.filter(Boolean).length + p.grimoire.length, known + 1);
  if (empty >= 0) assert.ok(p.powers[empty], 'filled the empty slot');
  assert.ok(!G.Places.interact(game, tome), 'read once');
});

test('resting at an altar heals, regrows parts and moves the respawn point', () => {
  const game = arena();
  const p = game.player;
  const altar = { type: 'altar', x: 300, y: FLOOR - 1, name: 'Wayside Altar' };
  game.onObjects([altar]);
  const limb = p.rig.parts.find((q) => q.type === 'arm' || q.type === 'leg');
  limb.lost = true;
  p.refreshStats(false);
  p.hp = 5;
  G.Places.rest(game, altar);
  assert.strictEqual(p.hp, p.maxHp);
  assert.ok(!limb.lost, 'regrown');
  assert.ok(game.altars.has(G.Places.key(altar)), 'discovered for travel');
  p.hurt(1e6, { type: 'physical' });
  tick(game, 200);
  assert.ok(!game.player.dead && Math.abs(game.player.cx - altar.x) < 40, 'woke at the altar: ' + game.player.cx);
});

test('soul shards buy empowering and reforging', () => {
  const game = arena();
  const p = game.player;
  const pw = p.powers[0];
  p.shards = 0;
  assert.ok(!G.Places.empower(game, pw), 'too poor');
  p.shards = 100000;
  const dmg = pw.stats.dmg, lvl = pw.level;
  assert.ok(G.Places.empower(game, pw));
  assert.strictEqual(pw.level, lvl + 1);
  assert.ok(pw.stats.dmg > dmg);
  assert.ok(p.shards < 100000, 'paid');
  const old = p.powers[1];
  const neu = G.Places.reforge(game, old, 'payload');
  assert.ok(neu && p.powers[1] === neu, 'replaced in its slot');
  assert.strictEqual(neu.traj.kind, old.traj.kind);
  assert.strictEqual(neu.emission, old.emission);
  assert.notStrictEqual(neu.payload.kind, old.payload.kind);
  assert.strictEqual(neu.rarity, old.rarity);
});

test('a nest wakes when the player comes near; its brood guards a reward', () => {
  const game = arena();
  const p = game.player;
  const nest = { type: 'nest', x: Math.round(p.cx) + 70, y: FLOOR - 2, family: 'undead' };
  game.onObjects([nest]);
  tick(game, 5);
  const brood = game.creatures.filter((c) => c.nestKey === G.Places.key(nest));
  assert.ok(brood.length >= 2, 'brood ' + brood.length); // two or three near the start
  assert.ok(brood.every((c) => c.family === 'undead'));
  for (const c of brood) c.hurt(1e6, { type: 'holy' });
  tick(game, 30);
  assert.ok(game.used.has(G.Places.key(nest)), 'cleared');
  assert.ok(game.pickups.list.some((k) => k.kind === 'item' || k.kind === 'tome'), 'reward');
});

test('a save brings back the body, powers, bag, relics, opened chests and carved earth', () => {
  G.Save.storage = memStore();
  const game = arena();
  const p = game.player;
  p.shards = 77;
  G.Items.addArtifact(p, 'klein');
  const helm = G.Items.equip(new G.RNG(3), 'head', 2, 'rare');
  G.Items.wear(p, helm);
  const chest = { type: 'chest', x: 40, y: FLOOR - 1, tier: 1 };
  game.onObjects([chest]);
  G.Places.interact(game, chest);
  G.Destroy.carve(game.world, game.particles, 100, FLOOR + 6, 7, 999, {});
  const air = count(game.world, 90, FLOOR, 110, FLOOR + 16, G.M.AIR);
  assert.ok(air > 20);
  assert.ok(G.Save.write(game, 1));
  const g2 = G.Save.read(1, fakeR(), { gen: flatGen(G, FLOOR), noDirector: true });
  const q = g2.player;
  assert.strictEqual(q.shards, 77);
  assert.strictEqual(q.design.name, p.design.name);
  assert.ok(q.artifacts.some((a) => a.id === 'klein' && a.on));
  assert.strictEqual(q.maxMana, p.maxMana);
  assert.ok(q.equip.head && q.equip.head.name === helm.name);
  assert.strictEqual(q.powers[0].name, p.powers[0].name);
  assert.ok(g2.used.has(G.Places.key(chest)));
  assert.strictEqual(count(g2.world, 90, FLOOR, 110, FLOOR + 16, G.M.AIR), air);
  const slots = G.Save.list();
  assert.ok(slots[1] && slots[1].name === p.design.name && !slots[0] && !slots[2]);
  assert.strictEqual(G.Save.latest(), 1);
});

test('when storage is full, the farthest carved chunks are given back to the seed', () => {
  let limit = Infinity;
  G.Save.storage = memStore(() => limit);
  const game = arena();
  for (let i = 1; i <= 10; i++) G.Destroy.carve(game.world, game.particles, i * 200, FLOOR + 10, 6, 999, {});
  const full = G.Save.serialize(game).length;
  limit = full - 300;
  assert.ok(G.Save.write(game, 2));
  const data = JSON.parse(G.Save.storage.getItem(G.Save.key(2)));
  const kept = Object.keys(data.world);
  assert.ok(kept.length >= 1 && kept.length < 10, 'kept ' + kept.length);
  const g2 = G.Save.read(2, fakeR(), { gen: flatGen(G, FLOOR), noDirector: true });
  assert.ok(count(g2.world, 194, FLOOR + 4, 206, FLOOR + 16, G.M.AIR) > 10, 'the nearest hole survives');
});
