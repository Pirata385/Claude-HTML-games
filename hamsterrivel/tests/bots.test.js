const test = require('node:test');
const assert = require('node:assert');
const HR = require('./load')();
const T = HR.C.TILE;

function worldWith(L) { const w = new HR.World(null, { seed: 1 }); w.setLevel(L); return w; }

test('the nav graph has a jump edge across a 3-tile gap and finds the path', () => {
  const L = HR.Level.make(30, 16, 'kitchen');
  HR.Level.ground(L, 0, 9, 12);
  HR.Level.ground(L, 13, 29, 12);
  const w = worldWith(L);
  const nav = HR.Bot.nav(w);
  const a = HR.Bot.nodeAt(nav, 9 * T + 8, 12 * T), b = HR.Bot.nodeAt(nav, 13 * T + 8, 12 * T);
  assert.ok(a >= 0 && b >= 0);
  assert.ok(nav.nodes[a].e.some((e) => e.to === b && e.k === 'jump'), 'jump edge across the gap');
  assert.ok(HR.Bot.pathExists(w, { x: 2 * T, y: 12 * T }, { x: 25 * T, y: 9 * T, w: 2 * T, h: 3 * T }));
});

test('no edge over a 9-tile gap or up a 5-tile wall', () => {
  const L = HR.Level.make(40, 20, 'kitchen');
  HR.Level.ground(L, 0, 9, 15);
  HR.Level.ground(L, 19, 25, 15);
  HR.Level.ground(L, 26, 39, 10);
  const w = worldWith(L);
  assert.ok(!HR.Bot.pathExists(w, { x: 2 * T, y: 15 * T }, { x: 21 * T, y: 12 * T, w: 2 * T, h: 3 * T }));
  assert.ok(!HR.Bot.pathExists(w, { x: 21 * T, y: 15 * T }, { x: 30 * T, y: 7 * T, w: 2 * T, h: 3 * T }));
});

test('a placed plank bridges a gap for the graph', () => {
  const L = HR.Level.make(40, 20, 'kitchen');
  HR.Level.ground(L, 0, 9, 15);
  HR.Level.ground(L, 19, 39, 15);
  const w = worldWith(L);
  const goal = { x: 30 * T, y: 12 * T, w: 2 * T, h: 3 * T };
  assert.ok(!HR.Bot.pathExists(w, { x: 2 * T, y: 15 * T }, goal));
  w.addObstacle('plank', 12 * T, 15 * T, 0, 1, { placed: true });
  w.addObstacle('plank', 15 * T, 15 * T, 0, 1, { placed: true });
  w.rebuildEnv();
  assert.ok(HR.Bot.pathExists(w, { x: 2 * T, y: 15 * T }, goal));
});

function runCourse(seed, diff, botDiff, keepHazards) {
  const w = new HR.World(null, { seed });
  const p = { id: 1, name: 'Bot', look: {}, bot: true, botDiff: botDiff || 'hard' };
  w.addPlayer(p);
  w.mode = HR.Modes.course({ seed, rounds: 1, difficulty: diff });
  w.mode.start(w);
  if (!keepHazards) { w.obs = w.obs.filter((o) => HR.OB.defs[o.type].cat !== 'hazard'); w.rebuildEnv(); }
  const h = w.hamOf(1);
  for (let i = 0; i < 60 * 95 && !h.finished && !h.dead; i++) w.step();
  return { finished: h.finished, dead: h.dead, x: h.x, goal: w.level.goal.x, t: w.t };
}

test('with hazards removed, a bot finishes random courses (seeds 1–10)', () => {
  const fails = [];
  for (let seed = 1; seed <= 10; seed++) {
    const r = runCourse(seed * 7919, 0.6, 'hard', false);
    if (!r.finished) fails.push(`seed ${seed}: x ${Math.round(r.x / T)} / goal ${Math.round(r.goal / T)} dead ${r.dead}`);
  }
  assert.deepStrictEqual(fails, []);
});
