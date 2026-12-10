// Wildmire — tile collision and locomotion shared by every creature (AI-driven or player-driven).
// A creature fills e.ctl = { mx, my, jump, jumpHeld, run, fly } and locomote() turns it into motion.
(function (WM) {
  'use strict';
  const { TILE, T, SOLID, CLIMB } = WM;
  const U = WM.U;
  const GRAV = 560, MAXFALL = 430;

  function boxSolid(world, x, y, w, h) {
    const x0 = Math.floor((x - w / 2) / TILE), x1 = Math.floor((x + w / 2 - 0.01) / TILE);
    const y0 = Math.floor((y - h / 2) / TILE), y1 = Math.floor((y + h / 2 - 0.01) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (SOLID[world.get(tx, ty)]) return true;
    return false;
  }

  function moveX(world, e, dx) {
    if (!dx) return;
    e.x += dx;
    const hw = e.w / 2, hh = e.h / 2;
    const y0 = Math.floor((e.y - hh) / TILE), y1 = Math.floor((e.y + hh - 0.01) / TILE);
    const cx = dx > 0 ? Math.floor((e.x + hw - 0.01) / TILE) : Math.floor((e.x - hw) / TILE);
    let hit = false, lowOnly = true;
    for (let ty = y0; ty <= y1; ty++) if (SOLID[world.get(cx, ty)]) { hit = true; if (ty < y1) lowOnly = false; }
    if (!hit) return;
    if (lowOnly && e.onGroundPrev && !e.flying && !(e.sp.aquatic && e.inWater) && !boxSolid(world, e.x, e.y - TILE - 0.5, e.w, e.h)) {
      e.y -= TILE; e.stepUp = (e.stepUp || 0) + TILE;
      return;
    }
    e.x = dx > 0 ? cx * TILE - hw : (cx + 1) * TILE + hw;
    e.vx = 0;
    e.hitWall = dx > 0 ? 1 : -1;
  }

  function moveY(world, e, dy) {
    if (!dy) return;
    const hw = e.w / 2, hh = e.h / 2;
    const prevBottom = e.y + hh;
    e.y += dy;
    const x0 = Math.floor((e.x - hw) / TILE), x1 = Math.floor((e.x + hw - 0.01) / TILE);
    if (dy > 0) {
      const ty = Math.floor((e.y + hh - 0.01) / TILE);
      for (let tx = x0; tx <= x1; tx++) {
        const t = world.get(tx, ty);
        if (SOLID[t] || (t === T.PLAT && prevBottom <= ty * TILE + 0.01 && e.dropT <= 0 && !e.climbing)) {
          e.y = ty * TILE - hh; e.vy = 0; e.onGround = true; e.groundT = t;
          return;
        }
      }
    } else {
      const ty = Math.floor((e.y - hh) / TILE);
      for (let tx = x0; tx <= x1; tx++) if (SOLID[world.get(tx, ty)]) { e.y = (ty + 1) * TILE + hh; e.vy = 0; e.hitCeil = true; return; }
    }
  }

  const approach = (v, target, rate, dt) => v + (target - v) * Math.min(1, rate * dt);

  function locomote(e, world, dt) {
    const sp = e.sp, c = e.ctl;
    const tc = world.getPx(e.x, e.y);
    e.inWater = tc === T.WATER;
    e.submerged = world.getPx(e.x, e.y - e.h * 0.35) === T.WATER;
    const onClimb = sp.climb && (CLIMB[tc] === 1 || CLIMB[world.getPx(e.x, e.y + e.h * 0.3)] === 1);
    if (e.dropT > 0) e.dropT -= dt;
    if (e.climbCd > 0) e.climbCd -= dt;
    e.onGroundPrev = e.onGround;
    const wasGround = e.onGround;
    e.onGround = false; e.hitWall = 0; e.hitCeil = false;
    if (c.mx > 0.15) e.facing = 1; else if (c.mx < -0.15) e.facing = -1;
    const spd = sp.speed * (c.run ? 1.5 : 1) * e.speedMul;
    const jumpV = Math.sqrt(2 * GRAV * sp.jump * TILE * (0.6 + 0.4 * e.scale));
    e.flapping = false;

    if (sp.aquatic) {
      if (e.inWater) {
        e.vx = approach(e.vx, c.mx * spd, 3, dt);
        e.vy = approach(e.vy, c.my * spd, 3, dt);
        const above = world.getPx(e.x, e.y - e.h * 0.5 - 2);
        if (above !== T.WATER && e.vy < 0) e.vy = c.jump ? -jumpV * 1.4 : Math.max(e.vy, -10);
      } else {
        e.vy = Math.min(MAXFALL, e.vy + GRAV * dt);
        e.vx *= 1 - Math.min(1, dt * 2);
        if (wasGround && Math.random() < dt * 2.5) { e.vy = -110; e.vx = (c.mx || e.facing) * 60; }
      }
    } else if (e.flying) {
      if (e.inWater || e.energy <= 0.02) e.flying = false;
      e.vx = approach(e.vx, c.mx * spd, 2.5, dt);
      e.vy = approach(e.vy, c.my * spd * 0.9, 2.5, dt) + 40 * dt;
      e.flapping = c.my < -0.1 || Math.abs(c.mx) > 0.2 || e.vy > 30;
      if (wasGround && c.my > 0.3) e.flying = false;
    } else if (e.climbing) {
      if (!onClimb) { e.climbing = false; if (c.my < 0) e.vy = -60; }
      else {
        e.vy = c.my * spd * 0.7;
        e.vx = c.mx * spd * 0.45;
        const tx = Math.floor(e.x / TILE), ty = Math.floor(e.y / TILE);
        if (Math.abs(c.mx) < 0.15 && world.get(tx, ty) === T.POLE) e.x += ((tx + 0.5) * TILE - e.x) * Math.min(1, dt * 10);
        if (c.jump) { e.climbing = false; e.climbCd = 0.3; e.vy = -jumpV * 0.8; e.vx = c.mx * spd; }
        else if (c.my > 0.3 && wasGround) { e.climbing = false; e.climbCd = 0.3; }
      }
    } else if (e.cling) {
      e.vy = c.my * spd * 0.6;
      e.vx = e.cling * 30;
      if (c.jump) { e.vx = -e.cling * spd; e.vy = -jumpV * 0.75; e.cling = 0; e.climbCd = 0.3; }
      else if (c.mx && Math.sign(c.mx) === -e.cling) e.cling = 0;
    } else if (e.inWater && e.submerged) {
      const k = sp.swim ? 0.65 : 0.35;
      e.vx = approach(e.vx, c.mx * spd * k, 3, dt);
      e.vy = approach(e.vy, c.my * spd * k - (sp.swim ? 10 : 45), 2.2, dt);
      if (c.jump && world.getPx(e.x, e.y - e.h) !== T.WATER) e.vy = -jumpV * 0.75;
    } else {
      const accel = wasGround ? 900 : 480;
      e.vx += U.clamp(c.mx * spd - e.vx, -accel * dt, accel * dt);
      e.vy = Math.min(MAXFALL, e.vy + GRAV * dt * (e.inWater ? 0.45 : 1));
      if (e.inWater) e.vy *= 1 - Math.min(1, dt * 2.5);
      e.coyote = wasGround ? 0.1 : e.coyote - dt;
      if (c.my > 0.5 && c.jump && wasGround && e.groundT === T.PLAT) { e.dropT = 0.3; e.vy = 50; e.jumped = true; e.coyote = 0; }
      else if (c.jump && e.coyote > 0) { e.vy = -jumpV; e.coyote = 0; e.jumped = true; }
      else if (sp.fly && (c.fly || (c.jump && !wasGround)) && e.energy > 0.05) { e.flying = true; e.vy = Math.min(e.vy, -70); }
      if (e.controlled && !c.jumpHeld && e.vy < 0 && !e.flying) e.vy += GRAV * dt * 1.3;
      if (onClimb && Math.abs(c.my) > 0.5 && e.climbCd <= 0 && !(c.my > 0 && wasGround && !CLIMB[world.getPx(e.x, e.y + e.h * 0.5 + 2)])) {
        e.climbing = true; e.vx = 0; e.vy = 0;
      }
    }

    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(e.vx), Math.abs(e.vy)) * dt / 4));
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) { moveX(world, e, e.vx * sdt); moveY(world, e, e.vy * sdt); }

    if (e.cling) {
      if (!e.hitWall) { e.cling = 0; e.vy = -70; e.vx = e.facing * spd * 0.6; }
      else if (wasGround && c.my > 0.3) e.cling = 0;
    } else if (sp.wall && !e.flying && !e.climbing && e.hitWall && Math.sign(c.mx) === e.hitWall && c.my < -0.3 && e.climbCd <= 0) {
      e.cling = e.hitWall;
    }
    if (e.flying && e.onGround && c.my >= 0 && Math.abs(c.mx) < 0.2) e.flying = false;
    if (e.stepUp) e.stepUp = Math.max(0, e.stepUp - dt * 60);
    // world bounds
    e.x = U.clamp(e.x, 3 * TILE + e.w / 2, (WM.WORLD_W - 3) * TILE - e.w / 2);
    if (e.y < -200) { e.y = -200; e.vy = Math.max(0, e.vy); }
  }

  WM.locomote = locomote;
  WM.boxSolid = boxSolid;
  WM.GRAV = GRAV;
})(globalThis.WM = globalThis.WM || {});
