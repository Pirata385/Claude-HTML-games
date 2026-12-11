const test = require('node:test');
const assert = require('node:assert');
const HR = require('./load')();
const T = HR.C.TILE;

function setup(n) {
  const L = HR.Level.make(60, 20, 'kitchen');
  HR.Level.ground(L, 0, 59, 15);
  L.spawn = { x: 10 * T, y: 15 * T };
  const w = new HR.World(null, { seed: 9 });
  w.setLevel(L);
  const ps = [];
  for (let i = 1; i <= (n || 2); i++) { const p = { id: i, name: 'H' + i, look: {} }; w.addPlayer(p); w.spawnHam(p, (8 + i * 2) * T, 15 * T); ps.push(p); }
  for (let i = 0; i < 20; i++) w.step();
  return w;
}
const inp = (o) => Object.assign({}, HR.EMPTY_INPUT, o);
function run(w, frames, inputs) { for (let i = 0; i < frames; i++) { for (const pid in inputs) w.inputs[pid] = typeof inputs[pid] === 'function' ? inputs[pid](i) : inputs[pid]; w.step(); } }

test('a tap on grab pushes the hamster in front, in the facing direction', () => {
  const w = setup(2);
  const a = w.hamOf(1), b = w.hamOf(2);
  a.x = b.x - 16; a.face = 1;
  run(w, 4, { 1: (i) => inp({ grab: i < 2, nGrab: 1 }) });
  run(w, 2, { 1: inp({ nGrab: 1 }) });
  assert.ok(b.vx > 100 || b.x > 13 * T, 'pushed right: vx ' + b.vx);
});

test('holding grab on a healthy hamster pulls it; an incapacitated one is carried', () => {
  const w = setup(2);
  const a = w.hamOf(1), b = w.hamOf(2);
  a.x = b.x - 16; a.face = 1;
  run(w, 20, { 1: inp({ grab: true, nGrab: 1 }) });
  assert.strictEqual(a.grab, b.id); assert.strictEqual(a.carry, 0);
  run(w, 2, { 1: inp({ nGrab: 1 }) });   // release throws
  assert.strictEqual(a.grab, 0);
  // now make b incapacitated (no legs) and carry it
  for (const k of ['legFN', 'legFF', 'legBN', 'legBF']) b.body.parts[k].gone = true;
  run(w, 40, {});
  a.x = b.x - 16; a.face = 1; a.lastNGrab = 1;
  run(w, 20, { 1: inp({ grab: true, nGrab: 2 }) });
  assert.strictEqual(a.carry, b.id, 'carrying');
  assert.ok(b.y < a.y - 5, 'carried on top');
});

test('death clears every grab and carry link', () => {
  const w = setup(3);
  const a = w.hamOf(1), b = w.hamOf(2), c = w.hamOf(3);
  a.grab = b.id; b.grabbedBy = a.id;
  c.carry = a.id; a.carriedBy = c.id;
  w.kill(a, 'slash', {});
  assert.strictEqual(a.grab, 0); assert.strictEqual(b.grabbedBy, 0);
  assert.strictEqual(a.carriedBy, 0); assert.strictEqual(c.carry, 0);
  assert.ok(a.dead && a.ghost, 'dead hamster becomes a ghost');
});

test('falling off the map kills (void)', () => {
  const w = setup(1);
  const h = w.hamOf(1);
  h.x = 30 * T; h.y = w.level.killY + 30;
  const evs = [];
  run(w, 2, {});
  evs.push(...w.drainEvents());
  assert.ok(h.dead);
  assert.ok(evs.some((e) => e.e === 'death' && e.cause === 'void'));
});

test('a saw hurts, and the hit event carries the packed body for clients', () => {
  const w = setup(1);
  const h = w.hamOf(1);
  w.addObstacle('saw', h.x - 16, h.y - 26, 0, 0);
  w.drainEvents();
  run(w, 30, {});
  const hits = w.drainEvents().filter((e) => e.e === 'hit');
  assert.ok(hits.length > 0, 'got hit');
  const u = HR.Damage.unpack(hits[hits.length - 1].body);
  assert.deepStrictEqual(JSON.stringify(HR.Damage.pack(u)), JSON.stringify(HR.Damage.pack(h.body)));
});

test('almonds: picked up into the cheeks (max 4) and spilled on a bite', () => {
  const w = setup(2);
  const a = w.hamOf(1), b = w.hamOf(2);
  for (let i = 0; i < 6; i++) { const it = w.spawnItem('almond', a.x + a.face * 14, a.y - 4, 0, 0, { noPick: 0 }); }
  run(w, 30, {});
  assert.strictEqual(a.cheeks, HR.Ham.MAX_CHEEKS);
  w.items = [];   // leftovers would be picked right back up
  b.x = a.x - 22; b.face = 1; a.face = 1;
  run(w, 2, { 2: inp({ nBite: 1 }) });
  assert.ok(a.cheeks < HR.Ham.MAX_CHEEKS, 'bite knocked an almond out: ' + a.cheeks);
});

test('almond race: deposit in the cage scores, death spills the cheeks', () => {
  const w = new HR.World(null, { seed: 4 });
  w.addPlayer({ id: 1, name: 'A', look: {} });
  w.mode = HR.Modes.almond({ seed: 2, source: 'random', time: 60 });
  w.mode.start(w);
  run(w, 200, {});
  const h = w.hamOf(1);
  h.cheeks = 3;
  const cg = w.level.cage;
  h.x = cg.x + cg.w / 2; h.y = cg.y + cg.h;
  run(w, 2, {});
  assert.strictEqual(w.mode.totals[1], 3);
  assert.strictEqual(h.cheeks, 0);
  h.cheeks = 2;
  const before = w.items.length;
  w.kill(h, 'slash', {});
  assert.strictEqual(w.items.length, before + 2);
});

test('the cage is safe: a heavy hit does not kill or sever', () => {
  const w = new HR.World(null, { seed: 5 });
  w.addPlayer({ id: 1, name: 'A', look: {} });
  w.mode = HR.Modes.cage({});
  w.mode.start(w);
  const h = w.hamOf(1);
  for (const part of HR.Damage.ORDER) w.damage(h, { part, type: 'slash', amount: 500 }, {});
  assert.ok(!h.dead);
  assert.ok(HR.Damage.ORDER.every((k) => !h.body.parts[k].gone));
});

test('a hamster with no legs wriggles along at a crawl (worm) but cannot jump', () => {
  const w = setup(1);
  const h = w.hamOf(1);
  for (const k of ['legFN', 'legFF', 'legBN', 'legBF']) h.body.parts[k].gone = true;
  run(w, 30, { 1: inp({}) });
  const x0 = h.x;
  run(w, 120, { 1: (i) => inp({ mx: 1, jump: true, nJump: i }) });
  assert.strictEqual(h.loco.mode, 'worm');
  assert.ok(h.x - x0 > 12 && h.x - x0 < 30, 'moved ' + (h.x - x0));
  assert.ok(h.onGround, 'no jumping for worms');
});

test('almond race: a hamster left as a worm (not carried) is rescued whole after a while, spilling its almonds', () => {
  const w = new HR.World(null, { seed: 4 });
  w.addPlayer({ id: 1, name: 'A', look: {} });
  w.mode = HR.Modes.almond({ seed: 2, source: 'random', time: 60 });
  w.mode.start(w);
  run(w, 200, {});
  const h = w.hamOf(1);
  for (const k of ['legFN', 'legFF', 'legBN', 'legBF']) h.body.parts[k].gone = true;
  h.cheeks = 2;
  const before = w.items.length;
  run(w, 60 * 3, {});
  assert.strictEqual(h.loco.mode, 'worm', 'still wriggling after 3 s');
  run(w, 60 * 4, {});
  assert.ok(!h.dead && h.loco.mode === 'run', 'rescued whole: ' + h.loco.mode);
  assert.strictEqual(h.cheeks, 0);
  assert.ok(w.items.length >= before + 2, 'almonds spilled');
});

test('landing from any height does no damage (only falling off the map kills)', () => {
  const w = setup(1);
  const h = w.hamOf(1);
  h.y = 1 * T; h.vy = 0; h.onGround = false;
  let hits = 0;
  for (let i = 0; i < 120; i++) { w.step(); for (const e of w.drainEvents()) if (e.e === 'hit') hits++; }
  assert.ok(h.onGround && !h.dead, 'landed alive');
  assert.strictEqual(hits, 0);
  for (const k of HR.Damage.ORDER) assert.strictEqual(h.body.parts[k].hp, h.body.parts[k].max, k + ' untouched');
});

test('regeneration (host option): wounds mend after a quiet moment, and not when it is off', () => {
  for (const regen of [true, false]) {
    const w = setup(1);
    w.regen = regen;
    const h = w.hamOf(1);
    w.damage(h, { part: 'chest', type: 'slash', amount: 14, dir: { x: 1, y: 0 }, x: h.x, y: h.y - 8 }, { kind: 'obstacle', owner: 0, otype: 'saw' });
    const hp0 = h.body.parts.chest.hp;
    run(w, 60 * 2, {});
    assert.strictEqual(h.body.parts.chest.hp, hp0, 'nothing in the first seconds after the hit');
    run(w, 60 * 12, {});
    if (regen) { assert.strictEqual(h.body.parts.chest.hp, h.body.parts.chest.max); assert.strictEqual(h.body.parts.chest.marks.length, 0); }
    else assert.strictEqual(h.body.parts.chest.hp, hp0);
  }
});

test('tacks, a stove: a hamster standing on them is thrown off instead of bouncing forever', () => {
  for (const type of ['tacks', 'stove']) {
    const w = setup(1);
    const h = w.hamOf(1);
    const o = w.addObstacle(type, Math.round(h.x - 16), 14 * T, 0, 0);
    w.rebuildEnv();
    let hits = 0, off = null;
    for (let i = 0; i < 60 * 6 && !h.dead; i++) {
      w.step();
      for (const e of w.drainEvents()) if (e.e === 'hit') hits++;
      if (off === null && (h.x - h.w / 2 > o.x + 34 || h.x + h.w / 2 < o.x - 2)) off = w.t;
    }
    assert.ok(!h.dead, type + ': survived');
    assert.ok(off !== null && off < 1, type + ': off it within a second (' + off + ')');
    assert.ok(hits < 40, type + ': a few hits, not a loop (' + hits + ')');
  }
});

test('a shove moves a hamster a short way, not across the room', () => {
  const w = setup(2);
  const a = w.hamOf(1), b = w.hamOf(2);
  a.x = b.x - 16; a.face = 1;
  const x0 = b.x;
  run(w, 4, { 1: (i) => inp({ grab: i < 2, nGrab: 1 }) });
  run(w, 2, { 1: inp({ nGrab: 1 }) });
  assert.ok(b.vx <= HR.Ham.PUSH.vx + 1 && b.vx > 100, 'shove speed ' + b.vx);
  run(w, 90, { 1: inp({ nGrab: 1 }) });
  const moved = (b.x - x0) / T;
  assert.ok(moved > 1 && moved < 4, 'moved ' + moved.toFixed(2) + ' tiles');
});

test('PvP off (host option): no bites, shoves or pulls between hamsters; the fallen can still be carried and set down', () => {
  const w = setup(2);
  w.pvp = false;
  const a = w.hamOf(1), b = w.hamOf(2);
  a.x = b.x - 16; a.face = 1;
  let hits = 0;
  const count = () => { for (const e of w.drainEvents()) if (e.e === 'hit') hits++; };
  run(w, 3, { 1: (i) => inp({ nBite: 1 + (i > 1 ? 1 : 0) }) }); count();
  run(w, 30, { 1: inp({ nBite: 2 }) }); count();
  assert.strictEqual(hits, 0, 'the bite did not hurt');
  const x0 = b.x;
  run(w, 4, { 1: (i) => inp({ nBite: 2, grab: i < 2, nGrab: 1 }) });
  run(w, 30, { 1: inp({ nBite: 2, nGrab: 1 }) });
  assert.ok(Math.abs(b.x - x0) < 2, 'the shove did nothing');
  run(w, 30, { 1: (i) => inp({ nBite: 2, grab: true, nGrab: 2 }) });
  assert.ok(!a.grab && !b.grabbedBy, 'no pulling the healthy');
  // an incapacitated hamster can still be carried, and is set down gently
  run(w, 10, { 1: inp({ nBite: 2, nGrab: 2 }) });
  for (const leg of ['legFN', 'legFF', 'legBN', 'legBF']) b.body.parts[leg].gone = true;
  a.x = b.x - 16; a.face = 1;
  run(w, 30, { 1: inp({ nBite: 2, grab: true, nGrab: 3 }) });
  assert.strictEqual(a.carry, b.id, 'carrying the fallen');
  run(w, 2, { 1: inp({ nBite: 2, grab: false, nGrab: 3 }) });
  assert.ok(!a.carry, 'set down');
  assert.ok(Math.abs(b.vx) < 80 && b.vy > -100, 'gently: vx ' + b.vx + ' vy ' + b.vy);
});
