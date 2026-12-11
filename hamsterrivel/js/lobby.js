// Hamsterrível — the Cage: a playable hamster cage lobby with an exercise wheel, a network of
// transparent tubes, water bottle, food bowls, a little house, sand bath, seesaw, rope bridge,
// ladder, chew block, mirror (customisation), boards (mode, bots, invite) and the start tube.
(function (root) {
  'use strict';
  const HR = root.HR;
  const T = HR.C.TILE;
  const Ham = HR.Ham;
  const D = HR.Damage;

  const Lobby = HR.Lobby = {};
  const FLOOR = 19 * T;     // floor surface y
  const SHELF = 13 * T;     // side shelves
  const TOP = 7 * T;        // top shelf

  Lobby.cageMap = function () {
    const L = HR.Level.make(48, 24, 'cage');
    L.name = 'Gaiola';
    HR.Level.ground(L, 0, 47, 19);
    HR.Level.fill(L, 0, 13, 13, 13, 2);
    HR.Level.fill(L, 34, 13, 47, 13, 2);
    HR.Level.fill(L, 14, 7, 21, 7, 2);
    HR.Level.fill(L, 27, 7, 33, 7, 2);
    L.spawn = { x: 24 * T, y: FLOOR };
    L.spawns = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: (19 + i * 1.6) * T, y: FLOOR }));
    L.killY = 24 * T + 100;
    return L;
  };

  function rect(x, y, w, h) { return { x, y, w, h }; }
  function pathLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); return L; }
  // Smooth a polyline with Chaikin corner cutting so tubes look bent, not angular.
  function smooth(pts, it) {
    for (let k = 0; k < it; k++) {
      const out = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        out.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
      }
      out.push(pts[pts.length - 1]);
      pts = out;
    }
    return pts;
  }
  function tube(id, raw) {
    const pts = smooth(raw.map(([x, y]) => ({ x, y })), 3);
    return { type: 'tube', id, pts, len: pathLen(pts) };
  }
  Lobby.pointAt = function (tb, s) {
    s = HR.clamp(s, 0, tb.len);
    let acc = 0;
    for (let i = 1; i < tb.pts.length; i++) {
      const a = tb.pts[i - 1], b = tb.pts[i];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + l >= s || i === tb.pts.length - 1) {
        const k = l ? (s - acc) / l : 0;
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, tx: l ? (b.x - a.x) / l : 1, ty: l ? (b.y - a.y) / l : 0 };
      }
      acc += l;
    }
    return { x: tb.pts[0].x, y: tb.pts[0].y, tx: 1, ty: 0 };
  };

  Lobby.setup = function (world) {
    const st = [];
    st.push({ type: 'wheel', id: 'wheel', x: 8.5 * T, y: FLOOR - 36, r: 32, ang: 0, spd: 0, occ: 0, over: 0, best: 0 });
    st.push(tube('t1', [[20.5 * T, FLOOR - 2], [20.5 * T, 15 * T], [22 * T, 12 * T], [21 * T, 9.5 * T], [20.3 * T, TOP - 2]]));
    st.push(tube('t2', [[11.5 * T, SHELF - 2], [11.5 * T, 11 * T], [13 * T, 9 * T], [15 * T, 8.5 * T], [15.4 * T, TOP - 2]]));
    st.push(tube('t3', [[36.5 * T, SHELF - 2], [35.5 * T, 15 * T], [33 * T, 16.5 * T], [30 * T, 17 * T], [29 * T, FLOOR - 2]]));
    st.push(tube('t4', [[33.4 * T, TOP - 2], [34.5 * T, 5.5 * T], [38 * T, 6 * T], [40.5 * T, 9 * T], [40.5 * T, SHELF - 2]]));
    st.push({ type: 'bottle', id: 'bottle', x: 45.6 * T, y: FLOOR - 30, w: 22, h: 30 });
    st.push({ type: 'bowl', id: 'seeds', kind: 'seeds', x: 23 * T, y: FLOOR - 8, w: 40, h: 8 });
    st.push({ type: 'bowl', id: 'dish', kind: 'almonds', x: 38.5 * T, y: SHELF - 6, w: 28, h: 6 });
    st.push({ type: 'house', id: 'house', x: 5.5 * T, y: SHELF - 38, w: 60, h: 38 });
    st.push({ type: 'sand', id: 'sand', x: 13 * T, y: FLOOR - 6, w: 60, h: 6 });
    st.push({ type: 'ladder', id: 'ladder', x: 1 * T, y: SHELF - 4, w: 16, h: FLOOR - SHELF + 4 });
    st.push({ type: 'gnaw', id: 'gnaw', x: 45 * T, y: SHELF - 14, w: 18, h: 14, chew: 0 });
    st.push({ type: 'mirror', id: 'mirror', x: 3 * T, y: SHELF - 40, w: 28, h: 40, panel: 'look' });
    st.push({ type: 'board', id: 'mode', x: 16.5 * T, y: TOP - 34, w: 40, h: 34, panel: 'mode', label: 'MODO' });
    st.push({ type: 'board', id: 'bots', x: 28 * T, y: TOP - 30, w: 34, h: 30, panel: 'bots', label: 'BOTS' });
    st.push({ type: 'board', id: 'invite', x: 30.6 * T, y: TOP - 34, w: 38, h: 34, panel: 'invite', label: 'SALA' });
    st.push({ type: 'start', id: 'start', x: 31 * T, y: FLOOR - 56, w: 40, h: 56 });   // a booth on the floor: stand in it to be ready
    // the seesaw and the rope bridge are dynamic platforms
    const bridge = [];
    const bx0 = 22 * T, bx1 = 27 * T, n = 9;
    for (let i = 0; i < n; i++) { const x = bx0 + (bx1 - bx0) * (i / (n - 1)); bridge.push({ x, y: TOP, px: x, py: TOP }); }
    world.lobby = { st, seesaw: { px: 40 * T, py: FLOOR - 9, len: 100, a: 0, av: 0 }, bridge, lastResult: world.lobby && world.lobby.lastResult };
    world.onUse = (h) => Lobby.use(world, h);
    world.onBiteAir = (h, mx, my) => {
      const g = world.lobby.st.find((s) => s.id === 'gnaw');
      if (g && mx > g.x - 4 && mx < g.x + g.w + 4 && my > g.y - 4 && my < g.y + g.h + 4) { g.chew = Math.min(30, g.chew + 1); world.event({ e: 'chips', x: mx, y: my }); world.event({ e: 'sfx', s: 'gnaw', x: mx, y: my }); }
    };
  };

  Lobby.find = (world, id) => world.lobby.st.find((s) => s.id === id);

  function seesawLine(ss) {
    const c = Math.cos(ss.a), s = Math.sin(ss.a), h = ss.len / 2;
    return { x1: ss.px - c * h, y1: ss.py - s * h, x2: ss.px + c * h, y2: ss.py + s * h, kind: 'seesaw' };
  }

  Lobby.envInto = function (world, solids, lines) {
    const lb = world.lobby;
    if (!lb) return;
    const house = Lobby.find(world, 'house');
    solids.push({ x: house.x + 4, y: house.y + 2, w: house.w - 8, h: 4, oneway: true });
    const g = Lobby.find(world, 'gnaw');
    solids.push({ x: g.x, y: g.y + 2, w: g.w, h: g.h - 2, src: 'gnaw' });
    lines.push(seesawLine(lb.seesaw));
    for (let i = 1; i < lb.bridge.length; i++) { const a = lb.bridge[i - 1], b = lb.bridge[i]; lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, kind: 'bridge', seg: i }); }
  };

  Lobby.update = function (world, dt) {
    const lb = world.lobby;
    if (!lb) return;
    // seesaw torque from whoever stands on it
    const ss = lb.seesaw;
    let torque = 0;
    for (const h of world.hams) if (h.onGround && h.ground && h.ground.kind === 'seesaw') torque += (h.x - ss.px) * (1 + h.fat * 0.5 + h.cheeks * 0.1);
    ss.av += (torque * 0.0016 - ss.a * 1.2 - ss.av * 1.8) * dt * 6;
    const prevA = ss.a;
    ss.a = HR.clamp(ss.a + ss.av * dt, -0.32, 0.32);
    if (ss.a === 0.32 || ss.a === -0.32) ss.av *= -0.2;
    // the rising end flings hamsters up
    const da = ss.a - prevA;
    if (Math.abs(da) > 0.006) for (const h of world.hams) {
      if (h.onGround && h.ground && h.ground.kind === 'seesaw' && Math.sign(h.x - ss.px) === -Math.sign(da)) { h.vy = -Math.min(420, Math.abs(da) * 9000); h.onGround = false; world.event({ e: 'sfx', s: 'boing', x: h.x, y: h.y }); }
    }
    // rope bridge: verlet with the hamsters' weight
    const br = lb.bridge;
    for (let i = 1; i < br.length - 1; i++) {
      const p = br[i];
      const vx = (p.x - p.px) * 0.9, vy = (p.y - p.py) * 0.9;
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + 400 * dt * dt;
    }
    for (const h of world.hams) {
      if (h.onGround && h.ground && h.ground.kind === 'bridge') {
        const i = h.ground.seg;
        const w = 0.5 * dt * (1 + h.fat);
        if (br[i] && i < br.length - 1) br[i].y += 60 * w;
        if (br[i - 1] && i - 1 > 0) br[i - 1].y += 60 * w;
      }
    }
    const seg = (br[br.length - 1].x - br[0].x) / (br.length - 1) * 1.02;
    for (let it = 0; it < 6; it++) {
      for (let i = 1; i < br.length; i++) {
        const a = br[i - 1], b = br[i];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, diff = (d - seg) / d;
        const fa = i - 1 === 0 ? 0 : 0.5, fb = i === br.length - 1 ? 0 : 0.5;
        a.x += dx * diff * fa; a.y += dy * diff * fa; b.x -= dx * diff * fb; b.y -= dy * diff * fb;
      }
      br[0].x = 22 * T; br[0].y = TOP; br[br.length - 1].x = 27 * T; br[br.length - 1].y = TOP;
    }
    // wheel coasting
    const wh = Lobby.find(world, 'wheel');
    if (!wh.occ || !world.hamById(wh.occ) || (world.hamById(wh.occ).station || {}).id !== 'wheel') { wh.occ = 0; wh.spd = HR.approach(wh.spd, 0, dt * 2.5); }
    wh.ang += wh.spd * dt;
    // ready flags from the start tube
    const s = Lobby.find(world, 'start');
    for (const h of world.hams) {
      const was = h.ready;
      h.ready = !h.dead && !h.station && HR.rectsOverlap(Ham.box(h), s);
      if (h.ready && !was) world.event({ e: 'sfx', s: 'ready', x: h.x, y: h.y });
    }
  };

  function near(h, s, pad) {
    const b = Ham.box(h);
    return HR.rectsOverlap({ x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 }, s);
  }

  // Up pressed: use whatever station the hamster is next to. Returns true if something was used.
  Lobby.use = function (world, h) {
    const lb = world.lobby;
    if (!lb || h.station || h.carry || h.grabbedBy) return false;
    // tubes: enter at either open end
    for (const s of lb.st) {
      if (s.type !== 'tube') continue;
      for (const end of [0, s.len]) {
        const p = Lobby.pointAt(s, end);
        if (Math.abs(h.x - p.x) < 12 && Math.abs(h.y - p.y) < 14) {
          Ham.releaseAll(h, world);
          h.station = { type: 'tube', id: s.id, s: end === 0 ? 4 : s.len - 4, v: 0, ang: 0 };
          world.event({ e: 'sfx', s: 'tube', x: h.x, y: h.y });
          return true;
        }
      }
    }
    for (const s of lb.st) {
      switch (s.type) {
        case 'wheel':
          if (!s.occ && Math.abs(h.x - s.x) < s.r * 0.7 && Math.abs(h.y - (s.y + s.r)) < 20) { s.occ = h.id; h.station = { type: 'wheel', id: s.id }; world.event({ e: 'sfx', s: 'squeak', x: h.x, y: h.y }); return true; }
          break;
        case 'bottle': if (near(h, s, 4)) { h.station = { type: 'bottle', id: s.id, t: 0 }; return true; } break;
        case 'bowl':
          if (near(h, s, 4)) {
            if (s.kind === 'almonds') {
              if (h.cheeks < Ham.MAX_CHEEKS && !h.body.parts.cheeks.gone) { h.cheeks++; world.event({ e: 'sfx', s: 'plim', x: h.x, y: h.y }); }
              return true;
            }
            h.station = { type: 'eat', id: s.id, t: 0 }; return true;
          }
          break;
        case 'house': if (near(h, s, 0) && h.y > s.y + s.h - 6) { h.station = { type: 'house', id: s.id, t: 0 }; h.inside = true; world.event({ e: 'sfx', s: 'door', x: h.x, y: h.y }); return true; } break;
        case 'sand': if (near(h, s, 2)) { h.station = { type: 'sand', id: s.id, t: 0 }; return true; } break;
        case 'ladder': if (near(h, s, 2)) { h.station = { type: 'ladder', id: s.id }; h.vx = 0; h.vy = 0; return true; } break;
        case 'gnaw': if (near(h, s, 6)) { s.chew = Math.min(30, s.chew + 1); world.event({ e: 'chips', x: s.x + s.w / 2, y: s.y + 4 }); world.event({ e: 'sfx', s: 'gnaw', x: s.x, y: s.y }); h.anim.bite = 0.2; return true; } break;
        case 'mirror': case 'board':
          if (near(h, s, 2)) { world.event({ e: 'ui', pid: h.pid, panel: s.panel }); return true; }
          break;
      }
    }
    return false;
  };

  function exitStation(world, h) {
    const st = h.station;
    h.station = null; h.inside = false;
    if (st && st.type === 'wheel') { const w = Lobby.find(world, 'wheel'); if (w.occ === h.id) w.occ = 0; }
  }
  Lobby.exitStation = exitStation;

  // Per-tick behaviour of a hamster using a station.
  Lobby.stationStep = function (world, h, inp, dt) {
    const st = h.station;
    const jumped = inp.nJump !== h.lastNJump;
    if (jumped) h.lastNJump = inp.nJump;
    h.lastNBite = inp.nBite; h.lastNGrab = inp.nGrab; h.lastNUp = inp.nUp;
    const s = Lobby.find(world, st.id);
    if (!s) { exitStation(world, h); return; }
    h.anim.moving = false;
    switch (st.type) {
      case 'wheel': {
        h.x = s.x; h.y = s.y + s.r - 3; h.vx = 0; h.vy = 0; h.onGround = true;
        if (Math.abs(inp.mx) > 0.3) { s.spd += Math.sign(inp.mx) * dt * 7; h.face = Math.sign(inp.mx); }
        s.spd = HR.approach(s.spd, 0, dt * 0.8);
        s.spd = HR.clamp(s.spd, -16, 16);
        h.anim.run += Math.abs(s.spd) * dt * 5;
        h.anim.moving = Math.abs(s.spd) > 0.4;
        h.vx = 0;
        const kmh = Math.abs(s.spd) * s.r * 0.09;
        if (kmh > s.best) s.best = kmh;
        if (Math.abs(s.spd) > 11) s.over += dt; else s.over = Math.max(0, s.over - dt);
        if (s.over > 1.5) {
          // too fast: the wheel flings you across the cage
          exitStation(world, h);
          s.over = 0;
          h.vx = Math.sign(s.spd) * 430; h.vy = -320; h.onGround = false; h.anim.spin = Math.sign(s.spd) * 16; h.lockT = 0.5;
          world.event({ e: 'pop', text: 'UIIIII!', x: h.x, y: h.y - 30, c: 1 });
          world.event({ e: 'sfx', s: 'fling', x: h.x, y: h.y });
          s.spd *= 0.5;
        } else if (jumped) { exitStation(world, h); h.vy = -200; h.onGround = false; }
        break;
      }
      case 'tube': {
        const p = Lobby.pointAt(s, st.s);
        // input projected on the tube direction, gravity along it, friction
        const push = (inp.mx * p.tx + (inp.my || 0) * p.ty) * 520;
        const grav = p.ty * 380;
        st.v += (push + grav) * dt;
        st.v *= Math.pow(0.12, dt);
        st.v = HR.clamp(st.v, -230, 230);
        let ns = st.s + st.v * dt;
        // other hamsters in the same tube block the way (and get shoved)
        for (const o of world.hams) {
          if (o === h || !o.station || o.station.type !== 'tube' || o.station.id !== st.id) continue;
          const d = o.station.s - ns;
          if (Math.abs(d) < 18 && Math.sign(d) === Math.sign(st.v || 1)) { o.station.v += st.v * 0.5; ns = o.station.s - Math.sign(d || 1) * 18; st.v *= -0.2; }
        }
        st.s = ns;
        const q = Lobby.pointAt(s, st.s);
        h.x = q.x; h.y = q.y + 7; h.vx = q.tx * st.v; h.vy = q.ty * st.v;
        const dirSign = st.v >= 0 ? 1 : -1;
        h.face = (q.tx * dirSign) >= 0 ? 1 : -1;
        st.ang = Math.atan2(q.ty * dirSign, q.tx * dirSign) * (h.face > 0 ? 1 : 1) - (h.face > 0 ? 0 : Math.PI);
        h.anim.moving = Math.abs(st.v) > 10; h.anim.run += Math.abs(st.v) * dt * 0.16;
        if (st.s <= 0 || st.s >= s.len) {
          const e = Lobby.pointAt(s, st.s <= 0 ? 0 : s.len);
          exitStation(world, h);
          h.x = e.x; h.y = e.y; h.vx = (st.s <= 0 ? -e.tx : e.tx) * 60; h.vy = -60; h.onGround = false;
          world.event({ e: 'sfx', s: 'pop', x: h.x, y: h.y });
        }
        break;
      }
      case 'bottle':
        h.vx = 0;
        if (!inp.up && !(inp.my < -0.5)) { exitStation(world, h); break; }
        st.t += dt; h.anim.bite = Math.sin(st.t * 12) > 0 ? 0.2 : 0;
        D.heal(h.body, dt * 8);
        if (Math.random() < 0.3) world.event({ e: 'drop', x: s.x + 2, y: s.y + s.h });
        break;
      case 'eat':
        h.vx = 0;
        if (!inp.up && !(inp.my < -0.5)) { exitStation(world, h); break; }
        st.t += dt; h.anim.bite = Math.sin(st.t * 14) > 0 ? 0.2 : 0;
        h.fat = Math.min(1, h.fat + dt * 0.16);
        if (Math.random() < 0.12) world.event({ e: 'chips', x: h.x + h.face * 16, y: h.y - 4, seed: 1 });
        break;
      case 'house':
        st.t += dt; D.heal(h.body, dt * 10);
        h.x = HR.clamp(h.x, s.x + 10, s.x + s.w - 10); h.vx = 0;
        if (st.t > 0.4 && (jumped || Math.abs(inp.mx) > 0.5)) { exitStation(world, h); world.event({ e: 'sfx', s: 'door', x: h.x, y: h.y }); }
        break;
      case 'sand':
        st.t += dt; h.vx = 0; h.anim.spin = 0;
        if (Math.random() < 0.6) world.event({ e: 'dust', x: h.x + (Math.random() - 0.5) * 20, y: h.y - 2 });
        if (st.t > 1.4) exitStation(world, h);
        break;
      case 'ladder': {
        h.x = HR.approach(h.x, s.x + s.w / 2, dt * 120); h.vx = 0; h.vy = 0;
        h.y += (inp.my || (inp.up ? -1 : inp.down ? 1 : 0)) * 70 * dt;
        h.anim.moving = Math.abs(inp.my) > 0.3; h.anim.run += dt * 6;
        if (h.y <= SHELF) { h.y = SHELF; exitStation(world, h); h.vy = 0; h.x = s.x + s.w + 6; h.face = 1; }
        else if (h.y >= FLOOR) { h.y = FLOOR; exitStation(world, h); }
        else if (jumped) { exitStation(world, h); h.vy = -150; h.vx = h.face * 80; }
        break;
      }
      default: exitStation(world, h);
    }
  };

  // ---- drawing ----------------------------------------------------------------------------------
  const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  Lobby.drawBack = function (c, world) {
    const lb = world.lobby;
    if (!lb) return;
    const L = world.level;
    // cage bars behind everything
    for (let x = 4; x < L.w * T; x += 12) { R(c, x, 0, 1, FLOOR, 'rgba(120,130,140,0.55)'); R(c, x + 1, 0, 1, FLOOR, 'rgba(230,236,240,0.35)'); }
    R(c, 0, 2 * T, L.w * T, 1, 'rgba(120,130,140,0.7)');
    for (const s of lb.st) {
      switch (s.type) {
        case 'wheel': drawWheel(c, s); break;
        case 'bottle':
          R(c, s.x - 2, s.y - 40, 14, 40, 'rgba(160,215,255,0.45)'); R(c, s.x - 2, s.y - 22, 14, 22, 'rgba(90,170,240,0.55)'); R(c, s.x - 1, s.y - 40, 1, 40, '#e8f6ff');
          R(c, s.x - 3, s.y - 42, 16, 3, '#e04848'); R(c, s.x + 3, s.y, 3, 10, '#b9c1ca'); R(c, s.x + 4, s.y + 10, 1, 2, '#9fd4ff');
          R(c, s.x + 12, s.y - 30, 6, 2, '#8b939c');
          break;
        case 'bowl': {
          const col = s.kind === 'seeds' ? '#e86a5a' : '#5a9be8';
          R(c, s.x, s.y + 2, s.w, s.h - 2, col); R(c, s.x + 2, s.y + s.h, s.w - 4, 1, 'rgba(0,0,0,0.25)'); R(c, s.x, s.y + 2, s.w, 1, '#ffffff66');
          if (s.kind === 'seeds') for (let i = 0; i < 14; i++) { R(c, s.x + 3 + (i * 7) % (s.w - 6), s.y + (i % 3), 2, 1, i % 2 ? '#3a3330' : '#f2ead8'); }
          else for (let i = 0; i < 4; i++) HR.Spr.drawAlmond(c, s.x + 6 + i * 6, s.y + 3);
          break;
        }
        case 'house':
          R(c, s.x, s.y + 8, s.w, s.h - 8, '#f2a3b8'); R(c, s.x - 3, s.y + 2, s.w + 6, 7, '#e0789a'); R(c, s.x - 3, s.y + 2, s.w + 6, 1, '#ffc4d4');
          R(c, s.x + s.w / 2 - 10, s.y + s.h - 22, 20, 22, '#4a2a35'); R(c, s.x + s.w / 2 - 8, s.y + s.h - 24, 16, 2, '#4a2a35');   // a door the hamster fits through
          R(c, s.x + 6, s.y + 14, 8, 7, '#bfe6ff'); R(c, s.x + s.w - 14, s.y + 14, 8, 7, '#bfe6ff');
          if (world.hams.some((h) => h.station && h.station.type === 'house')) HR.Render.text(c, 'ZZZ', s.x + s.w / 2 - 5, s.y - 8 - Math.round(Math.sin(world.t * 2) * 2), '#ffffff', 1, '#4a2a35');
          break;
        case 'sand': R(c, s.x - 2, s.y - 1, s.w + 4, s.h + 1, '#8fb6d9'); R(c, s.x, s.y, s.w, s.h - 1, '#f0dba0'); for (let i = 0; i < 12; i++) R(c, s.x + (i * 11) % s.w, s.y + 1 + (i % 3), 1, 1, '#d5b96f'); break;
        case 'ladder': for (let y = s.y; y < s.y + s.h; y += 6) R(c, s.x + 2, y, 12, 1, '#b9c1ca'); R(c, s.x + 1, s.y, 1, s.h, '#8b939c'); R(c, s.x + 14, s.y, 1, s.h, '#8b939c'); break;
        case 'gnaw': R(c, s.x, s.y, s.w, s.h, '#c99a5b'); R(c, s.x, s.y, s.w, 1, '#e6c08a'); for (let i = 0; i < s.chew; i++) R(c, s.x + ((i * 5) % s.w), s.y + ((i * 3) % 6), 2, 1, '#8a6232'); break;
        case 'mirror':
          R(c, s.x - 2, s.y - 2, s.w + 4, s.h + 2, '#c9a14a'); R(c, s.x, s.y, s.w, s.h, '#cfe9f5'); R(c, s.x + 3, s.y + 3, 3, s.h - 10, '#ffffff'); R(c, s.x + 8, s.y + 3, 1, s.h - 16, '#ffffff');
          HR.Render.text(c, 'VISUAL', s.x + s.w / 2 - 11, s.y - 9, '#fff', 1, '#4a3014');
          break;
        case 'board':
          R(c, s.x + s.w / 2 - 1, s.y + 18, 2, s.h - 18, '#7a5a3a');
          R(c, s.x, s.y, s.w, 20, '#5a3b22'); R(c, s.x + 2, s.y + 2, s.w - 4, 16, s.id === 'mode' ? '#2f5d3a' : s.id === 'bots' ? '#3a3f6a' : '#6a3a3a');
          HR.Render.text(c, s.label, s.x + s.w / 2 - HR.Render.textWidth(s.label) / 2, s.y + 7, '#fff');
          break;
        case 'start':
          R(c, s.x, s.y, s.w, s.h, 'rgba(255,230,120,0.12)');
          HR.Render.text(c, 'LARGADA', s.x + s.w / 2 - 13, s.y - 8, '#ffd23f', 1, '#3a2414');
          for (let i = 0; i < 3; i++) { const yy = s.y + 26 + i * 8 - ((world.t * 20) % 8); R(c, s.x + s.w / 2 - 2, yy, 5, 1, '#ffd23f'); R(c, s.x + s.w / 2 - 1, yy - 1, 3, 1, '#ffd23f'); R(c, s.x + s.w / 2, yy - 2, 1, 1, '#ffd23f'); }
          break;
      }
    }
    // seesaw
    const ss = lb.seesaw, ln = seesawLine(ss);
    R(c, ss.px - 5, ss.py, 10, FLOOR - ss.py, '#7a8693'); R(c, ss.px - 7, FLOOR - 2, 14, 2, '#5a6470');
    HR.OB.draw.line(c, ln.x1, ln.y1, ln.x2, ln.y2, '#f2c232'); HR.OB.draw.line(c, ln.x1, ln.y1 + 1, ln.x2, ln.y2 + 1, '#c99a1a'); HR.OB.draw.line(c, ln.x1, ln.y1 + 2, ln.x2, ln.y2 + 2, '#9a7410');
    // rope bridge planks
    const br = lb.bridge;
    for (let i = 1; i < br.length; i++) {
      const a = br[i - 1], b = br[i];
      HR.OB.draw.line(c, a.x, a.y - 6, b.x, b.y - 6, '#a07a4a');
      R(c, (a.x + b.x) / 2 - 4, (a.y + b.y) / 2, 8, 3, '#c99a5b'); R(c, (a.x + b.x) / 2 - 4, (a.y + b.y) / 2, 8, 1, '#e8c08a');
    }
    // the wheel's speedometer
    const wh = Lobby.find(world, 'wheel');
    if (wh.occ || wh.best > 0) {
      const kmh = Math.abs(wh.spd) * wh.r * 0.09;
      HR.Render.text(c, kmh.toFixed(1) + ' KM/H', wh.x - 18, wh.y - wh.r - 16, kmh > 30 ? '#ff5a5a' : '#ffffff', 1, '#2a1a10');
      HR.Render.text(c, 'RECORDE ' + wh.best.toFixed(1), wh.x - 22, wh.y - wh.r - 9, '#ffd23f', 1, '#2a1a10');
    }
    // the results board after a match
    if (lb.lastResult) drawResults(c, lb.lastResult, world);
  };

  function drawWheel(c, s) {
    R(c, s.x - 3, s.y, 6, FLOOR - s.y, '#8b939c'); R(c, s.x - 14, FLOOR - 3, 28, 3, '#6d757e');
    HR.OB.draw.ring(c, s.x, s.y, s.r, '#c3cbd3'); HR.OB.draw.ring(c, s.x, s.y, s.r - 1, '#8f99a3'); HR.OB.draw.ring(c, s.x, s.y, s.r - 4, '#c3cbd3');
    for (let i = 0; i < 24; i++) {
      const a = s.ang + (i / 24) * Math.PI * 2;
      const x0 = s.x + Math.cos(a) * (s.r - 4), y0 = s.y + Math.sin(a) * (s.r - 4);
      R(c, x0, y0, 1, 1, '#eef2f5');
    }
    for (let i = 0; i < 6; i++) { const a = s.ang + (i / 6) * Math.PI * 2; HR.OB.draw.line(c, s.x, s.y, s.x + Math.cos(a) * (s.r - 4), s.y + Math.sin(a) * (s.r - 4), '#aab4be'); }
    HR.OB.draw.disc(c, s.x, s.y, 3, '#5d6670');
  }

  function drawResults(c, res, world) {
    const x = 33 * T, y = 14.5 * T, w = 120;
    const rows = res.rows.slice(0, 6);
    const h = 16 + rows.length * 8;
    R(c, x, y, w, h, 'rgba(30,20,12,0.85)'); R(c, x, y, w, 1, '#ffd23f');
    HR.Render.text(c, 'ÚLTIMA: ' + res.title, x + 4, y + 4, '#ffd23f');
    rows.forEach((r, i) => {
      HR.Render.text(c, (i + 1) + '. ' + (r.name || '?').slice(0, 10), x + 4, y + 14 + i * 8, i === 0 ? '#fff' : '#cfc3b0');
      HR.Render.text(c, String(r.pts), x + w - 4 - HR.Render.textWidth(String(r.pts)), y + 14 + i * 8, '#ffd23f');
    });
    void world;
  }

  // Transparent tubes are drawn over the hamsters inside them.
  Lobby.drawFront = function (c, world) {
    const lb = world.lobby;
    if (!lb) return;
    for (const s of lb.st) {
      if (s.type !== 'tube') continue;
      const steps = Math.ceil(s.len);
      for (let i = 0; i <= steps; i += 1) {
        const p = Lobby.pointAt(s, i);
        const nx = -p.ty, ny = p.tx;
        const half = Math.round(9 * HR.Ham.K), glint = -Math.round(5 * HR.Ham.K);   // tubes as wide as the hamster model
        for (let k = -half; k <= half; k++) {
          const edge = Math.abs(k) >= half - 1;
          c.fillStyle = edge ? 'rgba(190,230,255,0.7)' : k === glint ? 'rgba(255,255,255,0.35)' : 'rgba(170,215,245,0.14)';
          if (!edge && k !== -5 && i % 2) continue;
          c.fillRect(Math.round(p.x + nx * k), Math.round(p.y + ny * k), 1, 1);
        }
      }
      for (const end of [0, s.len]) {
        const p = Lobby.pointAt(s, end);
        const nx = -p.ty, ny = p.tx;
        const rim = Math.round(10 * HR.Ham.K);
        for (let k = -rim; k <= rim; k++) c.fillRect(Math.round(p.x + nx * k), Math.round(p.y + ny * k), 1, 1);
        c.fillStyle = '#5ab0e8';
        for (let k = -10; k <= 10; k++) c.fillRect(Math.round(p.x + nx * k + p.tx), Math.round(p.y + ny * k + p.ty), 1, 1);
      }
    }
    const st = Lobby.find(world, 'start');
    R(c, st.x, st.y, 2, st.h, 'rgba(255,210,63,0.6)'); R(c, st.x + st.w - 2, st.y, 2, st.h, 'rgba(255,210,63,0.6)');
    R(c, st.x, st.y, st.w, 2, '#ffd23f');
  };
})(typeof window !== 'undefined' ? window : globalThis);
