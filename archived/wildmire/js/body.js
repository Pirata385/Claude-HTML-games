// Wildmire — procedural bodies: a follow-the-leader spine that drapes under gravity, IK legs that plan
// their steps onto real tiles, wings, fins, tails, eyes — all drawn as crisp pixel shapes.
(function (WM) {
  'use strict';
  const U = WM.U, TILE = WM.TILE, T = WM.T, SOLID = WM.SOLID, CLIMB = WM.CLIMB;

  // ---------- pixel primitives (integer rects only, no anti-aliasing) ----------
  function disc(ctx, cx, cy, r) {
    cx = Math.round(cx); cy = Math.round(cy);
    if (r < 0.75) { ctx.fillRect(cx, cy, 1, 1); return; }
    const rr = r * r, ri = Math.ceil(r);
    for (let dy = -ri; dy <= ri; dy++) {
      const w = Math.floor(Math.sqrt(Math.max(0, rr - dy * dy)) + 0.3);
      if (w < 0) continue;
      ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
  }
  function line(ctx, x0, y0, x1, y1, w) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    w = Math.max(1, Math.round(w || 1));
    const o = Math.floor(w / 2);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, n = 0;
    for (;;) {
      ctx.fillRect(x0 - o, y0 - o, w, w);
      if ((x0 === x1 && y0 === y1) || n++ > 400) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  WM.px = { disc, line };

  function ik(ax, ay, fx, fy, l1, l2, bendSign) {
    let dx = fx - ax, dy = fy - ay;
    let d = Math.hypot(dx, dy);
    const max = l1 + l2 - 0.01;
    if (d > max) { dx *= max / d; dy *= max / d; d = max; fx = ax + dx; fy = ay + dy; }
    if (d < 0.01) d = 0.01;
    const a = Math.acos(U.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const base = Math.atan2(dy, dx);
    const k = base + a * bendSign;
    return { kx: ax + Math.cos(k) * l1, ky: ay + Math.sin(k) * l1, fx, fy };
  }

  function Body(c, world) {
    const sp = c.sp;
    this.n = sp.segs + sp.tailSegs;
    this.pts = [];
    for (let i = 0; i < this.n; i++) this.pts.push({ x: c.x - c.facing * i * 3, y: c.y });
    this.legs = [];
    const pairs = sp.legPairs;
    const pr = sp.profile;
    let lo = 0, hi = sp.segs - 1;
    if (pr === 'neck' || pr === 'bighead' || pr === 'frog') lo = Math.min(hi, 1);
    if (pr === 'longneck') lo = Math.min(hi, Math.max(1, Math.round(sp.segs * 0.4)));
    if (pr === 'bulb') hi = Math.max(0, Math.round((sp.segs - 1) * 0.45));
    for (let p = 0; p < pairs; p++) {
      const anchor = pairs === 1 ? Math.min(lo + 1, hi) : Math.round(lo + (p / (pairs - 1)) * (hi - lo));
      const front = p < pairs / 2 || pairs === 1;
      for (let side = 0; side < 2; side++) {
        this.legs.push({ anchor, side, front, group: (p + side) % 2, fx: c.x, fy: c.y + c.h / 2, planted: false,
          stepT: 1, sx: 0, sy: 0, tx: 0, ty: 0, pair: p, hop: sp.plan === 'hopper' && !front });
      }
    }
    this.t = Math.random() * 10;
    this.blink = 2 + Math.random() * 3;
    this.flap = Math.random() * 6;
    this.swim = 0;
    this.curl = 0;
    this.init = false;
  }
  const BP = Body.prototype;

  BP.radius = function (c, i) {
    const sp = c.sp, s = c.sz;
    const tailStart = sp.segs;
    let r;
    if (i >= tailStart) { // tail tapers away
      const k = (i - tailStart + 1) / (sp.tailSegs + 1);
      switch (sp.tailStyle) {
        case 'thin': r = s * 0.32 * (1 - k * 0.6); break;
        case 'thick': r = s * 0.8 * (1 - k * 0.8); break;
        case 'bushy': r = s * (0.45 + 0.4 * Math.sin(Math.PI * Math.min(1, k * 1.1))); break;
        case 'fan': r = s * 0.35 * (1 - k * 0.5); break;
        default: r = s * 0.55 * (1 - k * 0.85);
      }
    } else {
      const k = i / Math.max(1, sp.segs - 1), n = sp.segs;
      const prof = sp.profile;
      switch (prof) {
        case 'beetle': r = s * (i === 0 ? 0.65 : 0.95 + 0.35 * Math.sin(Math.PI * k)); break;
        case 'bulb': r = s * (i === 0 ? 0.6 : k < 0.5 ? 0.75 : 1.3 - (k - 0.5) * 0.5); break;
        case 'neck': r = s * (i === 0 ? 0.7 : i === 1 ? 0.5 : 1.05 - k * 0.15); break;
        case 'longneck': { const nk = Math.max(1, Math.round(n * 0.4)); r = s * (i === 0 ? 0.55 : i < nk ? 0.42 : 1.35 - (k - 0.4) * 0.4); break; }
        case 'bighead': r = s * (i === 0 ? 1.25 : i === 1 ? 0.8 : 1.1 - k * 0.35); break;
        case 'frog': r = s * (i === 0 ? 1 : 1.25 - k * 0.2); break;
        case 'worm': r = s * (0.85 - k * 0.2); break;
        case 'worm2': r = s * (i === 0 ? 0.9 : 0.8 - k * 0.45); break;
        case 'fish': r = s * (i === 0 ? 0.85 : 1.1 - Math.pow(k, 1.3) * 0.8); break;
        case 'flat': r = s * (i === 0 ? 0.6 : 0.8 - k * 0.4); break;
        case 'bell': r = s * (i === 0 ? 1.45 : 0.35); break;
        case 'squid': r = s * (i === 0 ? 0.85 : 1.1 - k * 0.65); break;
      }
      if (r === undefined) switch (sp.plan) {
        case 'slither': r = s * (0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, k * 1.3 + 0.15))) * (1 - k * 0.55); break;
        case 'swimmer': r = s * (1 - Math.pow(k, 1.6) * 0.75); break;
        case 'crawler': r = s * (i === 0 ? 0.8 : 0.9 + 0.15 * Math.sin(k * Math.PI)); break;
        case 'hopper': r = s * (i === 0 ? 0.85 : 1.05); break;
        case 'strider': r = s * (i === 0 ? 0.7 : 1); break;
        case 'flyer': r = s * (i === 0 ? 0.75 : 0.85 - k * 0.2); break;
        default: r = s * (i === 0 ? 0.8 : 0.95);
      }
    }
    return Math.max(0.6, r);
  };

  BP.update = function (c, world, dt, time) {
    const sp = c.sp;
    this.t += dt;
    const pts = this.pts;
    const spacing = Math.max(1.2, sp.segLen * c.scale * c.gene.sz);
    // head position
    let hx, hy;
    const breathe = Math.sin(this.t * 2.2) * 0.5;
    if (sp.legPairs > 0 && !sp.fly) {
      const sag = c.sleeping ? c.h * 0.35 : c.curled ? c.h * 0.3 : 0;
      hx = c.x + c.facing * c.w * 0.3;
      hy = c.y + c.h / 2 - Math.max(c.sz * 1.1, c.h - sp.legLen * c.scale * 0.15 * c.gene.sz) + sag + breathe;
      if (c.climbing || c.cling) { hx = c.x + (c.cling ? c.cling * 2 : 0); hy = c.y - c.h * 0.3; }
    } else if (sp.fly) {
      hx = c.x + c.facing * c.w * 0.3; hy = c.y - c.h * 0.1 + (c.flying ? Math.sin(this.flap) * 1.2 : breathe);
    } else {
      hx = c.x + c.facing * c.w * 0.4; hy = c.y + c.h / 2 - c.sz + breathe * 0.5;
      if (c.climbing) { hx = c.x; hy = c.y - c.h * 0.4; }
    }
    // long necks hold the head high above the body
    const pr = sp.profile;
    const neckN = pr === 'longneck' ? Math.max(2, Math.round(sp.segs * 0.4)) : pr === 'neck' ? 2 : 0;
    const upright = neckN && !c.dead && !c.sleeping && !c.climbing && !c.cling && !(sp.aquatic && c.inWater);
    if (upright) { hy -= spacing * (neckN - 1) * (pr === 'longneck' ? 0.85 : 0.6); hx += c.facing * spacing * 0.3; }
    if (c.attackT > 0) { c.attackT -= dt; hx += c.facing * 3; }
    if (c.dead) { hy = c.y + c.h / 2 - c.sz * 0.7; }
    if (!this.init) {
      this.init = true;
      for (let i = 0; i < pts.length; i++) { pts[i].x = hx - c.facing * i * spacing; pts[i].y = hy; }
      for (const L of this.legs) { L.fx = pts[L.anchor].x; L.fy = c.y + c.h / 2; }
    }
    pts[0].x = hx; pts[0].y = hy;
    // follow-the-leader with a rest direction; slithering bodies drape on the ground
    const speed = Math.hypot(c.vx, c.vy);
    let rx = -c.facing, ry = 0, stiff = sp.plan === 'slither' || sp.plan === 'swimmer' ? 0.08 : 0.35;
    if (c.climbing || c.cling) { rx = 0; ry = 1; stiff = 0.3; }
    else if ((c.flying || (sp.aquatic && c.inWater)) && speed > 15) { rx = -c.vx / speed; ry = -c.vy / speed; }
    if (c.dead) stiff = 0.02;
    const curlTarget = c.sleeping || c.curled ? 1 : 0;
    this.curl += (curlTarget - this.curl) * Math.min(1, dt * 3);
    const wiggle = sp.plan === 'slither' || sp.plan === 'swimmer' ? Math.min(1, speed / 30) : 0;
    this.swim += dt * (2 + speed * 0.12);
    const gravity = !(c.flying || c.inWater || c.climbing);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i], q = pts[i - 1];
      let dx = p.x - q.x, dy = p.y - q.y;
      let d = Math.hypot(dx, dy) || 1;
      dx /= d; dy /= d;
      // curl: rotate rest direction progressively
      let crx = rx, cry = ry;
      if (this.curl > 0.01) {
        const a = this.curl * i * (2.6 / pts.length) * c.facing;
        const ca = Math.cos(a), sa = Math.sin(a);
        crx = rx * ca - ry * sa; cry = rx * sa + ry * ca;
      }
      let st = stiff;
      if (upright && i < neckN) { crx = -c.facing * (pr === 'longneck' ? 0.3 : 0.5); cry = pr === 'longneck' ? 0.95 : 0.85; st = 0.7; }
      let nx = U.lerp(dx, crx, st), ny = U.lerp(dy, cry, st);
      if (wiggle > 0) { const w = Math.sin(this.swim * 2 - i * 0.9) * 0.35 * wiggle; nx += -ny * w; ny += nx * w; }
      if (gravity && (sp.plan === 'slither' || i >= sp.segs || c.dead)) ny += 0.25;
      const nl = Math.hypot(nx, ny) || 1;
      p.x = q.x + (nx / nl) * spacing;
      p.y = q.y + (ny / nl) * spacing;
      // rest on the ground instead of passing through it
      const r = this.radius(c, i) * 0.6;
      if (SOLID[world.getPx(p.x, p.y + r)]) {
        const ty = Math.floor((p.y + r) / TILE) * TILE;
        if (!SOLID[world.getPx(p.x, ty - 1)]) p.y = ty - r;
      }
    }
    // legs
    const bottom = c.y + c.h / 2;
    const L1 = sp.legLen * c.scale * c.gene.sz * 0.55, L2 = sp.legLen * c.scale * c.gene.sz * 0.6;
    const anyStepping = [false, false];
    for (const L of this.legs) if (L.stepT < 1) anyStepping[L.group] = true;
    for (const L of this.legs) {
      const a = pts[L.anchor];
      const ax = a.x + (L.side ? 0.6 : -0.6) * c.facing, ay = a.y + this.radius(c, L.anchor) * 0.4;
      L.ax = ax; L.ay = ay; L.l1 = L1; L.l2 = L2;
      const reach = (L1 + L2) * 0.98;
      if (c.dead) { L.fx = U.lerp(L.fx, ax + (L.side ? 2 : -2), dt * 4); L.fy = U.lerp(L.fy, ay - 2, dt * 4); continue; }
      if (c.climbing || c.cling) {
        const ph = Math.sin(this.t * 8 + L.pair * 2 + L.side * Math.PI) * (Math.abs(c.vy) > 5 ? 3 : 0.5);
        const wx = c.cling ? c.x + c.cling * (c.w / 2 + 1) : c.x + (L.side ? 2 : -2);
        L.fx = U.lerp(L.fx, wx, Math.min(1, dt * 14)); L.fy = U.lerp(L.fy, ay + ph + (L.front ? -3 : 3), Math.min(1, dt * 14));
        continue;
      }
      if (c.sleeping || c.curled) { L.fx = U.lerp(L.fx, ax + c.facing * (L.front ? 2 : -2), dt * 6); L.fy = U.lerp(L.fy, Math.min(bottom, ay + 2), dt * 6); L.planted = false; continue; }
      if (c.onGround || (c.inWater && !c.submerged && !sp.swim)) {
        let lead = c.vx * 0.12 + c.facing * (L.front ? 1.5 : -1) * (sp.legPairs > 2 ? 1.2 : 1) + (L.side ? 1 : -1) * 0.5;
        if (sp.legStyle === 'spider' && sp.legPairs > 1) lead += c.facing * (L.pair / (sp.legPairs - 1) - 0.5) * -(L1 + L2) * 0.9;
        let tx = ax + lead, ty = world.groundBelow(tx, ay, reach + 4);
        if (ty === null) ty = bottom;
        if (ty - ay > reach) ty = ay + reach;
        const off = Math.hypot(L.fx - tx, L.fy - ty);
        const stepDist = Math.max(2.5, (L1 + L2) * 0.45);
        if (L.stepT >= 1) {
          if ((off > stepDist || !L.planted || Math.hypot(L.fx - ax, L.fy - ay) > reach) && (!anyStepping[1 - L.group] || speed > 60 || !L.planted)) {
            L.stepT = 0; L.sx = L.fx; L.sy = L.fy; L.tx = tx + c.vx * 0.06; L.ty = ty; L.planted = true;
            anyStepping[L.group] = true;
          }
        }
        if (L.stepT < 1) {
          L.stepT = Math.min(1, L.stepT + dt * (5 + speed * 0.12));
          const k = U.sstep(L.stepT);
          L.fx = U.lerp(L.sx, L.tx, k);
          L.fy = U.lerp(L.sy, L.ty, k) - Math.sin(k * Math.PI) * Math.min(4, (L1 + L2) * 0.35);
        }
      } else {
        // airborne / swimming: legs trail and dangle
        const tx = ax - c.vx * 0.04 + (L.front ? 1 : -1.5) * c.facing, ty = ay + reach * (c.flying ? 0.55 : 0.85) - c.vy * 0.02;
        L.fx = U.lerp(L.fx, tx, Math.min(1, dt * 10)); L.fy = U.lerp(L.fy, ty, Math.min(1, dt * 10));
        L.planted = false; L.stepT = 1;
        if (sp.swim && c.submerged) { L.fx += Math.sin(this.t * 10 + L.side * 3) * 0.6; }
      }
    }
    // wings
    if (sp.fly) this.flap += dt * (c.flying ? (c.flapping ? 16 : 3) : 0);
    // eyes
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 2 + Math.random() * 4;
  };

  // ---------- drawing ----------
  const tintCache = new Map();
  function tint(hex, gene) {
    const key = hex + '|' + Math.round(gene.hue) + '|' + Math.round(gene.light * 20);
    let v = tintCache.get(key);
    if (v) return v;
    const c = U.hexToRgb(hex);
    // rotate hue a little by mixing channels, then lighten/darken
    const h = gene.hue / 60;
    let r = c[0] + h * (c[1] - c[0]) * 0.3, g = c[1] + h * (c[2] - c[1]) * 0.3, b = c[2] + h * (c[0] - c[2]) * 0.3;
    v = U.rgbToHex(r, g, b);
    v = gene.light >= 0 ? U.shade(v, gene.light) : U.shade(v, gene.light);
    tintCache.set(key, v);
    return v;
  }

  BP.colors = function (c) {
    const sp = c.sp, g = c.gene;
    if (this._cc && this._cg === g && this._cd === c.dead) return this._cc;
    let body = tint(sp.colors.body, g), accent = tint(sp.colors.accent, g), belly = tint(sp.colors.belly, g);
    if (c.dead) { body = U.mix(body, '#6a6058', 0.5); accent = U.mix(accent, '#6a6058', 0.5); belly = U.mix(belly, '#6a6058', 0.5); }
    this._cc = { body, accent, belly, dark: U.shade(body, -0.55), mid: U.shade(body, -0.22), light: U.shade(body, 0.22), eye: sp.colors.eye, glow: sp.colors.glow };
    this._cg = g; this._cd = c.dead;
    return this._cc;
  };

  BP.draw = function (ctx, c, ox, oy, light) {
    const sp = c.sp, pts = this.pts, col = this.colors(c);
    const X = (x) => x - ox, Y = (y) => y - oy;
    if (c.hidden) ctx.globalAlpha = 0.55;
    // far legs / far wing
    const drawLeg = (L, color, w) => {
      const s = ik(L.ax, L.ay, L.fx, L.fy, L.l1, L.l2, 1);
      const ls = sp.legStyle, high = ls === 'arch' || ls === 'spider';
      let bend = high ? -c.facing : ls === 'column' ? c.facing : (L.front ? c.facing : -c.facing);
      if (L.hop) bend = -c.facing;
      const k = ik(L.ax, L.ay, L.fx, L.fy, L.l1, L.l2, bend);
      let kx = k.kx, ky = k.ky;
      if (high) { const k2 = ik(L.ax, L.ay, L.fx, L.fy, L.l1, L.l2, -bend); if (k2.ky < ky) { kx = k2.kx; ky = k2.ky; } }
      if (ls === 'spider') ky = Math.min(ky, L.ay - L.l1 * 0.7); // knees jut well above the body
      if (ls === 'column') { kx = U.lerp(kx, (L.ax + s.fx) / 2, 0.75); }
      ctx.fillStyle = color;
      line(ctx, X(L.ax), Y(L.ay), X(kx), Y(ky), w);
      line(ctx, X(kx), Y(ky), X(s.fx), Y(s.fy), ls === 'column' ? w : Math.max(1, w - (w > 1 ? 1 : 0)));
      if (ls === 'column' && w > 1) ctx.fillRect(Math.round(X(s.fx)) - Math.ceil(w / 2), Math.round(Y(s.fy)), w + 1, 1);
      if (sp.legStyle === 'bird' && w > 0) { ctx.fillRect(Math.round(X(s.fx)) - (c.facing < 0 ? 1 : 0), Math.round(Y(s.fy)), 2, 1); }
    };
    const legW = Math.max(1, Math.round(c.sz * (sp.legStyle === 'spider' ? 0.22 : 0.35) * (sp.legThick || 1)));
    const pr = sp.profile;
    if (sp.tentacles && pr === 'bell') this.drawTentacles(ctx, c, X, Y, col, true);
    if (sp.wingFins) this.drawWingFins(ctx, c, X, Y, col, true);
    for (const L of this.legs) if (L.side === 1) drawLeg(L, col.dark, legW);
    if (sp.fly) this.drawWing(ctx, c, X, Y, col, true);
    // fins (back)
    const finned = sp.aquatic && pr !== 'bell' && pr !== 'squid' && pr !== 'flat';
    if (sp.dorsal || sp.sail) this.drawBackFin(ctx, c, X, Y, col);
    if (finned) {
      const p = pts[Math.min(1, pts.length - 1)], r = this.radius(c, 1);
      const f = Math.sin(this.swim * 3) * sp.finSize * 0.5 * c.scale;
      ctx.fillStyle = col.mid;
      line(ctx, X(p.x), Y(p.y - r * 0.5), X(p.x - c.facing * sp.finSize * c.scale), Y(p.y - r - sp.finSize * c.scale * 0.6 + f * 0.3), 1);
    }
    // outline pass
    // segments far apart (long skeletons, thin tails) get in-between discs so the body reads as one shape
    const fill = (grow, color) => {
      ctx.fillStyle = color;
      for (let i = pts.length - 1; i > 0; i--) {
        const a = pts[i], b = pts[i - 1], ra = this.radius(c, i), rb = this.radius(c, i - 1);
        const d = Math.hypot(b.x - a.x, b.y - a.y), m = Math.max(0.8, Math.min(ra, rb));
        if (d <= m * 1.3) continue;
        const n = Math.min(12, Math.ceil(d / m));
        for (let k = 1; k < n; k++) { const u = k / n; disc(ctx, X(U.lerp(a.x, b.x, u)), Y(U.lerp(a.y, b.y, u)), U.lerp(ra, rb, u) + grow); }
      }
    };
    fill(1, col.dark);
    ctx.fillStyle = col.dark;
    for (let i = pts.length - 1; i >= 0; i--) disc(ctx, X(pts[i].x), Y(pts[i].y), this.radius(c, i) + 1);
    fill(0, col.body);
    // body pass
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i], r = this.radius(c, i);
      ctx.fillStyle = col.body; disc(ctx, X(p.x), Y(p.y), r);
      if (r >= 1.6) { ctx.fillStyle = col.belly; disc(ctx, X(p.x), Y(p.y + r * 0.45), r * 0.55); ctx.fillStyle = col.body; disc(ctx, X(p.x), Y(p.y - r * 0.15), r * 0.75); }
      if (r >= 2) { ctx.fillStyle = col.light; ctx.fillRect(Math.round(X(p.x - r * 0.3)), Math.round(Y(p.y - r * 0.7)), Math.max(1, Math.round(r * 0.6)), 1); }
      // pattern
      if (i < sp.segs && r >= 1.5) {
        ctx.fillStyle = col.accent;
        if (sp.pattern === 'spots' && i % 2 === 1) disc(ctx, X(p.x), Y(p.y - r * 0.35), Math.max(0.6, r * 0.28));
        else if (sp.pattern === 'stripes' && i % 2 === 0 && i > 0) ctx.fillRect(Math.round(X(p.x)), Math.round(Y(p.y - r)), 1, Math.max(1, Math.round(r * 1.2)));
        else if (sp.pattern === 'bands' && i === 1) { ctx.fillRect(Math.round(X(p.x - 1)), Math.round(Y(p.y - r)), 2, Math.round(r * 2)); }
      }
      if (sp.glow && col.glow && i % 2 === 0 && r >= 1) { ctx.fillStyle = col.glow; ctx.fillRect(Math.round(X(p.x)), Math.round(Y(p.y + r * 0.2)), 1, 1); }
    }
    // back spikes / shell plates
    if (sp.spikes || sp.shell) {
      for (let i = 1; i < sp.segs; i++) {
        const p = pts[i], r = this.radius(c, i);
        ctx.fillStyle = sp.shell ? col.mid : col.dark;
        if (sp.shell) { disc(ctx, X(p.x), Y(p.y - r * 0.35), r * 0.8); ctx.fillStyle = col.light; ctx.fillRect(Math.round(X(p.x)), Math.round(Y(p.y - r * 0.9)), 1, 1); }
        else {
          const len = Math.max(1.5, r * (c.curled ? 1.2 : 0.8));
          const q = pts[i - 1], nx = -(p.y - q.y), ny = p.x - q.x, nl = Math.hypot(nx, ny) || 1;
          let ux = nx / nl, uy = ny / nl;
          if (uy > 0) { ux = -ux; uy = -uy; }
          line(ctx, X(p.x + ux * r), Y(p.y + uy * r), X(p.x + ux * (r + len)), Y(p.y + uy * (r + len)), 1);
        }
      }
    }
    // tail tip flourish
    if (sp.frill) {
      const p = pts[0], r = this.radius(c, 0);
      ctx.fillStyle = col.accent;
      line(ctx, X(p.x - c.facing * r * 0.6), Y(p.y - r), X(p.x - c.facing * r * 1.4), Y(p.y - r * 1.8), 1);
      line(ctx, X(p.x - c.facing * r * 0.2), Y(p.y - r), X(p.x - c.facing * r * 0.6), Y(p.y - r * 2), 1);
    }
    // near legs & wing
    for (const L of this.legs) if (L.side === 0) drawLeg(L, col.mid, legW);
    if (sp.fly) this.drawWing(ctx, c, X, Y, col, false);
    if (sp.spiral) this.drawSpiral(ctx, c, X, Y, col);
    if (sp.tailStyle === 'fan' && sp.tailSegs > 0) {
      const tl = pts[pts.length - 1], tq = pts[Math.max(0, pts.length - 2)];
      const ang = Math.atan2(tl.y - tq.y, tl.x - tq.x), fl = 2 + c.sz * 0.9;
      ctx.fillStyle = col.accent;
      for (let j = -2; j <= 2; j++) { const a = ang + j * 0.28 - 0.2 * c.facing; line(ctx, X(tl.x), Y(tl.y), X(tl.x + Math.cos(a) * fl), Y(tl.y + Math.sin(a) * fl), 1); }
    }
    if (sp.tailStyle === 'bushy' && sp.tailSegs > 1) {
      ctx.fillStyle = col.light;
      const tl = pts[pts.length - 2];
      ctx.fillRect(Math.round(X(tl.x)), Math.round(Y(tl.y - this.radius(c, pts.length - 2) * 0.6)), 1, 1);
    }
    if (sp.claws) this.drawClaws(ctx, c, X, Y, col);
    if (sp.arms) {
      const p1 = pts[Math.min(1, pts.length - 1)], r1 = this.radius(c, 1), f0 = c.facing;
      ctx.fillStyle = col.mid;
      const ay2 = Y(p1.y + r1 * 0.2), ax2 = X(p1.x + f0 * r1 * 0.6), sw2 = Math.sin(this.t * 2) * 0.6;
      line(ctx, ax2, ay2, ax2 + f0 * (1.5 + c.sz * 0.3), ay2 + 1.5 + sw2, 1);
      ctx.fillRect(Math.round(ax2 + f0 * (2 + c.sz * 0.3)), Math.round(ay2 + 2 + sw2), 1, 1);
    }
    if (sp.wingFins) this.drawWingFins(ctx, c, X, Y, col, false);
    if (finned) {
      const p = pts[Math.min(1, pts.length - 1)], r = this.radius(c, 1);
      const f = Math.sin(this.swim * 3 + 1) * 2;
      ctx.fillStyle = col.accent;
      line(ctx, X(p.x), Y(p.y + r * 0.4), X(p.x - c.facing * sp.finSize * c.scale * 0.8), Y(p.y + r + f), 1);
      if (pr === 'fish') {
        const tl = pts[pts.length - 1], tr = this.radius(c, pts.length - 1);
        const tf = Math.sin(this.swim * 2.5) * 2.5, tw = 2 + c.sz * 0.5;
        line(ctx, X(tl.x), Y(tl.y), X(tl.x - c.facing * tw), Y(tl.y - tw * 0.8 - tr + tf), 1);
        line(ctx, X(tl.x), Y(tl.y), X(tl.x - c.facing * tw), Y(tl.y + tw * 0.8 + tr + tf), 1);
      }
    }
    if (sp.tentacles && pr !== 'bell') this.drawTentacles(ctx, c, X, Y, col, false);
    // head details
    const h = pts[0], hr = this.radius(c, 0), f = c.facing;
    this.drawHead(ctx, c, X, Y, col, h, hr, f);
    if (sp.horns) {
      ctx.fillStyle = U.shade(col.belly, 0.2);
      for (let i = 0; i < sp.horns; i++) line(ctx, X(h.x - f * i * 1.5), Y(h.y - hr * 0.6), X(h.x - f * (hr * 0.4 + 1 + i * 2)), Y(h.y - hr - 2 - c.sz * 0.4), 1);
    }
    if (sp.antennae) {
      ctx.fillStyle = col.dark;
      const sw = Math.sin(this.t * 3) * 1.2;
      line(ctx, X(h.x + f * hr * 0.4), Y(h.y - hr * 0.6), X(h.x + f * (hr + 3)), Y(h.y - hr - 3 + sw), 1);
    }
    if (sp.mandibles) {
      ctx.fillStyle = col.dark;
      const open = c.attackT > 0 || c.chewT > 0 ? 1.5 : 0.5;
      line(ctx, X(h.x + f * hr * 0.8), Y(h.y), X(h.x + f * (hr + 2)), Y(h.y - open), 1);
      line(ctx, X(h.x + f * hr * 0.8), Y(h.y + 1), X(h.x + f * (hr + 2)), Y(h.y + 1 + open), 1);
    }
    if (sp.whiskers) { ctx.fillStyle = col.light; line(ctx, X(h.x + f * hr), Y(h.y + 1), X(h.x + f * (hr + 3)), Y(h.y + 2 + Math.sin(this.t * 2)), 1); }
    // eyes
    const closed = c.sleeping || c.dead || this.blink < 0;
    const stalk = sp.stalkEyes ? 2 + Math.round(c.sz * 0.4) : 0;
    for (let e = 0; e < sp.eyes; e++) {
      const ex = Math.round(X(h.x + f * (hr * 0.45 - e * 1.6))), ey = Math.round(Y(h.y - hr * 0.3 - (e === 2 ? 1.5 : 0))) - stalk;
      if (stalk) { ctx.fillStyle = col.dark; ctx.fillRect(ex, ey + 1, 1, stalk); }
      if (c.dead) { ctx.fillStyle = col.dark; ctx.fillRect(ex - 1, ey, 1, 1); ctx.fillRect(ex, ey + 1, 1, 1); ctx.fillRect(ex + 1, ey, 1, 1); continue; }
      if (closed) { ctx.fillStyle = col.dark; ctx.fillRect(ex - (sp.eyeSize > 1 ? 1 : 0), ey + 1, sp.eyeSize > 1 ? 2 : 1, 1); continue; }
      ctx.fillStyle = col.eye;
      ctx.fillRect(ex - (sp.eyeSize > 1 ? 1 : 0), ey, sp.eyeSize > 1 ? 2 : 1, sp.eyeSize > 1 ? 2 : 1);
      if (sp.eyeSize > 1 || hr > 2.5) { ctx.fillStyle = '#10100c'; ctx.fillRect(ex + (f > 0 ? 0 : -1) * (sp.eyeSize > 1 ? 1 : 0), ey + (sp.eyeSize > 1 ? 1 : 0), 1, 1); }
    }
    // mouth chewing
    if (c.chewT > 0) { c.chewT -= 1 / 60; ctx.fillStyle = col.dark; ctx.fillRect(Math.round(X(h.x + f * hr)), Math.round(Y(h.y + hr * 0.3)), 1, 1); }
    ctx.globalAlpha = 1;
  };

  BP.drawWing = function (ctx, c, X, Y, col, far) {
    const sp = c.sp, p = this.pts[Math.min(1, this.pts.length - 1)];
    const span = sp.wingSpan * c.scale * c.gene.sz;
    let a;
    if (c.flying) a = Math.sin(this.flap + (far ? 0.5 : 0)) * 1.1 - 0.2;
    else a = -0.15; // folded
    const folded = !c.flying;
    const len = folded ? span * 0.55 : span;
    const bx = X(p.x), by = Y(p.y - this.radius(c, 1) * 0.3);
    const tipx = bx - c.facing * (folded ? len * 0.9 : len * 0.35), tipy = by - Math.sin(a) * len;
    const midx = bx - c.facing * len * (folded ? 0.6 : 0.6), midy = by - Math.sin(a) * len * 0.5 + (folded ? 0 : 2);
    const style = sp.wing || 'membrane';
    const steps = Math.max(2, Math.round(len / 1.5));
    if (style === 'insect') {
      // two pale, glassy wing pairs with dark veins
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * (far ? 0.35 : 0.55);
      ctx.fillStyle = U.mix(col.light, '#e8f4ff', 0.6);
      for (let w = 0; w < 2; w++) {
        const off = w * c.facing * 2.5, sh = w ? 0.75 : 1;
        const tx2 = bx - off - c.facing * (folded ? len * 0.9 : len * 0.2) * sh, ty2 = by - Math.sin(a + w * 0.4) * len * sh;
        for (let i = 0; i <= steps; i++) { const k = i / steps; line(ctx, bx - off - c.facing * k * 2, by + k * 0.5, U.lerp(tx2, tx2 - c.facing * 2, k), U.lerp(ty2, ty2 + 2, k), 1); }
      }
      ctx.globalAlpha = ga;
      ctx.fillStyle = col.dark;
      line(ctx, bx, by, tipx, tipy, 1);
      return;
    }
    ctx.fillStyle = far ? col.dark : U.mix(col.accent, col.body, 0.35);
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      line(ctx, bx - c.facing * k * 2, by + k, U.lerp(tipx, midx, k), U.lerp(tipy, midy + 2, k), 1);
    }
    ctx.fillStyle = col.dark;
    line(ctx, bx, by, tipx, tipy, 1);
    if (style === 'feather') {
      // ragged primaries along the trailing edge
      ctx.fillStyle = far ? col.dark : col.mid;
      for (let i = 1; i <= 4; i++) {
        const k = i / 5, px0 = U.lerp(tipx, midx, k), py0 = U.lerp(tipy, midy + 2, k);
        line(ctx, px0, py0, px0 - c.facing * 1.5, py0 + 2, 1);
      }
      ctx.fillStyle = col.light;
      ctx.fillRect(Math.round(tipx), Math.round(tipy), 1, 1);
    } else if (!folded) {
      // membrane: finger bones fanning from the wrist
      ctx.fillStyle = col.dark;
      line(ctx, midx, midy, U.lerp(tipx, midx, 0.4), U.lerp(tipy, midy + 2, 0.4) + 2, 1);
    }
  };

  // ----- anatomy features -----
  BP.drawHead = function (ctx, c, X, Y, col, h, hr, f) {
    const sp = c.sp, open = c.attackT > 0 || c.chewT > 0 ? 1 : 0, sz = c.sz;
    if (sp.ears) {
      ctx.fillStyle = col.mid;
      const ex = X(h.x - f * hr * 0.2), ey = Y(h.y - hr);
      line(ctx, ex, ey + 1, ex - f * 1, ey - 1 - sz * 0.35, 1);
      ctx.fillStyle = col.dark; line(ctx, ex - f * 1.5, ey + 1, ex - f * 2.5, ey - 0.5 - sz * 0.3, 1);
    }
    if (sp.crest) {
      ctx.fillStyle = col.accent;
      for (let j = 0; j < 3; j++) line(ctx, X(h.x - f * (hr * 0.3 + j)), Y(h.y - hr * 0.8), X(h.x - f * (hr * 0.6 + j * 1.6 + 1)), Y(h.y - hr - 1.5 - (2 - j) * 0.8 - sz * 0.25), 1);
    }
    if (sp.antlers) {
      ctx.fillStyle = U.shade(col.belly, 0.1);
      const bx = X(h.x - f * hr * 0.1), by = Y(h.y - hr * 0.8), H = 3 + sz * 0.9;
      line(ctx, bx, by, bx - f * H * 0.4, by - H, 1);
      line(ctx, bx - f * H * 0.2, by - H * 0.5, bx + f * H * 0.25, by - H * 0.85, 1);
      line(ctx, bx - f * H * 0.35, by - H * 0.85, bx - f * H * 0.8, by - H * 1.05, 1);
    }
    if (sp.jaw) {
      const j = sp.jaw;
      const L = j === 'long' ? hr * 1.4 + 2 : j === 'snout' ? hr * 0.8 + 1 : j === 'big' ? hr * 0.7 + 1 : hr * 0.45 + 1;
      const tk = j === 'big' ? Math.max(1, hr * 0.55) : j === 'long' ? Math.max(1, hr * 0.32) : Math.max(1, hr * 0.42);
      const jx = h.x + f * (hr * 0.5), jy = h.y + hr * 0.15, gape = open * (j === 'big' ? 2 + hr * 0.4 : 1.5);
      ctx.fillStyle = col.dark;
      line(ctx, X(jx), Y(jy - tk * 0.5), X(jx + f * L), Y(jy - tk * 0.3 - gape * 0.4), Math.round(tk) + 1);
      ctx.fillStyle = col.body;
      line(ctx, X(jx), Y(jy - tk * 0.5), X(jx + f * (L - 0.5)), Y(jy - tk * 0.3 - gape * 0.4), Math.round(tk));
      // lower jaw
      ctx.fillStyle = col.mid;
      line(ctx, X(jx), Y(jy + tk * 0.4), X(jx + f * (L - 1)), Y(jy + tk * 0.4 + gape), Math.max(1, Math.round(tk * 0.7)));
      if (sp.teeth) {
        ctx.fillStyle = '#ece4d0';
        const nT = Math.max(1, Math.floor(L / 2));
        for (let t = 1; t <= nT; t++) ctx.fillRect(Math.round(X(jx + f * (t * L / (nT + 0.5)))), Math.round(Y(jy + 0.2 - gape * 0.2)), 1, 1);
      }
      ctx.fillStyle = col.dark; ctx.fillRect(Math.round(X(jx + f * L)), Math.round(Y(jy - tk * 0.5 - gape * 0.4)), 1, 1); // nostril
    }
    if (sp.fangs) {
      ctx.fillStyle = '#f0ead8';
      const fx = Math.round(X(h.x + f * hr * 0.9)), fy = Math.round(Y(h.y + hr * 0.35));
      ctx.fillRect(fx, fy, 1, 1 + Math.round(sz * 0.25) + open);
    }
    if (sp.beak) {
      const bl = 1.5 + hr * 0.9, bx = h.x + f * hr * 0.75, by = h.y;
      ctx.fillStyle = col.dark; line(ctx, X(bx), Y(by - 1), X(bx + f * (bl + 0.5)), Y(by + 0.5), 2);
      ctx.fillStyle = sp.colors.beak || '#e8c060';
      line(ctx, X(bx), Y(by - 0.5), X(bx + f * bl), Y(by + 0.5 + open), 1);
      line(ctx, X(bx), Y(by + 0.5), X(bx + f * bl * 0.7), Y(by + 1 + open * 1.5), 1);
    }
  };

  BP.drawClaws = function (ctx, c, X, Y, col) {
    const sp = c.sp, pts = this.pts, f = c.facing, sz = c.sz;
    const b = pts[Math.min(1, pts.length - 1)], r = this.radius(c, 1);
    const atk = c.attackT > 0 ? 1 : 0;
    if (sp.claws === 'pincer') {
      for (let side = 1; side >= 0; side--) {
        ctx.fillStyle = side ? col.dark : col.accent;
        const sx = X(b.x + f * r * 0.6), sy = Y(b.y + r * 0.2 + side), L = 2 + sz * 0.8 + atk * 2;
        const ex = sx + f * L, ey = sy - 1 - sz * 0.3;
        line(ctx, sx, sy, ex, ey, Math.max(1, Math.round(sz * 0.3)));
        const op = 1 + atk * 1.5 + Math.max(0, Math.sin(this.t * 1.7 + side)) * 0.6;
        disc(ctx, ex, ey, Math.max(0.8, sz * 0.4));
        line(ctx, ex, ey, ex + f * (1.5 + sz * 0.3), ey - op, 1);
        line(ctx, ex, ey, ex + f * (1.5 + sz * 0.3), ey + op * 0.6, 1);
      }
    } else if (sp.claws === 'scythe') {
      // folded raptorial forelegs, striking forward when attacking
      const h = pts[0], sx = X(h.x - f * 0.5), sy = Y(h.y + this.radius(c, 0) * 0.6), L = 2 + sz * 1.1;
      const ex = sx + f * L * (0.4 + atk * 0.9), ey = sy - L * (atk ? 0.2 : 0.8);
      ctx.fillStyle = col.mid; line(ctx, sx, sy, ex, ey, 1);
      ctx.fillStyle = col.dark; line(ctx, ex, ey, ex + f * L * 0.6, ey + L * 0.55, 1);
      ctx.fillStyle = col.light; ctx.fillRect(Math.round(ex + f * L * 0.6), Math.round(ey + L * 0.55), 1, 1);
    }
  };

  BP.drawBackFin = function (ctx, c, X, Y, col) {
    const sp = c.sp, pts = this.pts, n = sp.segs;
    if (sp.dorsal) {
      const i = Math.max(1, Math.floor(n * 0.4)), p = pts[Math.min(i, pts.length - 1)], r = this.radius(c, i);
      const H = 2 + c.sz * 1.1, f = c.facing;
      ctx.fillStyle = col.dark;
      for (let k = 0; k <= H; k++) line(ctx, X(p.x + f * (H * 0.3 - k * 0.2)), Y(p.y - r + 1), X(p.x - f * (k * 0.6)), Y(p.y - r - H + k), 1);
      ctx.fillStyle = col.mid;
      line(ctx, X(p.x + f * H * 0.2), Y(p.y - r), X(p.x - f * H * 0.4), Y(p.y - r - H + 1), 1);
    }
    if (sp.sail) {
      ctx.fillStyle = col.accent;
      for (let i = 1; i < n; i++) {
        const p = pts[i], r = this.radius(c, i), H = (1.5 + c.sz * 0.9) * Math.sin(Math.PI * i / n);
        line(ctx, X(p.x), Y(p.y - r), X(p.x), Y(p.y - r - H), 2);
      }
      ctx.fillStyle = col.dark;
      for (let i = 1; i < n; i++) { const p = pts[i], r = this.radius(c, i), H = (1.5 + c.sz * 0.9) * Math.sin(Math.PI * i / n); ctx.fillRect(Math.round(X(p.x)), Math.round(Y(p.y - r - H)), 1, 1); }
    }
  };

  BP.drawSpiral = function (ctx, c, X, Y, col) {
    const pts = this.pts, i = Math.min(pts.length - 1, Math.max(1, Math.floor(c.sp.segs * 0.5)));
    const p = pts[i], r = this.radius(c, i), R = r * 1.25 + 1;
    const cx = p.x, cy = p.y - r * 0.9;
    ctx.fillStyle = col.dark; disc(ctx, X(cx), Y(cy), R + 1);
    ctx.fillStyle = col.accent; disc(ctx, X(cx), Y(cy), R);
    ctx.fillStyle = col.dark;
    let px0 = cx, py0 = cy;
    for (let k = 0; k < 22; k++) {
      const a = k * 0.55 * c.facing, rr = R * (k / 22) * 0.95;
      const x1 = cx + Math.cos(a) * rr, y1 = cy + Math.sin(a) * rr;
      line(ctx, X(px0), Y(py0), X(x1), Y(y1), 1); px0 = x1; py0 = y1;
    }
    ctx.fillStyle = col.light; ctx.fillRect(Math.round(X(cx - R * 0.4)), Math.round(Y(cy - R * 0.6)), 1, 1);
  };

  BP.drawTentacles = function (ctx, c, X, Y, col, below) {
    const sp = c.sp, pts = this.pts, h = pts[0], hr = this.radius(c, 0), n = sp.tentacles;
    const L = (below ? 3 + c.sz * 2.2 : 2.5 + c.sz * 1.6), segs = 5, sl = L / segs;
    const move = Math.min(1, Math.hypot(c.vx, c.vy) / 40);
    for (let t = 0; t < n; t++) {
      const u = n > 1 ? t / (n - 1) - 0.5 : 0;
      let x, y, a;
      if (below) { x = h.x + u * hr * 1.6; y = h.y + hr * 0.4; a = Math.PI / 2 + u * 0.5 - c.vx * 0.006; }
      else { x = h.x + c.facing * hr * 0.5; y = h.y + u * hr * 1.2; a = (c.facing > 0 ? 0 : Math.PI) + u * 1.1 + (c.facing > 0 ? 0.35 : -0.35) * (1 - move); }
      ctx.fillStyle = t % 2 ? col.mid : col.accent;
      for (let j = 0; j < segs; j++) {
        a += Math.sin(this.t * 3 + t * 1.3 + j * 0.9) * 0.28 + (below ? 0 : c.facing * 0.12 * (1 - move));
        const nx = x + Math.cos(a) * sl, ny = y + Math.sin(a) * sl;
        line(ctx, X(x), Y(y), X(nx), Y(ny), j < 2 && c.sz > 3 ? 2 : 1);
        x = nx; y = ny;
      }
      if (sp.glow && col.glow && t % 2 === 0) { ctx.fillStyle = col.glow; ctx.fillRect(Math.round(X(x)), Math.round(Y(y)), 1, 1); }
    }
  };

  BP.drawWingFins = function (ctx, c, X, Y, col, far) {
    const pts = this.pts, i = Math.min(1, pts.length - 1), p = pts[i], r = this.radius(c, i);
    const span = 2 + c.sz * 1.8, fl = Math.sin(this.swim * 2.2 + (far ? 0.6 : 0)) * span * 0.45;
    const len = Math.max(2, Math.min(pts.length - 1, 3)) * 2 + r;
    ctx.fillStyle = far ? col.dark : col.mid;
    const ext = far ? -(span * 0.55 + fl) : span * 0.55 - fl; // far wing above the body, near wing below
    for (let k = 0; k <= len; k++) {
      const x = p.x + c.facing * (r * 1.2 - k * 1.1);
      const w = Math.sin(Math.PI * Math.pow(k / len, 0.7));
      line(ctx, X(x), Y(p.y), X(x - c.facing * w * 1.5), Y(p.y + ext * w), 1);
    }
    if (!far) { ctx.fillStyle = col.accent; ctx.fillRect(Math.round(X(p.x - c.facing * len * 0.4)), Math.round(Y(p.y + span * 0.3)), 1, 1); }
  };

  WM.Body = Body;
})(globalThis.WM = globalThis.WM || {});
