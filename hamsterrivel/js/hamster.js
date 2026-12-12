// Hamsterrível — the hamster: body geometry, movement, jiggle, interactions (bite, push, pull, carry, throw).
(function (root) {
  'use strict';
  const HR = root.HR;
  const C = HR.C;
  const D = HR.Damage;
  const Phys = HR.Phys;

  const Ham = HR.Ham = {};

  // Local geometry, facing right, origin at the feet (y up is negative), in base units: at scale 1
  // one unit is one art px. Ham.setScale() derives the world-size copies (GEO, MOUTH, SIZE…).
  Ham.BASE = {
    butt:   { cx: -8,   cy: -7.5, rx: 7.5, ry: 6.5 },
    belly:  { cx: -1,   cy: -6.5, rx: 7.5, ry: 6 },
    chest:  { cx: 5.5,  cy: -8.5, rx: 5.6, ry: 5.6 },
    head:   { cx: 11,   cy: -11,  rx: 6.5, ry: 6 },
    cheeks: { cx: 12.2, cy: -8.2, rx: 3.4, ry: 2.7 },
    ears:   { cx: 8.6,  cy: -16.8, rx: 2.3, ry: 2.3 },
    tail:   { cx: -15.6, cy: -9.2, rx: 1.7, ry: 1.3 },
    legFN:  { cx: 7.6,  cy: -1.9, rx: 1.7, ry: 2.3 },
    legFF:  { cx: 4.4,  cy: -1.9, rx: 1.6, ry: 2.2 },
    legBN:  { cx: -6.6, cy: -1.9, rx: 1.8, ry: 2.3 },
    legBF:  { cx: -9.8, cy: -1.9, rx: 1.7, ry: 2.2 },
  };
  Ham.HALF_BASE = -7.5;      // when halved, the front half is re-centred on the body box
  Ham.MAX_CHEEKS = 4;
  // Hamster size: 1 is the first, smaller model. The game uses SCALE (chosen among 1×–2× models):
  // the sprite is drawn with more pixels (never upscaled) and the body box, hit zones and reach
  // grow with it. Every player of a room must use the same size, so it is a constant, not a setting.
  Ham.SCALE = 1.25;
  Ham.setScale = function (k) {
    k = HR.clamp(+k || 1, 0.5, 3);
    Ham.K = k;
    Ham.GEO = {};
    for (const n in Ham.BASE) { const g = Ham.BASE[n]; Ham.GEO[n] = { cx: g.cx * k, cy: g.cy * k, rx: g.rx * k, ry: g.ry * k }; }
    Ham.HALF_OFFSET = Ham.HALF_BASE * k;
    Ham.MOUTH = { x: 17.2 * k, y: -9.5 * k };
    Ham.SIZE = { w: Math.round(24 * k), h: Math.round(15 * k), hw: Math.round(15 * k), hh: Math.round(13 * k), worm: Math.round(3 * k), minH: Math.round(10 * k) };
    return k;
  };
  Ham.setScale(Ham.SCALE);

  Ham.create = function (id, player, x, y) {
    const h = {
      id, pid: player.id, name: player.name, look: player.look, bot: !!player.bot,
      x, y, w: Ham.SIZE.w, h: Ham.SIZE.h, vx: 0, vy: 0, face: 1,
      onGround: false, ground: null, coyote: 0, jumpBuf: 0, dropT: 0, lockT: 0,
      lastNJump: 0, lastNBite: 0, lastNGrab: 0, lastNUp: 0, lastNClick: 0, lastNRot: 0,
      body: D.newBody(), loco: { mode: 'run', speed: 1, jump: 1, incap: false },
      dead: false, cause: null, deathT: 0, ghost: null, finished: false, finishT: 0,
      stunT: 0, pinT: 0, biteCd: 0, grabT: 0, grabHeld: false,
      grab: 0, grabbedBy: 0, carry: 0, carriedBy: 0, struggle: 0,
      cheeks: 0, fat: 0, station: null, ready: false, inside: false,
      jig: { belly: Phys.newSpring(), butt: Phys.newSpring(), cheeks: Phys.newSpring() },
      anim: { run: 0, bite: 0, push: 0, squeak: 0, blink: 2, t: 0, spin: 0 },
      pvx: 0, pvy: 0, lastHit: null, lastTouch: null, hitCd: {},
      climb: 0, climbStam: 1,   // clinging to a wall on this side (±1), and the climbing-only stamina
      gut: null,   // verlet rope for the halved hamster's intestine (cosmetic, created by renderer)
    };
    return h;
  };

  Ham.reset = function (h, x, y) {
    h.x = x; h.y = y; h.vx = 0; h.vy = 0; h.body = D.newBody();
    h.dead = false; h.cause = null; h.ghost = null; h.finished = false; h.stunT = 0; h.pinT = 0; h.lockT = 0;
    Ham.releaseAll(h, null);
    h.cheeks = 0; h.station = null; h.inside = false; h.lastHit = null; h.lastTouch = null; h.hitCd = {};
    h.w = Ham.SIZE.w; h.h = Ham.SIZE.h; h.gut = null; h.anim.spin = 0; h.climb = 0; h.climbStam = 1;
  };

  Ham.offset = (h) => (h.body.halved ? Ham.HALF_OFFSET : 0);

  // Current size of a part (cheeks swell with almonds, belly with food). base: in base units.
  Ham.partGeo = function (h, name, base) {
    const g = Ham.BASE[name], k = base ? 1 : Ham.K;
    let o = g;
    if (name === 'cheeks') { const n = h.cheeks; o = { cx: g.cx + n * 0.35, cy: g.cy + n * 0.25, rx: g.rx + n * 0.95, ry: g.ry + n * 0.7 }; }
    else if (name === 'belly' && h.fat > 0) o = { cx: g.cx, cy: g.cy + h.fat * 1.2, rx: g.rx + h.fat * 2.2, ry: g.ry + h.fat * 1.6 };
    else if (name === 'butt' && h.fat > 0) o = { cx: g.cx - h.fat * 0.6, cy: g.cy + h.fat * 0.5, rx: g.rx + h.fat * 1.2, ry: g.ry + h.fat * 0.9 };
    return k === 1 ? o : { cx: o.cx * k, cy: o.cy * k, rx: o.rx * k, ry: o.ry * k };
  };

  // World-space circle for a part (used by hazard hits).
  Ham.partWorld = function (h, name) {
    const g = Ham.partGeo(h, name);
    const ox = Ham.offset(h);
    const j = h.jig[name], k = Ham.K;
    return { x: h.x + h.face * (g.cx + ox + (j ? j.x * k : 0)), y: h.y + g.cy + (j ? j.y * k : 0), r: Math.max(g.rx, g.ry) * 0.92, rx: g.rx, ry: g.ry };
  };

  Ham.alive = (h) => !h.dead;

  // Parts overlapping a hazard shape, deepest first.
  Ham.partsInShape = function (h, sh) {
    const res = [];
    for (const name of D.ORDER) {
      const st = h.body.parts[name];
      if (st.gone) continue;
      if (name === 'ears' && h.station) continue;
      const p = Ham.partWorld(h, name);
      let depth = -1;
      if (sh.shape === 'circle') {
        const d = Math.sqrt(HR.dist2(p.x, p.y, sh.x, sh.y));
        depth = sh.r + p.r - d;
      } else {
        const nx = HR.clamp(p.x, sh.x, sh.x + sh.w), ny = HR.clamp(p.y, sh.y, sh.y + sh.h);
        depth = p.r - Math.sqrt(HR.dist2(p.x, p.y, nx, ny));
      }
      if (depth > 0) res.push({ part: name, depth, p });
    }
    res.sort((a, b) => b.depth - a.depth);
    return res;
  };

  Ham.box = (h) => ({ x: h.x - h.w / 2, y: h.y - h.h, w: h.w, h: h.h });

  Ham.updateShape = function (h) {
    const P = h.body.parts;
    const S = Ham.SIZE;
    if (h.body.halved) { h.w = S.hw; h.h = S.hh; }
    else { h.w = S.w; h.h = S.h; }
    if (h.loco.mode === 'worm' || (P.legFN.gone && P.legFF.gone && P.legBN.gone && P.legBF.gone)) h.h = Math.max(S.minH, h.h - S.worm);
  };

  // Called by World after Damage.apply produced outcomes.
  Ham.onOutcomes = function (world, h, outs) {
    for (const o of outs) {
      if (o.k === 'stun') h.stunT = Math.max(h.stunT, o.dur || 0.6);
      if (o.k === 'pin') { h.pinT = 0.35; h.vx *= 0.2; }
      if (o.k === 'bisect') {
        // the front half keeps going; shift the body box so it stays centred on what is left
        h.x -= h.face * Ham.HALF_OFFSET;
        h.stunT = Math.max(h.stunT, 0.7);
      }
      if ((o.k === 'burst' || o.k === 'sever') && o.removed && o.removed.some((r) => r.part === 'cheeks')) h.cheeks = 0;
      if (o.k === 'spill' || o.k === 'burst') world.spillAlmonds && world.spillAlmonds(h, o.k === 'burst' ? h.cheeks : 1);
    }
    Ham.updateShape(h);
  };

  // Release every grab/carry link (on death, respawn, round reset, station entry).
  Ham.releaseAll = function (h, world) {
    const get = (id) => (world ? world.hamById(id) : null);
    if (h.grab) { const t = get(h.grab); if (t && t.grabbedBy === h.id) t.grabbedBy = 0; }
    if (h.carry) { const t = get(h.carry); if (t && t.carriedBy === h.id) t.carriedBy = 0; }
    if (h.grabbedBy) { const t = get(h.grabbedBy); if (t && t.grab === h.id) t.grab = 0; }
    if (h.carriedBy) { const t = get(h.carriedBy); if (t && t.carry === h.id) t.carry = 0; }
    h.grab = 0; h.carry = 0; h.grabbedBy = 0; h.carriedBy = 0; h.grabHeld = false; h.grabT = 0;
  };

  function frontRect(h, reach) {
    const k = Ham.K;
    reach *= k;
    const x0 = h.face > 0 ? h.x + 2 * k : h.x - 2 * k - reach;
    return { x: x0, y: h.y - h.h - 6 * k, w: reach, h: h.h + 8 * k };
  }

  function findTarget(world, h, reach, pred) {
    const r = frontRect(h, reach);
    let best = null, bd = 1e9;
    for (const o of world.hams) {
      if (o === h || o.carriedBy || o.inside || o.station) continue;
      if (pred && !pred(o)) continue;
      const b = Ham.box(o);
      if (!HR.rectsOverlap(r, b)) continue;
      const d = Math.abs(o.x - h.x);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  // ---- interactions -------------------------------------------------------
  function doBite(world, h) {
    const mx = h.x + h.face * (Ham.MOUTH.x + Ham.offset(h)), my = h.y + Ham.MOUTH.y;
    h.anim.bite = 0.22;
    let best = null, bd = 1e9;
    for (const o of world.hams) {
      if (o === h || o.inside || (o.station && o.station.type === 'tube')) continue;
      for (const name of D.ORDER) {
        if (o.body.parts[name].gone) continue;
        const p = Ham.partWorld(o, name);
        const d = Math.sqrt(HR.dist2(mx, my, p.x, p.y)) - p.r;
        if (d < 6 * Ham.K && d < bd) { bd = d; best = { o, name, p }; }
      }
    }
    world.event({ e: 'sfx', s: 'chomp', x: mx, y: my });
    if (best && world.pvp === false) best = null;   // PvP off: teeth only for the gnawing block
    if (best) {
      const o = best.o;
      const amount = (h.body.teeth >= 2 ? 2.5 : h.body.teeth === 1 ? 4.5 : 7) * (h.loco.mode === 'run' ? 1 : 0.8);
      world.damage(o, { part: best.name, type: 'bite', amount, dir: { x: h.face, y: -0.3 }, x: best.p.x, y: best.p.y }, { kind: 'player', pid: h.pid });
      if (!o.dead) { o.stunT = Math.max(o.stunT, 0.2); o.vx += h.face * 60; }
      o.lastTouch = { pid: h.pid, t: world.t, how: 'bite' };
      if (o.cheeks > 0 && !o.dead) world.spillAlmonds && world.spillAlmonds(o, 1);
      world.event({ e: 'pop', text: 'NHAC!', x: mx, y: my - 6, c: 1 });
      return true;
    }
    if (world.onBiteAir) world.onBiteAir(h, mx, my);
    return false;
  }

  Ham.PUSH = { vx: 165, vy: 100, carry: 0.2, lock: 0.2 };   // a shove, not a launch
  function doPush(world, h) {
    h.anim.push = 0.25;
    const t = findTarget(world, h, 24);
    world.event({ e: 'sfx', s: 'whoosh', x: h.x, y: h.y - 8 });
    if (!t || world.pvp === false) return;
    const P = Ham.PUSH;
    t.vx = h.face * P.vx + h.vx * P.carry; t.vy = Math.min(t.vy, -P.vy); t.onGround = false; t.lockT = P.lock;
    t.lastTouch = { pid: h.pid, t: world.t, how: 'push' };
    if (t.grabbedBy) Ham.releaseAll(t, world);
    world.event({ e: 'pop', text: 'POF!', x: t.x, y: t.y - 20, c: 0 });
    world.event({ e: 'sfx', s: 'bonk', x: t.x, y: t.y - 8 });
  }

  // Room for the back half to grow back behind a halved hamster (it waits while backed into a wall).
  function roomBehind(world, h) {
    const nx = h.x + h.face * Ham.HALF_OFFSET, hw = Ham.SIZE.w / 2 - 1;
    for (const fy of [2, Ham.SIZE.h / 2, Ham.SIZE.h - 2]) for (const fx of [-hw, 0, hw]) if (Phys.pointSolid(world.level, world.env, nx + fx, h.y - fy)) return false;
    return true;
  }

  // Carrying: the fallen ride lying on the carrier's back, over the shoulders, swaying with its steps.
  Ham.onBack = function (t, c) {
    const k = Ham.K, bob = Math.sin((c.anim.run || 0) * 2) * (c.anim.moving ? 0.8 : 0.3) * k;
    t.x = c.x - c.face * 3 * k; t.y = c.y - (c.body.halved ? 9.5 : 11) * k + bob; t.face = c.face; t.onGround = false;
  };
  // a tap on grab next to a fallen hamster (incapacitated or dead) puts it on your back
  function pickUp(world, h) {
    const t = findTarget(world, h, 22, (o) => !o.grabbedBy && (o.loco.incap || o.dead));
    if (!t) return false;
    Ham.releaseAll(t, world);
    h.carry = t.id; t.carriedBy = h.id;
    t.lastTouch = { pid: h.pid, t: world.t, how: 'grab' };
    world.event({ e: 'sfx', s: 'lift', x: h.x, y: h.y });
    return true;
  }
  // put the one on your back down on the floor in front of you
  function setDown(world, h) {
    const t = world.hamById(h.carry);
    Ham.releaseAll(h, world);
    if (!t) return;
    t.x = h.x + h.face * 10 * Ham.K; t.y = h.y - 2; t.vx = h.face * 30 + h.vx * 0.3; t.vy = -40; t.onGround = false; t.lockT = 0.1;
    world.event({ e: 'sfx', s: 'lift', x: h.x, y: h.y });
  }

  function startGrab(world, h) {
    const t = findTarget(world, h, 22, (o) => !o.grabbedBy);
    if (!t) return false;
    if (world.pvp === false && !(t.loco.incap || t.dead)) return false;   // PvP off: you may still carry the fallen, not drag the healthy
    t.lastTouch = { pid: h.pid, t: world.t, how: 'grab' };
    if (t.loco.incap || t.dead) {
      Ham.releaseAll(t, world);
      h.carry = t.id; t.carriedBy = h.id;
      world.event({ e: 'sfx', s: 'lift', x: h.x, y: h.y });
      return 'carry';   // on your back until you press again
    }
    h.grab = t.id; t.grabbedBy = h.id; t.struggle = 0;
    world.event({ e: 'sfx', s: 'grab', x: h.x, y: h.y });
    return 'pull';
  }

  function throwHeld(world, h) {
    const id = h.carry || h.grab;
    const t = world.hamById(id);
    const wasCarry = !!h.carry;
    Ham.releaseAll(h, world);
    if (!t) return;
    if (world.pvp === false) {
      // PvP off: set them down in front of you, no throwing anyone into a saw
      if (wasCarry) { t.x = h.x + h.face * 6 * Ham.K; t.y = h.y - h.h - 1; }
      t.vx = h.face * 40 + h.vx * 0.3; t.vy = -60; t.onGround = false; t.lockT = 0.1;
      world.event({ e: 'sfx', s: 'lift', x: h.x, y: h.y });
      return;
    }
    if (wasCarry) {
      t.x = h.x + h.face * 6 * Ham.K; t.y = h.y - h.h - 1;
      t.vx = h.face * 270 + h.vx * 0.5; t.vy = -250;
    } else {
      t.vx = h.face * 200 + h.vx * 0.4; t.vy = -170;
    }
    t.onGround = false; t.lockT = 0.35; t.anim.spin = h.face * 14;
    world.event({ e: 'sfx', s: 'throw', x: h.x, y: h.y });
  }

  // ---- main step -------------------------------------------------------------
  Ham.step = function (world, h, inp, dt) {
    const level = world.level;
    h.anim.t += dt;
    if (h.anim.bite > 0) h.anim.bite -= dt;
    if (h.anim.push > 0) h.anim.push -= dt;
    if (h.anim.squeak > 0) h.anim.squeak -= dt;
    h.anim.blink -= dt; if (h.anim.blink < -0.12) h.anim.blink = 1.5 + ((h.id * 7 + world.tick) % 30) / 10;

    if (h.dead) { stepDead(world, h, inp, dt); return; }

    if (h.stunT > 0) h.stunT -= dt;
    if (h.pinT > 0) h.pinT -= dt;
    if (h.biteCd > 0) h.biteCd -= dt;
    if (h.fat > 0 && !world.safe) h.fat = Math.max(0, h.fat - dt * 0.02);
    else if (h.fat > 0) h.fat = Math.max(0, h.fat - dt * 0.004);

    // passive regeneration (host only): soon after the last hit the body mends and lost parts grow back
    if (world.regen && world.isHost && world.t - (h.lastDmgT === undefined ? -1e9 : h.lastDmgT) > D.REGEN.delay) {
      h.regenT = (h.regenT || 0) + dt;
      if (h.regenT >= D.REGEN.step) {
        h.regenT = 0;
        const r = D.regen(h.body, D.REGEN.amount, { canRegrowBelly: () => roomBehind(world, h) });
        if (r.unhalved) h.x += h.face * Ham.HALF_OFFSET;   // the back half grows out behind
        if (r.regrown) world.event({ e: 'regrow', id: h.id, part: r.regrown });
      }
    }
    h.loco = D.locomotion(h.body, { stun: h.stunT });
    Ham.updateShape(h);

    // carried: ride on top of the carrier, wriggle free when able
    if (h.carriedBy) {
      const c = world.hamById(h.carriedBy);
      if (!c || c.dead) { Ham.releaseAll(h, world); }
      else {
        Ham.onBack(h, c); h.vx = c.vx; h.vy = 0;
        if (!h.loco.incap && inp.nJump !== h.lastNJump) { h.lastNJump = inp.nJump; if (++h.struggle >= 3) { Ham.releaseAll(h, world); h.vy = -200; h.struggle = 0; } }
        updateJiggle(h, dt);
        return;
      }
    }

    // stations (wheel, tube, house…) live in the cage
    if (h.station && HR.Lobby) { HR.Lobby.stationStep(world, h, inp, dt); updateJiggle(h, dt); return; }

    // grabbed (pulled): try to struggle free with jump presses
    if (h.grabbedBy) {
      const g = world.hamById(h.grabbedBy);
      if (!g || g.dead) Ham.releaseAll(h, world);
      else if (inp.nJump !== h.lastNJump || inp.nGrab !== h.lastNGrab) {
        if (++h.struggle >= 4) { Ham.releaseAll(h, world); h.vx = -g.face * 120; h.vy = -120; h.struggle = 0; }
      }
    }

    // "up" uses cage stations; a used press does not also jump
    const upEdge = inp.nUp !== h.lastNUp;   // W/↑ count as both up and jump: on a wall they mean "climb", not "leap"
    if (inp.nUp !== h.lastNUp) {
      h.lastNUp = inp.nUp;
      if (world.onUse && !h.loco.incap && world.onUse(h)) { h.lastNJump = inp.nJump; return; }
    }
    const worm = h.loco.mode === 'worm' && !(h.stunT > 0) && !h.carriedBy;
    const ctl = (h.pinT > 0 || (h.loco.incap && !worm)) ? Object.assign({}, inp, { mx: 0, jump: false, nJump: h.lastNJump })
      : worm ? Object.assign({}, inp, { jump: false, nJump: h.lastNJump }) : inp;
    const mods = { speedMul: 1, jumpMul: 1 };
    if (h.carry) { mods.speedMul *= 0.75; mods.jumpMul *= 0.82; }
    if (h.grab) mods.speedMul *= 0.8;
    if (h.cheeks >= 3) mods.speedMul *= 0.92;
    if (h.fat > 0.5) { mods.speedMul *= 0.92; mods.jumpMul *= 0.92; }
    if (worm && Math.abs(inp.mx) > 0.3) h.face = Math.sign(inp.mx);   // wriggles along at 10% (no jumping)
    // the canguru face-plant: hopping hamsters sometimes eat the floor on landing
    const wasGround = h.onGround;
    const preVy = h.vy;
    // climbing: grab a wall in the air by holding toward it, then the controller hands over to climbStep
    if (!h.climb && !h.onGround && canClimb(h) && h.climbStam > 0.05 && Math.abs(inp.mx) > 0.3 && h.vy > -170 && !(h.lockT > 0) && !(h.pinT > 0) && wallSide(world, h, Math.sign(inp.mx))) {
      h.climb = Math.sign(inp.mx); h.face = h.climb; h.vx = 0; h.vy = Math.min(h.vy, 30);
      world.event({ e: 'sfx', s: 'grab', x: h.x, y: h.y });
    }
    if (!(h.climb && climbStep(world, h, inp, dt, upEdge))) {
      Phys.stepController(h, ctl, level, world.env, dt, worm ? { speed: 0.1, jump: 0 } : h.loco.incap ? { speed: 0, jump: 0 } : h.loco, mods);
      if (h.pinT > 0) h.vx *= 0.5;
      if (!wasGround && h.onGround) onLand(world, h, preVy);
    }
    // the climbing stamina refills on the ground only
    if (h.onGround && !h.climb && h.climbStam < 1) h.climbStam = Math.min(1, h.climbStam + dt * Ham.CLIMB.refill);

    if (h.grab && world.pvp === false) Ham.releaseAll(h, world);   // the host just turned PvP off
    // pulled body follows the grabber
    if (h.grab) {
      const t = world.hamById(h.grab);
      if (!t) { Ham.releaseAll(h, world); }
      else {
        const want = h.x + h.face * 20 * Ham.K;
        const dx = want - t.x;
        if (Math.abs(dx) > 4) t.vx = HR.clamp(dx * 9, -200, 200);
        if (t.y < h.y - 30 * Ham.K) t.vy = Math.max(t.vy, 60);
      }
    }

    // ---- actions (edges from press counters); the first moments of a run are a truce: no bites,
    // shoves or grabs while everyone leaves the start together
    const truce = world.truceT > world.t;
    if (truce && h.grabHeld) h.grabHeld = false;
    if (inp.nBite !== h.lastNBite) {
      h.lastNBite = inp.nBite;
      if (!truce && h.biteCd <= 0 && !h.loco.incap && !h.body.parts.head.gone) {
        h.biteCd = 0.42;
        if (h.cheeks > 0 && world.safe && world.spitAlmond) world.spitAlmond(h);   // spitting is a cage game; in a race the bite stays a bite
        else doBite(world, h);
      }
    }
    if (inp.nGrab !== h.lastNGrab) {
      h.lastNGrab = inp.nGrab;
      if (truce) h.grabHeld = false;
      else if (h.carry) { h.grabHeld = 'drop'; h.grabT = 0; }                       // second press: let go
      else if (h.grab) { throwHeld(world, h); h.grabHeld = false; h.grabT = -1; }
      else if (!h.loco.incap && pickUp(world, h)) h.grabHeld = 'carry';             // a tap lifts the fallen
      else { h.grabHeld = true; h.grabT = 0; }
    }
    if (h.grabHeld === 'carry') { if (!inp.grab) h.grabHeld = false; }            // no need to keep holding the button
    else if (h.grabHeld === 'drop') {
      h.grabT += dt;
      if (!inp.grab) {
        // a short press sets them down; a long one throws them (PvP on)
        if (h.carry) { if (h.grabT >= 0.3 && world.pvp !== false) throwHeld(world, h); else setDown(world, h); }
        h.grabHeld = false;
      }
    } else if (h.grabHeld) {
      if (inp.grab) {
        h.grabT += dt;
        if (h.grabT > 0.18 && !h.grab && !h.carry && !h.loco.incap) { const g = startGrab(world, h); if (g) h.grabHeld = g === 'carry' ? 'carry' : 'holding'; }
      } else {
        if (h.grabHeld === 'holding' && (h.grab || h.carry)) throwHeld(world, h);
        else if (h.grabT >= 0 && h.grabT <= 0.18 && !h.loco.incap) doPush(world, h);
        h.grabHeld = false;
      }
    }
    // run animation phase
    h.anim.moving = h.onGround ? Math.abs(h.vx) > 8 : false;
    const sp = Math.abs(h.vx);
    if (h.onGround && sp > 5) h.anim.run += sp * dt * 0.16;
    else if (!h.onGround) h.anim.run += dt * 2;
    if (h.anim.spin) { h.anim.spin = HR.approach(h.anim.spin, 0, dt * 12); if (h.onGround) h.anim.spin = 0; }

    updateJiggle(h, dt);

    if (h.y - h.h > level.killY) world.kill(h, 'void');
  };

  // ---- wall climbing ------------------------------------------------------------------------------
  // Hold toward a wall in the air to cling. Holding into it (or up) climbs, nothing holds on, down slides,
  // jump leaps off. The top of the wall is climbed over. Climbing has its own stamina (1 = full): it
  // drains while climbing, slower while just hanging on, refills only on the ground, and when it runs
  // out the hamster lets go and falls.
  // a full bar climbs for about 1.8 s (≈ 8 tiles), or hangs on for about 4.5 s
  Ham.CLIMB = { speed: 74, slide: 150, drain: 0.55, hold: 0.22, refill: 0.85, leap: { x: 170, y: 300 }, leapCost: 0.12, ceiling: 2 * C.TILE };
  function canClimb(h) {
    const m = h.loco.mode;
    return (m === 'run' || m === 'limp') && !h.bot && !h.carry && !h.grab && !h.grabbedBy && !h.carriedBy && !h.station && !(h.stunT > 0);
  }
  // a wall right against this side of the body (tiles or solid obstacles; one-way shelves don't count)
  function wallAt(world, h, dir, f) { return Phys.pointSolid(world.level, world.env, h.x + dir * (h.w / 2 + 1.5), h.y - h.h * f); }
  function wallSide(world, h, dir) { return wallAt(world, h, dir, 0.25) || wallAt(world, h, dir, 0.55) || wallAt(world, h, dir, 0.85); }
  Ham.canClimb = canClimb;
  Ham.wallSide = wallSide;
  // one step on the wall; returns false when the hamster lets go (the normal controller takes over)
  function climbStep(world, h, inp, dt, upEdge) {
    const dir = h.climb, C = Ham.CLIMB;
    const leap = inp.nJump !== h.lastNJump && !upEdge;   // Space / the jump button leaps off; W/↑ climbs
    h.lastNJump = inp.nJump;
    const letGo = () => { h.climb = 0; return false; };
    if (leap) {
      h.climb = 0; h.vx = -dir * C.leap.x; h.vy = -C.leap.y; h.face = -dir; h.onGround = false;
      h.climbStam = Math.max(0, h.climbStam - C.leapCost); h.jumpHeld = true; h.jumpT = 0; h.jumpLet = false;
      world.event({ e: 'sfx', s: 'whoosh', x: h.x, y: h.y });
      return false;
    }
    if (!canClimb(h) || h.climbStam <= 0 || inp.mx * dir < -0.3) {
      if (h.climbStam <= 0) world.event({ e: 'pop', text: 'CANSOU!', x: h.x, y: h.y - h.h - 10, c: 0 });
      return letGo();
    }
    if (!wallSide(world, h, dir)) return letGo();
    if (!wallAt(world, h, dir, 0.85) && !wallAt(world, h, dir, 0.55)) {
      // the head is over the top: scramble up onto the ledge
      h.climb = 0; h.vy = -210; h.vx = dir * 80; h.onGround = false;
      return false;
    }
    const up = inp.mx * dir > 0.3 || inp.my < -0.3 || inp.up;
    const down = inp.my > 0.5 || inp.down;
    h.vx = dir * 30;   // pressed against the wall
    h.vy = down ? C.slide : up ? -C.speed * Math.max(0.5, h.loco.speed) : 6;
    if (h.y - h.h <= C.ceiling && h.vy < 0) h.vy = 0;   // no climbing out over the top of the map
    h.climbStam = Math.max(0, h.climbStam - dt * (up ? C.drain : down ? 0 : C.hold));
    h.face = dir;
    Phys.moveBody(h, world.level, world.env, dt);
    if (h.onGround) { h.climb = 0; return true; }   // slid down to the floor
    h.anim.moving = Math.abs(h.vy) > 5;
    if (h.anim.moving) h.anim.run += Math.abs(h.vy) * dt * 0.22;
    return true;
  }

  // Landing never hurts (falls only kill when they go off the map); it just thuds.
  function onLand(world, h, vy) {
    const s = vy;
    if (s > 200) world.event({ e: 'sfx', s: 'thud', x: h.x, y: h.y, v: Math.min(1, s / 600) });
    if (h.loco.mode === 'hop' && world.rng() < 0.35) { h.stunT = Math.max(h.stunT, 0.35); world.event({ e: 'pop', text: 'PLOFT', x: h.x + h.face * 12, y: h.y - 8, c: 0 }); }
  }

  function stepDead(world, h, inp, dt) {
    // the corpse keeps falling and sliding; the ghost floats freely
    if (!h.carriedBy) {
      h.vy = Math.min(C.MAX_FALL, h.vy + C.G * dt);
      h.vx = HR.approach(h.vx, 0, (h.onGround ? 500 : 40) * dt);
      if (h.y - h.h <= world.level.killY + 200) Phys.moveBody(h, world.level, world.env, dt);
    } else {
      const c = world.hamById(h.carriedBy);
      if (!c || c.dead) Ham.releaseAll(h, world);
      else Ham.onBack(h, c);
    }
    if (h.ghost) {
      const g = h.ghost;
      g.vx = HR.approach(g.vx, inp.mx * 120, 500 * dt);
      g.vy = HR.approach(g.vy, inp.my * 120, 500 * dt);
      g.x = HR.clamp(g.x + g.vx * dt, 0, world.level.w * C.TILE);
      g.y = HR.clamp(g.y + g.vy * dt, 0, world.level.h * C.TILE);
      if (inp.mx) g.face = inp.mx > 0 ? 1 : -1;
      if (inp.nBite !== h.lastNBite) { h.lastNBite = inp.nBite; world.event({ e: 'sfx', s: 'ghost', x: g.x, y: g.y }); world.event({ e: 'pop', text: 'uuuh', x: g.x, y: g.y - 16, c: 2 }); }
    }
    updateJiggle(h, dt);
  }

  function updateJiggle(h, dt) {
    const ax = HR.clamp((h.vx - h.pvx) / dt, -4000, 4000) * h.face;
    const ay = HR.clamp((h.vy - h.pvy) / dt, -9000, 9000);
    h.pvx = h.vx; h.pvy = h.vy;
    const fat = h.fat;
    const k = 0.42;
    Phys.spring(h.jig.belly, ax * k * 0.6, ay * k * 0.5, 300 - fat * 90, 8.5 - fat * 2.5, dt, 3 + fat * 1.5);
    Phys.spring(h.jig.butt, ax * k * 0.55, ay * k * 0.55, 270 - fat * 70, 8 - fat * 2, dt, 3 + fat);
    const n = h.cheeks;
    Phys.spring(h.jig.cheeks, ax * k * (0.4 + n * 0.12), ay * k * (0.4 + n * 0.14), 260 - n * 35, 7 - n * 0.8, dt, 2 + n * 0.6);
    // idle breathing wobble
    h.jig.belly.y += Math.sin(h.anim.t * 3.2 + h.id) * 0.012;
  }

  // Animation and jiggle only, for hamsters mirrored from the network: no physics, no side effects.
  Ham.cosmetic = function (h, dt, tick) {
    h.anim.t += dt;
    if (h.anim.bite > 0) h.anim.bite -= dt;
    if (h.anim.push > 0) h.anim.push -= dt;
    if (h.anim.squeak > 0) h.anim.squeak -= dt;
    h.anim.blink -= dt; if (h.anim.blink < -0.12) h.anim.blink = 1.5 + ((h.id * 7 + (tick || 0)) % 30) / 10;
    h.loco = D.locomotion(h.body, { stun: h.stunT });
    Ham.updateShape(h);
    updateJiggle(h, dt);
  };

  // External impulse that also shakes the fat bits.
  Ham.impulse = function (h, ix, iy) {
    h.vx += ix; h.vy += iy;
    h.jig.belly.vx -= ix * 0.25 * h.face; h.jig.belly.vy -= iy * 0.25;
    h.jig.butt.vx -= ix * 0.25 * h.face; h.jig.butt.vy -= iy * 0.25;
    h.jig.cheeks.vy -= iy * 0.2;
  };
})(typeof window !== 'undefined' ? window : globalThis);
