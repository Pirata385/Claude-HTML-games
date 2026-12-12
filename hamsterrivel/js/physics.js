// Hamsterrível — physics: tile/rect/line collision, platformer controller, jiggle springs, verlet ropes.
(function (root) {
  'use strict';
  const HR = root.HR;
  const C = HR.C;
  const T = C.TILE;

  const Phys = HR.Phys = {};

  // Tile types: 0 empty, 1 solid, 2 one-way platform.
  Phys.tileAt = function (level, tx, ty) {
    if (tx < 0 || tx >= level.w) return 1;      // side walls
    if (ty < 0 || ty >= level.h) return 0;      // open sky and the void below
    return level.tiles[ty * level.w + tx];
  };

  function solidAt(level, tx, ty) { return Phys.tileAt(level, tx, ty) === 1; }

  // env = { solids: [{x,y,w,h,oneway,vx,vy,surf}], lines: [{x1,y1,x2,y2,surf,id}] }
  // body = { x (center), y (feet), w, h, vx, vy, onGround, ground, dropT }
  Phys.moveBody = function (body, level, env, dt) {
    const solids = (env && env.solids) || [];
    const lines = (env && env.lines) || [];
    const hw = body.w / 2;
    const prevBottom = body.y;
    const wasGround = body.onGround;
    body.hitWall = 0;
    body.hitCeil = false;

    // carry along the surface we stand on (moving platforms, conveyors)
    let cx = 0, cy = 0;
    if (wasGround && body.ground) {
      if (body.ground.vx) cx += body.ground.vx * dt;
      if (body.ground.vy) cy += body.ground.vy * dt;
      if (body.ground.surf && body.ground.surf.conveyor) cx += body.ground.surf.conveyor * dt;
    }

    // ---- X axis
    let nx = body.x + body.vx * dt + cx;
    const top = body.y - body.h + 1, bottom = body.y - 1;
    if (nx !== body.x) {
      const dir = nx > body.x ? 1 : -1;
      const edge = dir > 0 ? nx + hw : nx - hw;
      const tx = Math.floor(edge / T);
      const ty0 = Math.floor(top / T), ty1 = Math.floor(bottom / T);
      for (let ty = ty0; ty <= ty1; ty++) {
        if (solidAt(level, tx, ty)) {
          nx = dir > 0 ? tx * T - hw - 0.001 : (tx + 1) * T + hw + 0.001;
          body.hitWall = dir;
          if (Math.sign(body.vx) === dir) body.vx = 0;
          break;
        }
      }
      for (const s of solids) {
        if (s.oneway) continue;
        if (top < s.y + s.h && bottom > s.y) {
          const l = nx - hw, r = nx + hw;
          if (r > s.x && l < s.x + s.w) {
            if (dir > 0 && body.x + hw <= s.x + 1) { nx = s.x - hw - 0.001; body.hitWall = 1; if (body.vx > 0) body.vx = 0; }
            else if (dir < 0 && body.x - hw >= s.x + s.w - 1) { nx = s.x + s.w + hw + 0.001; body.hitWall = -1; if (body.vx < 0) body.vx = 0; }
          }
        }
      }
    }
    body.x = nx;

    // ---- Y axis
    let ny = body.y + body.vy * dt + cy;
    body.onGround = false;
    let ground = null;
    const l = body.x - hw + 1, r = body.x + hw - 1;
    const tx0 = Math.floor(l / T), tx1 = Math.floor(r / T);
    const dropping = body.dropT > 0;
    if (ny >= body.y) {
      // falling or resting: find the first surface between prevBottom and ny
      let best = Infinity;
      const ty0 = Math.floor((prevBottom - 1) / T), ty1 = Math.floor(ny / T);
      for (let ty = Math.max(0, ty0); ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const t = Phys.tileAt(level, tx, ty);
          const surfY = ty * T;
          if (t === 1 && surfY >= prevBottom - 1 && surfY <= ny && surfY < best) { best = surfY; ground = { tile: 1 }; }
          else if (t === 2 && !dropping && surfY >= prevBottom - 0.5 && surfY <= ny && surfY < best) { best = surfY; ground = { tile: 2, oneway: true }; }
        }
      }
      for (const s of solids) {
        if (s.oneway && dropping) continue;
        if (r > s.x && l < s.x + s.w && s.y >= prevBottom - 1.5 - Math.max(0, (s.vy || 0) * dt) && s.y <= ny + Math.max(0, -(s.vy || 0) * dt) + 0.5 && s.y < best) {
          best = s.y; ground = s;
        }
      }
      for (const ln of lines) {
        if (dropping) continue;
        const lx1 = Math.min(ln.x1, ln.x2), lx2 = Math.max(ln.x1, ln.x2);
        if (body.x < lx1 || body.x > lx2) continue;
        const k = (body.x - ln.x1) / ((ln.x2 - ln.x1) || 1);
        const ly = ln.y1 + (ln.y2 - ln.y1) * k;
        const tol = wasGround && body.ground === ln ? 6 : 1.5;
        if (ly >= prevBottom - tol && ly <= ny + 0.5 && ly < best) { best = ly; ground = ln; }
      }
      if (best !== Infinity) {
        body.landSpeed = body.vy;
        ny = best;
        if (body.vy > 0) body.vy = 0;
        body.onGround = true;
      }
    } else {
      // rising: ceiling check against solid tiles and solid rects
      const headY = ny - body.h;
      const ty = Math.floor(headY / T);
      for (let tx = tx0; tx <= tx1; tx++) {
        if (solidAt(level, tx, ty)) {
          ny = (ty + 1) * T + body.h;
          body.vy = 0; body.hitCeil = true;
          break;
        }
      }
      for (const s of solids) {
        if (s.oneway) continue;
        if (r > s.x && l < s.x + s.w && headY < s.y + s.h && body.y - body.h >= s.y + s.h - 2) {
          ny = s.y + s.h + body.h; body.vy = 0; body.hitCeil = true;
        }
      }
    }
    body.y = ny;
    body.ground = ground;
    if (body.dropT > 0) body.dropT -= dt;
    return body;
  };

  // True when a point lies inside solid geometry (tiles or solid rects).
  Phys.pointSolid = function (level, env, x, y) {
    if (solidAt(level, Math.floor(x / T), Math.floor(y / T))) return true;
    if (env && env.solids) for (const s of env.solids) if (!s.oneway && x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) return true;
    return false;
  };

  // Platformer controller. inp: input frame, loco: {speed, jump}, mods: {speedMul}
  Phys.stepController = function (b, inp, level, env, dt, loco, mods) {
    mods = mods || {};
    const surf = (b.onGround && b.ground && b.ground.surf) || null;
    const ice = surf && surf.ice;
    const mx = Math.abs(inp.mx) > 0.25 ? Math.sign(inp.mx) * Math.min(1, Math.abs(inp.mx) * 1.25) : 0;
    const maxV = C.RUN * loco.speed * (mods.speedMul || 1);
    const target = mx * maxV;
    if (b.onGround) b.coyote = C.COYOTE; else b.coyote = Math.max(0, (b.coyote || 0) - dt);
    if (b.lockT > 0) {
      b.lockT -= dt;
    } else if (mx !== 0) {
      const acc = (b.onGround ? C.ACC_GROUND : C.ACC_AIR) * (ice ? 0.25 : 1);
      if (Math.sign(b.vx) === Math.sign(mx) && Math.abs(b.vx) > Math.abs(target)) {
        b.vx = HR.approach(b.vx, target, (b.onGround ? C.FRICTION * 0.6 : 140) * dt);
      } else {
        b.vx = HR.approach(b.vx, target, acc * dt);
      }
      b.face = mx > 0 ? 1 : -1;
    } else {
      const fr = b.onGround ? C.FRICTION * (ice ? 0.08 : 1) : 120;
      b.vx = HR.approach(b.vx, 0, fr * dt);
    }

    // jump with buffer + coyote time; edges come from press counters
    if (inp.nJump !== b.lastNJump) { b.jumpBuf = C.JUMP_BUFFER; b.lastNJump = inp.nJump; }
    else b.jumpBuf = Math.max(0, (b.jumpBuf || 0) - dt);
    if (b.jumpBuf > 0 && b.coyote > 0 && loco.jump > 0 && !(b.lockT > 0)) {
      b.vy = -C.JUMP * loco.jump * (mods.jumpMul || 1);
      b.onGround = false; b.coyote = 0; b.jumpBuf = 0; b.jumpHeld = true; b.jumped = true; b.jumpT = 0; b.jumpLet = false;
    }
    // variable height: releasing early cuts the rise, but only after a minimum hold (taps on a phone are short)
    if (b.jumpHeld) {
      b.jumpT = (b.jumpT || 0) + dt;
      if (!inp.jump) b.jumpLet = true;
      if (b.jumpLet && b.jumpT >= C.JUMP_MIN_HOLD) { if (b.vy < 0) b.vy *= C.JUMP_CUT; b.jumpHeld = false; }
    }
    if (b.vy >= 0) b.jumpHeld = false;

    // drop through one-way platforms
    if (inp.down && b.onGround && b.ground && (b.ground.oneway || b.ground.x1 !== undefined)) b.dropT = 0.22;

    b.vy = Math.min(C.MAX_FALL, b.vy + C.G * (mods.gravMul || 1) * dt);
    const wasGround = b.onGround;
    b.landSpeed = 0;
    Phys.moveBody(b, level, env, dt);
    const g2 = b.onGround && b.ground && b.ground.surf;
    if (g2 && g2.bounce && (!wasGround || b.landSpeed > 0)) { b.vy = -g2.bounce; b.onGround = false; b.bounced = true; }
  };

  // Damped 2-D spring for jiggle. a = acceleration of the body (pushes the mass the other way).
  Phys.spring = function (s, ax, ay, k, c, dt, lim) {
    s.vx += (-k * s.x - c * s.vx - ax) * dt;
    s.vy += (-k * s.y - c * s.vy - ay) * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    lim = lim || 4;
    if (s.x > lim) { s.x = lim; s.vx *= -0.3; } else if (s.x < -lim) { s.x = -lim; s.vx *= -0.3; }
    if (s.y > lim) { s.y = lim; s.vy *= -0.3; } else if (s.y < -lim) { s.y = -lim; s.vy *= -0.3; }
  };
  Phys.newSpring = () => ({ x: 0, y: 0, vx: 0, vy: 0 });

  // Verlet rope: points [{x,y,px,py}], segment length seg; first point pinned to (ax, ay).
  Phys.rope = function (pts, ax, ay, seg, level, dt, grav) {
    const g = (grav === undefined ? C.G : grav) * dt * dt;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const vx = (p.x - p.px) * 0.96, vy = (p.y - p.py) * 0.96;
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + g;
    }
    for (let it = 0; it < 4; it++) {
      pts[0].x = ax; pts[0].y = ay;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
        const diff = (d - seg) / d;
        if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
        else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
      }
      if (level) for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        if (solidAt(level, Math.floor(p.x / T), Math.floor(p.y / T))) { p.y = Math.floor(p.y / T) * T - 0.01; p.py = p.y; }
      }
    }
    pts[0].x = ax; pts[0].y = ay;
  };
})(typeof window !== 'undefined' ? window : globalThis);
