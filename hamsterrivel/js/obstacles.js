// Hamsterrível — obstacle catalog: hazards, neutral Party Run pieces and projectiles.
// Each def: name, cat, w, h (tiles), dir (can face left), init, update, hazards, solids, forces,
// dangerAt (for bots) and draw (pixel art into the low-res buffer, world coordinates).
(function (root) {
  'use strict';
  const HR = root.HR;
  const T = HR.C.TILE;
  const TAU = Math.PI * 2;

  const OB = HR.OB = { defs: {}, proj: {} };

  OB.create = function (type, x, y, rot, owner, extra) {
    const o = Object.assign({ id: HR.uid(), type, x, y, rot: rot || 0, owner: owner || 0, t: 0, s: {} }, extra || {});
    const d = OB.defs[type];
    if (d && d.init) d.init(o);
    return o;
  };
  // a throwaway instance (for checks), without using up an id
  OB.temp = function (type, x, y, rot, extra) {
    const o = Object.assign({ id: -1, type, x, y, rot: rot || 0, owner: 0, t: 0, s: {} }, extra || {});
    const d = OB.defs[type];
    if (d && d.init) d.init(o);
    return o;
  };
  OB.reset = function (o) { o.t = 0; o.s = { blood: o.s ? o.s.blood || 0 : 0 }; o.dead = false; const d = OB.defs[o.type]; if (d && d.init) d.init(o); };
  OB.dirOf = (o) => (o.rot === 2 ? -1 : 1);
  OB.footprint = function (o) {
    const d = OB.defs[o.type];
    // len counts tiles for a conveyor; a laser's len is its beam, not its body
    const w = (o.span ? o.span + 2 * T : (o.len && o.type !== 'laser' ? o.len * T : d.w * T));
    return { x: o.x, y: o.y, w, h: d.h * T };
  };
  const cyc = (o, period) => (((o.t + (o.phase || 0) * period) % period) + period) % period;
  // Everything an obstacle can ever reach (footprint, solids, wind, hazard zones over a few seconds,
  // shots): protected start and goal zones must stay clear of all of it, not just of the footprint.
  OB.reachBox = function (o, world) {
    const d = OB.defs[o.type], fp = OB.footprint(o);
    let x0 = fp.x, y0 = fp.y, x1 = fp.x + fp.w, y1 = fp.y + fp.h;
    const add = (r) => {
      if (r.shape === 'circle') { x0 = Math.min(x0, r.x - r.r); y0 = Math.min(y0, r.y - r.r); x1 = Math.max(x1, r.x + r.r); y1 = Math.max(y1, r.y + r.r); }
      else { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }
    };
    if (!d) return fp;
    try {
      if (d.solids) for (const r of d.solids(o, world)) add(r);
      if (d.forces) for (const r of d.forces(o, world)) add(r);
      if (d.cat === 'hazard' && d.hazards) {
        const t0 = o.t;
        for (let t = 0; t <= 4; t += 0.1) { o.t = t; for (const r of d.hazards(o, world, true) || []) add(r); }
        o.t = t0;
      }
    } catch (e) { /* a def that needs live state: the footprint will do */ }
    const dir = OB.dirOf(o);
    if (o.type === 'bomb') add({ shape: 'circle', x: o.x + 8, y: o.y + 6, r: 44 });
    if (o.type === 'mousetrap') add({ x: o.x + 1, y: o.y - 8, w: 30, h: 22 });
    if (o.type === 'stapler') add({ x: dir > 0 ? o.x : o.x - 12 * T, y: o.y, w: 14 * T, h: 16 });
    if (o.type === 'pinroller') add({ x: dir > 0 ? o.x : o.x - 14 * T, y: o.y, w: 16 * T, h: 5 * T });
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };

  const bloodHit = (o) => () => { o.s.blood = Math.min(12, (o.s.blood || 0) + 1); };

  // ---- tiny pixel helpers ---------------------------------------------------------------------
  function R(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function P(ctx, x, y, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function disc(ctx, cx, cy, r, c) {
    ctx.fillStyle = c;
    for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.8)); ctx.fillRect(Math.round(cx - hw), Math.round(cy + dy), hw * 2 + 1, 1); }
  }
  function ring(ctx, cx, cy, r, c) {
    ctx.fillStyle = c;
    const n = Math.max(12, Math.round(r * 7));
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1); }
  }
  function line(ctx, x0, y0, x1, y1, c) {
    ctx.fillStyle = c;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1);
  }
  OB.draw = { R, P, disc, ring, line };
  const BLOOD = ['#c8102e', '#9e0b22', '#e0243f'];
  function bloodSpots(ctx, o, x, y, w, h, n) {
    const k = Math.min(n || 12, o.s.blood || 0);
    let s = o.id * 977;
    for (let i = 0; i < k * 3; i++) { s = (s * 16807) % 2147483647; const px = x + (s % w); s = (s * 16807) % 2147483647; const py = y + (s % h); P(ctx, px, py, BLOOD[i % 3]); }
  }

  // ---- mounts: hanging hazards are held by something you can see ----------------------------------
  // A pole from the floor below, a rod from the ceiling above, or a crane arm from the nearest
  // ground beside (over a gap). Visual only; cached per level.
  const solidAt = (L, tx, ty) => { const t = HR.Phys.tileAt(L, tx, ty); return t === 1 || t === 2; };
  function mountOf(o, world, cx, cy, prefer) {
    const L = world && world.level;
    if (!L) return null;
    if (o._mountL === L && o._mountX === o.x && o._mountY === o.y) return o._mount;
    const tx = Math.floor(cx / T), ty = Math.floor(cy / T);
    const floorBelow = (col, from, max) => { for (let y = from; y < Math.min(L.h, from + max); y++) if (solidAt(L, col, y)) return y * T; return null; };
    const ceilAbove = (col, from, max) => { for (let y = from; y >= Math.max(0, from - max); y--) if (HR.Phys.tileAt(L, col, y) === 1) return (y + 1) * T; return null; };
    let m = null;
    const pole = () => { const f = floorBelow(tx, ty + 1, 6); return f !== null ? { k: 'pole', y1: f } : null; };
    const rod = () => { const c = ceilAbove(tx, ty - 1, 9); return c !== null ? { k: 'rod', y0: c } : null; };
    const arm = () => {
      for (let dx = 1; dx <= 6; dx++) for (const sg of [1, -1]) {
        const col = tx + dx * sg, f = floorBelow(col, ty, 8);
        if (f !== null && !solidAt(L, col, ty)) return { k: 'arm', x: col * T + 8, y1: f };
      }
      return null;
    };
    for (const f of prefer === 'hang' ? [rod, arm, pole] : [pole, rod, arm]) { m = f(); if (m) break; }
    o._mount = m; o._mountL = L; o._mountX = o.x; o._mountY = o.y;
    return m;
  }
  // draws the mount (behind the hazard); top = how far above the axle the arm runs
  function drawMount(ctx, m, cx, cy, top) {
    const dark = '#4f5560', lite = '#7c8899';
    if (m.k === 'pole') { R(ctx, cx - 1, cy, 3, m.y1 - cy, dark); R(ctx, cx - 1, cy, 1, m.y1 - cy, lite); R(ctx, cx - 4, m.y1 - 2, 9, 2, '#3a3f48'); }
    else if (m.k === 'rod') { R(ctx, cx - 1, m.y0, 2, cy - m.y0, dark); R(ctx, cx - 3, m.y0, 6, 2, '#3a3f48'); }
    else if (m.k === 'arm') {
      const ay = cy - top;
      R(ctx, m.x - 1, ay, 3, m.y1 - ay, dark); R(ctx, m.x - 1, ay, 1, m.y1 - ay, lite); R(ctx, m.x - 4, m.y1 - 2, 9, 2, '#3a3f48');
      R(ctx, Math.min(m.x, cx), ay, Math.abs(m.x - cx) + 1, 3, dark); R(ctx, Math.min(m.x, cx), ay, Math.abs(m.x - cx) + 1, 1, lite);
      R(ctx, cx - 1, ay, 2, top, dark);
    }
  }
  OB.mountOf = mountOf;

  // ---- generic danger probe: hazards at a future time ------------------------------------------
  OB.dangerAt = function (o, world, x, y, ahead, pad) {
    const d = OB.defs[o.type];
    if (!d || !d.hazards) return false;
    if (d.dangerAt) return d.dangerAt(o, world, x, y, ahead, pad);
    const t0 = o.t;
    o.t = t0 + (ahead || 0);
    let hz;
    try { hz = d.hazards(o, world, true); } finally { o.t = t0; }
    pad = pad || 10;
    for (const z of hz) {
      if (z.shape === 'circle') { if (HR.dist2(x, y, z.x, z.y) < (z.r + pad) * (z.r + pad)) return true; }
      else if (x > z.x - pad && x < z.x + z.w + pad && y > z.y - pad && y < z.y + z.h + pad) return true;
    }
    return false;
  };

  // =========================================================================================
  // HAZARDS
  // =========================================================================================
  OB.defs.saw = {
    name: 'Serra circular', cat: 'hazard', w: 2, h: 2, desc: 'Gira sem parar. Fatia o que encostar.',
    hazards(o) { return [{ shape: 'circle', x: o.x + 16, y: o.y + 16, r: 12, type: 'slash', dmg: 15, cd: 0.12, knock: { x: 0, y: -90 }, onHit: bloodHit(o) }]; },
    draw(ctx, o, world) {
      const cx = o.x + 16, cy = o.y + 16;
      const m = world ? mountOf(o, world, cx, cy) : null;
      if (m) drawMount(ctx, m, cx, cy, 18);
      else R(ctx, cx - 1, o.y - 2, 2, 6, '#5a5f6b');
      disc(ctx, cx, cy, 12, '#9aa3ad');
      disc(ctx, cx, cy, 10, '#c3cad3');
      const a0 = o.t * 18;
      for (let i = 0; i < 16; i++) {
        const a = a0 + (i / 16) * TAU;
        const tx = cx + Math.cos(a) * 13, ty = cy + Math.sin(a) * 13;
        P(ctx, tx, ty, i < (o.s.blood || 0) ? '#b01030' : '#e6ebf0');
        P(ctx, cx + Math.cos(a + 0.12) * 12, cy + Math.sin(a + 0.12) * 12, '#7d8692');
      }
      for (let i = 0; i < 3; i++) { const a = -a0 * 0.5 + i * 2.1; line(ctx, cx, cy, cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, '#aeb6c0'); }
      disc(ctx, cx, cy, 3, '#4a505a');
      P(ctx, cx - 1, cy - 1, '#d9dee4');
      bloodSpots(ctx, o, cx - 9, cy - 9, 18, 18);
    },
  };

  OB.defs.sawrail = {
    name: 'Serra no trilho', cat: 'hazard', w: 6, h: 2, desc: 'Vai e volta pelo trilho.',
    init(o) { if (!o.span) o.span = 4 * T; },
    pos(o) { const k = 0.5 - 0.5 * Math.cos(o.t * 1.6 + (o.phase || 0) * TAU); return { x: o.x + 16 + o.span * k, y: o.y + 16 }; },
    hazards(o) { const p = this.pos(o); return [{ shape: 'circle', x: p.x, y: p.y, r: 12, type: 'slash', dmg: 15, cd: 0.12, knock: { x: 0, y: -90 }, onHit: bloodHit(o) }]; },
    draw(ctx, o, world) {
      // legs from both rail ends down to whatever is underneath
      if (world && world.level && (o._legsL !== world.level || o._legsX !== o.x)) {
        o._legsL = world.level; o._legsX = o.x; o._legs = [];
        for (const lx of [o.x + 9, o.x + o.span + 22]) {
          for (let y = Math.floor((o.y + 18) / T); y < Math.min(world.level.h, Math.floor((o.y + 18) / T) + 5); y++) if (solidAt(world.level, Math.floor(lx / T), y)) { o._legs.push({ x: lx, y1: y * T }); break; }
        }
      }
      for (const lg of o._legs || []) { R(ctx, lg.x - 1, o.y + 17, 2, lg.y1 - o.y - 17, '#4f5560'); R(ctx, lg.x - 3, lg.y1 - 2, 6, 2, '#3a3f48'); }
      R(ctx, o.x + 8, o.y + 15, o.span + 16, 2, '#3b3f48');
      R(ctx, o.x + 8, o.y + 17, o.span + 16, 1, '#23262c');
      for (let x = o.x + 10; x < o.x + o.span + 24; x += 12) P(ctx, x, o.y + 15, '#8d939d');
      const p = this.pos(o);
      OB.defs.saw.draw(ctx, { x: p.x - 16, y: p.y - 16, t: o.t, s: o.s, id: o.id });
    },
  };

  OB.defs.mousetrap = {
    name: 'Ratoeira', cat: 'hazard', w: 2, h: 1, desc: 'Pisou, PLAFT.',
    init(o) { o.s.state = 'armed'; o.s.k = 0; },
    update(o, world, dt) {
      const s = o.s;
      if (s.state === 'armed') {
        for (const h of world.hams) {
          if (h.dead || h.station) continue;
          if (h.x > o.x + 1 && h.x < o.x + 31 && h.y >= o.y + 6 && h.y <= o.y + 17 && h.onGround !== undefined) { s.state = 'snap'; s.k = 0; world.event({ e: 'sfx', s: 'snap', x: o.x + 16, y: o.y + 10 }); break; }
        }
      } else if (s.state === 'snap') { s.k += dt; if (s.k > 0.12) { s.state = 'shut'; s.k = 0; } }
      else if (s.state === 'shut') { s.k += dt; if (s.k > 2.2) { s.state = 'reset'; s.k = 0; } }
      else if (s.state === 'reset') { s.k += dt; if (s.k > 0.6) { s.state = 'armed'; s.k = 0; } }
    },
    hazards(o) {
      if (o.s.state !== 'snap') return [];
      return [{ shape: 'rect', x: o.x + 1, y: o.y - 8, w: 30, h: 22, type: 'crush', dmg: 30, cd: 0.6, all: true, onHit: bloodHit(o) }];
    },
    dangerAt(o, world, x, y, ahead, pad) { return x > o.x - 4 && x < o.x + 36 && y > o.y - 10 && y < o.y + 18; },
    solids(o) { return [{ x: o.x, y: o.y + 12, w: 32, h: 4, oneway: true }]; },
    draw(ctx, o) {
      const y = o.y + 11;
      R(ctx, o.x, y, 32, 5, '#c08a4f'); R(ctx, o.x, y + 4, 32, 1, '#8a5a2e'); R(ctx, o.x, y, 32, 1, '#dcae73');
      for (let i = 4; i < 30; i += 7) P(ctx, o.x + i, y + 2, '#a8743f');
      R(ctx, o.x + 13, y - 2, 6, 2, '#7b818a');
      // bait
      P(ctx, o.x + 21, y - 2, '#f3c64a'); R(ctx, o.x + 20, y - 1, 4, 1, '#f3c64a'); P(ctx, o.x + 22, y - 1, '#d9a42c');
      const s = o.s;
      let ang = 0;   // 0 = bar resting to the right (armed), PI = slammed to the left
      if (s.state === 'snap') ang = Math.PI * Math.min(1, s.k / 0.12);
      else if (s.state === 'shut') ang = Math.PI;
      else if (s.state === 'reset') ang = Math.PI * (1 - s.k / 0.6);
      const px = o.x + 16, py = y - 1;
      const L = 14;
      const ex = px + Math.cos(ang) * L, ey = py - Math.sin(ang) * L * 0.55;
      line(ctx, px, py, ex, ey, '#cfd5dc');
      line(ctx, px, py + 1, ex, ey + 1, '#6c727b');
      bloodSpots(ctx, o, o.x + 2, y - 2, 28, 4);
    },
  };

  OB.defs.blender = {
    name: 'Liquidificador', cat: 'hazard', w: 3, h: 3, desc: 'Caiu, virou vitamina.',
    hazards(o) { return [{ shape: 'rect', x: o.x + 5, y: o.y + 6, w: 38, h: 38, type: 'slash', dmg: 26, cd: 0.07, all: true, cause: 'blender', trap: true, knock: { x: 0, y: -170 }, onHit: bloodHit(o) }]; },
    dangerAt(o, world, x, y) { return x > o.x - 2 && x < o.x + 50 && y > o.y - 6 && y < o.y + 48; },
    solids(o) { return [{ x: o.x, y: o.y, w: 4, h: 48 }, { x: o.x + 44, y: o.y, w: 4, h: 48 }, { x: o.x, y: o.y + 44, w: 48, h: 4 }]; },
    draw(ctx, o) {
      const b = o.s.blood || 0;
      const lvl = Math.min(30, 4 + b * 2.5);
      R(ctx, o.x + 4, o.y + 44 - lvl, 40, lvl, b > 0 ? '#c4223e' : '#f4e1b5');
      if (b > 0) for (let i = 0; i < 6; i++) P(ctx, o.x + 8 + ((o.t * 40 + i * 9) % 32), o.y + 44 - lvl + 1 + (i % 3), '#e8566c');
      // blades
      const a = o.t * 30;
      for (let i = 0; i < 2; i++) { const aa = a + i * Math.PI; line(ctx, o.x + 24, o.y + 40, o.x + 24 + Math.cos(aa) * 12, o.y + 40 + Math.sin(aa) * 2, '#dfe5ea'); }
      R(ctx, o.x + 22, o.y + 40, 4, 4, '#5c626b');
      // glass walls
      R(ctx, o.x, o.y, 4, 48, 'rgba(180,225,240,0.55)'); R(ctx, o.x + 44, o.y, 4, 48, 'rgba(180,225,240,0.55)');
      R(ctx, o.x + 1, o.y + 2, 1, 40, '#f2fbff'); R(ctx, o.x + 45, o.y + 2, 1, 40, '#f2fbff');
      R(ctx, o.x, o.y + 44, 48, 4, '#3d4350'); R(ctx, o.x + 4, o.y + 45, 6, 2, '#d23a3a');
      for (let y = o.y + 8; y < o.y + 40; y += 8) { P(ctx, o.x + 2, y, '#ffffff'); P(ctx, o.x + 46, y, '#ffffff'); }
    },
  };

  OB.defs.press = {
    name: 'Prensa hidráulica', cat: 'hazard', w: 2, h: 1, desc: 'Desce sem dó. Achata tudo.',
    init(o) { o.s.reach = 0; },
    reach(o, world) {
      if (o.s.reach) return o.s.reach;
      let r = 4 * T;
      if (world) {
        for (let y = o.y + 12; y < o.y + 12 * T; y += 2) {
          if (HR.Phys.tileAt(world.level, Math.floor((o.x + 16) / T), Math.floor(y / T)) === 1) { r = y - (o.y + 12); break; }
        }
      }
      o.s.reach = Math.max(16, r);
      return o.s.reach;
    },
    ext(o, world) {
      const c = cyc(o, 2.6), R0 = this.reach(o, world) - 8;
      if (c < 1.2) return { e: 0, slam: false };
      if (c < 1.32) return { e: R0 * ((c - 1.2) / 0.12), slam: true };
      if (c < 1.75) return { e: R0, slam: true, hold: true };
      return { e: R0 * (1 - (c - 1.75) / 0.85), slam: false };
    },
    hazards(o, world) {
      const x = this.ext(o, world);
      if (!x.slam) return [];
      const py = o.y + 12 + x.e;
      return [{ shape: 'rect', x: o.x + 1, y: py - 2, w: 30, h: 10, type: 'crush', dmg: 48, cd: 0.4, all: true, onHit: bloodHit(o), knock: { x: 0, y: 0 } }];
    },
    dangerAt(o, world, x, y, ahead) {
      if (x < o.x - 8 || x > o.x + 40 || y < o.y || y > o.y + 12 + this.reach(o, world) + 4) return false;
      const t0 = o.t;
      for (let a = 0; a <= (ahead || 0) + 0.35; a += 0.1) { o.t = t0 + a; if (this.ext(o, world).e > 2) { o.t = t0; return true; } }
      o.t = t0;
      return false;
    },
    solids(o, world) {
      const x = this.ext(o, world);
      return [{ x: o.x, y: o.y, w: 32, h: 12 }, { x: o.x + 1, y: o.y + 12 + x.e, w: 30, h: 6 }];
    },
    draw(ctx, o, world) {
      const x = this.ext(o, world);
      // the piston column runs up to the ceiling it hangs from (or out of sight)
      if (world && world.level && (o._topL !== world.level || o._topX !== o.x || o._topY !== o.y)) {
        o._topL = world.level; o._topX = o.x; o._topY = o.y; o._top = o.y - 400;
        for (let y = Math.floor(o.y / T) - 1; y >= 0; y--) if (HR.Phys.tileAt(world.level, Math.floor((o.x + 16) / T), y) === 1) { o._top = (y + 1) * T; break; }
      }
      const top = o._top !== undefined ? o._top : o.y - 400;
      R(ctx, o.x + 12, top, 8, o.y - top, '#55606e'); R(ctx, o.x + 13, top, 2, o.y - top, '#7c8899');
      if (top > o.y - 400) { R(ctx, o.x + 6, top, 20, 3, '#3a3f48'); R(ctx, o.x + 6, top + 3, 20, 1, '#23262c'); }
      R(ctx, o.x, o.y, 32, 12, '#e0b030'); R(ctx, o.x, o.y + 10, 32, 2, '#a97f17'); R(ctx, o.x, o.y, 32, 1, '#f6d872');
      for (let i = 0; i < 4; i++) R(ctx, o.x + 2 + i * 8, o.y + 3, 4, 6, i % 2 ? '#2a2a2a' : '#e0b030');
      R(ctx, o.x + 13, o.y + 12, 6, x.e, '#c9cfd6'); R(ctx, o.x + 14, o.y + 12, 1, x.e, '#f1f4f7');
      const py = o.y + 12 + x.e;
      R(ctx, o.x - 1, py, 34, 7, '#6b7480'); R(ctx, o.x - 1, py, 34, 1, '#9aa3ae'); R(ctx, o.x - 1, py + 6, 34, 1, '#3e444d');
      bloodSpots(ctx, o, o.x, py + 5, 32, 3);
    },
  };

  OB.defs.tacks = {
    name: 'Tachinhas', cat: 'hazard', w: 2, h: 1, desc: 'Pontudas e coloridas.',
    // a yelp and a hop forward off the tacks, with one cooldown for the whole body (no bouncing in place)
    hazards(o) { return [{ shape: 'rect', x: o.x + 1, y: o.y + 9, w: 30, h: 7, type: 'pierce', dmg: 9, cd: 0.9, cdAll: true, knock: { x: 150, y: -210 }, knockDir: 'face', lock: 0.12, onHit: bloodHit(o) }]; },
    draw(ctx, o) {
      const cols = ['#e2453c', '#3c7de2', '#f2c230', '#4cc26a'];
      for (let i = 0; i < 5; i++) {
        const x = o.x + 2 + i * 6, y = o.y + 16;
        R(ctx, x, y - 3, 5, 3, cols[(i + o.id) % 4]); R(ctx, x, y - 3, 5, 1, '#ffffff55');
        R(ctx, x + 2, y - 8, 1, 5, '#d8dde3'); P(ctx, x + 2, y - 9, '#ffffff');
        if (i < (o.s.blood || 0)) { P(ctx, x + 2, y - 8, '#b8102c'); P(ctx, x + 2, y - 7, '#b8102c'); }
      }
    },
  };

  OB.defs.toaster = {
    name: 'Torradeira', cat: 'hazard', w: 2, h: 1, desc: 'Queima e catapulta.',
    phase(o) { return cyc(o, 3); },
    hazards(o) {
      const c = this.phase(o);
      if (c < 2.7 || c > 2.95) return [];
      return [{ shape: 'rect', x: o.x + 4, y: o.y - 12, w: 24, h: 14, type: 'burn', dmg: 8, cd: 0.6, all: true, knock: { x: 0, y: -560 }, lock: 0.05 }];
    },
    solids(o) { return [{ x: o.x, y: o.y, w: 32, h: 16 }]; },
    draw(ctx, o) {
      const c = this.phase(o);
      const hot = c > 2 ? (c - 2) / 0.7 : 0;
      R(ctx, o.x, o.y, 32, 16, '#c9cfd6'); R(ctx, o.x, o.y, 32, 1, '#f4f6f8'); R(ctx, o.x, o.y + 15, 32, 1, '#6d747e');
      R(ctx, o.x + 1, o.y + 3, 1, 10, '#ffffff');
      const glow = hot > 0.1 ? (Math.sin(o.t * 30) > 0 ? '#ff7a1a' : '#ffb347') : '#3a3f47';
      R(ctx, o.x + 5, o.y + 1, 9, 2, glow); R(ctx, o.x + 18, o.y + 1, 9, 2, glow);
      R(ctx, o.x + 29, o.y + 6, 3, 4, '#2d3138');
      if (c > 2.7 && c < 3) {
        const k = (c - 2.7) / 0.3, dy = Math.sin(k * Math.PI) * 18;
        R(ctx, o.x + 6, o.y - 6 - dy, 7, 8, '#d79a4b'); R(ctx, o.x + 6, o.y - 6 - dy, 7, 1, '#8c5a21');
        R(ctx, o.x + 19, o.y - 6 - dy * 0.8, 7, 8, '#d79a4b'); R(ctx, o.x + 19, o.y - 6 - dy * 0.8, 7, 1, '#8c5a21');
      }
    },
  };

  OB.defs.stove = {
    name: 'Boca de fogão', cat: 'hazard', w: 2, h: 1, desc: 'Labaredas em ciclo.',
    on(o) { const c = cyc(o, 3); return c < 1.4 ? 'on' : c > 2.7 ? 'warn' : 'off'; },
    hazards(o) {
      if (this.on(o) !== 'on') return [];
      return [{ shape: 'rect', x: o.x + 7, y: o.y + 12 - 46, w: 18, h: 46, type: 'burn', dmg: 6, cd: 0.14, all: true }];
    },
    solids(o) { return [{ x: o.x, y: o.y + 12, w: 32, h: 4 }]; },
    draw(ctx, o) {
      R(ctx, o.x, o.y + 12, 32, 4, '#2b2e33'); R(ctx, o.x + 4, o.y + 11, 24, 1, '#4b4f57');
      for (let i = 0; i < 5; i++) P(ctx, o.x + 6 + i * 5, o.y + 12, '#6b7078');
      const st = this.on(o);
      if (st === 'warn') { for (let i = 0; i < 6; i++) if (Math.sin(o.t * 40 + i) > 0.3) P(ctx, o.x + 8 + i * 3, o.y + 10, '#4aa8ff'); }
      if (st === 'on') {
        for (let y = 0; y < 44; y++) {
          const w = Math.max(1, Math.round(9 - y * 0.15 + Math.sin(o.t * 25 + y * 0.7) * 2));
          const xo = Math.sin(o.t * 17 + y * 0.4) * 2;
          const c = y < 4 ? '#5ab8ff' : y < 18 ? '#ffe066' : y < 32 ? '#ff9a2e' : '#e8452c';
          R(ctx, o.x + 16 - w + xo, o.y + 10 - y, w * 2, 1, c);
        }
      }
    },
  };

  OB.defs.scissors = {
    name: 'Tesoura gigante', cat: 'hazard', w: 2, h: 2, desc: 'Abre... e CLAC.',
    ang(o) { const c = cyc(o, 2.2); return c < 1.6 ? 0.75 * Math.min(1, c / 0.5) : c < 1.72 ? 0.75 * (1 - (c - 1.6) / 0.12) : 0; },
    hazards(o) {
      const c = cyc(o, 2.2);
      if (c < 1.6 || c > 1.8) return [];
      return [{ shape: 'rect', x: o.x + 1, y: o.y + 8, w: 30, h: 16, type: 'slash', dmg: 34, cd: 0.5, onHit: bloodHit(o) }];
    },
    draw(ctx, o, world) {
      const a = this.ang(o), cx = o.x + 16, cy = o.y + 16;
      const m = world ? mountOf(o, world, cx, cy, 'hang') : null;
      if (m) drawMount(ctx, m, cx, cy, 20);
      else R(ctx, cx - 1, o.y - 30, 2, 30, '#555b66');
      const blade = (sgn, col) => {
        const aa = sgn * a;
        for (let i = -16; i <= 14; i++) {
          const x = cx + Math.cos(aa) * i, y = cy + Math.sin(aa) * i * (i > 0 ? 1 : -1) * 0.2 + Math.sin(aa) * i;
          P(ctx, x, y, i > 0 ? col : '#d84b2a');
          if (i > 0) P(ctx, x, y + sgn, '#9aa2ac');
        }
      };
      blade(1, '#dfe4ea'); blade(-1, '#eef2f6');
      disc(ctx, cx, cy, 2, '#4b515b');
      ring(ctx, cx - 14 * Math.cos(a), cy - 14 * Math.sin(a) - 1, 3, '#d84b2a');
      ring(ctx, cx - 14 * Math.cos(a), cy + 14 * Math.sin(a) + 1, 3, '#e8682f');
      bloodSpots(ctx, o, cx + 2, cy - 3, 12, 6);
    },
  };

  OB.defs.stapler = {
    name: 'Grampeador atirador', cat: 'hazard', w: 2, h: 1, dir: true, desc: 'Dispara grampos.',
    update(o, world, dt) {
      o.s.cd = (o.s.cd === undefined ? 0.8 : o.s.cd) - dt;
      if (o.s.cd <= 0) {
        o.s.cd = 1.6;
        const d = OB.dirOf(o);
        world.proj.push({ id: HR.uid(), kind: 'staple', x: o.x + (d > 0 ? 33 : -1), y: o.y + 6, vx: d * 290, vy: 0, t: 0, life: (14 * T) / 290, owner: o.owner, src: o.id, srcType: 'stapler' });   // staples fly 14 tiles (its reach box), not across the whole map
        o.s.kick = 0.12;
        world.event({ e: 'sfx', s: 'staple', x: o.x + 16, y: o.y + 6 });
      }
      if (o.s.kick > 0) o.s.kick -= dt;
    },
    hazards() { return []; },
    dangerAt(o, world, x, y) { const d = OB.dirOf(o); return Math.abs(y - (o.y + 6)) < 14 && (d > 0 ? x > o.x + 20 && x < o.x + 220 : x < o.x + 12 && x > o.x - 200); },
    solids(o) { return [{ x: o.x, y: o.y + 2, w: 32, h: 14 }]; },
    draw(ctx, o) {
      const d = OB.dirOf(o), k = o.s.kick > 0 ? 2 : 0;
      const X = (v) => (d > 0 ? o.x + v : o.x + 32 - v - 1);
      R(ctx, o.x, o.y + 12, 32, 4, '#2d3036');
      for (let i = 0; i < 30; i++) { const top = o.y + 4 + Math.round(i * 0.15) + (i > 22 ? k : 0); P(ctx, X(i), top, '#e23b3b'); R(ctx, X(i), top + 1, 1, o.y + 12 - top - 1, i % 9 === 0 ? '#a82424' : '#cf2f2f'); }
      R(ctx, d > 0 ? o.x + 28 : o.x, o.y + 9, 4, 3, '#9ca3ad');
    },
  };

  OB.defs.wire = {
    name: 'Fio desencapado', cat: 'hazard', w: 3, h: 1, desc: 'Zzzzt! Choque e atordoamento.',
    hazards(o) { return [{ shape: 'rect', x: o.x, y: o.y + 10, w: 48, h: 6, type: 'shock', dmg: 8, cd: 1.6, cdAll: true, knock: { x: 130, y: -170 }, knockAway: true, lock: 0.35 }]; },
    draw(ctx, o) {
      for (let x = 0; x < 48; x++) {
        const y = o.y + 13 + Math.round(Math.sin(x * 0.35) * 1.2);
        P(ctx, o.x + x, y, x % 12 < 6 ? '#3a3a3a' : '#c47a2c');
        if (x % 12 >= 6) P(ctx, o.x + x, y - 1, '#e8a254');
      }
      for (let i = 0; i < 5; i++) {
        if (Math.sin(o.t * 37 + i * 5.1) > 0.4) {
          const sx = o.x + 8 + i * 9, sy = o.y + 11;
          P(ctx, sx, sy, '#fff7a8'); P(ctx, sx + 1, sy - 1, '#ffe14d'); P(ctx, sx - 1, sy - 2, '#ffffff'); P(ctx, sx + 2, sy - 3, '#9fe9ff');
        }
      }
    },
  };

  OB.defs.bomb = {
    name: 'Bombinha', cat: 'hazard', w: 1, h: 1, desc: 'Chegou perto? BUM.',
    init(o) { o.s.st = 'idle'; o.s.k = 0; },
    update(o, world, dt) {
      const s = o.s;
      if (s.st === 'idle') {
        for (const h of world.hams) if (!h.dead && !h.station && HR.dist2(h.x, h.y - 6, o.x + 8, o.y + 10) < 26 * 26) { s.st = 'fuse'; s.k = 0; world.event({ e: 'sfx', s: 'fuse', x: o.x + 8, y: o.y }); break; }
      } else if (s.st === 'fuse') {
        s.k += dt;
        if (s.k > 0.75) { s.st = 'boom'; s.k = 0; world.event({ e: 'boom', x: o.x + 8, y: o.y + 10, r: 38 }); world.event({ e: 'sfx', s: 'boom', x: o.x + 8, y: o.y + 8 }); }
      } else if (s.st === 'boom') { s.k += dt; if (s.k > 0.1) { s.st = 'done'; } }
    },
    hazards(o) {
      if (o.s.st !== 'boom') return [];
      return [{ shape: 'circle', x: o.x + 8, y: o.y + 8, r: 38, type: 'blast', dmg: 36, cd: 1, all: true, knock: { x: 240, y: -280 }, knockAway: true }];
    },
    dangerAt(o, world, x, y) { return o.s.st !== 'done' && HR.dist2(x, y, o.x + 8, o.y + 8) < 44 * 44; },
    draw(ctx, o) {
      if (o.s.st === 'done' || o.s.st === 'boom') { if (o.s.st === 'done') { R(ctx, o.x + 2, o.y + 14, 12, 2, '#2a2420'); P(ctx, o.x + 5, o.y + 13, '#4a403a'); } return; }
      R(ctx, o.x + 4, o.y + 5, 8, 11, '#d6283a'); R(ctx, o.x + 4, o.y + 5, 2, 11, '#f0596a'); R(ctx, o.x + 4, o.y + 9, 8, 2, '#f3e9d2');
      R(ctx, o.x + 4, o.y + 15, 8, 1, '#8e1624');
      line(ctx, o.x + 8, o.y + 5, o.x + 10, o.y + 1, '#6d5a3a');
      if (o.s.st === 'fuse') { const f = Math.sin(o.t * 50) > 0; P(ctx, o.x + 10, o.y, f ? '#ffef7a' : '#ff8b2a'); P(ctx, o.x + 11, o.y - 1, '#fff'); P(ctx, o.x + 9, o.y - 1, '#ffb02e'); }
    },
  };

  OB.defs.pinroller = {
    name: 'Rolo de macarrão', cat: 'hazard', w: 2, h: 1, dir: true, desc: 'Solta rolos que achatam.',
    update(o, world, dt) {
      o.s.cd = (o.s.cd === undefined ? 1 : o.s.cd) - dt;
      if (o.s.cd <= 0) {
        o.s.cd = 4;
        const d = OB.dirOf(o);
        world.proj.push({ id: HR.uid(), kind: 'pin', x: o.x + 16 + d * 10, y: o.y + 4, vx: d * 70, vy: 0, w: 22, h: 9, dir: d, t: 0, life: 14, owner: o.owner, src: o.id, srcType: 'pinroller', onGround: false });
        world.event({ e: 'sfx', s: 'roll', x: o.x + 16, y: o.y + 8 });
      }
    },
    hazards() { return []; },
    solids(o) { return [{ x: o.x, y: o.y + 4, w: 32, h: 12 }]; },
    draw(ctx, o) {
      R(ctx, o.x, o.y + 4, 32, 12, '#b48a57'); R(ctx, o.x, o.y + 4, 32, 1, '#dcb684'); R(ctx, o.x + 2, o.y + 7, 28, 6, '#8d6436');
      R(ctx, o.x + 4, o.y + 8, 24, 4, '#e7c48f');
    },
  };

  OB.defs.grater = {
    name: 'Ralador de queijo', cat: 'hazard', w: 1, h: 2, desc: 'Encostou, ralou.',
    hazards(o) { return [{ shape: 'rect', x: o.x, y: o.y - 2, w: 16, h: 34, type: 'slash', dmg: 5, cd: 0.16, onHit: bloodHit(o), knock: { x: 0, y: -40 } }]; },
    solids(o) { return [{ x: o.x + 2, y: o.y + 2, w: 12, h: 30 }]; },
    draw(ctx, o) {
      R(ctx, o.x + 2, o.y + 2, 12, 30, '#b9c1ca'); R(ctx, o.x + 2, o.y + 2, 1, 30, '#e9eef2'); R(ctx, o.x + 13, o.y + 2, 1, 30, '#7b848f');
      for (let y = o.y + 5; y < o.y + 30; y += 3) for (let x = o.x + 4 + (y % 2); x < o.x + 12; x += 3) P(ctx, x, y, '#4b525b');
      R(ctx, o.x + 5, o.y - 2, 6, 4, '#2a2d33');
      bloodSpots(ctx, o, o.x + 3, o.y + 4, 10, 26);
    },
  };

  OB.defs.catpaw = {
    name: 'Toca do gato', cat: 'hazard', w: 2, h: 2, dir: true, desc: 'Uma pata com garras sai da toca.',
    ext(o) { const c = cyc(o, 2.6); if (c < 1.8) return 0; if (c < 1.95) return (c - 1.8) / 0.15; if (c < 2.15) return 1; return 1 - (c - 2.15) / 0.45; },
    hazards(o) {
      const e = this.ext(o);
      if (e < 0.5) return [];
      const d = OB.dirOf(o), len = 30 * e;
      const x = d > 0 ? o.x + 32 : o.x - len;
      return [{ shape: 'rect', x, y: o.y + 18, w: len, h: 12, type: 'slash', dmg: 18, cd: 0.5, knock: { x: d * 200, y: -130 }, onHit: bloodHit(o) }];
    },
    dangerAt(o, world, x, y) { const d = OB.dirOf(o); return y > o.y + 6 && y < o.y + 40 && (d > 0 ? x > o.x + 26 && x < o.x + 72 : x < o.x + 6 && x > o.x - 40); },
    solids(o) { return [{ x: o.x, y: o.y, w: 32, h: 32 }]; },
    draw(ctx, o) {
      const d = OB.dirOf(o);
      R(ctx, o.x, o.y, 32, 32, '#e7dccb'); R(ctx, o.x, o.y + 26, 32, 6, '#c9a27a'); R(ctx, o.x, o.y + 26, 32, 1, '#e3c39f');
      R(ctx, o.x, o.y, 32, 1, '#fff7ea'); R(ctx, o.x, o.y, 1, 32, '#fff7ea');
      // the arch hole on the facing side
      const hx = d > 0 ? o.x + 20 : o.x + 2;
      R(ctx, hx, o.y + 16, 10, 12, '#16110e'); R(ctx, hx + 1, o.y + 14, 8, 2, '#16110e'); R(ctx, hx + 3, o.y + 13, 4, 1, '#16110e');
      const e = this.ext(o);
      if (e < 0.05 && Math.sin(o.t * 1.3) > -0.6) { P(ctx, hx + 3, o.y + 19, '#c6f04a'); P(ctx, hx + 6, o.y + 19, '#c6f04a'); }
      if (e > 0) {
        const len = Math.round(30 * e);
        const x0 = d > 0 ? o.x + 30 : o.x + 2 - len;
        R(ctx, x0, o.y + 20, len, 7, '#e8913a'); R(ctx, x0, o.y + 20, len, 1, '#f6b26a');
        for (let i = 3; i < len; i += 6) R(ctx, x0 + i, o.y + 21, 2, 5, '#c66e1f');
        const tip = d > 0 ? x0 + len : x0;
        R(ctx, tip - 3, o.y + 19, 6, 9, '#f3a556');
        for (let k = 0; k < 3; k++) { P(ctx, tip + d * 3, o.y + 20 + k * 3, '#ffffff'); P(ctx, tip + d * 4, o.y + 21 + k * 3, '#ffffff'); }
        bloodSpots(ctx, o, tip - 4, o.y + 20, 8, 7, 6);
      }
    },
  };

  OB.defs.fan = {
    name: 'Ventilador sem grade', cat: 'hazard', w: 2, h: 2, dir: true, desc: 'Empurra longe. As pás cortam.',
    hazards(o) { const d = OB.dirOf(o); return [{ shape: 'circle', x: o.x + 16 + d * 4, y: o.y + 11, r: 9, type: 'slash', dmg: 20, cd: 0.15, onHit: bloodHit(o), knock: { x: d * 160, y: -60 } }]; },
    forces(o) {
      const d = OB.dirOf(o);
      const x = d > 0 ? o.x + 24 : o.x - 6 * T + 8;
      return [{ x, y: o.y - 4, w: 6 * T, h: 30, fx: d * 950, fy: -60, maxUp: 200 }];
    },
    solids(o) { return [{ x: o.x + 8, y: o.y + 24, w: 16, h: 8 }]; },
    draw(ctx, o) {
      const d = OB.dirOf(o), cx = o.x + 16, cy = o.y + 11;
      R(ctx, o.x + 8, o.y + 28, 16, 4, '#3c6fb4'); R(ctx, cx - 1, o.y + 16, 3, 12, '#2c548a');
      R(ctx, cx - d * 4 - 3, cy - 4, 6, 8, '#3c6fb4');
      for (let i = 0; i < 3; i++) {
        const a = o.t * 28 + i * 2.09;
        const ey = Math.sin(a) * 10;
        line(ctx, cx + d * 3, cy, cx + d * 4 + Math.cos(a) * 2 * d, cy + ey, '#d6e6f7');
        P(ctx, cx + d * 4, cy + ey, '#9cc0e6');
      }
      R(ctx, cx + d * 2, cy - 1, 2, 3, '#20406d');
      for (let i = 0; i < 4; i++) {
        const k = ((o.t * 2.5 + i * 0.25) % 1);
        const wx = d > 0 ? o.x + 26 + k * 80 : o.x + 6 - k * 80, wy = o.y + 2 + i * 6;
        if (k < 0.85) R(ctx, wx, wy, 6, 1, 'rgba(255,255,255,0.55)');
      }
      bloodSpots(ctx, o, cx, cy - 8, 6, 16, 8);
    },
  };

  OB.defs.laser = {
    name: 'Laser', cat: 'hazard', w: 1, h: 1, dir: true, desc: 'Queima. Quem fica no feixe vira carvão. Liga e desliga.',
    st(o) { const c = cyc(o, 3.2); return c < 1.5 ? 'on' : c > 2.7 ? 'warn' : 'off'; },
    beam(o, world) {
      const d = OB.dirOf(o);
      const y = o.y + 8;
      const x0 = d > 0 ? o.x + 16 : o.x;
      let len = 0;
      if (world) {
        for (len = 0; len < (o.len || 22 * T); len += 4) {
          const x = x0 + d * len;
          if (HR.Phys.tileAt(world.level, Math.floor(x / T), Math.floor(y / T)) === 1) break;
        }
      } else len = 10 * T;
      return { x: d > 0 ? x0 : x0 - len, y: y - 1, w: len, h: 3 };
    },
    hazards(o, world) {
      if (this.st(o) !== 'on') return [];
      const b = this.beam(o, world);
      // burns everything in the beam a little at a time: a quick dash leaves singes, standing in it chars you
      return [{ shape: 'rect', x: b.x, y: b.y, w: b.w, h: b.h, type: 'burn', dmg: 3.2, cd: 0.2, all: true, trap: true }];
    },
    solids(o) { return [{ x: o.x, y: o.y + 2, w: 16, h: 14 }]; },
    draw(ctx, o, world) {
      const d = OB.dirOf(o);
      R(ctx, o.x, o.y + 2, 16, 14, '#3a3f49'); R(ctx, o.x, o.y + 2, 16, 1, '#6a7280');
      R(ctx, d > 0 ? o.x + 13 : o.x, o.y + 6, 3, 5, '#d31f3a');
      const st = this.st(o);
      const b = this.beam(o, world);
      if (st === 'on') {
        R(ctx, b.x, b.y, b.w, 3, '#ff2747'); R(ctx, b.x, b.y + 1, b.w, 1, '#ffd1d8');
        const ex = d > 0 ? b.x + b.w : b.x;
        for (let i = 0; i < 3; i++) P(ctx, ex + (Math.sin(o.t * 50 + i) * 3), b.y - 1 + i, '#fff3a0');
      } else if (st === 'warn' && Math.sin(o.t * 40) > 0) R(ctx, b.x, b.y + 1, b.w, 1, 'rgba(255,60,80,0.5)');
    },
  };

  // =========================================================================================
  // NEUTRAL PIECES (Party Run building blocks)
  // =========================================================================================
  OB.defs.block = {
    name: 'Bloco de brinquedo', cat: 'piece', w: 1, h: 1, desc: 'Sólido. Para subir ou bloquear.',
    solids(o) { return [{ x: o.x, y: o.y, w: 16, h: 16 }]; },
    draw(ctx, o) {
      const cols = [['#e94b3c', '#ff8a7a', '#a5281d'], ['#3d8be0', '#86bdf5', '#1f5aa3'], ['#f1c232', '#ffe28a', '#b38b12'], ['#4cbf6b', '#95e6a9', '#2b8445']][o.id % 4];
      R(ctx, o.x, o.y, 16, 16, cols[0]); R(ctx, o.x, o.y, 16, 1, cols[1]); R(ctx, o.x, o.y, 1, 16, cols[1]);
      R(ctx, o.x + 15, o.y, 1, 16, cols[2]); R(ctx, o.x, o.y + 15, 16, 1, cols[2]);
      R(ctx, o.x + 5, o.y + 4, 6, 8, '#ffffff'); R(ctx, o.x + 7, o.y + 6, 2, 4, cols[0]);
    },
  };
  OB.defs.plank = {
    name: 'Régua', cat: 'piece', w: 3, h: 1, desc: 'Plataforma vazada: dá para subir por baixo.',
    solids(o) { return [{ x: o.x, y: o.y, w: 48, h: 4, oneway: true }]; },
    draw(ctx, o) {
      R(ctx, o.x, o.y, 48, 4, '#f0d36c'); R(ctx, o.x, o.y, 48, 1, '#fff2b0'); R(ctx, o.x, o.y + 3, 48, 1, '#b8962e');
      for (let x = 2; x < 47; x += 3) R(ctx, o.x + x, o.y + 1, 1, x % 12 === 2 ? 2 : 1, '#5a4a1a');
    },
  };
  OB.defs.fallplat = {
    name: 'Biscoito quebradiço', cat: 'piece', w: 2, h: 1, desc: 'Racha e cai quando pisam.',
    init(o) { o.s.st = 'ok'; o.s.k = 0; o.s.dy = 0; o.s.vy = 0; },
    update(o, world, dt) {
      const s = o.s;
      if (s.st === 'ok') {
        for (const h of world.hams) if (h.onGround && h.ground && h.ground.src === o.id) { s.st = 'shake'; s.k = 0; world.event({ e: 'sfx', s: 'crack', x: o.x + 16, y: o.y }); break; }
      } else if (s.st === 'shake') { s.k += dt; if (s.k > 0.55) { s.st = 'fall'; } }
      else if (s.st === 'fall') { s.vy += 900 * dt; s.dy += s.vy * dt; if (s.dy > 500) s.st = 'gone'; }
    },
    solids(o) {
      if (o.s.st === 'gone') return [];
      return [{ x: o.x, y: o.y + o.s.dy, w: 32, h: 8, vy: o.s.st === 'fall' ? o.s.vy : 0, src: o.id }];
    },
    draw(ctx, o) {
      if (o.s.st === 'gone') return;
      const sx = o.s.st === 'shake' ? Math.round(Math.sin(o.t * 70)) : 0, y = o.y + o.s.dy;
      R(ctx, o.x + sx, y, 32, 8, '#d9a35c'); R(ctx, o.x + sx, y, 32, 1, '#f3c98b'); R(ctx, o.x + sx, y + 7, 32, 1, '#9b6a2c');
      for (let i = 3; i < 30; i += 5) P(ctx, o.x + sx + i, y + 3 + (i % 2), '#8a5a22');
      if (o.s.st !== 'ok') line(ctx, o.x + sx + 10, y, o.x + sx + 16, y + 7, '#6b4317');
    },
  };
  OB.defs.conveyor = {
    name: 'Esteira', cat: 'piece', w: 3, h: 1, dir: true, desc: 'Arrasta para um lado.',
    init(o) { if (!o.len) o.len = 3; if (o.dir !== undefined && o.rot === 0 && o.dir < 0) o.rot = 2; },
    solids(o) { return [{ x: o.x, y: o.y, w: o.len * T, h: 10, surf: { conveyor: OB.dirOf(o) * 65 } }]; },
    draw(ctx, o) {
      const w = o.len * T, d = OB.dirOf(o);
      R(ctx, o.x, o.y, w, 10, '#2f3238'); R(ctx, o.x, o.y, w, 2, '#4d525b');
      const off = ((o.t * 65 * d) % 8 + 8) % 8;
      for (let x = 0; x < w; x += 8) R(ctx, o.x + ((x + off) % w), o.y, 3, 2, '#e3b22c');
      for (let x = 4; x < w; x += 12) { disc(ctx, o.x + x, o.y + 6, 2, '#6d737d'); P(ctx, o.x + x, o.y + 6, '#c5cad1'); }
    },
  };
  OB.defs.spring = {
    name: 'Mola', cat: 'piece', w: 1, h: 1, desc: 'Pula muito alto.',
    update(o, world, dt) { if (o.s.k > 0) o.s.k -= dt; for (const h of world.hams) if (h.ground && h.ground.src === o.id && h.vy < -100) o.s.k = 0.2; },
    solids(o) { return [{ x: o.x + 1, y: o.y + 6, w: 14, h: 10, surf: { bounce: 560 }, src: o.id }]; },
    draw(ctx, o) {
      const c = o.s.k > 0 ? 3 : 0;
      R(ctx, o.x + 1, o.y + 14, 14, 2, '#444a54');
      for (let i = 0; i < 4; i++) R(ctx, o.x + 3, o.y + 13 - i * (2 - c * 0.2), 10, 1, '#b9c0c9');
      R(ctx, o.x, o.y + 5 + c, 16, 3, '#e04848'); R(ctx, o.x, o.y + 5 + c, 16, 1, '#ff8e8e');
    },
  };
  OB.defs.booster = {
    name: 'Roda de impulso', cat: 'piece', w: 2, h: 2, dir: true, desc: 'Encostou, foi arremessado.',
    update(o, world) {
      const d = OB.dirOf(o);
      for (const h of world.hams) {
        if (h.dead || h.station) continue;
        if (HR.dist2(h.x, h.y - 7, o.x + 16, o.y + 16) < 18 * 18 && (h.hitCd['b' + o.id] || 0) < world.t) {
          h.hitCd['b' + o.id] = world.t + 0.8;
          HR.Ham.impulse(h, d * 380 - h.vx, -230 - h.vy); h.lockT = 0.3; h.onGround = false; h.anim.spin = d * 14;
          o.s.spin = 1;
          world.event({ e: 'sfx', s: 'boing', x: o.x + 16, y: o.y + 16 });
        }
      }
      if (o.s.spin > 0) o.s.spin -= 0.02;
    },
    draw(ctx, o) {
      const cx = o.x + 16, cy = o.y + 16, d = OB.dirOf(o);
      R(ctx, cx - 6, o.y + 28, 12, 4, '#8a6b4a');
      ring(ctx, cx, cy, 13, '#d9e2ea'); ring(ctx, cx, cy, 12, '#9fb0bf');
      const a = o.t * (2 + (o.s.spin || 0) * 20) * d;
      for (let i = 0; i < 10; i++) { const aa = a + (i / 10) * TAU; line(ctx, cx + Math.cos(aa) * 4, cy + Math.sin(aa) * 4, cx + Math.cos(aa) * 12, cy + Math.sin(aa) * 12, '#b7c4d0'); }
      disc(ctx, cx, cy, 3, '#4d6a86');
      R(ctx, cx + d * 14 - 1, cy - 1, 3, 3, '#ffd23f');
    },
  };
  OB.defs.ice = {
    name: 'Gelo', cat: 'piece', w: 3, h: 1, desc: 'Escorregadio.',
    solids(o) { return [{ x: o.x, y: o.y, w: 48, h: 12, surf: { ice: true } }]; },
    draw(ctx, o) {
      R(ctx, o.x, o.y, 48, 12, '#a8e2f5'); R(ctx, o.x, o.y, 48, 2, '#effbff'); R(ctx, o.x, o.y + 11, 48, 1, '#6fb6cf');
      for (let i = 0; i < 48; i += 16) { R(ctx, o.x + i, o.y, 1, 12, '#83cbe3'); P(ctx, o.x + i + 4, o.y + 4, '#ffffff'); P(ctx, o.x + i + 5, o.y + 5, '#ffffff'); }
    },
  };
  OB.defs.demolish = {
    name: 'Bombinha de demolição', cat: 'special', w: 2, h: 2, desc: 'Apaga peças colocadas por perto.',
    draw(ctx, o) { OB.defs.bomb.draw(ctx, Object.assign({}, o, { x: o.x + 8, y: o.y + 8, s: { st: 'idle' } })); },
  };

  OB.HAZARDS = ['saw', 'sawrail', 'mousetrap', 'blender', 'press', 'tacks', 'toaster', 'stove', 'scissors', 'stapler', 'wire', 'bomb', 'pinroller', 'grater', 'catpaw', 'fan', 'laser'];
  OB.PIECES = ['block', 'plank', 'fallplat', 'conveyor', 'spring', 'booster', 'ice'];

  // =========================================================================================
  // PROJECTILES
  // =========================================================================================
  OB.proj.staple = {
    update(p, world, dt) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (HR.Phys.pointSolid(world.level, world.env, p.x, p.y)) p.dead = true;
    },
    hazard(p) { return { shape: 'rect', x: p.x - 4, y: p.y - 2, w: 8, h: 4, type: 'pierce', dmg: 10, knock: { x: 60, y: -30 } }; },
    draw(ctx, p) { R(ctx, p.x - 4, p.y - 1, 8, 1, '#e3e8ee'); P(ctx, p.x - 4, p.y, '#aab2bc'); P(ctx, p.x + 3, p.y, '#aab2bc'); },
  };
  OB.proj.pin = {
    update(p, world, dt) {
      p.vy = Math.min(600, p.vy + 900 * dt);
      if (p.onGround) p.vx = HR.approach(p.vx, p.dir * 160, 120 * dt);
      HR.Phys.moveBody(p, world.level, world.env, dt);
      if (p.hitWall) { p.stuck = (p.stuck || 0) + dt; if (p.stuck > 0.6) p.dead = true; }
      p.ang = (p.ang || 0) + p.vx * dt * 0.25;
    },
    hazard(p) { return { shape: 'rect', x: p.x - 11, y: p.y - 10, w: 22, h: 10, type: 'crush', dmg: 30, knock: { x: 120, y: -120 }, pierceThrough: true }; },
    draw(ctx, p) {
      R(ctx, p.x - 9, p.y - 9, 18, 9, '#d9b07a'); R(ctx, p.x - 9, p.y - 9, 18, 1, '#f3d3a2'); R(ctx, p.x - 9, p.y - 1, 18, 1, '#9c7646');
      const k = Math.round(((p.ang || 0) % 4 + 4) % 4);
      for (let i = 0; i < 18; i += 4) P(ctx, p.x - 9 + ((i + k) % 18), p.y - 5, '#b98c55');
      R(ctx, p.x - 12, p.y - 6, 3, 3, '#8a5a2e'); R(ctx, p.x + 9, p.y - 6, 3, 3, '#8a5a2e');
    },
  };
  OB.proj.spit = {
    update(p, world, dt) {
      p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (HR.Phys.pointSolid(world.level, world.env, p.x, p.y) || p.t > 1.6) {
        p.dead = true;
        world.spawnItem('almond', p.x - Math.sign(p.vx) * 4, p.y - 4, -p.vx * 0.1, -60, { noPick: 0.3 });
      }
    },
    hazard(p) { return { shape: 'circle', x: p.x, y: p.y, r: 3, type: 'crush', dmg: 1.5, knock: { x: 90, y: -60 } }; },
    draw(ctx, p) { R(ctx, p.x - 3, p.y - 2, 6, 4, '#c98a4b'); R(ctx, p.x - 2, p.y - 2, 4, 1, '#e9b27a'); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
