// Hamsterrível — bots. A navigation graph is built from the level (tiles, placed pieces, cage lines,
// tubes and the ladder). Jump edges are validated by simulating the real jump physics (wall slides
// and ceiling bonks included). Bots path with Dijkstra, probe hazards ahead in time before each
// move, wait for their moment (or don't: that is the difficulty), and behave per mode.
// Runs only on the host. Pure logic: no DOM.
(function (root) {
  'use strict';
  const HR = root.HR;
  const C = HR.C, T = C.TILE, DT = C.DT;
  const Bot = HR.Bot = {};

  const DIFF = {
    easy: { react: 0.35, ignore: 0.25, err: 9, aggro: 0.1, patience: 1.2, nice: 0.5 },
    normal: { react: 0.18, ignore: 0.08, err: 4, aggro: 0.22, patience: 2.2, nice: 0.35 },
    hard: { react: 0.08, ignore: 0.02, err: 1, aggro: 0.4, patience: 3.2, nice: 0.2 },
  };
  Bot.DIFF = DIFF;
  const STATIC_FLOOR = new Set(['tacks', 'mousetrap', 'grater', 'stove', 'wire', 'catpaw', 'toaster']);
  const PAIN = new Set(['tacks']);   // hurts a bit, nothing worse (the wire stuns, and stunned hamsters end up in saws)

  // ---- tiny binary heap ------------------------------------------------------------------------
  function Heap() { this.k = []; this.v = []; }
  Heap.prototype.push = function (key, val) {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; }
  };
  Heap.prototype.pop = function () {
    const k = this.k, v = this.v; const top = v[0], n = k.length - 1;
    k[0] = k[n]; v[0] = v[n]; k.pop(); v.pop();
    let i = 0;
    for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < n && k[l] < k[m]) m = l; if (r < n && k[r] < k[m]) m = r; if (m === i) break; [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m; }
    return top;
  };

  // =========================================================================================
  // NAVIGATION GRAPH
  // =========================================================================================
  function navKey(world) {
    let k = (world.levelVersion || 0) + ':' + world.level.w + ':' + world.level.h;
    for (const o of world.obs) {
      const d = HR.OB.defs[o.type];
      if (d && d.solids) k += ',' + o.id + (o.type === 'fallplat' && o.s.st !== 'ok' && o.s.st !== 'shake' ? 'g' : '');
    }
    return k + (world.lobby ? ':cage' : '');
  }
  Bot.nav = function (world) {
    const key = navKey(world);
    if (world._nav && world._nav.key === key) return world._nav;
    world._nav = buildNav(world);
    world._nav.key = key;
    return world._nav;
  };

  // Static solid boxes from obstacles (moving press plates and falling biscuits excluded).
  function obstacleSolids(world, extra) {
    const out = [];
    for (const o of world.obs.concat(extra || [])) {
      const d = HR.OB.defs[o.type];
      if (!d || !d.solids) continue;
      if (o.type === 'fallplat' && o.s.st !== 'ok' && o.s.st !== 'shake') continue;
      let list;
      try { list = d.solids(o, world) || []; } catch (e) { continue; }
      if (o.type === 'press') list = list.slice(0, 1);
      for (const s of list) out.push({ x: s.x, y: s.y, w: s.w, h: s.h, oneway: !!s.oneway, type: o.type });
    }
    return out;
  }

  // Per-column standable surfaces plus the blocking grid used for headroom and jump arcs.
  function surfaces(world, extra) {
    const L = world.level, W = L.w, H = L.h;
    const block = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) block[i] = L.tiles[i] === 1 ? 1 : 0;
    const cols = [];
    for (let x = 0; x < W; x++) cols.push([]);
    for (let x = 0; x < W; x++) for (let y = 1; y < H; y++) {
      const t = L.tiles[y * W + x];
      if ((t === 1 || t === 2) && L.tiles[(y - 1) * W + x] === 0) cols[x].push({ y: y * T, src: 'tile' });
    }
    // one-way tops: you land on them from above and can drop through them (hold down)
    const ow = [];
    for (let x = 0; x < W; x++) { ow.push([]); for (let y = 1; y < H; y++) if (L.tiles[y * W + x] === 2 && L.tiles[(y - 1) * W + x] !== 2) ow[x].push(y * T); }
    // obstacle bodies block pixel-precisely (a fan base is 8 px tall, not a whole tile)
    const rects = [];
    for (let x = 0; x < W; x++) rects.push([]);
    for (const s of obstacleSolids(world, extra)) {
      const x0 = Math.max(0, Math.floor(s.x / T)), x1 = Math.min(W - 1, Math.floor((s.x + s.w - 1) / T));
      for (let x = x0; x <= x1; x++) {
        const ov = Math.min(s.x + s.w, (x + 1) * T) - Math.max(s.x, x * T);
        if (ov >= 8) cols[x].push({ y: s.y, src: s.type });
        if (!s.oneway) rects[x].push(s); else ow[x].push(s.y);
      }
    }
    if (world.lobby && world.env) {
      for (const ln of world.env.lines || []) {
        const xa = Math.min(ln.x1, ln.x2), xb = Math.max(ln.x1, ln.x2);
        for (let x = Math.max(0, Math.floor(xa / T)); x <= Math.min(W - 1, Math.floor(xb / T)); x++) {
          const cx = HR.clamp(x * T + 8, xa, xb);
          const k = xb > xa ? (cx - ln.x1) / (ln.x2 - ln.x1) : 0;
          cols[x].push({ y: ln.y1 + (ln.y2 - ln.y1) * k, src: 'line' });
        }
      }
    }
    const blocked = (px, py) => {
      const tx = Math.floor(px / T), ty = Math.floor(py / T);
      if (tx < 0 || tx >= W) return true;
      for (const r of rects[tx]) if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return true;
      if (ty < 0 || ty >= H) return false;
      return block[ty * W + tx] === 1;
    };
    // keep surfaces with headroom, merge near duplicates
    for (let x = 0; x < W; x++) {
      const cx = x * T + 8;
      const top = 13 * HR.Ham.K;
      const list = cols[x].filter((s) => !blocked(cx, s.y - 2) && !blocked(cx, s.y - top) && !blocked(cx, s.y - top / 2)).sort((a, b) => a.y - b.y);
      const out = [];
      for (const s of list) if (!out.length || s.y - out[out.length - 1].y > 4) out.push(s);
      cols[x] = out;
    }
    blocked.ow = ow;
    // wind (fans) bends jump arcs: the simulator applies it like the world does
    blocked.forces = [];
    for (const o of world.obs.concat(extra || [])) {
      const d = HR.OB.defs[o.type];
      if (d && d.forces) { try { for (const f of d.forces(o, world)) blocked.forces.push(f); } catch (e) { /* ignore */ } }
    }
    return { cols, blocked, W, H };
  }
  Bot.surfaces = surfaces;
  Bot.sim = sim;

  // Simulated jump (or walk-off when vy0 = 0) with air steering toward xT, wall slides and ceiling bonks.
  function sim(blocked, x0, y0, vx0, vy0, hold, xT, yLand, spd) {
    let x = x0, y = y0, vx = vx0, vy = vy0, t = 0, held = vy0 < 0;
    const vmax = C.RUN * (spd || 1);
    const pts = [];
    const k = HR.Ham.K, hw = 10 * k, top = 13 * k;
    const bodyHit = (bx, by) => blocked(bx - hw, by - 2) || blocked(bx + hw, by - 2) || blocked(bx - hw, by - top) || blocked(bx + hw, by - top) || blocked(bx, by - top - k) || (k > 1.2 && (blocked(bx - hw, by - top / 2) || blocked(bx + hw, by - top / 2)));
    if (bodyHit(x0, y0 - 1)) return null;   // can't even stand there
    for (let i = 0; i < 100; i++) {
      if (held && t >= Math.max(hold, C.JUMP_MIN_HOLD)) { if (vy < 0) vy *= C.JUMP_CUT; held = false; }
      if (vy >= 0) held = false;
      vy = Math.min(C.MAX_FALL, vy + C.G * DT);
      // the bot steers like follow(): full stick toward the target, nothing inside 3 px; the controller
      // brakes gently with no stick (120 px/s²) and hard when the stick is reversed
      const want = xT - x, mx = Math.abs(want) > 3 ? Math.sign(want) : 0;
      if (mx !== 0) vx = HR.approach(vx, mx * vmax, (Math.sign(vx) === mx && Math.abs(vx) > vmax ? 140 : C.ACC_AIR) * DT);
      else vx = HR.approach(vx, 0, 120 * DT);
      for (const f of blocked.forces || []) {
        if (x + 10 > f.x && x - 10 < f.x + f.w && y > f.y && y - 18 < f.y + f.h) { vx += f.fx * DT; vy += f.fy * DT; if (f.fy < 0 && f.maxUp && vy < -f.maxUp) vy = -f.maxUp; }
      }
      let nx = x + vx * DT;
      if (bodyHit(nx, y)) { nx = x; vx = 0; }
      let ny = y + vy * DT;
      if (bodyHit(nx, ny)) {
        if (vy < 0) { ny = y; vy = 0; }
        else { pts.push({ x: nx, y, t: t + DT }); return Math.abs(nx - xT) <= 12 && Math.abs(y - yLand) <= 10 ? { pts, t: t + DT } : null; }   // landed on something solid
      }
      if (vy > 0 && blocked.ow) {
        let sy = Infinity;
        for (const fx of [nx - 8 * k, nx + 8 * k]) { const c = blocked.ow[Math.floor(fx / T)]; if (c) for (const oy of c) if (y <= oy && ny >= oy && oy < sy) sy = oy; }
        if (sy < Infinity) { pts.push({ x: nx, y: sy, t: t + DT }); return Math.abs(nx - xT) <= 12 && Math.abs(sy - yLand) <= 10 ? { pts, t: t + DT } : null; }
      }
      x = nx; y = ny; t += DT;
      if (i % 2 === 0) pts.push({ x, y, t });
      if (vy > 0 && y >= yLand) return Math.abs(x - xT) <= 12 ? { pts, t } : null;
    }
    return null;
  }

  // The hamster's side profile for hazard checks (feet at q): a narrow bottom (paws, belly, bum) and a
  // wide top (head ~17 px ahead, bum and tail ~16 behind, ears). dir 0 = could face either way.
  function bodyRects(x, y, dir) {
    const k = HR.Ham.K;
    const fw = (dir < 0 ? 16 : 18) * k, bk = (dir > 0 ? 16 : 18) * k;
    const lf = (dir < 0 ? 13 : 11) * k, lb = (dir > 0 ? 13 : 11) * k;
    if (dir === 0) return [{ x: x - 13 * k, y: y - 6 * k, w: 26 * k, h: 6 * k }, { x: x - 18 * k, y: y - 21 * k, w: 36 * k, h: 15 * k }];
    return [{ x: x - (dir > 0 ? lb : lf), y: y - 6 * k, w: lb + lf, h: 6 * k }, { x: x - (dir > 0 ? bk : fw), y: y - 21 * k, w: fw + bk, h: 15 * k }];
  }
  function bodyOver(x, y, z, m, dir) {
    for (const b of bodyRects(x, y, dir)) if (b.x < z.x + z.w + m && b.x + b.w > z.x - m && b.y < z.y + z.h + m && b.y + b.h > z.y - m) return true;
    return false;
  }

  function buildNav(world, extra) {
    const S = surfaces(world, extra);
    const { cols, blocked, W } = S;
    // forbidden zones (blender jars) and penalties (static floor hazards, other hazards)
    const forbid = [], pens = [];
    for (const o of world.obs) {
      const d = HR.OB.defs[o.type];
      if (!d || d.cat !== 'hazard') continue;
      const fp = HR.OB.footprint(o);
      if (o.type === 'blender') forbid.push({ x: fp.x - 2, y: fp.y - 6, w: fp.w + 4, h: fp.h + 10 });
      else if (!fixedZones(o, world)) pens.push({ x: fp.x - 4, y: fp.y - 10, w: fp.w + 8, h: fp.h + 18, p: 3 });
    }
    const inR = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    // zones of always-there hazards: standing in one costs a lot, jump arcs must clear them
    const fixed = [];
    for (const o of world.obs) {
      const fz = HR.OB.defs[o.type] && HR.OB.defs[o.type].cat === 'hazard' ? fixedZones(o, world) : null;
      if (fz) for (const z of fz) fixed.push(z.shape === 'circle' ? { x: z.x - z.r, y: z.y - z.r, w: z.r * 2, h: z.r * 2, p: PAIN.has(o.type) ? 14 : 45 } : { x: z.x, y: z.y, w: z.w, h: z.h, p: PAIN.has(o.type) ? 14 : 45 });
    }
    // body: paws and bum near the floor, head (~17 px ahead) and bum/tail (~16 behind) higher up
    const arcHits = (pts, dir) => {
      if (!fixed.length || !pts) return false;
      for (const q of pts) for (const z of fixed) if (bodyOver(q.x, q.y, z, 0, dir)) return true;
      return false;
    };
    const nodes = [], col = [];
    for (let x = 0; x < W; x++) {
      col.push([]);
      for (const s of cols[x]) {
        const px = x * T + 8;
        if (forbid.some((r) => inR(r, px, s.y))) continue;
        let pen = 0;
        for (const r of pens) if (inR(r, px, s.y)) pen += r.p;
        for (const z of fixed) if (bodyOver(px, s.y, z, 1, 0)) pen += z.p;
        const n = { id: nodes.length, x, y: s.y, px, pen, src: s.src, e: [] };
        nodes.push(n); col[x].push(n.id);
      }
    }
    const nav = { nodes, col, W, H: S.H, blocked };
    const hasSurfNear = (cx, y) => cx >= 0 && cx < W && col[cx].some((id) => Math.abs(nodes[id].y - y) <= 4);
    for (const a of nodes) {
      for (let dx = -6; dx <= 6; dx++) {
        const cx = a.x + dx;
        if (cx < 0 || cx >= W) continue;
        const dir = Math.sign(dx);
        for (const bi of col[cx]) {
          if (bi === a.id) continue;
          const b = nodes[bi];
          const rise = a.y - b.y, adx = Math.abs(dx);
          if (adx === 1 && Math.abs(rise) <= 4) { a.e.push({ to: b.id, k: 'walk', c: 1 + b.pen }); continue; }
          if (rise > 56) continue;
          // drop through the one-way we stand on (hold down)
          if (rise < -4 && adx <= 1 && blocked.ow[a.x] && blocked.ow[a.x].some((oy) => Math.abs(oy - a.y) < 3)) {
            const r = sim(blocked, a.px, a.y + 3, 0, 0, 0, b.px, b.y);
            if (r) { a.e.push({ to: b.id, k: 'fall', c: 1.5 + (-rise) / 80 + b.pen, pts: r.pts }); continue; }
          }
          if (dx === 0 && rise < 0) continue;
          // walk off the edge
          if (rise < -4 && dx !== 0 && !hasSurfNear(a.x + dir, a.y)) {
            const r = sim(blocked, a.px + dir * 13 * HR.Ham.K, a.y, dir * C.RUN * 0.8, 0, 0, b.px, b.y);
            if (r) { a.e.push({ to: b.id, k: 'drop', c: 1 + adx * 0.8 + (-rise) / 80 + b.pen, pts: r.pts }); continue; }
          }
          // jump: take-off spot and how long to hold the button (full, medium, low) so the arc clears
          // the always-there hazards (a saw over a gap wants a low jump); a short hop is kept as a variant
          let x0 = 0, full = null, dirty = true, hold = 0.5;
          for (const hd of [0.5, 0.25, 0.15]) {
            for (const off of dx === 0 ? [0] : [6, 0, -5, -10]) {
              const r = sim(blocked, a.px + dir * off, a.y, dir * C.RUN * 0.6, -C.JUMP, hd, b.px, b.y);
              if (!r) continue;
              const bad = arcHits(r.pts, dir);
              if (!full || (dirty && !bad)) { full = r; x0 = a.px + dir * off; dirty = bad; hold = hd; }
              if (!bad) break;
            }
            if (full && !dirty) break;
          }
          if (!full) continue;
          let hop = adx <= 3 && rise <= 20 ? sim(blocked, x0, a.y, dir * C.RUN * 0.6, -C.JUMP, 0.08, b.px, b.y) : null;
          if (hop && arcHits(hop.pts, dir)) hop = null;
          a.e.push({ to: b.id, k: 'jump', c: 2 + adx * 0.9 + Math.max(0, rise) / 24 + b.pen + (dirty ? 30 : 0), x0, hold, pts: full.pts, hop: hop ? hop.pts : null });
        }
      }
    }
    // cage: tubes and the ladder are links between floors
    if (world.lobby) {
      for (const s of world.lobby.st) {
        if (s.type === 'tube') {
          const p0 = HR.Lobby.pointAt(s, 0), p1 = HR.Lobby.pointAt(s, s.len);
          const a = nodeAt(nav, p0.x, p0.y + 2, 14), b = nodeAt(nav, p1.x, p1.y + 2, 14);
          if (a >= 0 && b >= 0) {
            nodes[a].e.push({ to: b, k: 'tube', id: s.id, end: 0, ex: p0.x, c: 4 + s.len / 60 });
            nodes[b].e.push({ to: a, k: 'tube', id: s.id, end: 1, ex: p1.x, c: 4 + s.len / 60 });
          }
        } else if (s.type === 'ladder') {
          const a = nodeAt(nav, s.x + s.w / 2, s.y + s.h, 14), b = nodeAt(nav, s.x + s.w + 6, s.y + 4, 16);
          if (a >= 0 && b >= 0) nodes[a].e.push({ to: b, k: 'ladder', ex: s.x + s.w / 2, c: 5 });
        }
      }
    }
    return nav;
  }
  Bot.buildNav = buildNav;

  function nodeAt(nav, x, y, maxDy) {
    const c0 = Math.floor(x / T);
    let best = -1, bd = maxDy === undefined ? 10 : maxDy;
    for (const c of [c0, c0 - 1, c0 + 1]) {
      if (c < 0 || c >= nav.W) continue;
      for (const id of nav.col[c]) {
        const d = Math.abs(nav.nodes[id].y - y) + (c === c0 ? 0 : 4);
        if (d <= bd) { bd = d; best = id; }
      }
    }
    return best;
  }
  Bot.nodeAt = nodeAt;

  function dijkstra(nav, start) {
    const n = nav.nodes.length;
    const dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1);
    if (start < 0) return { dist, prev };
    dist[start] = 0;
    const h = new Heap();
    h.push(0, start);
    while (h.k.length) {
      const u = h.pop();
      const du = dist[u];
      for (const e of nav.nodes[u].e) {
        const nd = du + e.c;
        if (nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = u; h.push(nd, e.to); }
      }
    }
    return { dist, prev };
  }
  Bot.dijkstra = dijkstra;

  function nodesIn(nav, r, pad) {
    pad = pad || 0;
    const out = [];
    for (let x = Math.max(0, Math.floor((r.x - pad) / T)); x <= Math.min(nav.W - 1, Math.floor((r.x + r.w + pad) / T)); x++) {
      for (const id of nav.col[x]) { const n = nav.nodes[id]; if (n.y >= r.y - pad && n.y <= r.y + r.h + pad + 4) out.push(id); }
    }
    return out;
  }
  Bot.nodesIn = nodesIn;

  // Can a healthy hamster get from the spawn to the goal? (used by tests and placement)
  Bot.pathExists = function (world, from, rect) {
    const nav = Bot.nav(world);
    const s = nodeAt(nav, from.x, from.y, 24);
    const { dist } = dijkstra(nav, s);
    return nodesIn(nav, rect, 6).some((id) => dist[id] < Infinity);
  };

  // =========================================================================================
  // BRAIN
  // =========================================================================================
  function state(p) {
    const d = DIFF[p.botDiff] || DIFF.normal;
    let seed = (p.id * 2654435761) >>> 0;
    const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    return { d, r, t: 0, nJump: 0, nBite: 0, nGrab: 0, nUp: 0, path: null, pi: 0, node: -1, planT: 0, holdT: 0, grabHold: false, grabTap: 0,
      waitT: 0, commitT: 0, progT: 0, lastPi: 0, stuckN: 0, goalKey: '', act: null, actT: 0, wanderT: 0, interT: 0, ghostT: 0, upHold: false };
  }

  Bot.think = function (world, h, p) {
    const bs = p.bs && p.bs.world === world ? p.bs : (p.bs = Object.assign(state(p), { world }));
    const out = { mx: 0, my: 0, jump: false, bite: false, grab: false, up: false, down: false, nJump: 0, nBite: 0, nGrab: 0, nUp: 0, cx: 0, cy: 0, nClick: 0, nRot: 0, seq: 0 };
    if (h) {
      bs.t += DT;
      if (h.dead) ghost(world, h, bs, out);
      else if (h.frozen || (h.inside && !h.station) || h.finished) { /* waiting */ }
      else if (h.carriedBy || h.grabbedBy) { if (bs.t > (bs.strT || 0)) { bs.nJump++; bs.strT = bs.t + 0.12 + bs.r() * 0.25; } }
      else if (h.station) station(world, h, bs, out);
      else brain(world, h, p, bs, out);
      if (bs.grabTap > 0) { bs.grabTap--; out.grab = true; }
      if (bs.grabHold) out.grab = true;
    }
    out.nJump = bs.nJump; out.nBite = bs.nBite; out.nGrab = bs.nGrab; out.nUp = bs.nUp;
    return out;
  };

  function brain(world, h, p, bs, out) {
    const nav = Bot.nav(world);
    if (h.onGround) { const n = nodeAt(nav, h.x, h.y, 8); if (n >= 0) bs.node = n; }
    if (bs.node < 0) bs.node = nodeAt(nav, h.x, h.y, 64);
    const mode = world.mode ? world.mode.id : 'cage';
    const goals = chooseGoals(world, h, p, bs, mode, nav);
    if (!goals) { out.mx = 0; return; }
    const key = goals.key;
    if (key !== bs.goalKey || bs.t >= bs.planT || bs.replan || !bs.path) {
      if (key !== bs.goalKey) { bs.bestCost = undefined; bs.piT = bs.t; }
      plan(nav, bs, goals);
      bs.goalKey = key; bs.planT = bs.t + 0.6 + bs.r() * 0.3; bs.replan = false;
    }
    const st = follow(world, h, bs, nav, out, goals); bs.lastSt = st;
    if (st === 'arrived' && goals.onArrive) goals.onArrive(out);
    interact(world, h, p, bs, out, mode);
    reflexes(world, h, bs, out);
    // stuck: no path progress for a while → hop and re-plan
    if (bs.pi !== bs.lastPi || !bs.path || bs.pi >= bs.path.length || bs.waitT > 0) { bs.lastPi = bs.pi; bs.progT = bs.t; }
    if (bs.t - bs.progT > 2.4) { bs.nJump++; bs.holdT = 0.4; bs.replan = true; bs.progT = bs.t; bs.stuckN++; if (bs.stuckN > 2) { bs.node = -1; bs.stuckN = 0; } }
  }

  function plan(nav, bs, goals) {
    const { dist, prev } = dijkstra(nav, bs.node);
    let best = -1, bc = Infinity;
    for (const g of goals.list) {
      const ids = g.w !== undefined ? nodesIn(nav, g, 4) : nodesIn(nav, { x: g.x - 10, y: g.y - 22, w: 20, h: 26 });
      for (const id of ids) { const c = dist[id] + (g.bias || 0); if (c < bc) { bc = c; best = id; } }
    }
    bs.reach = best >= 0 && bc < Infinity;
    // progress = the cost still to go shrinking (used to notice a bot stuck dithering in one place)
    if (bs.reach && !(bc > (bs.bestCost === undefined ? Infinity : bs.bestCost) - 1.5)) { bs.bestCost = bc; bs.piT = bs.t; }
    if (!bs.reach) {
      // no way there (yet): go as close as possible and try something brave
      const g = goals.list[0];
      const gx = g.w !== undefined ? g.x + g.w / 2 : g.x, gy = g.w !== undefined ? g.y + g.h : g.y;
      let bd = Infinity;
      for (let i = 0; i < nav.nodes.length; i++) if (dist[i] < Infinity) { const n = nav.nodes[i]; const d = Math.abs(n.px - gx) + Math.abs(n.y - gy) * 0.5; if (d < bd) { bd = d; best = i; } }
    }
    const path = [];
    for (let v = best; v >= 0; v = prev[v]) { path.push(v); if (path.length > 2000) break; }
    path.reverse();
    bs.path = path.length ? path : null; bs.pi = 1;
  }

  // ---- threat model: does an obstacle hurt a hamster body standing at q (feet) `a` seconds from now?
  const BOX = (q) => { const k = HR.Ham.K; return { x: q.x - 18 * k, y: q.y - 21 * k, w: 36 * k, h: 21 * k }; };   // bounding box: head either side (it turns in the air), ears included
  const ovB = (q, z, m) => bodyRects(q.x, q.y, 0).some((b) => ovZ(b, z, m));   // the real profile
  const ovR = (b, z, m) => b.x < z.x + z.w + m && b.x + b.w > z.x - m && b.y < z.y + z.h + m && b.y + b.h > z.y - m;
  const ovZ = (b, z, m) => {
    if (z.shape !== 'circle') return ovR(b, z, m);
    const cx = HR.clamp(z.x, b.x, b.x + b.w), cy = HR.clamp(z.y, b.y, b.y + b.h);
    return HR.dist2(cx, cy, z.x, z.y) < (z.r + m) * (z.r + m);
  };
  function zonesAt(o, world, a) {
    const d = HR.OB.defs[o.type], t0 = o.t;
    o.t = t0 + a;
    try { return d.hazards(o, world, true) || []; } catch (e) { return []; } finally { o.t = t0; }
  }
  // zones that are there all the time (nav plans around them; jumps must clear them)
  function fixedZones(o, world) {
    switch (o.type) {
      case 'mousetrap': return [{ x: o.x + 1, y: o.y - 8, w: 30, h: 22 }];
      case 'bomb': return o.s.st === 'done' ? [] : [{ shape: 'circle', x: o.x + 8, y: o.y + 4, r: 24 }];
      case 'saw': case 'fan': case 'grater': case 'tacks': case 'wire': return zonesAt(o, world, 0);
      default: return null;
    }
  }
  Bot.fixedZones = fixedZones;
  function threat(o, world, q, a) {
    const b = BOX(q);
    switch (o.type) {
      case 'mousetrap': {
        const st = o.s.state;
        if (st === 'shut' && 2.2 - o.s.k > a + 0.4) return false;
        return ovB(q, { x: o.x + 1, y: o.y - 8, w: 30, h: 22 }, 1);
      }
      case 'bomb':
        if (o.s.st === 'done') return false;
        return ovB(q, { shape: 'circle', x: o.x + 8, y: o.y + 6, r: o.s.st === 'idle' ? 24 : 42 }, 0);
      case 'press': {
        // crushes only while slamming/holding; while it rises the plate is just a ceiling we must fit under
        const d = HR.OB.defs.press;
        if (b.x + b.w < o.x - 1 || b.x > o.x + 33 || b.y + b.h < o.y || b.y > o.y + 12 + d.reach(o, world)) return false;
        const t0 = o.t;
        try {
          for (let k = a - 0.06; k <= a + 0.12; k += 0.03) {
            o.t = t0 + k;
            const x = d.ext(o, world);
            if (x.slam || o.y + 18 + x.e > b.y - 2) return true;
          }
        } finally { o.t = t0; }
        return false;
      }
      case 'catpaw': {
        const d = HR.OB.defs.catpaw, dir = HR.OB.dirOf(o);
        const zone = { x: dir > 0 ? o.x + 30 : o.x - 32, y: o.y + 16, w: 34, h: 16 };
        if (!ovB(q, zone, 2)) return false;
        const t0 = o.t;
        try { for (let k = a - 0.1; k <= a + 0.3; k += 0.08) { o.t = t0 + k; if (d.ext(o) > 0.25) return true; } } finally { o.t = t0; }
        return false;
      }
      case 'stapler': {
        const dir = HR.OB.dirOf(o), my = o.y + 6;
        if (b.y > my + 3 || b.y + b.h < my - 3) return false;
        const hitAt = (x0, t) => { const x = x0 + dir * 290 * t; return x > b.x - 6 && x < b.x + b.w + 6; };
        for (const pr of world.proj) if (pr.src === o.id && hitAt(pr.x, a)) return true;
        const mx = o.x + (dir > 0 ? 33 : -1);
        for (let f = (o.s.cd === undefined ? 0.8 : o.s.cd); f <= a; f += 1.6) if (hitAt(mx, a - f) || hitAt(mx, a - f + 0.06)) return true;
        return false;
      }
      case 'pinroller': {
        // rolling pins speed up towards 160 px/s (120 px/s²) and tumble down steps
        for (const pr of world.proj) {
          if (pr.src !== o.id || a < 0) continue;
          const v = Math.abs(pr.vx), tm = Math.max(0, (160 - v) / 120);
          const dist = a < tm ? v * a + 60 * a * a : v * tm + 60 * tm * tm + 160 * (a - tm);
          const x = pr.x + (pr.dir || Math.sign(pr.vx) || 1) * dist;
          const drop = Math.min(48, 450 * a * a);
          if (ovB(q, { x: x - 11, y: pr.y - 10, w: 22, h: 10 + drop }, 3)) return true;
        }
        return false;
      }
      default: {
        const fz = fixedZones(o, world);
        if (fz) return fz.some((z) => ovB(q, z, 1));
        for (const z of zonesAt(o, world, a)) if (ovB(q, z, 2)) return true;
        for (const z of zonesAt(o, world, a + 0.1)) if (ovB(q, z, 2)) return true;
        return false;
      }
    }
  }
  Bot.threat = threat;

  // Danger along a set of sample points {x, y, t} (t = seconds from now).
  function danger(world, h, bs, pts) {
    if (!bs.near || bs.t >= bs.nearT) {
      bs.near = world.obs.filter((o) => { const d = HR.OB.defs[o.type]; if (!d || d.cat !== 'hazard') return false; const fp = HR.OB.footprint(o); return fp.x < h.x + 260 && fp.x + fp.w > h.x - 260; });
      bs.nearT = bs.t + 0.25;
    }
    if (!bs.near.length) return false;
    const ign = bs.ignT > bs.t ? bs.ign : -1;
    for (const q of pts) {
      for (const o of bs.near) {
        if (o.id === ign) continue;   // the one we decided to brave
        if (bs.painOK && PAIN.has(o.type)) continue;   // running from worse: a few tacks are fine
        if (threat(o, world, q, q.t) || threat(o, world, q, q.t + bs.d.react) || (bs.d.react > 0.15 && threat(o, world, q, q.t + bs.d.react * 0.5))) return o;
      }
    }
    return false;
  }

  function supportAt(world, x, y) {
    const tx = Math.floor(x / T), ty = Math.floor((y + 2) / T);
    const t = HR.Phys.tileAt(world.level, tx, ty);
    if (t === 1 || t === 2) return true;
    for (const s of world.env.solids) if (x >= s.x && x < s.x + s.w && y + 2 >= s.y && y + 2 < s.y + Math.max(6, s.h)) return true;
    for (const ln of world.env.lines || []) if (x >= Math.min(ln.x1, ln.x2) && x <= Math.max(ln.x1, ln.x2)) { const k = (x - ln.x1) / ((ln.x2 - ln.x1) || 1); const ly = ln.y1 + (ln.y2 - ln.y1) * k; if (Math.abs(ly - y) < 6) return true; }
    return false;
  }

  // Where the plan takes us over the next `horizon` seconds: {x, y, t} samples along walk, drop and jump edges.
  function aheadPts(nav, bs, h, horizon) {
    const pts = [];
    const spd = C.RUN * Math.max(0.1, h.loco.speed || 1);
    let t = 0, x = h.x;
    for (let k = bs.pi; k < bs.path.length && t < horizon; k++) {
      const a = nav.nodes[bs.path[k - 1]], b = nav.nodes[bs.path[k]];
      const e = a.e.find((q) => q.to === b.id);
      if (!e) break;
      if (e.k === 'jump') {
        const t0 = t + Math.abs(e.x0 - x) / spd;
        for (const q of e.pts || []) pts.push({ x: q.x, y: q.y, t: t0 + q.t, air: true });
        const L = pts[pts.length - 1];
        if (L) for (const u of [0.15, 0.35, 0.6]) pts.push({ x: L.x, y: b.y, t: L.t + u });
        break;   // land first, look again then
      }
      if (e.k === 'fall') {
        const t0 = t + Math.abs(a.px - x) / spd;
        for (const q of e.pts || []) pts.push({ x: q.x, y: q.y, t: t0 + 0.05 + q.t, air: true });
        break;
      }
      if (e.k !== 'walk' && e.k !== 'drop') break;
      const d = b.px - x;
      for (let f = 0.25; f <= 1.0001; f += 0.25) pts.push({ x: x + d * f, y: a.y, t: t + Math.abs(d * f) / spd });
      t += Math.abs(d) / spd;
      if (e.pts) { for (const q of e.pts) pts.push({ x: q.x, y: q.y, t: t + q.t, air: true }); break; }
      x = b.px;
    }
    if (!pts.length) pts.push({ x: h.x, y: h.y, t: 0 });
    return pts;
  }

  // Leap over (or away from) a hazard: simulated arcs forward, in place and back; the first one that
  // stays clear for its whole flight and lands on something wins.
  function dodge(world, h, bs, nav, out, dir, urgent) {
    if (bs.t < (bs.jumpT || 0) || h.loco.jump <= 0) return false;
    const tries = urgent ? [56, 40, 72, 24, 0, -40, -56] : [56, 72, 40];
    // first look for a landing clear of everything, the hazard we're braving included
    const ignT = bs.ignT;
    for (const strict of bs.ignT > bs.t ? [true, false] : [false]) for (const off of tries) {
      const xT = h.x + dir * off;
      const r = sim(nav.blocked, h.x, h.y, h.vx, -C.JUMP * Math.min(1, h.loco.jump), 0.5, xT, h.y, h.loco.speed);
      const land = r && r.pts.length ? r.pts[r.pts.length - 1] : null;
      if (!land || !supportAt(world, land.x, h.y)) continue;
      const after = [0.15, 0.35, 0.55, 0.75].map((k) => ({ x: land.x, y: h.y, t: r.t + k }));
      if (strict) bs.ignT = 0;
      const bad = danger(world, h, bs, r.pts.concat(after));
      bs.ignT = ignT;
      if (bad) continue;
      bs.nJump++; bs.jumpT = bs.t + 0.3; bs.holdT = 0.5; out.jump = true;
      bs.dbgPts = r.pts; bs.dbgT = world.t;
      bs.dodgeX = xT; bs.dodgeT = bs.t + r.t + 0.05; bs.waitT = 0;
      out.mx = off === 0 ? 0 : Math.sign(xT - h.x);
      return true;
    }
    return false;
  }

  function backDanger(world, h, bs, dir) {
    const spd = C.RUN * Math.max(0.1, h.loco.speed || 1);
    return danger(world, h, bs, [0.1, 0.25, 0.45, 0.7].map((k) => ({ x: h.x - dir * spd * Math.min(k, 0.25), y: h.y, t: k })));
  }

  function follow(world, h, bs, nav, out, goals) {
    if (bs.holdT > 0) { bs.holdT -= DT; out.jump = true; }
    if (!bs.path || bs.path.length < 2 || bs.pi >= bs.path.length) {
      // at (or as near as we can get to) the goal: settle on the exact point
      const g = goals.list[0];
      const gx = g.w !== undefined ? g.x + g.w / 2 : g.x;
      if (!bs.reach && goals.brave && h.onGround) braveJump(world, h, bs, out, gx);
      else if (Math.abs(gx - h.x) > 4 && (bs.reach || !bs.path)) out.mx = Math.sign(gx - h.x) * (Math.abs(gx - h.x) > 12 ? 1 : 0.5);
      return 'arrived';
    }
    // skip ahead when we stand on a later node of the path
    if (h.onGround) for (let k = bs.pi; k < Math.min(bs.path.length, bs.pi + 8); k++) if (bs.path[k] === bs.node) bs.pi = k + 1;
    if (bs.pi >= bs.path.length) return 'arrived';
    const a = nav.nodes[bs.path[bs.pi - 1]], b = nav.nodes[bs.path[bs.pi]];
    const e = a.e.find((x) => x.to === b.id) || { k: 'walk', c: 1 };
    if (h.onGround && bs.node !== a.id && bs.node !== b.id && bs.node >= 0) { bs.replan = true; }
    const tx = b.px;
    // ---- danger check before committing (on the ground only): the next ~0.55 s of the plan
    // a jump about to happen: re-simulate it from where we really are (standing starts are slower)
    let fresh = null; bs.goNow = false;
    const jdir = Math.sign(b.x - a.x);
    const jWall = e.k === 'jump' && jdir !== 0 && HR.Phys.pointSolid(world.level, world.env, h.x + jdir * 14 * HR.Ham.K, h.y - 6 * HR.Ham.K);
    const jEdge = e.k === 'jump' && jdir !== 0 && !supportAt(world, h.x + jdir * 13 * HR.Ham.K, h.y);
    if (h.onGround && e.k === 'jump' && (bs.node === a.id || bs.node < 0) && (Math.abs(h.x - e.x0) < 12 || jWall || jEdge)) {
      const dir = jdir;
      const past = dir === 0 || (dir > 0 ? h.x >= e.x0 - 1 : h.x <= e.x0 + 1) || (jWall && Math.abs(h.vx) < 25) || !supportAt(world, h.x + dir * 3, h.y);
      const canNow = past || (Math.abs(h.x - e.x0) < 10 && Math.sign(h.vx) === dir && Math.abs(h.vx) > C.RUN * Math.max(0.1, h.loco.speed || 1) * 0.8);
      const jv = -C.JUMP * Math.min(1, h.loco.jump);
      const arc = (now, to) => {
        to = to || b;
        const x0 = now ? h.x : e.x0;
        const v0 = now ? h.vx : (Math.sign(h.vx) === dir ? Math.max(Math.abs(h.vx), C.RUN * 0.6) * dir : C.RUN * 0.6 * dir);
        const r = sim(nav.blocked, x0, h.y, v0, jv, e.hold || 0.5, to.px, to.y, h.loco.speed);
        if (!r) return null;
        const lead = Math.abs(x0 - h.x) / (C.RUN * Math.max(0.1, h.loco.speed || 1));
        const pts = r.pts.map((q) => ({ x: q.x, y: q.y, t: q.t + lead, air: true }));
        const L = pts[pts.length - 1];
        for (const k of [0.15, 0.35, 0.6]) pts.push({ x: L.x, y: to.y, t: L.t + k });
        return pts;
      };
      // jump now if that arc is clean; otherwise run on to the planned take-off point if that one is
      const aNow = canNow ? arc(true) : null;
      const aAt = past ? null : arc(false);
      if (aNow && !danger(world, h, bs, aNow)) { fresh = aNow; bs.goNow = true; }
      else if (aAt) { fresh = aAt; bs.goNow = false; }
      else if (aNow) { fresh = aNow; bs.goNow = true; }
      if (!fresh && past) {
        // can't make that landing from here (a standing start on a tiny ledge): a nearer spot on the same platform?
        for (const w of b.e) {
          if (w.k !== 'walk') continue;
          const n = nav.nodes[w.to];
          if (Math.abs(n.px - h.x) >= Math.abs(b.px - h.x)) continue;
          const r2 = arc(true, n);
          if (r2 && !danger(world, h, bs, r2)) { fresh = r2; bs.goNow = true; bs.dodgeX = n.px; bs.dodgeT = bs.t + 1.2; bs.replan = true; break; }
        }
      }
      const r = fresh;
      if (!r && past && Math.abs(b.x - a.x) >= 2 && supportAt(world, h.x - dir * 30 * HR.Ham.K, h.y) && supportAt(world, h.x - dir * 16 * HR.Ham.K, h.y) && !backDanger(world, h, bs, dir)) {
        bs.runup = bs.t + 0.22;   // can't make it standing here: back up for a run-up (if there is floor behind)
        out.mx = -dir; return 'runup';
      }
    }
    if (bs.runup > bs.t && h.onGround && e.k === 'jump') {
      const dir = Math.sign(b.x - a.x);
      if (supportAt(world, h.x - dir * 16 * HR.Ham.K, h.y) && !backDanger(world, h, bs, dir)) { out.mx = -dir; return 'runup'; }
      bs.runup = 0;
    }
    if (h.onGround) {
      const pts = fresh || aheadPts(nav, bs, h, 2.0);
      bs.dbgPts = pts; bs.dbgT = world.t;
      let dz = false, k = -1;
      for (let i = 0; i < pts.length && !dz; i++) { dz = danger(world, h, bs, [pts[i]]); if (dz) k = i; }
      // danger further along, but a spot before it where we can stand safely for a while? go on
      if (dz && !fresh && pts[k].t > 0.3) {
        for (let j = k - 1; j >= 0; j--) {
          const q = pts[j];
          if (q.t < 0.12) break;
          if (q.air) continue;
          // we may wait there a while: it has to stay clear for about a whole hazard cycle
          const stand = [0, 0.3, 0.6, 0.9, 1.2, 1.55, 1.9, 2.25, 2.6].map((u) => ({ x: q.x, y: q.y, t: q.t + u }));
          if (supportAt(world, q.x, q.y) && !danger(world, h, bs, stand)) { dz = false; break; }
        }
      }
      if (dz) {
        let useHop = false;
        if (e.k === 'jump' && e.hop) useHop = !danger(world, h, bs, e.hop.map((q) => ({ x: q.x, y: q.y, t: q.t + Math.abs(e.x0 - h.x) / C.RUN })));
        if (useHop) bs.hop = true;
        else {
          const dir = Math.sign(tx - h.x) || h.face || 1;
          const here = danger(world, h, bs, [{ x: h.x, y: h.y, t: 0 }, { x: h.x, y: h.y, t: 0.25 }]);
          // jump over it (or out of its way) when an arc is clear the whole way
          bs.painOK = !!here && !PAIN.has(here.type);
          if ((here || (e.k !== 'jump' && bs.r() < 0.5 + bs.d.patience * 0.12)) && dodge(world, h, bs, nav, out, dir, !!here)) { bs.painOK = false; return 'air'; }
          // stalled at the same spot for ages (dodging back and forth, waiting for a gap that never comes)? go for it
          if (bs.t - (bs.piT || 0) > 4 + bs.d.patience * 2 && !here) { bs.ign = dz.id; bs.ignT = bs.t + 1.6; bs.piT = bs.t; bs.painOK = false; return 'move'; }
          if (bs.waitT === 0 && bs.r() < bs.d.ignore) { bs.ign = dz.id; bs.ignT = bs.t + 1.2; }   // reckless
          else {
            bs.waitT += DT;
            out.mx = 0;
            // a bad place to wait (something will get us here soon)? back off, or if it's coming right now,
            // step whichever way stays clear
            const soon = here || danger(world, h, bs, [0.4, 0.7, 1.0, 1.3].map((u) => ({ x: h.x, y: h.y, t: u })));
            if (soon) {
              const spd = C.RUN * Math.max(0.1, h.loco.speed || 1);
              const walk = (sg) => [0.1, 0.2, 0.35, 0.5].map((k) => ({ x: h.x + sg * spd * k, y: h.y, t: k }));
              const okF = here && supportAt(world, h.x + dir * 14 * HR.Ham.K, h.y) && !danger(world, h, bs, walk(dir));
              const okB = supportAt(world, h.x - dir * 14 * HR.Ham.K, h.y) && !danger(world, h, bs, walk(-dir));
              out.mx = okF ? dir : okB ? -dir : 0;
              if (here && !okF && !okB) {
                // nowhere clean: standing still under it is the worst choice, so take the way that stays clear longest
                const firstHit = (sg) => {
                  if (sg && !supportAt(world, h.x + sg * 14 * HR.Ham.K, h.y)) return -1;
                  for (let u = 0; u <= 0.6; u += 0.05) if (danger(world, h, bs, [{ x: h.x + sg * spd * u, y: h.y, t: u }])) return u;
                  return 1;
                };
                const f = firstHit(dir), bk = firstHit(-dir), st = firstHit(0);
                out.mx = f > st && f >= bk ? dir : bk > st ? -dir : 0;
              }
            }
            // waiting never moves an always-there hazard: shrug and go (tacks, wire) or give it a moment
            const fixedHz = !!fixedZones(dz, world);
            const lim = PAIN.has(dz.type) ? 0.15 : fixedHz ? 0.6 : bs.d.patience * (STATIC_FLOOR.has(dz.type) || dz.type === 'blender' ? 0.45 : 1);
            if (bs.waitT > lim) { bs.ign = dz.id; bs.ignT = bs.t + 1.4; bs.waitT = 0; }
            bs.painOK = false;
            return 'wait';
          }
        }
      } else { bs.waitT = 0; bs.hop = false; }
    }
    // ---- execute the edge
    if (e.k === 'tube' || e.k === 'ladder') {
      out.mx = Math.abs(e.ex - h.x) > 3 ? Math.sign(e.ex - h.x) * 0.6 : 0;
      if (h.onGround && Math.abs(e.ex - h.x) < 8 && bs.t > (bs.useT || 0)) { bs.nUp++; bs.useT = bs.t + 0.4; bs.tubeEnd = e.end; }
      return 'move';
    }
    if (!h.onGround) { const ax = bs.dodgeT > bs.t ? bs.dodgeX : tx; out.mx = Math.abs(ax - h.x) > 3 ? Math.sign(ax - h.x) : 0; return 'air'; }
    if (e.k === 'walk' || e.k === 'drop') { out.mx = Math.abs(tx - h.x) > 2 ? Math.sign(tx - h.x) : 0; return 'move'; }
    if (e.k === 'fall') {   // stand over the spot, then hold down to drop through the one-way
      out.mx = Math.abs(a.px - h.x) > 4 ? Math.sign(a.px - h.x) : 0;
      if (Math.abs(a.px - h.x) <= 6) out.down = true;
      return 'move';
    }
    // jump edge
    const dir = Math.sign(b.x - a.x);
    if (bs.node === a.id || bs.node < 0) {
      const err = (bs.r() - 0.5) * bs.d.err * 0.2;
      const x0 = e.x0 + err;
      // only jump on an arc that was just checked (fresh); otherwise keep walking to the take-off point
      const at = fresh ? bs.goNow : false;
      const atX0 = dir > 0 ? h.x >= e.x0 - 1 : h.x <= e.x0 + 1;
      out.mx = dir === 0 ? (Math.abs(x0 - h.x) > 2 ? Math.sign(x0 - h.x) : 0) : (jEdge && !fresh && atX0 ? 0 : dir);
      if (at && bs.t > (bs.jumpT || 0)) {
        bs.nJump++; bs.jumpT = bs.t + 0.25;
        bs.holdT = bs.hop ? 0.08 : (e.hold || 0.5); out.jump = true;
        bs.hop = false;
      }
    } else out.mx = Math.abs(a.px - h.x) > 2 ? Math.sign(a.px - h.x) : dir;
    return 'move';
  }

  // No known way forward (Party Run before someone builds a bridge): run and leap at the gap.
  function braveJump(world, h, bs, out, gx) {
    if (!bs.braveT) bs.braveT = bs.t + 1 + bs.r() * 2;
    const dir = Math.sign(gx - h.x) || 1;
    if (bs.t < bs.braveT) { out.mx = 0; return; }
    out.mx = dir;
    if (!supportAt(world, h.x + dir * 12 * HR.Ham.K, h.y) || HR.Phys.pointSolid(world.level, world.env, h.x + dir * 14 * HR.Ham.K, h.y - 6 * HR.Ham.K)) {
      bs.nJump++; bs.holdT = 0.5; out.jump = true; bs.braveT = bs.t + 3 + bs.r() * 3; bs.replan = true;
    }
  }

  // ---- goals per mode ---------------------------------------------------------------------------
  function chooseGoals(world, h, p, bs, mode, nav) {
    const L = world.level;
    if (mode === 'course' || mode === 'party') {
      if (!L.goal) return null;
      if (mode === 'party' && world.mode.phase !== 'run') return null;
      return { key: 'goal', list: [L.goal], brave: true };
    }
    if (mode === 'almond') {
      const hud = world.hud || {};
      const full = h.cheeks >= HR.Ham.MAX_CHEEKS || h.body.parts.cheeks.gone;
      const late = hud.timer !== undefined && hud.timer < 14;
      if (h.cheeks > 0 && (full || late || (h.cheeks >= 2 && bs.r() < 0.004))) bs.homing = true;
      if (h.cheeks === 0) bs.homing = false;
      if (bs.homing) return { key: 'cage', list: [L.cage] };
      const al = world.items.filter((it) => it.kind === 'almond' && it.onGround !== false);
      if (al.length) return { key: 'al' + al.map((a) => a.id).join(','), list: al.map((a) => ({ x: a.x, y: a.y + a.h / 2 + 2, bias: Math.abs(a.x - h.x) * 0.002 })) };
      const s = L.almondSpots[(p.id + Math.floor(bs.t / 6)) % L.almondSpots.length];
      return { key: 'spot' + s.x, list: [{ x: s.x, y: s.y }] };
    }
    if (mode === 'train') {
      if (bs.t >= bs.wanderT || !bs.wander) {
        const ns = nav.nodes;
        bs.wander = ns.length ? ns[Math.floor(bs.r() * ns.length)] : null;
        bs.wanderT = bs.t + 5 + bs.r() * 5;
      }
      return bs.wander ? { key: 'w' + bs.wander.id, list: [{ x: bs.wander.px, y: bs.wander.y }] } : null;
    }
    if (mode === 'cage') return cageGoals(world, h, p, bs, nav);
    return null;
  }

  // ---- cage life: wheel, water, seeds, sand, house, tubes, gnawing, almonds -----------------------
  const CAGE_ACTS = ['wheel', 'wheel', 'bottle', 'seeds', 'sand', 'house', 't1', 't2', 't3', 't4', 'dish', 'gnaw', 'wander', 'start', 'seesaw'];
  function cageGoals(world, h, p, bs, nav) {
    if (!bs.act || bs.t > bs.actT) {
      bs.act = CAGE_ACTS[Math.floor(bs.r() * CAGE_ACTS.length)];
      bs.actT = bs.t + 9 + bs.r() * 8; bs.used = false; bs.useN = 0;
    }
    const lb = world.lobby, find = (id) => lb.st.find((s) => s.id === id);
    let x, y;
    const s = find(bs.act);
    switch (bs.act) {
      case 'wheel': x = s.x; y = s.y + s.r; break;
      case 'bottle': case 'seeds': case 'sand': case 'dish': case 'gnaw': x = s.x + s.w / 2; y = s.y + s.h; break;
      case 'house': x = s.x + s.w / 2; y = s.y + s.h; break;
      case 't1': case 't2': case 't3': case 't4': { const q = HR.Lobby.pointAt(s, 0); x = q.x; y = q.y + 2; break; }
      case 'start': x = find('start').x + 20; y = find('start').y + find('start').h; break;
      case 'seesaw': x = lb.seesaw.px + (bs.r() < 0.5 ? -40 : 40); y = lb.seesaw.py; break;
      default: { const n = nav.nodes[(p.id * 37 + Math.floor(bs.actT)) % nav.nodes.length]; x = n.px; y = n.y; }
    }
    const act = bs.act;
    return {
      key: 'c' + act, list: [{ x, y }],
      onArrive: (out) => {
        if (bs.used || Math.abs(h.x - x) > 10 || Math.abs(h.y - y) > 14) return;
        if (act === 'wander' || act === 'start' || act === 'seesaw') { if (act === 'seesaw' && bs.r() < 0.02) bs.nJump++; return; }
        if (act === 'dish') { if (bs.t > (bs.useT || 0) && bs.useN < 3) { bs.nUp++; bs.useT = bs.t + 0.6; bs.useN++; } return; }
        if (act === 'gnaw') { if (bs.t > (bs.useT || 0)) { bs.nUp++; bs.useT = bs.t + 0.3; } return; }
        if (act[0] === 't') bs.tubeEnd = 0;
        if (bs.t > (bs.useT || 0)) { bs.nUp++; bs.useT = bs.t + 0.5; bs.stationDur = 1.5 + bs.r() * 4; bs.wheelDir = bs.r() < 0.5 ? -1 : 1; }
      },
    };
  }

  function station(world, h, bs, out) {
    const st = h.station;
    const s = world.lobby && world.lobby.st.find((x) => x.id === st.id);
    if (!s) return;
    if (bs.stObj !== st) { bs.stObj = st; bs.stationT = bs.t; if (!bs.stationDur) bs.stationDur = 3; }
    const since = bs.t - bs.stationT;
    switch (st.type) {
      case 'wheel': out.mx = bs.wheelDir || 1; if (since > bs.stationDur + 0.5) { bs.nJump++; bs.used = true; bs.act = null; } break;
      case 'tube': {
        if (bs.tubeSt !== st) { bs.tubeSt = st; bs.tubeDir = st.s < s.len / 2 ? 1 : -1; }
        const q = HR.Lobby.pointAt(s, st.s);
        out.mx = q.tx * bs.tubeDir; out.my = q.ty * bs.tubeDir;
        bs.used = true; if (bs.act && bs.act[0] === 't') bs.actT = Math.min(bs.actT, bs.t + 1);
        break;
      }
      case 'bottle': case 'eat': out.up = true; out.my = -1; if (since > bs.stationDur) { out.up = false; out.my = 0; bs.used = true; bs.act = null; } break;
      case 'house': if (since > bs.stationDur + 2) { out.mx = 1; bs.used = true; bs.act = null; } break;
      case 'ladder': out.my = -1; out.up = true; break;
      default: break;
    }
  }

  // ---- interactions: push rivals into danger, bite almond carriers, carry the fallen ------------
  function interact(world, h, p, bs, out, mode) {
    if (bs.t < bs.interT) return;
    bs.interT = bs.t + 0.25 + bs.r() * 0.3;
    const pvp = world.pvp !== false;
    if (h.carry) {
      // carrying: evil bots drop their cargo into the nearest hazard, nice ones carry it to the goal
      const ahead = danger(world, h, bs, [{ x: h.x + h.face * 40, y: h.y, t: 0 }]);
      if (bs.evil && pvp && ahead) { bs.nGrab++; bs.grabTap = 24; }   // a long press throws the cargo in
      return;   // otherwise keep carrying (no button needed)
    }
    if (bs.grabHold && !h.grab) bs.grabHold = false;
    if (h.grab) { if (bs.r() < 0.35) bs.grabHold = false; return; }
    const race = mode === 'course' || mode === 'party' || mode === 'almond';
    for (const o of world.hams) {
      if (o === h || o.dead || o.inside || o.station || o.carriedBy) continue;
      const dx = o.x - h.x;
      if (Math.abs(dx) > 26 * HR.Ham.K || Math.abs(o.y - h.y) > 14 * HR.Ham.K) continue;
      const front = Math.sign(dx) === h.face;
      if (o.loco.incap && front && race && !h.carry) {
        if (bs.r() < bs.d.nice + (pvp ? bs.d.aggro * 0.5 : 0)) { bs.evil = pvp && bs.r() < bs.d.aggro; bs.nGrab++; bs.grabTap = 2; }   // a tap lifts them
        return;
      }
      if (!front || !pvp) continue;   // PvP off: bots only ever help
      if (mode === 'almond' && o.cheeks > 0 && bs.r() < 0.5 + bs.d.aggro) { bs.nBite++; return; }
      const nearHazard = race && danger(world, o, bs, [{ x: o.x + h.face * 24, y: o.y, t: 0 }, { x: o.x + h.face * 40, y: o.y + 24, t: 0.2 }]);
      if ((nearHazard && bs.r() < 0.4 + bs.d.aggro) || bs.r() < bs.d.aggro * (race ? 0.15 : 0.05)) { bs.nGrab++; bs.grabTap = 4; return; }
      if (mode === 'cage' && bs.r() < 0.04) { bs.nBite++; return; }
    }
  }

  // ---- reflexes: hop over rolling pins and incoming staples --------------------------------------
  function reflexes(world, h, bs, out) {
    if (!h.onGround || bs.t < (bs.jumpT || 0)) return;
    for (const pr of world.proj) {
      if (pr.kind !== 'pin' && pr.kind !== 'staple') continue;
      const dx = pr.x - h.x;
      if (Math.abs(pr.y - h.y) > 20 || Math.abs(dx) > 46 || Math.sign(pr.vx) === Math.sign(dx)) continue;
      if (bs.r() < 1 - bs.d.ignore * 2) { bs.nJump++; bs.holdT = pr.kind === 'pin' ? 0.3 : 0.12; bs.jumpT = bs.t + 0.4; }
      return;
    }
  }

  // ---- ghosts drift around their friends and say "uuuh" -----------------------------------------
  function ghost(world, h, bs, out) {
    const g = h.ghost;
    if (!g) return;
    if (!bs.ghostTarget || bs.t > bs.ghostT) {
      const alive = world.hams.filter((o) => !o.dead && o !== h);
      bs.ghostTarget = alive.length ? alive[Math.floor(bs.r() * alive.length)] : null;
      bs.ghostT = bs.t + 3 + bs.r() * 4;
    }
    const tg = bs.ghostTarget;
    if (tg) {
      const dx = tg.x - g.x, dy = tg.y - 40 - g.y;
      out.mx = Math.abs(dx) > 20 ? Math.sign(dx) * 0.7 : 0;
      out.my = Math.abs(dy) > 16 ? Math.sign(dy) * 0.6 : 0;
    }
    if (bs.r() < 0.004) bs.nBite++;
  }

  // =========================================================================================
  // PARTY RUN / ALMOND PLACEMENT
  // =========================================================================================
  Bot.prefersHazard = (world, p) => ((p.id * 7 + Math.floor(world.t / 20)) % 10) < (p.botDiff === 'hard' ? 8 : 6);

  const FLOOR_SITTERS = new Set(['tacks', 'mousetrap', 'stove', 'wire', 'grater', 'toaster', 'bomb', 'catpaw', 'stapler', 'laser', 'fan', 'pinroller', 'blender', 'block', 'spring', 'booster', 'ice', 'conveyor']);
  function sizeOf(type) {
    const d = HR.OB.defs[type];
    return { w: (type === 'sawrail' ? 6 : type === 'conveyor' ? 3 : d.w) * T, h: d.h * T };
  }
  // where to put an obstacle of this type so that it bites a hamster walking on a surface at (px, y)
  function spotFor(type, px, y, towardsLeft) {
    const sz = sizeOf(type);
    let x = px - sz.w / 2, yy = y - sz.h;
    if (type === 'saw' || type === 'scissors') yy = y - sz.h + 6;
    else if (type === 'sawrail') { x = px - 3 * T; yy = y - sz.h + 4; }
    else if (type === 'press') yy = y - 5 * T;
    else if (type === 'plank' || type === 'fallplat') yy = y - 3 * T;
    const rot = HR.OB.defs[type].dir ? (towardsLeft ? 2 : 0) : 0;
    return { x: Math.round(x / 8) * 8, y: Math.round(yy / 8) * 8, rot };
  }

  // Coarse reachability (fast) with optional extra obstacles, for placement decisions.
  function coarse(world, from, rect, extra) {
    const S = surfaces(world, extra);
    const W = S.W, cols = S.cols;
    const sx = HR.clamp(Math.floor(from.x / T), 0, W - 1);
    let start = null, bd = 1e9;
    for (const c of [sx - 1, sx, sx + 1]) if (c >= 0 && c < W) for (const s of cols[c]) { const d = Math.abs(s.y - from.y); if (d < bd) { bd = d; start = [c, s.y]; } }
    if (!start) return { reach: false, best: 1e9, frontier: null };
    const seen = new Set([start[0] + ':' + start[1]]);
    const q = [start];
    const gx = rect.x + rect.w / 2, gy = rect.y + rect.h;
    let best = 1e9, frontier = null, reach = false;
    while (q.length) {
      const [x, y] = q.shift();
      const px = x * T + 8;
      const d = Math.abs(px - gx) + Math.abs(y - gy) * 0.5;
      if (d < best) { best = d; frontier = { x: px, y }; }
      if (px >= rect.x - 4 && px <= rect.x + rect.w + 4 && y >= rect.y && y <= rect.y + rect.h + 6) { reach = true; break; }
      for (let dx = -5; dx <= 5; dx++) {
        const nx = x + dx;
        if (nx < 0 || nx >= W) continue;
        for (const s of cols[nx]) {
          const rise = y - s.y;
          if (rise > 48) continue;
          if (Math.abs(dx) > (rise > 24 ? 4 : 5) + (rise < 0 ? Math.floor(-rise / 32) : 0)) continue;
          if (rise > 4 && dx !== 0 && S.blocked(x * T + 8, s.y - 20)) continue;
          const k = nx + ':' + s.y;
          if (seen.has(k)) continue;
          seen.add(k); q.push([nx, s.y]);
        }
      }
    }
    return { reach, best: reach ? 0 : best, frontier };
  }
  Bot.coarse = coarse;

  Bot.choosePlacement = function (world, type, p) {
    const L = world.level;
    const r = p.bs ? p.bs.r : Math.random;
    const ok = (s) => HR.Modes.placementOk(world, type, s.x, s.y, s.rot);
    const temp = (s) => HR.OB.create(type, s.x, s.y, s.rot, p.id, { placed: true, span: type === 'sawrail' ? 4 * T : undefined, len: type === 'conveyor' ? 3 : undefined });
    const mode = world.mode && world.mode.id;
    if (mode === 'almond') {
      for (let k = 0; k < 20; k++) {
        const sp = L.almondSpots[Math.floor(r() * L.almondSpots.length)];
        const s = spotFor(type, sp.x + (r() - 0.5) * 80, sp.y, sp.x > L.cage.x);
        if (ok(s)) return s;
      }
      return null;
    }
    if (!L.goal) return null;
    const base = coarse(world, L.spawn, L.goal);
    const nav = Bot.nav(world);
    const start = nodeAt(nav, L.spawn.x, L.spawn.y, 24);
    const dj = dijkstra(nav, start);
    let goalNode = -1, gc = Infinity;
    for (const id of nodesIn(nav, L.goal, 6)) if (dj.dist[id] < gc) { gc = dj.dist[id]; goalNode = id; }
    const path = [];
    for (let v = goalNode; v >= 0; v = dj.prev[v]) path.push(nav.nodes[v]);
    path.reverse();
    const PIECE = HR.OB.PIECES.includes(type);

    if (type === 'demolish') {
      const placed = world.obs.filter((o) => o.placed && o.owner !== p.id);
      if (!placed.length) return { x: 0, y: 0, rot: 0 };
      let pick = placed[Math.floor(r() * placed.length)];
      if (!base.reach && base.frontier) { let bd = 1e9; for (const o of placed) { const d = Math.abs(o.x - base.frontier.x) + Math.abs(o.y - base.frontier.y); if (d < bd) { bd = d; pick = o; } } }
      return { x: Math.round((pick.x - 8) / 8) * 8, y: Math.round((pick.y - 8) / 8) * 8, rot: 0 };
    }

    if (PIECE && !base.reach && base.frontier) {
      // bridge the way: try spots between the frontier and the goal, keep the one that gets closest
      const f = base.frontier, dir = Math.sign(L.goal.x - f.x) || 1;
      let best = null, bd = base.best - 8;
      const tries = [];
      for (let dx = 16; dx <= 96; dx += 16) for (let dy = -48; dy <= 32; dy += 16) tries.push([dx, dy]);
      for (const [dx, dy] of tries) {
        const sz = sizeOf(type);
        const s = { x: Math.round((f.x + dir * dx - (dir > 0 ? 0 : sz.w)) / 8) * 8, y: Math.round((f.y + dy - (type === 'block' ? 0 : 0)) / 8) * 8, rot: type === 'conveyor' || type === 'booster' ? (dir > 0 ? 0 : 2) : 0 };
        if (type === 'spring') s.y = Math.round((f.y + dy - 16) / 8) * 8;
        if (!ok(s)) continue;
        const res = coarse(world, L.spawn, L.goal, [temp(s)]);
        if (res.best < bd) { bd = res.best; best = s; if (res.reach) break; }
      }
      if (best) return best;
    }

    // a working course: put the obstacle on the likely path (hard bots like landing spots)
    const cands = path.filter((n, i) => i > path.length * 0.2 && i < path.length * 0.9);
    const pool = cands.length ? cands : nav.nodes;
    for (let k = 0; k < 24 && pool.length; k++) {
      let n = pool[Math.floor(r() * pool.length)];
      if (p.botDiff === 'hard' && k < 10) {
        const i = path.indexOf(n);
        if (i > 0) { const prev = path[i - 1]; const e = prev.e.find((x) => x.to === n.id); if (!e || e.k !== 'jump') continue; }
      }
      const s = spotFor(type, n.px, n.y, L.spawn.x < n.px);
      if (PIECE && type !== 'plank' && type !== 'fallplat' && !FLOOR_SITTERS.has(type)) continue;
      if (!ok(s)) continue;
      if (base.reach && !coarse(world, L.spawn, L.goal, [temp(s)]).reach) continue;   // never make the map impossible
      return s;
    }
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
