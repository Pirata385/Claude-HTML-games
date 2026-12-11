const test = require('node:test');
const assert = require('node:assert');
const HR = require('./load')();
const T = HR.C.TILE;
const L_ = HR.Level;

// Coarse reachability over standable cells: walk, jump up to 3 tiles high over gaps of up to 4 tiles, fall.
function standable(L, x, y) { const t = L_.get(L, x, y); return (t === 1 || t === 2) && L_.get(L, x, y - 1) === 0; }
function reachable(L, from) {
  const key = (x, y) => y * L.w + x;
  const seen = new Set();
  const q = [];
  const sx = Math.floor(from.x / T); let sy = Math.floor(from.y / T);
  while (sy < L.h && !standable(L, sx, sy)) sy++;
  q.push([sx, sy]); seen.add(key(sx, sy));
  while (q.length) {
    const [x, y] = q.shift();
    for (let dx = -5; dx <= 5; dx++) for (let dy = -3; dy <= 12; dy++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= L.w || ny < 1 || ny >= L.h) continue;
      if (Math.abs(dx) > (dy <= 0 ? 5 : 5 + Math.floor(dy / 2))) continue;
      if (!standable(L, nx, ny) || seen.has(key(nx, ny))) continue;
      seen.add(key(nx, ny)); q.push([nx, ny]);
    }
  }
  return (wx, wy) => { const x = Math.floor(wx / T), y = Math.floor(wy / T); for (let k = -1; k <= 1; k++) for (let j = 0; j <= 1; j++) if (seen.has(key(x + k, y + j))) return true; return false; };
}

// lowest walkable floor per column (blender pits count as holes)
function floors(L) {
  const pit = new Set();
  for (const o of L.obstacles) if (o.type === 'blender') for (let x = Math.floor(o.x / T); x < Math.floor(o.x / T) + 3; x++) pit.add(x);
  const f = [];
  for (let x = 0; x < L.w; x++) {
    let v = -1;
    if (!pit.has(x)) for (let y = L.h - 1; y >= 1; y--) if (standable(L, x, y)) { v = y; break; }
    f.push(v);
  }
  return f;
}

test('the random course is deterministic per seed', () => {
  const a = L_.genCourse(1234, 0.6), b = L_.genCourse(1234, 0.6);
  assert.strictEqual(L_.pack(a).tiles, L_.pack(b).tiles);
  assert.deepStrictEqual(JSON.stringify(a.obstacles), JSON.stringify(b.obstacles));
  assert.notStrictEqual(L_.pack(L_.genCourse(1235, 0.6)).tiles, L_.pack(a).tiles);
});

test('random courses: gaps ≤ 4 tiles, steps up ≤ 3 tiles, goal after spawn and reachable', () => {
  for (const d of [0.2, 0.6, 1]) for (let seed = 1; seed <= 40; seed++) {
    const L = L_.genCourse(seed, d);
    assert.ok(L.goal.x > L.spawn.x + 20 * T, 'goal far to the right');
    const f = floors(L);
    let gap = 0, prev = f[0];
    for (let x = 1; x < f.length; x++) {
      if (f[x] < 0) { gap++; assert.ok(gap <= 4, `seed ${seed} d ${d}: gap of ${gap} at x ${x}`); continue; }
      gap = 0;
      if (prev >= 0) assert.ok(prev - f[x] <= 3, `seed ${seed} d ${d}: step up of ${prev - f[x]} at x ${x}`);
      prev = f[x];
    }
    assert.ok(reachable(L, L.spawn)(L.goal.x + T, L.goal.y + L.goal.h - 1), `seed ${seed} d ${d}: goal reachable`);
  }
});

test('Party Run base maps: goal reachable, spawn and goal protected', () => {
  for (let i = 0; i < 3; i++) {
    const L = L_.partyMap(i);
    assert.ok(reachable(L, L.spawn)(L.goal.x + T, L.goal.y + L.goal.h - 1), 'map ' + i);
    assert.strictEqual(L.protect.length, 2);
    assert.ok(HR.rectsOverlap(L.protect[1], L.goal));
  }
});

test('almond map: every almond spot and the cage are reachable from the spawn', () => {
  const L = L_.almondMap(5, true);
  const can = reachable(L, L.spawn);
  for (const s of L.almondSpots) assert.ok(can(s.x, s.y), `spot ${s.x / T},${s.y / T}`);
  assert.ok(can(L.cage.x + L.cage.w / 2, L.cage.y + L.cage.h - 1));
});

test('level pack/unpack keeps the tiles', () => {
  const L = L_.genCourse(99, 0.5);
  const u = L_.unpack(JSON.parse(JSON.stringify(L_.pack(L))));
  assert.strictEqual(u.w, L.w);
  assert.deepStrictEqual(Array.from(u.tiles), Array.from(L.tiles));
});
