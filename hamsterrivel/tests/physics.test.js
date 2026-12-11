const test = require('node:test');
const assert = require('node:assert');
const HR = require('./load')();
const T = HR.C.TILE;

function flatLevel() {
  const L = HR.Level.make(40, 20, 'kitchen');
  HR.Level.ground(L, 0, 39, 15);
  L.spawn = { x: 5 * T, y: 15 * T };
  return L;
}
const env = { solids: [], lines: [] };
const input = (o) => Object.assign({}, HR.EMPTY_INPUT, o);

test('a body falls and lands on the ground', () => {
  const L = flatLevel();
  const b = { x: 100, y: 100, w: 24, h: 15, vx: 0, vy: 0 };
  for (let i = 0; i < 120; i++) HR.Phys.stepController(b, input(), L, env, HR.C.DT, { speed: 1, jump: 1 }, {});
  assert.ok(b.onGround, 'on ground');
  assert.strictEqual(Math.round(b.y), 15 * T);
});

test('running right accelerates to the run speed, and walls stop it', () => {
  const L = flatLevel();
  HR.Level.fill(L, 20, 10, 20, 14, 1);
  const b = { x: 5 * T, y: 15 * T, w: 24, h: 15, vx: 0, vy: 0 };
  let maxV = 0;
  for (let i = 0; i < 300; i++) { HR.Phys.stepController(b, input({ mx: 1 }), L, env, HR.C.DT, { speed: 1, jump: 1 }, {}); maxV = Math.max(maxV, b.vx); }
  assert.ok(Math.abs(maxV - HR.C.RUN) < 1, 'reached run speed ' + maxV);
  assert.ok(b.x + b.w / 2 <= 20 * T + 0.01, 'stopped by the wall at ' + b.x);
});

test('a jump press leaves the ground and comes back', () => {
  const L = flatLevel();
  const b = { x: 5 * T, y: 15 * T, w: 24, h: 15, vx: 0, vy: 0, lastNJump: 0 };
  HR.Phys.stepController(b, input(), L, env, HR.C.DT, { speed: 1, jump: 1 }, {});
  let minY = b.y;
  for (let i = 0; i < 90; i++) { HR.Phys.stepController(b, input({ jump: i < 20, nJump: 1 }), L, env, HR.C.DT, { speed: 1, jump: 1 }, {}); minY = Math.min(minY, b.y); }
  assert.ok(15 * T - minY > 40, 'jumped ' + (15 * T - minY) + ' px');
  assert.ok(b.onGround);
});

test('one-way platforms carry from above and let through from below', () => {
  const L = flatLevel();
  const plat = { solids: [{ x: 80, y: 200, w: 60, h: 4, oneway: true }], lines: [] };
  const b = { x: 100, y: 150, w: 24, h: 15, vx: 0, vy: 0 };
  for (let i = 0; i < 60; i++) HR.Phys.stepController(b, input(), L, plat, HR.C.DT, { speed: 1, jump: 1 }, {});
  assert.strictEqual(Math.round(b.y), 200);
  const c = { x: 100, y: 230, w: 24, h: 15, vx: 0, vy: -300 };
  HR.Phys.moveBody(c, L, plat, 0.05);
  assert.ok(c.y < 220, 'passed up through the platform');
});

test('a spring surface bounces the body up', () => {
  const L = flatLevel();
  const e = { solids: [{ x: 80, y: 220, w: 40, h: 10, surf: { bounce: 560 } }], lines: [] };
  const b = { x: 100, y: 180, w: 24, h: 15, vx: 0, vy: 200 };
  let bounced = false;
  for (let i = 0; i < 40; i++) { HR.Phys.stepController(b, input(), L, e, HR.C.DT, { speed: 1, jump: 1 }, {}); if (b.vy < -400) bounced = true; }
  assert.ok(bounced);
});

test('jiggle springs settle back to rest', () => {
  const s = HR.Phys.newSpring();
  HR.Phys.spring(s, 5, -3, 160, 9, HR.C.DT, 3);
  for (let i = 0; i < 400; i++) HR.Phys.spring(s, 0, 0, 160, 9, HR.C.DT, 3);
  assert.ok(Math.abs(s.x) < 0.05 && Math.abs(s.y) < 0.05);
});

test('rng is deterministic per seed', () => {
  const a = HR.rng(42), b = HR.rng(42);
  for (let i = 0; i < 10; i++) assert.strictEqual(a(), b());
  assert.notStrictEqual(HR.rng(1)(), HR.rng(2)());
});

test('room codes are 6 chars from the unambiguous alphabet', () => {
  for (let i = 0; i < 50; i++) { const c = HR.makeCode(); assert.match(c, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/); }
  assert.strictEqual(HR.cleanCode(' ab-c1o0x9 '), 'ABCX9');
});
