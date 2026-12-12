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
    run(w, 60, {});
    assert.strictEqual(h.body.parts.chest.hp, hp0, 'nothing in the first second after the hit');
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
  assert.strictEqual(a.carry, b.id, 'still carrying with the button let go');
  run(w, 30, { 1: inp({ nBite: 2, grab: true, nGrab: 4 }) });   // a long press: with PvP off it still only sets them down
  run(w, 2, { 1: inp({ nBite: 2, grab: false, nGrab: 4 }) });
  assert.ok(!a.carry, 'set down');
  assert.ok(Math.abs(b.vx) < 80 && b.vy > -100, 'gently: vx ' + b.vx + ' vy ' + b.vy);
});

function wallWorld(top) {
  const L = HR.Level.make(40, 24, 'lab');
  HR.Level.ground(L, 0, 39, 20);
  HR.Level.fill(L, 20, top, 22, 19, 1);
  const w = new HR.World(L, { seed: 1 });
  w.mode = { id: 'train' };
  const p = { id: 1, name: 'A', look: {} }; w.addPlayer(p); w.spawnHam(p, 16 * T, 20 * T);
  for (let i = 0; i < 10; i++) w.step();
  return w;
}
function climbRun(w, frames, extra) {
  const h = w.hamOf(1), log = { clung: false, tired: false, maxUp: 0 };
  for (let i = 0; i < frames; i++) {
    w.inputs[1] = inp(Object.assign({ mx: 1, jump: i >= 20 && i < 40, nJump: i >= 20 ? 1 : 0 }, extra ? extra(i) : {}));
    w.step();
    for (const e of w.drainEvents()) if (e.e === 'pop' && e.text === 'CANSOU!') log.tired = true;
    if (h.climb) log.clung = true;
    log.maxUp = Math.max(log.maxUp, (20 * T - h.y) / T);
  }
  return log;
}

test('climbing: hold toward a wall in the air to cling and climb a short wall right over', () => {
  const w = wallWorld(15), h = w.hamOf(1);
  const log = climbRun(w, 60 * 4);
  assert.ok(log.clung, 'clung to the wall');
  assert.ok(h.x > 23 * T, 'over the top and past it: x ' + (h.x / T).toFixed(1));
  assert.ok(!h.dead);
});

test('climbing stamina: it drains on a wall too tall, the hamster lets go and falls, and it refills on the ground', () => {
  const w = wallWorld(0), h = w.hamOf(1);
  let tired = false, maxUp = 0, i = 0;
  for (; i < 60 * 6 && !(tired && h.onGround); i++) {
    w.inputs[1] = inp({ mx: 1, jump: i >= 20 && i < 40, nJump: i >= 20 ? 1 : 0 });
    w.step();
    for (const e of w.drainEvents()) if (e.e === 'pop' && e.text === 'CANSOU!') tired = true;
    maxUp = Math.max(maxUp, (20 * T - h.y) / T);
  }
  assert.ok(tired, 'climbed until tired');
  assert.ok(maxUp > 6 && maxUp < 14, 'climbed a fair way, not to the top: ' + maxUp.toFixed(1) + ' tiles');
  assert.ok(h.onGround && !h.climb, 'fell back down');
  const st0 = h.climbStam;
  assert.ok(st0 < 0.2, 'landed with the bar nearly empty: ' + st0.toFixed(2));
  for (let i = 0; i < 90; i++) { w.inputs[1] = inp({}); w.step(); }
  assert.ok(h.climbStam > st0 + 0.5, 'refilled on the ground: ' + st0.toFixed(2) + ' → ' + h.climbStam.toFixed(2));
});

test('climbing: jump leaps off the wall; bots and the maimed do not climb', () => {
  const w = wallWorld(0), h = w.hamOf(1);
  climbRun(w, 60, (i) => ({}));
  assert.ok(h.climb, 'on the wall');
  w.inputs[1] = inp({ mx: 1, nJump: 2, jump: true }); w.step();
  assert.ok(!h.climb && h.vx < -100 && h.vy < -200, 'leapt away: vx ' + h.vx + ' vy ' + h.vy);
  // a bot never grabs walls (its pathfinding does not use them)
  const w2 = wallWorld(0), b = w2.hamOf(1);
  b.bot = true;
  assert.ok(!climbRun(w2, 90).clung);
  // without front paws you cannot cling
  const w3 = wallWorld(0), m = w3.hamOf(1);
  m.body.parts.legFN.gone = m.body.parts.legFF.gone = true;
  assert.ok(!climbRun(w3, 90).clung);
});

test('the laser burns instead of slicing: a second in the beam singes, standing in it chars you to death', () => {
  const expose = (frames) => {
    const L = HR.Level.make(40, 20, 'lab'); HR.Level.ground(L, 0, 39, 15);
    const w = new HR.World(L, { seed: 2 }); w.mode = { id: 'train' };
    const o = w.addObstacle('laser', 30 * T, 14 * T - 4, 2, 0, { len: 20 * T });
    w.rebuildEnv();
    const p = { id: 1, name: 'A', look: {} }; w.addPlayer(p);
    const h = w.spawnHam(p, 22 * T, 15 * T);
    const kinds = new Set();
    for (let i = 0; i < frames && !h.dead; i++) { o.t = 0.5; w.step(); for (const e of w.drainEvents()) if (e.e === 'hit') { assert.strictEqual(e.t, 'burn'); for (const x of e.outs) kinds.add(x.k); } }
    return { h, kinds };
  };
  const short = expose(60);
  assert.ok(!short.h.dead, 'a second in the beam is survivable');
  assert.ok(short.kinds.has('singe'));
  assert.ok(!['sever', 'bisect', 'burst'].some((k) => short.kinds.has(k)), 'nothing sliced off: ' + [...short.kinds]);
  const long = expose(60 * 4);
  assert.ok(long.h.dead && long.h.cause === 'burn', 'standing in it is fatal (torrado)');
  assert.strictEqual(long.h.body.parts.chest.charred, 2, 'charred');
});

test('regeneration makes a maimed hamster as good as new in about 10 s, growing the back half behind it', () => {
  const L = HR.Level.make(40, 20, 'lab'); HR.Level.ground(L, 0, 39, 15);
  const w = new HR.World(L, { seed: 4, regen: true }); w.mode = { id: 'train' };
  const p = { id: 1, name: 'A', look: {} }; w.addPlayer(p);
  const h = w.spawnHam(p, 20 * T, 15 * T);
  run(w, 10, {});
  const x0 = h.x;
  w.damage(h, { part: 'belly', type: 'slash', amount: 90, dir: { x: -1, y: 0 }, x: h.x, y: h.y }, {});
  for (const k of ['legFF', 'ears', 'cheeks']) w.damage(h, { part: k, type: 'slash', amount: 90 }, {});
  assert.ok(h.body.halved && !h.dead);
  const D = HR.Damage;
  const fresh = () => D.ORDER.every((k) => { const s = h.body.parts[k]; return !s.gone && s.hp >= s.max && !s.marks.length && !s.broken && !s.charred; }) && !h.body.halved;
  let t = null;
  for (let i = 0; i < 60 * 14 && t === null; i++) { w.step(); w.drainEvents(); if (fresh()) t = i / 60; }
  assert.ok(t !== null && t > 6 && t < 12, 'good as new after ' + t + ' s');
  assert.ok(Math.abs(h.x - x0) < 2, 'the back half grew out behind, the hamster did not jump');
  assert.strictEqual(h.loco.mode, 'run');
});

test('carrying: a tap lifts the fallen onto your back, you keep them with the button let go, a tap puts them down, a long press throws', () => {
  const w = setup(2);
  const a = w.hamOf(1), b = w.hamOf(2);
  for (const leg of ['legFN', 'legFF', 'legBN', 'legBF']) b.body.parts[leg].gone = true;
  run(w, 2, {});
  a.x = b.x - 16; a.face = 1;
  run(w, 2, { 1: (i) => inp({ grab: i < 1, nGrab: 1 }) });
  assert.strictEqual(a.carry, b.id, 'a tap lifts them');
  run(w, 60, { 1: inp({ mx: 1, nGrab: 1 }) });
  assert.strictEqual(a.carry, b.id, 'kept while walking with the button let go');
  assert.ok(b.y < a.y - a.h * 0.4 && b.y > a.y - a.h - 2, 'lying on the back: ' + (a.y - b.y).toFixed(1) + ' px up');
  assert.ok(Math.abs(b.x - (a.x - a.face * 3 * HR.Ham.K)) < 1, 'over the shoulders');
  run(w, 2, { 1: (i) => inp({ grab: i < 1, nGrab: 2 }) });
  assert.ok(!a.carry && !b.carriedBy, 'a second tap puts them down');
  run(w, 30, {});
  assert.ok(b.onGround && Math.abs(b.x - a.x) < 2 * T, 'on the floor in front');
  // pick up again and throw with a long press (PvP on)
  a.x = b.x - 16; a.face = 1;
  run(w, 2, { 1: (i) => inp({ grab: i < 1, nGrab: 3 }) });
  assert.strictEqual(a.carry, b.id);
  run(w, 30, { 1: inp({ grab: true, nGrab: 4 }) });
  run(w, 1, { 1: inp({ grab: false, nGrab: 4 }) });
  assert.ok(!a.carry && b.vx > 150, 'thrown: vx ' + b.vx);
});
