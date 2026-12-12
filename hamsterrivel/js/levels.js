// Hamsterrível — levels: tile maps, the seeded random-course generator, Party Run base maps,
// the almond-race map and the training map. Tiles: 0 empty, 1 solid, 2 one-way platform.
(function (root) {
  'use strict';
  const HR = root.HR;
  const T = HR.C.TILE;

  const Level = HR.Level = {};
  Level.THEMES = ['kitchen', 'workshop', 'lab', 'bedroom'];

  Level.make = function (w, h, theme) {
    return {
      w, h, tiles: new Uint8Array(w * h), theme: theme || 'kitchen', name: '',
      spawn: { x: 3 * T, y: 10 * T }, spawns: [], goal: null, cage: null,
      almondSpots: [], obstacles: [], decor: [], protect: [],
      killY: h * T + 48, seed: 0,
    };
  };
  Level.get = (L, tx, ty) => (tx < 0 || ty < 0 || tx >= L.w || ty >= L.h ? 0 : L.tiles[ty * L.w + tx]);
  Level.set = (L, tx, ty, v) => { if (tx >= 0 && ty >= 0 && tx < L.w && ty < L.h) L.tiles[ty * L.w + tx] = v; };
  Level.fill = function (L, x0, y0, x1, y1, v) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) Level.set(L, x, y, v);
  };
  // solid column from row `top` down to the bottom of the map
  Level.ground = (L, x0, x1, top) => Level.fill(L, x0, top, x1, L.h - 1, 1);

  // Size of an obstacle in tiles (falls back to 1×1 before obstacles.js is loaded).
  Level.size = function (type, rot) {
    const d = HR.OB && HR.OB.defs[type];
    if (!d) return { w: 1, h: 1 };
    return (rot || 0) % 2 && d.rotSwap ? { w: d.h, h: d.w } : { w: d.w, h: d.h };
  };
  // Place an obstacle so that it stands on the ground whose top is row `gy`.
  function onGround(L, type, tx, gy, extra) {
    const s = Level.size(type, extra && extra.rot);
    L.obstacles.push(Object.assign({ type, x: tx * T, y: (gy - s.h) * T, rot: 0, owner: 0 }, extra || {}));
  }

  // ---- serialisation (RLE of the tile string) --------------------------------------------------
  Level.pack = function (L) {
    let s = '', prev = -1, run = 0;
    for (let i = 0; i <= L.tiles.length; i++) {
      const v = i < L.tiles.length ? L.tiles[i] : -2;
      if (v === prev && run < 99) { run++; continue; }
      if (prev >= 0) s += prev + (run > 1 ? run.toString(36) : '') + '.';
      prev = v; run = 1;
    }
    const o = Object.assign({}, L);
    o.tiles = s;
    return o;
  };
  Level.unpack = function (o) {
    const L = Object.assign({}, o);
    L.tiles = new Uint8Array(o.w * o.h);
    let i = 0;
    for (const tok of String(o.tiles).split('.')) {
      if (!tok) continue;
      const v = +tok[0];
      const run = tok.length > 1 ? parseInt(tok.slice(1), 36) : 1;
      for (let k = 0; k < run; k++) L.tiles[i++] = v;
    }
    return L;
  };

  // ---- training map ---------------------------------------------------------------------------
  Level.trainMap = function () {
    const L = Level.make(64, 24, 'lab');
    L.name = 'Laboratório de Treino';
    Level.ground(L, 0, 41, 18);
    Level.ground(L, 47, 63, 18);
    Level.fill(L, 10, 14, 15, 14, 2);
    Level.fill(L, 20, 11, 25, 11, 2);
    Level.ground(L, 30, 33, 16);
    Level.fill(L, 52, 14, 58, 14, 2);
    L.spawn = { x: 5 * T, y: 18 * T };
    L.spawns = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: (4 + i * 1.5) * T, y: 18 * T }));
    return L;
  };

  // ---- random course generator ------------------------------------------------------------------
  // Every chunk keeps gaps ≤ 4 tiles and steps ≤ 3 tiles so a healthy hamster can always make it.
  const HAZ_FLOOR = ['tacks', 'mousetrap', 'stove', 'wire', 'grater'];

  function chunkFlatHazard(L, x, gy, r, d) {
    const w = 7 + r.int(3);
    Level.ground(L, x, x + w - 1, gy);
    const type = r.pick(HAZ_FLOOR);
    onGround(L, type, x + 2 + r.int(Math.max(1, w - 5)), gy);
    if (d > 0.5 && r.chance(0.4)) onGround(L, 'bomb', x + w - 2, gy);
    return { w, gy };
  }
  function chunkGap(L, x, gy, r, d) {
    const gap = 2 + r.int(d > 0.4 ? 3 : 2);        // 2..4
    const land = 3 + r.int(2);
    Level.ground(L, x + gap, x + gap + land - 1, gy);
    const roll = r();
    if (d > 0.3 && roll < 0.35) L.obstacles.push({ type: 'saw', x: (x + gap / 2 - 1) * T, y: (gy - 5) * T, rot: 0, owner: 0 });
    else if (d > 0.5 && roll < 0.55) L.obstacles.push({ type: 'scissors', x: (x + gap / 2 - 1) * T, y: (gy - 5) * T, rot: 0, owner: 0 });
    return { w: gap + land, gy };
  }
  function chunkStairs(L, x, gy, r) {
    const up = gy > 9 && (gy > 15 || r.chance(0.5));
    const steps = 2 + r.int(2);
    let cx = x, g = gy;
    for (let i = 0; i < steps; i++) {
      const sw = 2 + r.int(2);
      g = up ? g - (1 + r.int(2)) : g + (1 + r.int(2));
      g = HR.clamp(g, 7, 19);
      Level.ground(L, cx, cx + sw - 1, g);
      cx += sw;
    }
    return { w: cx - x, gy: g };
  }
  function chunkPillars(L, x, gy, r) {
    const n = 2 + r.int(2);
    let cx = x;
    for (let i = 0; i < n; i++) {
      const gap = 2 + r.int(2);
      const pw = 1 + r.int(2);
      const ph = HR.clamp(gy + r.int(3) - 1, 7, 19);
      Level.ground(L, cx + gap, cx + gap + pw - 1, ph);
      cx += gap + pw;
    }
    const gap = 2 + r.int(2);
    Level.ground(L, cx + gap, cx + gap + 2, gy);
    return { w: cx + gap + 3 - x, gy };
  }
  function chunkPlanks(L, x, gy, r, d) {
    const n = 2 + r.int(2);
    let cx = x;
    for (let i = 0; i < n; i++) {
      const gap = 2 + r.int(2);
      const pw = 2 + r.int(2);
      const py = gy - 1 - r.int(2);
      Level.fill(L, cx + gap, py, cx + gap + pw - 1, py, 2);
      if (d > 0.6 && r.chance(0.3)) L.obstacles.push({ type: 'saw', x: (cx + gap) * T, y: (py - 4) * T, rot: 0, owner: 0 });
      cx += gap + pw;
    }
    const gap = 2 + r.int(2);
    Level.ground(L, cx + gap, cx + gap + 2, gy);
    return { w: cx + gap + 3 - x, gy };
  }
  function chunkTunnel(L, x, gy, r, d) {
    const w = 9 + r.int(3);
    Level.ground(L, x, x + w - 1, gy);
    const ceil = gy - 5;
    Level.fill(L, x + 1, 0, x + w - 2, ceil, 1);   // the ceiling joins the top: an overhang, not a floating slab
    if (r.chance(0.5)) L.obstacles.push({ type: 'press', x: (x + 3 + r.int(w - 6)) * T, y: (ceil + 1) * T, rot: 0, owner: 0 });
    else L.obstacles.push({ type: 'sawrail', x: (x + 2) * T, y: (gy - 2) * T, rot: 0, owner: 0, span: (w - 4) * T });
    if (d > 0.6 && r.chance(0.4)) onGround(L, 'tacks', x + w - 3, gy);
    return { w, gy };
  }
  function chunkBlender(L, x, gy, r) {
    const gap = 3;
    Level.ground(L, x, x, gy);
    Level.ground(L, x + gap + 1, x + gap + 3, gy);
    // the blender sits at the bottom of the pit: falling in is a smoothie
    L.obstacles.push({ type: 'blender', x: (x + 1) * T, y: (gy + 1) * T, rot: 0, owner: 0 });
    Level.ground(L, x + 1, x + gap, gy + 4);
    return { w: gap + 4, gy };
  }
  function chunkPresses(L, x, gy, r) {
    const w = 10;
    Level.ground(L, x, x + w - 1, gy);
    Level.fill(L, x + 1, 0, x + w - 2, gy - 7, 1);   // the press hall's ceiling: presses hang from it
    const n = 1 + r.int(2);
    for (let i = 0; i < n; i++) L.obstacles.push({ type: 'press', x: (x + 2 + i * 4) * T, y: (gy - 6) * T, rot: 0, owner: 0, phase: i * 0.7 + r() });
    return { w, gy };
  }
  function chunkSawRail(L, x, gy, r) {
    const w = 9 + r.int(3);
    Level.ground(L, x, x + w - 1, gy);
    L.obstacles.push({ type: 'sawrail', x: (x + 1) * T, y: (gy - 2) * T, rot: 0, owner: 0, span: (w - 3) * T, phase: r() });
    return { w, gy };
  }
  function chunkFan(L, x, gy, r) {
    // a fan on a shelf above the landing blows back across the gap at jump height (blades out of reach)
    const gap = 2 + r.int(2);
    Level.ground(L, x, x + 1, gy);
    const lx = x + 2 + gap;
    Level.ground(L, lx, lx + 6, gy);
    Level.fill(L, lx + 1, gy - 4, lx + 4, gy - 4, 2);   // a wall shelf (with brackets), not a floating brick
    onGround(L, 'fan', lx + 2, gy - 4, { rot: 2 });
    return { w: gap + 9, gy };
  }
  function chunkConveyor(L, x, gy, r) {
    const w = 8;
    Level.ground(L, x, x + w - 1, gy + 1);
    // the belt pushes back toward its start, where a stove may be waiting (flush with the floor)
    const stove = r.chance(0.5);
    L.obstacles.push({ type: 'conveyor', x: (x + (stove ? 2 : 1)) * T, y: gy * T, rot: 0, owner: 0, dir: -1, len: stove ? 6 : 6 });
    if (stove) onGround(L, 'stove', x, gy + 1, {});
    return { w, gy };
  }
  function chunkCat(L, x, gy, r) {
    const w = 8;
    Level.ground(L, x, x + w - 1, gy);
    onGround(L, 'catpaw', x + 3, gy, { rot: r.chance(0.5) ? 0 : 2 });
    return { w, gy };
  }
  function chunkToaster(L, x, gy, r) {
    const up = Math.min(3, gy - 7);
    Level.ground(L, x, x + 3, gy);
    onGround(L, 'toaster', x + 1, gy);
    Level.ground(L, x + 4, x + 7, gy - up);
    return { w: 8, gy: gy - up };
  }
  function chunkLaser(L, x, gy, r) {
    const w = 9;
    Level.ground(L, x, x + w - 1, gy);
    Level.ground(L, x + w - 2, x + w - 1, gy - 1);   // the emitter stands on this step
    L.obstacles.push({ type: 'laser', x: (x + w - 2) * T, y: (gy - 2) * T, rot: 2, owner: 0, phase: r(), len: (w - 3) * T });
    return { w, gy };
  }
  function chunkStapler(L, x, gy, r) {
    const w = 10;
    Level.ground(L, x, x + w - 1, gy);
    Level.ground(L, x + w - 2, x + w - 1, gy - 1);
    onGround(L, 'stapler', x + w - 2, gy - 1, { rot: 2 });
    return { w, gy: gy - 1 };
  }
  function chunkPin(L, x, gy, r) {
    // a ramp of steps going down with a rolling-pin dispenser at the top
    const w = 10;
    let g = gy;
    Level.ground(L, x, x + 2, g);
    onGround(L, 'pinroller', x, g, { rot: 0 });
    for (let i = 0; i < 3; i++) { g = Math.min(19, g + 1); Level.ground(L, x + 3 + i * 2, x + 4 + i * 2, g); }
    Level.ground(L, x + 9, x + 9, g);
    return { w, gy: g };
  }

  const CHUNKS = [
    { f: chunkFlatHazard, w: 3, min: 0 },
    { f: chunkGap, w: 3, min: 0 },
    { f: chunkStairs, w: 2, min: 0 },
    { f: chunkPillars, w: 2, min: 0.1 },
    { f: chunkPlanks, w: 2, min: 0.15 },
    { f: chunkTunnel, w: 2, min: 0.2 },
    { f: chunkBlender, w: 1.5, min: 0.2 },
    { f: chunkPresses, w: 2, min: 0.25 },
    { f: chunkSawRail, w: 2, min: 0.1 },
    { f: chunkFan, w: 1.5, min: 0.3 },
    { f: chunkConveyor, w: 1.2, min: 0.25 },
    { f: chunkCat, w: 1.5, min: 0.2 },
    { f: chunkToaster, w: 1, min: 0.3 },
    { f: chunkLaser, w: 1.5, min: 0.35 },
    { f: chunkStapler, w: 1.2, min: 0.35 },
    { f: chunkPin, w: 1, min: 0.4 },
  ];

  Level.genCourse = function (seed, difficulty) {
    const r = HR.rng(seed);
    const diff = difficulty === undefined ? 1 : difficulty;
    const nChunks = 9 + Math.round(diff * 3) + r.int(3);
    const H = 24;
    const W = 16 + nChunks * 14 + 16;
    const L = Level.make(W, H, Level.THEMES[r.int(Level.THEMES.length)]);
    L.seed = seed; L.name = 'Percurso #' + seed;
    let gy = 16;
    // a start line wide enough for 8 hamsters side by side (no one starts inside another), and nothing
    // that can reach it: the first hazard waits a few tiles past the line
    const START = 17, RUNWAY = 3;
    Level.ground(L, 0, START + RUNWAY - 1, gy);
    L.spawn = { x: 3 * T, y: gy * T };
    L.spawns = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: (1.6 + i * 1.95) * T, y: gy * T }));
    let x = START + RUNWAY;
    let last = -1;
    for (let i = 0; i < nChunks; i++) {
      // gets harder along the course, but an easy course stays easy (Fácil ends where Médio starts to bite)
      const d = Math.min(1, diff * 0.55 + (i / nChunks) * 0.45 * (0.4 + diff));
      let tot = 0;
      const pool = CHUNKS.filter((c, idx) => d >= c.min && idx !== last);
      for (const c of pool) tot += c.w;
      let pick = r() * tot, ch = pool[0];
      for (const c of pool) { pick -= c.w; if (pick <= 0) { ch = c; break; } }
      last = CHUNKS.indexOf(ch);
      const res = ch.f(L, x, gy, r, d);
      x += res.w; gy = res.gy;
    }
    // finish platform with the exit hole
    const fy = gy;
    Level.ground(L, x, Math.min(W - 1, x + 12), fy);
    L.goal = { x: (x + 6) * T, y: (fy - 3) * T, w: 2 * T, h: 3 * T };
    L.w = Math.min(W, x + 13);
    L.tiles = trim(L.tiles, W, H, L.w);
    L.killY = H * T + 48;
    L.protect = [{ x: 0, y: 0, w: (START + 2) * T, h: H * T }];
    tidyObstacles(L);
    decorate(L, r);
    return L;
  };

  // Last pass over a generated course: drop obstacles that would look (or play) broken — reaching a
  // protected zone (the start line), overlapping another obstacle, buried in solid tiles, or a floor
  // hazard with nothing under it. Hanging hazards (saw, scissors, press) get their mounts when drawn.
  const FLOOR_TYPES = { tacks: 1, mousetrap: 1, stove: 1, wire: 1, grater: 1, bomb: 1, catpaw: 1, toaster: 1, fan: 1, stapler: 1, pinroller: 1, laser: 1 };
  function tidyObstacles(L) {
    if (!HR.OB) return;
    const fake = { level: L, obs: [], hams: [], items: [], proj: [], t: 0, env: { solids: [], lines: [] } };
    const kept = [];
    Object.defineProperty(L, 'dropped', { value: [], enumerable: false, configurable: true });   // for checks; not sent over the network
    for (const o of L.obstacles) {
      let why = null;
      const tmp = HR.OB.temp(o.type, o.x, o.y, o.rot, { span: o.span, len: o.len, phase: o.phase, dir: o.dir });
      const fp = HR.OB.footprint(tmp);
      const reach = HR.OB.reachBox(tmp, fake);
      const box = fp;
      for (const p of L.protect || []) if (HR.rectsOverlap(reach, p)) why = 'protect';
      if (!why) for (const k of kept) {
        if (o.type === 'sawrail' || k.o.type === 'sawrail') continue;   // a floor hazard under the rail is a fair double trap
        if (HR.rectsOverlap({ x: box.x + 1, y: box.y + 1, w: box.w - 2, h: box.h - 2 }, k.box)) { why = 'overlap ' + k.o.type; break; }
      }
      if (!why && o.type !== 'blender' && o.type !== 'conveyor') {
        for (let ty = Math.floor((fp.y + 2) / T); ty <= Math.floor((fp.y + fp.h - 3) / T) && !why; ty++)
          for (let tx = Math.floor((fp.x + 2) / T); tx <= Math.floor((fp.x + fp.w - 3) / T); tx++) if (Level.get(L, tx, ty) === 1) { why = 'buried'; break; }
      }
      if (!why && FLOOR_TYPES[o.type]) {
        const by = Math.floor((fp.y + fp.h + 1) / T);
        let under = 0;
        for (let tx = Math.floor(fp.x / T); tx <= Math.floor((fp.x + fp.w - 1) / T); tx++) { const t = Level.get(L, tx, by); if (t === 1 || t === 2) under++; }
        if (!under) why = 'floating';
      }
      if (why) L.dropped.push(o.type + ' @' + Math.round(o.x / T) + ',' + Math.round(o.y / T) + ': ' + why);
      else kept.push({ o, box });
    }
    L.obstacles = kept.map((k) => k.o);
  }
  Level.tidyObstacles = tidyObstacles;

  function trim(tiles, W, H, w2) {
    const out = new Uint8Array(w2 * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < w2; x++) out[y * w2 + x] = tiles[y * W + x];
    return out;
  }

  // Cosmetic decor anchored to ground tops (crumbs, cups, screws, books…), picked by theme.
  function decorate(L, r) {
    for (let x = 1; x < L.w - 1; x++) {
      for (let y = 1; y < L.h; y++) {
        if (Level.get(L, x, y) === 1 && Level.get(L, x, y - 1) === 0) {
          if (r.chance(0.12)) L.decor.push({ k: r.int(6), x: x * T + r.int(10), y: y * T });
          break;
        }
      }
    }
  }

  // ---- Party Run base maps -------------------------------------------------------------------
  Level.PARTY_MAPS = [
    { name: 'Bancada da Cozinha', theme: 'kitchen' },
    { name: 'Prateleiras da Oficina', theme: 'workshop' },
    { name: 'Pia do Laboratório', theme: 'lab' },
  ];
  Level.partyMap = function (index) {
    index = ((index % 3) + 3) % 3;
    const H = 26;
    let L;
    if (index === 0) {
      L = Level.make(58, H, 'kitchen');
      Level.ground(L, 0, 9, 18);
      Level.ground(L, 14, 17, 17);
      Level.ground(L, 22, 25, 16);
      Level.ground(L, 30, 33, 17);
      Level.ground(L, 38, 41, 16);
      Level.ground(L, 46, 57, 17);
      L.spawn = { x: 3 * T, y: 18 * T };
      L.goal = { x: 52 * T, y: 14 * T, w: 2 * T, h: 3 * T };
    } else if (index === 1) {
      L = Level.make(56, H, 'workshop');
      Level.ground(L, 0, 8, 20);
      Level.fill(L, 12, 18, 16, 18, 2);
      Level.fill(L, 19, 15, 23, 15, 2);
      Level.fill(L, 27, 13, 31, 13, 2);
      Level.fill(L, 35, 11, 39, 11, 2);
      Level.ground(L, 30, 33, 21);
      Level.fill(L, 43, 9, 55, 9, 1);
      Level.fill(L, 43, 10, 55, 10, 1);
      L.spawn = { x: 3 * T, y: 20 * T };
      L.goal = { x: 51 * T, y: 6 * T, w: 2 * T, h: 3 * T };
    } else {
      L = Level.make(60, H, 'lab');
      Level.ground(L, 0, 10, 16);
      // the sink: a deep basin with a drain (the void) in the middle
      Level.ground(L, 11, 12, 21);
      Level.ground(L, 13, 22, 23);
      Level.ground(L, 27, 36, 23);
      Level.ground(L, 37, 38, 20);
      Level.ground(L, 39, 41, 17);
      Level.fill(L, 17, 12, 20, 12, 2);
      Level.fill(L, 29, 12, 32, 12, 2);
      Level.ground(L, 45, 48, 15);
      Level.ground(L, 52, 59, 16);
      L.spawn = { x: 3 * T, y: 16 * T };
      L.goal = { x: 55 * T, y: 13 * T, w: 2 * T, h: 3 * T };
    }
    L.name = Level.PARTY_MAPS[index].name;
    L.spawns = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: L.spawn.x - 1.2 * T + i * 0.85 * T, y: L.spawn.y }));
    L.protect = [
      { x: L.spawn.x - 3 * T, y: L.spawn.y - 5 * T, w: 9 * T, h: 5 * T },
      { x: L.goal.x - T, y: L.goal.y - T, w: L.goal.w + 2 * T, h: L.goal.h + T },
    ];
    decorate(L, HR.rng(index + 77));
    return L;
  };

  // ---- Almond race map ------------------------------------------------------------------------
  Level.almondMap = function (seed, randomHazards) {
    const r = HR.rng(seed || 1);
    const L = Level.make(76, 26, 'kitchen');
    L.name = 'Despensa Proibida'; L.seed = seed;
    // floor with a couple of pits; the cage sits in the middle
    Level.ground(L, 0, 13, 19);
    Level.ground(L, 18, 57, 19);
    Level.ground(L, 62, 75, 19);
    // shelves on both sides: staircases of planks, each step at most 3 tiles up
    Level.fill(L, 4, 16, 10, 16, 2);
    Level.fill(L, 1, 13, 6, 13, 2);
    Level.fill(L, 6, 10, 12, 10, 2);
    Level.ground(L, 0, 1, 10);
    Level.fill(L, 65, 16, 71, 16, 2);
    Level.fill(L, 69, 13, 74, 13, 2);
    Level.fill(L, 63, 10, 69, 10, 2);
    Level.ground(L, 74, 75, 10);
    Level.fill(L, 21, 16, 26, 16, 2);
    Level.fill(L, 49, 16, 54, 16, 2);
    Level.fill(L, 14, 13, 17, 13, 2);
    Level.fill(L, 58, 13, 61, 13, 2);
    L.cage = { x: 32 * T, y: 15 * T, w: 12 * T, h: 4 * T };
    L.spawn = { x: 38 * T, y: 19 * T };
    L.spawns = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: (34.5 + i * 1) * T, y: 19 * T }));
    L.almondSpots = [
      { x: 9 * T, y: 10 * T }, { x: 7 * T, y: 10 * T }, { x: 1 * T, y: 10 * T }, { x: 3 * T, y: 13 * T },
      { x: 15 * T + 8, y: 13 * T }, { x: 23 * T, y: 16 * T }, { x: 7 * T, y: 16 * T }, { x: 9 * T, y: 19 * T },
      { x: 67 * T, y: 10 * T }, { x: 69 * T, y: 10 * T }, { x: 75 * T, y: 10 * T }, { x: 73 * T, y: 13 * T },
      { x: 60 * T + 8, y: 13 * T }, { x: 53 * T, y: 16 * T }, { x: 69 * T, y: 16 * T }, { x: 67 * T, y: 19 * T },
    ];
    L.hazardSlots = [
      { x: 15, gy: 26, type: 'blender' }, { x: 59, gy: 26, type: 'blender' },
      { x: 7, gy: 19 }, { x: 11, gy: 19 }, { x: 22, gy: 19 }, { x: 27, gy: 19 }, { x: 48, gy: 19 }, { x: 53, gy: 19 },
      { x: 65, gy: 19 }, { x: 69, gy: 19 },
    ];
    L.protect = [{ x: L.cage.x - 2 * T, y: L.cage.y - 3 * T, w: L.cage.w + 4 * T, h: L.cage.h + 3 * T }];
    // the pits under the gaps get blenders
    L.obstacles.push({ type: 'blender', x: 14 * T, y: 22 * T, rot: 0, owner: 0 });
    L.obstacles.push({ type: 'blender', x: 58 * T, y: 22 * T, rot: 0, owner: 0 });
    Level.ground(L, 14, 17, 25);
    Level.ground(L, 58, 61, 25);
    if (randomHazards) {
      const pool = ['tacks', 'mousetrap', 'stove', 'wire', 'catpaw', 'bomb', 'grater'];
      for (const s of L.hazardSlots) {
        if (s.type) continue;
        if (r.chance(0.75)) onGround(L, r.pick(pool), s.x, s.gy, { rot: r.chance(0.5) ? 0 : 2 });
      }
      L.obstacles.push({ type: 'saw', x: 6 * T, y: 5 * T, rot: 0, owner: 0 });
      L.obstacles.push({ type: 'saw', x: 68 * T, y: 5 * T, rot: 0, owner: 0 });
      L.obstacles.push({ type: 'press', x: 24 * T, y: 9 * T, rot: 0, owner: 0 });
      L.obstacles.push({ type: 'press', x: 50 * T, y: 9 * T, rot: 0, owner: 0, phase: 0.5 });
    }
    decorate(L, r);
    return L;
  };
})(typeof window !== 'undefined' ? window : globalThis);
