// Hamsterrível — cosmetic gore: blood droplets with physics, stains on a decal layer, gibs with
// the hamster's own fur and clothes, pulsing spurts, intestines, organs, smoke, ash and comic pops.
// Spawned locally on every client from seeded 'hit'/'death'/'boom' events.
(function (root) {
  'use strict';
  const HR = root.HR;
  const T = HR.C.TILE;

  const Gore = HR.Gore = {
    parts: [], gibs: [], spurts: [], pops: [], guts: new Map(), xray: new Map(), flashes: [],
    shake: 0, intensity: 1, maxParts: 1600, style: 'sangue', decal: null, decalCtx: null, level: null,
  };
  const BLOODS = {
    sangue: ['#c8102e', '#a00c25', '#e0263f', '#7e0a1c'],
    verde: ['#4caf2a', '#2f8a17', '#7bd34a', '#226b10'],
    confete: ['#ff4d6d', '#ffd23f', '#3fc1ff', '#7bff6b', '#c77dff', '#ff9f1c'],
  };
  const bloodCol = (r) => { const p = BLOODS[Gore.style] || BLOODS.sangue; return p[Math.floor(r() * p.length)]; };

  Gore.reset = function (level) {
    Gore.parts = []; Gore.gibs = []; Gore.spurts = []; Gore.pops = []; Gore.guts = new Map(); Gore.xray = new Map();
    Gore.level = level;
    if (level && typeof document !== 'undefined') {
      Gore.decal = HR.Spr.newCanvas(level.w * T, level.h * T);
      Gore.decalCtx = Gore.decal.getContext('2d');
    }
  };
  Gore.keepDecals = function (level) {
    // new run on the same map: keep the stains, drop the flying bits
    Gore.parts = []; Gore.gibs = Gore.gibs.filter((g) => g.rest); Gore.spurts = []; Gore.guts = new Map();
    Gore.level = level;
  };

  function n(base) { return Math.max(1, Math.round(base * Gore.intensity)); }

  function drop(r, x, y, vx, vy, opts) {
    if (Gore.parts.length > Gore.maxParts) Gore.parts.splice(0, 40);
    Gore.parts.push(Object.assign({ x, y, vx, vy, life: 2.5 + r() * 2, c: bloodCol(r), k: 'blood', sz: r() < 0.25 ? 2 : 1 }, opts || {}));
  }
  function spray(r, x, y, dx, dy, count, speed, spread) {
    for (let i = 0; i < count; i++) {
      const a = Math.atan2(dy, dx) + (r() - 0.5) * (spread || 1.6);
      const s = speed * (0.35 + r() * 0.9);
      drop(r, x + (r() - 0.5) * 3, y + (r() - 0.5) * 3, Math.cos(a) * s, Math.sin(a) * s - 40);
    }
  }
  function puff(r, x, y, count, kind, col) {
    for (let i = 0; i < count; i++) Gore.parts.push({ x: x + (r() - 0.5) * 6, y: y + (r() - 0.5) * 6, vx: (r() - 0.5) * 30, vy: -10 - r() * 30, life: 0.6 + r() * 0.8, c: col || (kind === 'ash' ? '#3a3330' : 'rgba(80,80,80,0.6)'), k: kind, sz: 1 });
  }
  Gore.puff = (x, y, count, kind, col) => puff(Math.random, x, y, count, kind, col);
  Gore.pop = function (text, x, y, c) {
    // stack fresh pops above each other instead of drawing them on top of one another
    let k = 0;
    for (const p of Gore.pops) if (p.t < 0.5 && Math.abs(p.x - x) < 40 && Math.abs(p.y - y + k * 12) < 12) k++;
    if (Gore.pops.length > 14) Gore.pops.shift();
    Gore.pops.push({ text, x, y: y - k * 12, t: 0, c: c || 0 });
  };

  function gibFromSnapshot(snap, x, y, vx, vy, va, bleed) {
    if (!snap) return null;
    const g = { cv: snap.cv, w: snap.w, h: snap.h, x, y, vx, vy, ang: 0, va, life: 25, bleed: bleed || 0, rest: false, onGround: false };
    Gore.gibs.push(g);
    if (Gore.gibs.length > 90) Gore.gibs.shift();
    return g;
  }
  // Shatter a snapshot into small chunks that fly apart.
  function shatter(r, snap, x, y, power) {
    if (!snap) return;
    const pieces = [];
    const sz = 4;
    for (let yy = 0; yy < snap.h; yy += sz) for (let xx = 0; xx < snap.w; xx += sz) pieces.push([xx, yy]);
    const maxP = Math.min(pieces.length, n(18));
    for (let i = 0; i < maxP; i++) {
      const [xx, yy] = pieces[Math.floor(r() * pieces.length)];
      const cv = HR.Spr.newCanvas(sz, sz);
      cv.getContext('2d').drawImage(snap.cv, xx, yy, sz, sz, 0, 0, sz, sz);
      const a = r() * Math.PI * 2, s = power * (0.4 + r());
      gibFromSnapshot({ cv, w: sz, h: sz }, x + xx - snap.w / 2, y + yy - snap.h / 2, Math.cos(a) * s, Math.sin(a) * s - 120, (r() - 0.5) * 30, 0.6);
    }
  }
  function organ(r, kind, x, y, vx, vy) {
    const cv = HR.Spr.newCanvas(5, 5);
    const c = cv.getContext('2d');
    if (kind === 'eye') { c.fillStyle = '#ffffff'; c.fillRect(1, 1, 3, 3); c.fillStyle = '#141010'; c.fillRect(2, 2, 2, 2); c.fillStyle = '#c8102e'; c.fillRect(0, 2, 1, 1); }
    else if (kind === 'tooth') { c.fillStyle = '#f4f1e6'; c.fillRect(2, 1, 1, 3); c.fillStyle = '#d8d2c0'; c.fillRect(2, 3, 1, 1); }
    else if (kind === 'heart') { c.fillStyle = '#b3122c'; c.fillRect(1, 1, 3, 3); c.fillRect(0, 1, 1, 2); c.fillRect(4, 1, 1, 2); c.fillStyle = '#e8566c'; c.fillRect(1, 1, 1, 1); }
    else if (kind === 'brain') { c.fillStyle = '#f2a1b0'; c.fillRect(0, 1, 5, 3); c.fillStyle = '#d97a8c'; c.fillRect(1, 2, 1, 1); c.fillRect(3, 1, 1, 1); }
    else if (kind === 'bone') { c.fillStyle = '#f4f0e2'; c.fillRect(0, 2, 5, 1); c.fillRect(0, 1, 1, 3); c.fillRect(4, 1, 1, 3); }
    else { c.fillStyle = '#e88496'; c.fillRect(0, 1, 4, 3); c.fillStyle = '#b8485e'; c.fillRect(1, 2, 2, 1); }
    gibFromSnapshot({ cv, w: 5, h: 5 }, x, y, vx, vy, (r() - 0.5) * 20, kind === 'bone' || kind === 'tooth' ? 0 : 0.8);
  }

  const POPS = {
    sever: ['ZAS!', 'TCHAC!', 'FLIP!'], bisect: ['SPLORT!', 'RASGOU!', 'AO MEIO!'], burst: ['SPLAT!', 'POW!', 'BLORP!'],
    break: ['CRACK!', 'CREC!'], eyepop: ['PLOC!'], teeth: ['TEC!'], char: ['TSSS!'], stun: ['ZZZT!'], death: ['ADEUS!', 'R.I.P.', 'F', 'NÃÃÃO!', 'IIIH!'],
  };

  function stumpWorld(h, part) {
    const A = {
      legFN: [7.6, -3.6], legFF: [4.4, -3.6], legBN: [-6.6, -3.6], legBF: [-9.8, -3.6], tail: [-14.8, -9.2], ears: [8.6, -15.6],
      cheeks: [12.2, -8.2], head: [9, -10], belly: [1.6, -7], butt: [-5.6, -7.4],
    }[part] || [0, -8];
    const k = HR.Ham.K, ox = h.body.halved ? HR.Ham.HALF_BASE : 0;
    return { x: h.x + h.face * (A[0] + ox) * k, y: h.y + A[1] * k };
  }
  Gore.stumpWorld = stumpWorld;

  Gore.onEvent = function (e, world) {
    if (e.e === 'hit') return onHit(e, world);
    if (e.e === 'death') {
      const r = HR.rng(e.id * 31 + Math.floor(e.x));
      const h = world.hamById(e.id);
      Gore.shake = Math.min(6, Gore.shake + 3);
      if (e.cause === 'void') { Gore.pop('AAAAAH!', e.x, e.y - 30, 2); return; }
      Gore.pop(r.pick(POPS.death), e.x, e.y - 28, 2);
      if (h) spray(r, h.x, h.y - 8, 0, -1, n(14), 140, 2.5);
      return;
    }
    if (e.e === 'boom') {
      const r = HR.rng(Math.floor(e.x * 7 + e.y));
      Gore.shake = Math.min(8, Gore.shake + 5);
      Gore.flashes.push({ x: e.x, y: e.y, r: e.r, t: 0 });
      puff(r, e.x, e.y, n(20), 'smoke', 'rgba(60,55,50,0.7)');
      for (let i = 0; i < n(16); i++) Gore.parts.push({ x: e.x, y: e.y, vx: (r() - 0.5) * 300, vy: (r() - 0.8) * 260, life: 0.5, c: r() < 0.5 ? '#ffd23f' : '#ff7a1a', k: 'spark', sz: 1 });
      Gore.pop('BUM!', e.x, e.y - 18, 1);
      if (Gore.decalCtx) { Gore.decalCtx.fillStyle = 'rgba(30,25,22,0.45)'; for (let i = 0; i < 30; i++) Gore.decalCtx.fillRect(Math.round(e.x + (r() - 0.5) * e.r * 1.5), Math.round(e.y + (r() - 0.5) * e.r * 0.8), 1, 1); }
      return;
    }
    if (e.e === 'pop') { Gore.pop(e.text, e.x, e.y, e.c); return; }
  };

  function onHit(e, world) {
    const h = world.hamById(e.id);
    if (!h) return;
    const r = HR.rng(e.seed || 1);
    // network clients receive the authoritative body with the event
    if (!world.isHost && e.body) { h.body = HR.Damage.unpack(e.body); HR.Ham.updateShape(h); }
    for (const o of e.outs) {
      const x = o.x, y = o.y, dx = o.dx || 0, dy = o.dy || -0.5;
      const cauter = o.cauterize;
      switch (o.k) {
        case 'scratch': if (!cauter) spray(r, x, y, dx, dy, n(4), 70, 2); break;
        case 'wound': if (cauter) puff(r, x, y, n(5), 'smoke'); else spray(r, x, y, dx, dy, n(o.big ? 26 : 14), o.big ? 170 : 120, 2); break;
        case 'hole': spray(r, x, y, dx, dy, n(8), 90, 1.2); break;
        case 'bruise': break;
        case 'singe': puff(r, x, y, n(4), 'smoke'); break;
        case 'char': puff(r, x, y, n(9), 'smoke'); for (let i = 0; i < 3; i++) Gore.parts.push({ x, y, vx: (r() - 0.5) * 40, vy: -30 - r() * 40, life: 0.7, c: '#ff8a2a', k: 'spark', sz: 1 }); break;
        case 'break': spray(r, x, y, dx, dy, n(7), 90, 1.8); organ(r, 'bone', x, y, dx * 60, -100); Gore.pop(r.pick(POPS.break), x, y - 10, 0); break;
        case 'teeth': organ(r, 'tooth', x, y, dx * 80 + (r() - 0.5) * 40, -120); organ(r, 'tooth', x, y, dx * 60, -90); spray(r, x, y, dx, dy, n(5), 80, 1.5); Gore.pop('TEC!', x, y - 8, 0); break;
        case 'eyepop':
          spray(r, x, y, dx, dy, n(8), 90, 1.4);
          if (o.gone) organ(r, 'eye', x, y, dx * 90, -140);
          Gore.pop('PLOC!', x, y - 10, 0);
          break;
        case 'stun': Gore.xray.set(h.id, 0.28); Gore.pop('ZZZT!', x, y - 12, 1); break;
        case 'sever': case 'burst': case 'bisect': {
          const removed = o.removed || [];
          const snap = HR.Spr.partsSnapshot(h.look, h.name, removed, { cheeks: removed.some((q) => q.part === 'cheeks') ? h.cheeks : 0, hatOff: true });
          const sp = stumpWorld(h, removed.length ? removed[0].part : o.part);
          const isHead = removed.some((q) => q.part === 'head');
          if (isHead) hatFly(r, h, sp);
          if (o.k === 'burst' || (o.k === 'bisect' && o.burst)) {
            shatter(r, snap, x, y, 160);
            if (!cauter) { spray(r, x, y, 0, -1, n(70), 220, 6.3); for (let i = 0; i < n(18); i++) drop(r, x, y, (r() - 0.5) * 60, (r() - 0.5) * 60, { k: 'mist', life: 0.4, sz: 1 }); }
            if (isHead) { organ(r, 'eye', x, y, -60 + r() * 120, -180); organ(r, 'brain', x, y, (r() - 0.5) * 160, -200); organ(r, 'tooth', x, y, (r() - 0.5) * 140, -150); }
            if (o.k === 'bisect') { organ(r, 'gut', x, y, (r() - 0.5) * 120, -150); organ(r, 'gut', x, y, (r() - 0.5) * 120, -120); }
            Gore.pop(r.pick(POPS.burst), x, y - 12, 1);
            Gore.shake = Math.min(7, Gore.shake + 3);
          } else {
            const crumble = o.crumble;
            const mass = removed.length > 2 ? 1 : 0;
            const vx = (dx || -h.face) * (mass ? 110 : 170) + (r() - 0.5) * 60;
            const g = snap ? gibFromSnapshot(snap, x, y, vx, -150 - r() * 120 * (mass ? 0.6 : 1), (r() - 0.5) * (mass ? 6 : 24), crumble || cauter ? 0 : (mass ? 4 : 2.5)) : null;
            if (g && o.k === 'bisect') { g.gut = makeRope(g.x, g.y, 7); g.big = true; }
            if (crumble) puff(r, x, y, n(14), 'ash');
            else if (cauter) puff(r, x, y, n(10), 'smoke');
            else {
              spray(r, sp.x, sp.y, dx || 0, -1, n(o.k === 'bisect' ? 60 : 30), o.k === 'bisect' ? 200 : 160, 2.6);
              Gore.spurts.push({ id: h.id, part: removed.length ? removed[0].part : o.part, t: 0, dur: o.k === 'bisect' ? 3.5 : isHead ? 4 : 2.2, pow: o.k === 'bisect' || isHead ? 1.6 : 1 });
            }
            Gore.pop(r.pick(o.k === 'bisect' ? POPS.bisect : POPS.sever), x, y - 12, o.k === 'bisect' ? 1 : 0);
            Gore.shake = Math.min(6, Gore.shake + (o.k === 'bisect' ? 3 : 1.5));
          }
          break;
        }
      }
    }
  }

  function hatFly(r, h, sp) {
    if (!h.look || !h.look.hat || h.look.hat === 'none') return;
    const snap = HR.Spr.hatSnapshot(h.look);
    if (snap) gibFromSnapshot(snap, sp.x, sp.y - 8, (r() - 0.5) * 120, -260, (r() - 0.5) * 16, 0);
  }

  function makeRope(x, y, nPts) {
    const pts = [];
    for (let i = 0; i < nPts; i++) pts.push({ x, y: y + i * 2, px: x, py: y + i * 2 });
    return pts;
  }

  // ---- update -----------------------------------------------------------------------------------
  Gore.update = function (dt, world) {
    const level = world.level;
    const dc = Gore.decalCtx;
    const solidAt = (x, y) => HR.Phys.pointSolid(level, world.env, x, y);
    const tileSolid = (x, y) => HR.Phys.tileAt(level, Math.floor(x / T), Math.floor(y / T)) >= 1;
    for (const p of Gore.parts) {
      p.life -= dt;
      if (p.k === 'smoke' || p.k === 'ash') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; if (p.k === 'ash') p.vy += 60 * dt; continue; }
      if (p.k === 'mist') { p.x += p.vx * dt; p.y += p.vy * dt; continue; }
      p.vy += 820 * dt;
      const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
      if (p.k === 'blood' && solidAt(nx, ny)) {
        if (dc && tileSolid(nx, ny)) {
          // stain the surface, with an occasional drip down a wall
          dc.fillStyle = p.c;
          const sx = Math.round(p.x), sy = Math.round(ny);
          if (!tileSolid(p.x, p.y + 1) && tileSolid(nx, p.y)) { dc.fillRect(sx, sy, 1, 1 + (p.sz > 1 ? 2 : 0)); }
          else { dc.fillRect(sx, Math.floor(ny / 1) , p.sz, 1); if (p.sz > 1) dc.fillRect(sx - 1, Math.floor(ny), 1, 1); }
        }
        p.life = 0;
        continue;
      }
      p.x = nx; p.y = ny;
      if (p.y > level.killY + 50) p.life = 0;
    }
    Gore.parts = Gore.parts.filter((p) => p.life > 0);

    for (const g of Gore.gibs) {
      g.life -= dt;
      if (g.rest) continue;
      g.vy = Math.min(600, g.vy + 820 * dt);
      const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt;
      if (solidAt(nx, g.y)) { g.vx *= -0.35; g.va *= 0.5; } else g.x = nx;
      if (solidAt(g.x, ny + g.h * 0.3)) {
        if (Math.abs(g.vy) > 120) { g.vy *= -0.3; g.vx *= 0.7; if (g.bleed > 0 && dc) { dc.fillStyle = bloodCol(Math.random); for (let i = 0; i < 4; i++) dc.fillRect(Math.round(g.x + (Math.random() - 0.5) * 6), Math.round(ny + g.h * 0.3), 1, 1); } }
        else { g.vy = 0; g.vx *= 0.8; g.va *= 0.7; if (Math.abs(g.vx) < 4 && Math.abs(g.va) < 0.3) { g.rest = true; g.ang = Math.round(g.ang / (Math.PI / 2)) * (Math.PI / 2); } }
      } else g.y = ny;
      g.ang += g.va * dt;
      if (g.bleed > 0) {
        g.bleed -= dt;
        if (Math.random() < 0.55 * Gore.intensity) drop(Math.random, g.x, g.y, (Math.random() - 0.5) * 30, -20 + Math.random() * 20);
      }
      if (g.gut) HR.Phys.rope(g.gut, g.x + 3, g.y, 2, level, dt);
      if (g.y > level.killY + 60) g.life = 0;
    }
    Gore.gibs = Gore.gibs.filter((g) => g.life > 0);

    // spurts: pulsing jets from stumps (heartbeat rhythm)
    for (const s of Gore.spurts) {
      s.t += dt;
      const h = world.hamById(s.id);
      if (!h) { s.t = s.dur; continue; }
      const sp = stumpWorld(h, s.part);
      const beat = Math.max(0, Math.sin(s.t * 9)) * (1 - s.t / s.dur);
      const cnt = Math.round(beat * 4 * s.pow * Gore.intensity);
      const dir = s.part === 'head' ? { x: h.face * 0.3, y: -1 } : s.part === 'belly' ? { x: -h.face, y: -0.6 } : s.part.startsWith('leg') ? { x: 0, y: 1 } : { x: -h.face * 0.5, y: -0.8 };
      for (let i = 0; i < cnt; i++) drop(Math.random, sp.x, sp.y, dir.x * 120 * s.pow + (Math.random() - 0.5) * 40 + h.vx * 0.5, dir.y * 150 * s.pow + (Math.random() - 0.5) * 40);
    }
    Gore.spurts = Gore.spurts.filter((s) => s.t < s.dur);

    // intestines dragging behind halved hamsters + a blood trail while they crawl
    for (const h of world.hams) {
      if (h.body.halved && !h.body.parts.chest.gone) {
        let rope = Gore.guts.get(h.id);
        const sp = stumpWorld(h, 'belly');
        if (!rope) { rope = makeRope(sp.x, sp.y + 3, Math.round(9 * HR.Ham.K)); Gore.guts.set(h.id, rope); }
        HR.Phys.rope(rope, sp.x, sp.y + 3, 2.2, level, dt);
        if (Math.abs(h.vx) > 10 && Math.random() < 0.35 * Gore.intensity) drop(Math.random, sp.x - h.face * 2, sp.y + 2, -h.face * 10, 10);
      } else if (Gore.guts.has(h.id)) Gore.guts.delete(h.id);
      // open wounds drip
      if (!h.dead && Math.random() < 0.04 * Gore.intensity) {
        for (const k of HR.Damage.ORDER) {
          const st = h.body.parts[k];
          if (!st.gone && st.marks.some((m) => m.k === 1)) { const p = HR.Ham.partWorld(h, k); drop(Math.random, p.x, p.y + 2, 0, 0); break; }
        }
      }
    }
    for (const [id, t] of Gore.xray) { if (t - dt <= 0) Gore.xray.delete(id); else Gore.xray.set(id, t - dt); }
    for (const p of Gore.pops) p.t += dt;
    Gore.pops = Gore.pops.filter((p) => p.t < 1.1);
    for (const f of Gore.flashes) f.t += dt;
    Gore.flashes = Gore.flashes.filter((f) => f.t < 0.25);
    Gore.shake = Math.max(0, Gore.shake - dt * 14);
  };

  // ---- draw -------------------------------------------------------------------------------------
  Gore.drawBack = function (ctx) {
    for (const g of Gore.gibs) drawGib(ctx, g);
  };
  function drawGib(ctx, g) {
    if (g.gut) drawRope(ctx, g.gut);
    ctx.save();
    ctx.translate(Math.round(g.x), Math.round(g.y));
    if (g.ang) ctx.rotate(g.rest ? g.ang : Math.round(g.ang / (Math.PI / 8)) * (Math.PI / 8));
    ctx.drawImage(g.cv, -Math.round(g.w / 2), -Math.round(g.h / 2));
    ctx.restore();
  }
  function drawRope(ctx, pts) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
      for (let s = 0; s <= steps; s++) {
        const x = a.x + (b.x - a.x) * s / steps, y = a.y + (b.y - a.y) * s / steps;
        ctx.fillStyle = (i + s) % 3 === 0 ? '#b8485e' : '#ec8fa1';
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }
    const e = pts[pts.length - 1];
    ctx.fillStyle = '#c8102e'; ctx.fillRect(Math.round(e.x), Math.round(e.y) + 1, 1, 1);
  }
  Gore.drawGuts = function (ctx) { for (const rope of Gore.guts.values()) drawRope(ctx, rope); };
  Gore.drawFront = function (ctx) {
    for (const p of Gore.parts) {
      if (p.k === 'smoke') { ctx.fillStyle = p.c; ctx.fillRect(Math.round(p.x), Math.round(p.y), p.life > 0.4 ? 2 : 1, p.life > 0.4 ? 2 : 1); continue; }
      ctx.fillStyle = p.c;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
    }
    for (const f of Gore.flashes) {
      const rr = f.r * (0.5 + f.t * 3);
      ctx.fillStyle = f.t < 0.08 ? 'rgba(255,250,210,0.85)' : 'rgba(255,170,60,0.45)';
      for (let dy = -rr; dy <= rr; dy += 1) { const w = Math.sqrt(Math.max(0, rr * rr - dy * dy)); ctx.fillRect(Math.round(f.x - w), Math.round(f.y + dy), Math.round(w * 2), 1); }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
