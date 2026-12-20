// Scrawl — procedural animation for drawn bodies.
// A design is a tree of drawn parts. Each part is split along its own axis (pivot to the
// farthest drawn pixel): limbs into two bones driven by 2-bone IK (legs plant their feet on
// the terrain with a gait that depends on how many legs there are), tails and tentacles into
// Verlet chains, the rest stays rigid with its own behaviour (heads look, wings flap, eyes
// blink, jaws bite, ornaments wobble). The same rig is used by the player and every enemy.
(function () {
  'use strict';
  const G = window.G;

  G.PART_TYPES = {
    torso: { label: 'Torso', desc: 'The body everything attaches to. Its size sets your health and mass.' },
    head: { label: 'Head', desc: 'Looks where you aim. Heads widen your light in the dark.' },
    arm: { label: 'Arm', limb: true, bend: -1, desc: 'Two-bone arm: casts powers from the hand and holds gear.' },
    leg: { label: 'Leg', limb: true, bend: 1, desc: 'Two-bone leg that plants its foot. More and longer legs run and jump better; 4+ legs cling to walls.' },
    tail: { label: 'Tail', chain: true, desc: 'Swaying chain: steadies you against knockback and whips.' },
    tentacle: { label: 'Tentacle', chain: true, desc: 'Soft chain: swims fast and grips ceilings (2+).' },
    wing: { label: 'Wing', desc: 'Flaps to fly or glide, by wing area against your mass.' },
    eye: { label: 'Eye', desc: 'Tracks your aim and blinks. Every eye widens your light.' },
    jaw: { label: 'Jaw', desc: 'Opens to bite: the strongest melee attack.' },
    ornament: { label: 'Ornament', desc: 'Horns, spines, antennae, crests: they wobble as you move.' },
  };
  G.PART_ORDER = ['torso', 'head', 'arm', 'leg', 'tail', 'tentacle', 'wing', 'eye', 'jaw', 'ornament'];
  G.MAX_PARTS = 16;

  // ---------- geometry ----------
  function splitPart(def) {
    const w = def.w, h = def.h, px = def.px;
    const pvx = def.pivot[0], pvy = def.pivot[1];
    const T = G.PART_TYPES[def.type] || {};
    let tipX = pvx, tipY = pvy, best = -1;
    for (let i = 0; i < w * h; i++) {
      if (!px[i]) continue;
      const x = (i % w) + 0.5, y = Math.floor(i / w) + 0.5;
      const d = (x - pvx) * (x - pvx) + (y - pvy) * (y - pvy);
      if (d > best) { best = d; tipX = x; tipY = y; }
    }
    let ax = tipX - pvx, ay = tipY - pvy;
    let L = Math.hypot(ax, ay);
    if (L < 1) { ax = 0; ay = 1; L = 1; }
    const ux = ax / L, uy = ay / L;
    let n = 1;
    if (T.limb) n = 2;
    else if (T.chain) n = G.clamp(Math.round(L / 6), 4, 8);
    const joint = G.clamp(def.joint || 0.5, 0.2, 0.8);
    const bounds = [];
    for (let k = 0; k <= n; k++) bounds.push(T.limb ? [0, joint * L, L][k] : (k * L) / n);
    const segs = [];
    for (let k = 0; k < n; k++) segs.push({ mask: new Uint8Array(w * h), start: [pvx + ux * bounds[k], pvy + uy * bounds[k]], len: bounds[k + 1] - bounds[k] });
    for (let i = 0; i < w * h; i++) {
      if (!px[i]) continue;
      const x = (i % w) + 0.5 - pvx, y = Math.floor(i / w) + 0.5 - pvy;
      const t = x * ux + y * uy;
      let k = 0;
      while (k < n - 1 && t >= bounds[k + 1]) k++;
      segs[k].mask[i] = 1;
    }
    return { segs, L, ux, uy, restAng: Math.atan2(uy, ux), tip: [tipX, tipY], radius: Math.sqrt(Math.max(best, 1)) };
  }
  G.splitPart = splitPart;

  // Two-bone IK: hip (hx, hy), target (tx, ty). bendSign picks the side the knee goes to.
  function ik2(hx, hy, tx, ty, l1, l2, bendSign) {
    let dx = tx - hx, dy = ty - hy;
    let d = Math.hypot(dx, dy);
    const maxD = l1 + l2 - 1e-6, minD = Math.abs(l1 - l2) + 1e-6;
    if (d < 1e-6) { dx = 0; dy = 1; d = 1e-6; }
    if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
    if (d < minD) { dx *= minD / d; dy *= minD / d; d = minD; }
    const base = Math.atan2(dy, dx);
    const A = Math.acos(G.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const a1 = base - bendSign * A;
    const kx = hx + Math.cos(a1) * l1, ky = hy + Math.sin(a1) * l1;
    const ex = hx + dx, ey = hy + dy;
    return { kx, ky, ex, ey, a1, a2: Math.atan2(ey - ky, ex - kx) };
  }
  G.ik2 = ik2;

  // Sprite coordinates of a segment -> world.
  function segToWorld(seg, f, sx, sy) {
    const vx = (sx - seg.start[0]) * f * seg.scx, vy = (sy - seg.start[1]) * seg.scy;
    const c = Math.cos(seg.rho), s = Math.sin(seg.rho);
    return { x: seg.wx + c * vx - s * vy, y: seg.wy + s * vx + c * vy };
  }
  function worldToSeg(seg, f, wx, wy) {
    const dx = wx - seg.wx, dy = wy - seg.wy;
    const c = Math.cos(seg.rho), s = Math.sin(seg.rho);
    const a = c * dx + s * dy, b = -s * dx + c * dy;
    return { x: seg.start[0] + a / (f * (seg.scx || 1)), y: seg.start[1] + b / (seg.scy || 1) };
  }
  G.segToWorld = segToWorld;
  G.worldToSeg = worldToSeg;

  function boneRho(theta, restAng, f) { return f > 0 ? theta - restAng : theta + restAng - Math.PI; }

  // ---------- the rig ----------
  class Rig {
    constructor(design) {
      this.design = design;
      this.name = design.name;
      this.f = 1;
      this.time = Math.random() * 10;
      this.gait = 0;
      this.bob = 0;
      this.parts = [];
      const byId = {};
      for (const d of design.parts) {
        const sp = splitPart(d);
        const px = Uint32Array.from(d.px);
        let total = 0;
        for (let i = 0; i < px.length; i++) if (px[i]) total++;
        const T = G.PART_TYPES[d.type] || {};
        const p = {
          def: d, id: d.id, type: d.type, w: d.w, h: d.h, px, orig: Uint32Array.from(px), total, alive: total,
          pivot: d.pivot, attach: d.attach || [0, 0], layer: d.layer === 0 ? 0 : 1,
          bend: d.bend ? Math.sign(d.bend) : T.bend || 1,
          children: [], parent: null, pseg: 0, lost: false, split: sp,
          segs: sp.segs.map((s) => ({ start: s.start, len: s.len, mask: s.mask, wx: 0, wy: 0, rho: 0, scx: 1, scy: 1, canvas: null, dark: null, white: null, cx: 0, cy: 0, dirty: true, n: 0 })),
          st: { a: 0, v: 0, blink: 2 + Math.random() * 3, phase: Math.random() * 6 },
        };
        this.parts.push(p);
        byId[d.id] = p;
      }
      this.root = this.parts.find((p) => p.type === 'torso' && !p.def.parent) || this.parts.find((p) => !p.def.parent) || this.parts[0];
      for (const p of this.parts) {
        if (p === this.root) continue;
        let par = byId[p.def.parent] || this.root;
        for (let q = par, guard = 0; q && guard < 40; q = byId[q.def.parent], guard++) if (q === p) { par = this.root; break; }
        p.parent = par;
        par.children.push(p);
        const ps = par.split;
        const t = (p.attach[0] - par.pivot[0]) * ps.ux + (p.attach[1] - par.pivot[1]) * ps.uy;
        let k = 0;
        for (let j = 1; j < par.segs.length; j++) {
          const b = (par.segs[j].start[0] - par.pivot[0]) * ps.ux + (par.segs[j].start[1] - par.pivot[1]) * ps.uy;
          if (t >= b) k = j;
        }
        p.pseg = k;
      }
      this.order = [];
      const q = [this.root];
      while (q.length) { const p = q.shift(); this.order.push(p); for (const c of p.children) q.push(c); }
      for (const p of this.parts) if (!this.order.includes(p)) this.order.push(p);
      this.drawOrder = this.order.filter((p) => p.layer === 0 && p !== this.root).concat(this.order.filter((p) => p.layer !== 0 || p === this.root));
      this.computeRest();
      this.legs = this.order.filter((p) => p.type === 'leg');
      this.arms = this.order.filter((p) => p.type === 'arm');
      const sorted = this.legs.slice().sort((a, b) => a.rest[0] - b.rest[0]);
      sorted.forEach((p, i) => { p.group = sorted.length === 1 ? 0 : (i + Math.floor(i / 2)) % 2; });
      this.castArm = this.arms.find((p) => p.layer === 1) || this.arms[0] || null;
      this.reset();
    }
    computeRest() {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, bot = -1e9;
      for (const p of this.order) {
        p.rest = p === this.root || !p.parent ? [0, 0] : [p.parent.rest[0] + p.attach[0] - p.parent.pivot[0], p.parent.rest[1] + p.attach[1] - p.parent.pivot[1]];
        const rigid = !G.PART_TYPES[p.type].limb && !G.PART_TYPES[p.type].chain && p.type !== 'wing';
        for (let i = 0; i < p.w * p.h; i++) {
          if (!p.px[i]) continue;
          const x = p.rest[0] + (i % p.w) + 0.5 - p.pivot[0], y = p.rest[1] + Math.floor(i / p.w) + 0.5 - p.pivot[1];
          if (rigid) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (p.type !== 'wing' && y > bot) bot = y;
        }
        if (G.PART_TYPES[p.type].limb) {
          p.restDx = G.clamp(p.split.tip[0] - p.pivot[0], -p.split.L * 0.5, p.split.L * 0.5) * 0.45;
        }
      }
      if (x0 > x1) { x0 = -4; x1 = 4; y0 = -4; y1 = 4; }
      let ride = y1;
      const legs = this.order.filter((p) => p.type === 'leg');
      if (legs.length) { ride = -1e9; for (const l of legs) ride = Math.max(ride, l.rest[1] + l.split.L * 0.95); }
      else {
        // no legs: tentacles that hang down carry the body
        for (const t of this.order) if (t.type === 'tentacle' && t.split.uy > 0.5) ride = Math.max(ride, t.rest[1] + t.split.L * t.split.uy * 0.7);
      }
      const cx = (x0 + x1) / 2, hw = G.clamp((x1 - x0) / 2, 4, 22);
      this.box = { cx, hw, y0: Math.min(y0, ride - 6), y1: Math.max(ride, y0 + 6) };
      this.restBounds = { x0, x1, y0, y1, bot };
      this.radius = Math.max(Math.abs(x0), Math.abs(x1), Math.abs(y0), Math.abs(bot), 8) + 8;
    }
    reset() {
      for (const p of this.parts) {
        p.foot = { x: 0, y: 0, init: false, planted: false, stepping: false, t: 0, sx: 0, sy: 0, tx: 0, ty: 0, dur: 0.2 };
        if (G.PART_TYPES[p.type].chain) { p.pts = null; }
      }
      this.lastF = 0;
    }
    canStep(p) {
      for (const q of this.legs) if (q !== p && !q.lost && q.group !== p.group && q.foot.stepping) return false;
      return true;
    }
    // st: { x, y, vx, vy, f, aim, grounded, flying, gliding, swimming, casting, attack, bite, ground(x, y0, y1) }
    update(dt, st) {
      const f = st.f >= 0 ? 1 : -1;
      if (this.lastF && f !== this.lastF) {
        for (const p of this.parts) {
          if (p.foot.init) { p.foot.x = 2 * st.x - p.foot.x; p.foot.tx = 2 * st.x - p.foot.tx; p.foot.sx = 2 * st.x - p.foot.sx; }
          if (p.pts) for (let i = 0; i < p.pts.length; i += 2) { p.pts[i] = 2 * st.x - p.pts[i]; p.prev[i] = 2 * st.x - p.prev[i]; }
        }
      }
      this.lastF = f;
      this.f = f;
      this.time += dt;
      const t = this.time;
      const speed = Math.abs(st.vx);
      this.gait += dt * Math.min(14, 2 + speed * 0.09);
      const aim = st.aim || 0;
      let aimLocal = G.wrapAng(f > 0 ? aim : Math.PI - aim);
      // body bob from the legs that are mid-step
      let lift = 0, nl = 0;
      for (const l of this.legs) if (!l.lost) { nl++; if (l.foot.stepping) lift += Math.sin(Math.PI * Math.min(1, l.foot.t)); }
      const targetBob = nl && st.grounded ? -(lift / nl) * 1.6 : !nl && st.grounded ? Math.sin(this.gait * 2) * 0.8 : 0;
      this.bob = G.lerp(this.bob, targetBob, Math.min(1, dt * 12));
      for (const p of this.order) {
        if (p.lost) continue;
        if (p === this.root) {
          const s = p.segs[0];
          const lean = G.clamp(st.vx / 520, -0.28, 0.28) * (st.grounded ? 0.55 : 1) * (st.flying ? 1.4 : 1);
          s.wx = st.x; s.wy = st.y + this.bob;
          s.rho = lean + f * Math.sin(t * 2.1) * 0.015;
          s.scx = 1; s.scy = 1 + Math.sin(t * 2.1) * 0.012;
          continue;
        }
        const ps = p.parent.segs[p.pseg];
        const A = segToWorld(ps, f, p.attach[0], p.attach[1]);
        const type = p.type;
        if (type === 'leg' || type === 'arm') this.updateLimb(p, A, ps, st, dt, f, aim);
        else if (type === 'tail' || type === 'tentacle') this.updateChain(p, A, ps, st, dt, f);
        else {
          const s = p.segs[0];
          s.wx = A.x; s.wy = A.y; s.scx = 1; s.scy = 1;
          let base = ps.rho, d = 0;
          if (type === 'head') {
            p.st.a = G.lerp(p.st.a, G.clamp(aimLocal, -1.2, 1.2) * 0.42, Math.min(1, dt * 10));
            base = ps.rho * 0.4; d = p.st.a + (st.bite || 0) * -0.15;
          } else if (type === 'eye') {
            p.st.blink -= dt;
            if (p.st.blink < 0) { p.st.blink = 2 + Math.random() * 4; }
            s.scy = p.st.blink < 0.12 ? 0.2 : 1;
            s.wx += Math.cos(aim) * 0.7; s.wy += Math.sin(aim) * 0.7;
          } else if (type === 'jaw') {
            d = (st.bite || 0) * 0.8 + Math.sin(t * 3 + p.st.phase) * 0.03;
          } else if (type === 'wing') {
            const ph = t * 15 + (p.layer ? 0 : 0.6);
            if (st.flying) { d = Math.sin(ph) * 0.75; s.scx = 0.55 + 0.45 * Math.abs(Math.cos(ph)); }
            else if (st.gliding) { d = -0.15 + Math.sin(t * 3) * 0.05; }
            else if (st.swimming) { d = Math.sin(t * 5) * 0.4; }
            else { d = 0.3 + Math.sin(t * 2 + p.st.phase) * 0.05; s.scx = 0.85; }
          } else if (type === 'ornament') {
            const target = G.clamp(-st.vx / 500, -0.3, 0.3) + Math.sin(t * 6 + p.st.phase) * 0.03 + G.clamp(-st.vy / 900, -0.2, 0.2);
            p.st.v += ((target - p.st.a) * 140 - p.st.v * 9) * dt;
            p.st.a += p.st.v * dt;
            d = p.st.a + (p.open || 0) * ((p.def && p.def.openAng) || 0);
          }
          s.rho = base + f * d;
        }
      }
      // bounds for culling and hit tests
      let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
      for (const p of this.parts) {
        if (p.lost) continue;
        const s = p.segs[0], r = p.split.radius + 1;
        if (s.wx - r < bx0) bx0 = s.wx - r;
        if (s.wx + r > bx1) bx1 = s.wx + r;
        if (s.wy - r < by0) by0 = s.wy - r;
        if (s.wy + r > by1) by1 = s.wy + r;
      }
      this.bounds = { x0: bx0, x1: bx1, y0: by0, y1: by1 };
    }
    updateLimb(p, A, ps, st, dt, f, aim) {
      const s0 = p.segs[0], s1 = p.segs[1];
      const l1 = Math.max(1, s0.len), l2 = Math.max(1, s1.len), L = l1 + l2;
      const ft = p.foot;
      let tx, ty;
      if (p.type === 'leg') {
        if (st.grounded && !st.flying && !st.swimming && st.ground) {
          const desX = A.x + f * p.restDx + st.vx * 0.12;
          const gy = st.ground(Math.round(desX), Math.floor(A.y - 3), Math.ceil(A.y + L * 1.3));
          const desY = gy !== null ? gy : A.y + L * 0.95;
          if (!ft.init) { ft.x = desX; ft.y = desY; ft.init = true; ft.planted = gy !== null; }
          if (ft.stepping) {
            ft.t += dt / ft.dur;
            const e = Math.min(1, ft.t), ee = G.smooth(e);
            ft.x = G.lerp(ft.sx, ft.tx, ee);
            ft.y = G.lerp(ft.sy, ft.ty, ee) - Math.sin(Math.PI * e) * L * 0.22;
            if (e >= 1) { ft.stepping = false; ft.planted = true; ft.x = ft.tx; ft.y = ft.ty; }
          } else {
            const dist = Math.hypot(desX - ft.x, desY - ft.y);
            const tooFar = Math.hypot(ft.x - A.x, ft.y - A.y) > L * 1.02;
            if ((dist > L * 0.42 + Math.abs(st.vx) * 0.04 || tooFar || !ft.planted) && this.canStep(p)) {
              ft.stepping = true; ft.planted = false; ft.t = 0;
              ft.sx = ft.x; ft.sy = ft.y;
              ft.tx = desX + st.vx * 0.05; ft.ty = desY;
              if (gy !== null) { const gy2 = st.ground(Math.round(ft.tx), Math.floor(A.y - 3), Math.ceil(A.y + L * 1.3)); if (gy2 !== null) ft.ty = gy2; }
              ft.dur = G.clamp(0.3 - Math.abs(st.vx) * 0.0011, 0.09, 0.3) * Math.pow(L / 18, 0.3);
            }
          }
        } else {
          ft.stepping = false; ft.planted = false;
          const dx = f * p.restDx * 0.6 - G.clamp(st.vx * 0.03, -L * 0.4, L * 0.4);
          const dy = L * (st.flying ? 0.62 : st.swimming ? 0.7 + Math.sin(this.time * 6 + p.group * 3) * 0.2 : 0.86);
          if (!ft.init) { ft.x = A.x + dx; ft.y = A.y + dy; ft.init = true; }
          const k = Math.min(1, dt * 12);
          ft.x = G.lerp(ft.x, A.x + dx, k); ft.y = G.lerp(ft.y, A.y + dy, k);
        }
        tx = ft.x; ty = ft.y;
      } else {
        const castArm = p === this.castArm;
        let ang;
        if (castArm && st.attack > 0) ang = aim - 1.3 * f * (1 - st.attack) + 0.5 * f * st.attack;
        else if (castArm && st.casting > 0) ang = aim;
        else if (st.flying) ang = Math.PI / 2 + f * 0.9 + Math.sin(this.time * 15) * 0.2;
        else {
          const sw = Math.sin(this.gait + (p.layer ? 0 : Math.PI)) * Math.min(1, Math.abs(st.vx) / 90) * 0.55;
          ang = Math.PI / 2 - f * (sw + 0.1);
        }
        const reach = castArm && (st.casting > 0 || st.attack > 0) ? 0.94 : 0.82;
        tx = A.x + Math.cos(ang) * L * reach;
        ty = A.y + Math.sin(ang) * L * reach;
      }
      const r = ik2(A.x, A.y, tx, ty, l1, l2, p.bend * f);
      const ra = p.split.restAng;
      s0.wx = A.x; s0.wy = A.y; s0.rho = boneRho(r.a1, ra, f); s0.scx = 1; s0.scy = 1;
      s1.wx = r.kx; s1.wy = r.ky; s1.rho = boneRho(r.a2, ra, f); s1.scx = 1; s1.scy = 1;
      p.hand = { x: r.ex, y: r.ey, ang: r.a2 };
    }
    updateChain(p, A, ps, st, dt, f) {
      const n = p.segs.length;
      const ra = p.split.restAng;
      const theta0 = ps.rho + (f > 0 ? ra : Math.PI - ra);
      if (!p.pts) {
        p.pts = new Float32Array((n + 1) * 2); p.prev = new Float32Array((n + 1) * 2);
        let x = A.x, y = A.y;
        for (let i = 0; i <= n; i++) {
          if (i > 0) { x += Math.cos(theta0) * p.segs[i - 1].len; y += Math.sin(theta0) * p.segs[i - 1].len; }
          p.pts[i * 2] = p.prev[i * 2] = x; p.pts[i * 2 + 1] = p.prev[i * 2 + 1] = y;
        }
      }
      const pts = p.pts, prev = p.prev;
      pts[0] = A.x; pts[1] = A.y;
      const tent = p.type === 'tentacle';
      const t = this.time;
      const amp = tent ? 0.5 : 0.18 + Math.min(0.25, Math.abs(st.vx) / 400);
      const freq = tent ? 2.2 : 3 + Math.abs(st.vx) / 60;
      const stiff = tent ? 0.2 : 0.38;
      const droop = st.swimming ? 0.05 : tent ? 0.35 : 0.12;
      let ang = theta0;
      for (let i = 1; i <= n; i++) {
        const k = i * 2;
        let x = pts[k], y = pts[k + 1];
        const vx = (x - prev[k]) * 0.82, vy = (y - prev[k + 1]) * 0.82;
        prev[k] = x; prev[k + 1] = y;
        x += vx; y += vy + (st.swimming ? 0 : 30) * dt * dt * 60;
        const wave = Math.sin(t * freq - i * 0.9 + p.st.phase) * amp * (i / n) + (tent ? Math.sin(t * 1.3 + i + p.st.phase * 3) * 0.25 : 0);
        const down = Math.PI / 2;
        const target = ang + wave * 0.6 + G.angDiff(ang, down) * droop * (i / n);
        ang = target;
        const len = p.segs[i - 1].len;
        const dx = pts[k - 2] + Math.cos(target) * len, dy = pts[k - 1] + Math.sin(target) * len;
        x = G.lerp(x, dx, stiff); y = G.lerp(y, dy, stiff);
        const ex = x - pts[k - 2], ey = y - pts[k - 1], el = Math.hypot(ex, ey) || 1;
        pts[k] = pts[k - 2] + (ex / el) * len; pts[k + 1] = pts[k - 1] + (ey / el) * len;
        // chains rest on the terrain instead of sinking into it
        if (st.solid) for (let g = 0; g < 6 && st.solid(Math.round(pts[k]), Math.round(pts[k + 1])); g++) { pts[k + 1] -= 1; prev[k + 1] = pts[k + 1]; }
        ang = Math.atan2(pts[k + 1] - pts[k - 1], pts[k] - pts[k - 2]);
      }
      for (let i = 0; i < n; i++) {
        const s = p.segs[i];
        s.wx = pts[i * 2]; s.wy = pts[i * 2 + 1];
        s.rho = boneRho(Math.atan2(pts[i * 2 + 3] - pts[i * 2 + 1], pts[i * 2 + 2] - pts[i * 2]), ra, f);
        s.scx = 1; s.scy = 1;
      }
    }
    // ---------- drawing ----------
    rebuild(p, s) {
      s.dirty = false;
      let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
      for (let i = 0; i < s.mask.length; i++) {
        if (!s.mask[i] || !p.px[i]) continue;
        const x = i % p.w, y = (i / p.w) | 0;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        n++;
      }
      s.n = n;
      s.white = null;
      if (!n) { s.canvas = s.dark = s.crop = null; return; }
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      const crop = new Uint32Array(w * h);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * p.w + x;
        if (s.mask[i] && p.px[i]) crop[(y - y0) * w + (x - x0)] = p.px[i];
      }
      s.crop = crop; s.cw = w; s.ch = h;
      s.cx = x0; s.cy = y0;
      if (!G.hasDOM) { s.canvas = s.dark = null; return; }
      s.canvas = G.pxCanvas(crop, w, h);
      s.dark = p.layer === 0 ? G.pxCanvas(crop, w, h, 0.68) : s.canvas;
    }
    whiteOf(s) {
      if (!s.white && s.crop) {
        const wpx = new Uint32Array(s.crop.length);
        for (let i = 0; i < wpx.length; i++) if (s.crop[i]) wpx[i] = 0xffffffff;
        s.white = G.pxCanvas(wpx, s.cw, s.ch);
      }
      return s.white;
    }
    draw(ctx, camX, camY, flash) {
      const f = this.f;
      for (const p of this.drawOrder) {
        if (p.lost) continue;
        for (const s of p.segs) {
          if (s.dirty) this.rebuild(p, s);
          if (!s.n) continue;
          const c = Math.cos(s.rho), sn = Math.sin(s.rho);
          ctx.setTransform(c * f * s.scx, sn * f * s.scx, -sn * s.scy, c * s.scy, Math.round(s.wx - camX), Math.round(s.wy - camY));
          const ox = s.cx - s.start[0], oy = s.cy - s.start[1];
          ctx.drawImage(p.layer === 0 ? s.dark : s.canvas, ox, oy);
          if (flash > 0.02) {
            ctx.globalAlpha = Math.min(1, flash);
            ctx.drawImage(this.whiteOf(s), ox, oy);
            ctx.globalAlpha = 1;
          }
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    // ---------- damage ----------
    hit(wx, wy, r) {
      const f = this.f;
      for (let k = this.drawOrder.length - 1; k >= 0; k--) {
        const p = this.drawOrder[k];
        if (p.lost) continue;
        const s0 = p.segs[0];
        if (Math.hypot(wx - s0.wx, wy - s0.wy) > p.split.radius + r + 2) continue;
        for (const s of p.segs) {
          const l = worldToSeg(s, f, wx, wy);
          const ri = Math.ceil(r);
          const lx = Math.floor(l.x), ly = Math.floor(l.y);
          for (let dy = -ri; dy <= ri; dy++) for (let dx = -ri; dx <= ri; dx++) {
            const x = lx + dx, y = ly + dy;
            if (x < 0 || y < 0 || x >= p.w || y >= p.h) continue;
            const i = y * p.w + x;
            if (s.mask[i] && p.px[i] && dx * dx + dy * dy <= r * r + 1) return { part: p, seg: s, lx: l.x, ly: l.y };
          }
        }
      }
      return null;
    }
    // Removes up to maxN pixels of the hit part around the hit point; returns them in world space.
    damage(hit, radius, maxN) {
      const p = hit.part, f = this.f, out = [];
      const cand = [];
      const ri = Math.ceil(radius);
      for (let dy = -ri; dy <= ri; dy++) for (let dx = -ri; dx <= ri; dx++) {
        const x = Math.floor(hit.lx) + dx, y = Math.floor(hit.ly) + dy;
        if (x < 0 || y < 0 || x >= p.w || y >= p.h) continue;
        const i = y * p.w + x;
        const d = dx * dx + dy * dy + Math.random() * 2;
        if (p.px[i] && d <= radius * radius + 1) cand.push([d, i, x, y]);
      }
      cand.sort((a, b) => a[0] - b[0]);
      for (let k = 0; k < cand.length && out.length < maxN; k++) {
        const [, i, x, y] = cand[k];
        let seg = p.segs[0];
        for (const s of p.segs) if (s.mask[i]) { seg = s; break; }
        const w = segToWorld(seg, f, x + 0.5, y + 0.5);
        out.push({ x: w.x, y: w.y, col: p.px[i] });
        p.px[i] = 0;
        seg.dirty = true;
      }
      p.alive -= out.length;
      return out;
    }
    // A limb that lost most of its pixels falls off with everything attached to it.
    checkSever(p, force) {
      if (p === this.root || p.lost) return null;
      if (!force && p.alive >= p.total * 0.4) return null;
      const pieces = [];
      const stack = [p];
      while (stack.length) {
        const q = stack.pop();
        if (q.lost) continue;
        q.lost = true;
        for (const s of q.segs) {
          if (s.dirty) this.rebuild(q, s);
          if (s.n) pieces.push({ canvas: q.layer === 0 ? s.dark : s.canvas, ox: s.cx - s.start[0], oy: s.cy - s.start[1], wx: s.wx, wy: s.wy, rho: s.rho, f: this.f, n: s.n, crop: s.crop, cw: s.cw, ch: s.ch });
        }
        for (const c of q.children) stack.push(c);
      }
      if (this.castArm && this.castArm.lost) this.castArm = this.arms.find((a) => !a.lost) || null;
      return pieces;
    }
    restore() {
      for (const p of this.parts) {
        p.px.set(p.orig);
        p.alive = p.total;
        p.lost = false;
        for (const s of p.segs) s.dirty = true;
      }
      this.castArm = this.arms.find((p) => p.layer === 1) || this.arms[0] || null;
      this.reset();
    }
    // World position a power is cast from: the casting hand, else the head, else the torso.
    castPoint() {
      if (this.castArm && !this.castArm.lost && this.castArm.hand) return this.castArm.hand;
      const head = this.order.find((p) => p.type === 'head' && !p.lost);
      const s = (head || this.root).segs[0];
      return { x: s.wx, y: s.wy, ang: 0 };
    }
    partOf(type) { return this.order.find((p) => p.type === type && !p.lost) || null; }
  }
  G.Rig = Rig;

  // ---------- what the body can do ----------
  G.bodyStats = function (rig) {
    const s = { pixels: 0, legs: 0, legLen: 0, arms: 0, wings: 0, wingArea: 0, tails: 0, tailLen: 0, tentacles: 0, heads: 0, eyes: 0, jaws: 0, jawSize: 0, ornaments: 0 };
    for (const p of rig.parts) {
      if (p.lost) continue;
      s.pixels += p.alive;
      switch (p.type) {
        case 'leg': s.legs++; s.legLen += p.split.L; break;
        case 'arm': s.arms++; break;
        case 'wing': s.wings++; s.wingArea += p.alive; break;
        case 'tail': s.tails++; s.tailLen += p.split.L; break;
        case 'tentacle': s.tentacles++; break;
        case 'head': s.heads++; break;
        case 'eye': s.eyes++; break;
        case 'jaw': s.jaws++; s.jawSize += p.alive; break;
        case 'ornament': s.ornaments++; break;
      }
    }
    const avgLeg = s.legs ? s.legLen / s.legs : 0;
    const mass = Math.max(0.3, s.pixels / 220);
    s.mass = mass;
    s.maxHp = Math.round(40 + s.pixels * 0.11);
    let speed = s.legs ? 55 + 10 * Math.min(s.legs, 6) + avgLeg * 1.6 : s.tentacles ? 38 + 6 * Math.min(s.tentacles, 6) : 30;
    s.speed = Math.round(G.clamp(speed / Math.pow(mass, 0.25), 25, 190));
    let jump = s.legs ? 150 + avgLeg * 5 : s.tentacles ? 125 + 10 * Math.min(s.tentacles, 6) : 95;
    s.jump = Math.round(G.clamp(jump / Math.pow(mass, 0.2), 80, 320));
    const ratio = (s.wingArea * (s.wings >= 2 ? 1 : 0.6)) / Math.max(1, s.pixels);
    s.flight = s.wings && ratio > 0.2 ? 'fly' : s.wings && ratio > 0.08 ? 'glide' : 'none';
    s.cling = s.legs >= 4 || s.tentacles >= 2;
    s.swim = 1 + s.tentacles * 0.35 + (s.tails ? 0.15 : 0);
    s.light = 46 + s.eyes * 10 + s.heads * 8;
    s.melee = s.jaws ? 'bite' : s.tails ? 'whip' : s.arms ? 'claw' : 'ram';
    s.meleeDmg = Math.round(s.jaws ? 10 + s.jawSize * 0.05 : s.tails ? 7 + s.tailLen * 0.12 : s.arms ? 6 + s.arms * 1.5 : 5 + mass * 2);
    s.castFrom = s.arms ? 'hand' : s.heads ? 'head' : 'body';
    s.manaMult = s.arms ? 1 : 1.25;
    s.knockResist = Math.min(0.6, s.tails * 0.2 + mass * 0.05);
    s.stamina = Math.round(60 + s.wingArea * 0.08);
    return s;
  };

  // ---------- design helpers and export codes ----------
  G.Design = {
    clone(d) {
      return { name: d.name, parts: d.parts.map((p) => Object.assign({}, p, { px: Array.from(p.px), pivot: p.pivot.slice(), attach: (p.attach || [0, 0]).slice() })) };
    },
    encode(d) {
      const pal = [], idx = new Map();
      const parts = d.parts.map((p) => {
        const b = new Uint8Array(p.w * p.h);
        for (let i = 0; i < b.length; i++) {
          const c = p.px[i];
          if (!c) continue;
          let k = idx.get(c);
          if (k === undefined) { k = pal.length; if (k >= 254) k = 253; else { pal.push(c); idx.set(c, k); } }
          b[i] = k + 1;
        }
        return { i: p.id, t: p.type, w: p.w, h: p.h, p: p.pivot, r: p.parent || null, a: p.attach || [0, 0], l: p.layer === 0 ? 0 : 1, j: p.joint || 0.5, b: p.bend || 0, d: G.rleEncode(b) };
      });
      const json = JSON.stringify({ v: 1, n: d.name || 'Creature', c: pal.map((c) => (c & 0xffffff).toString(36)), q: parts });
      const utf = unescape(encodeURIComponent(json));
      const bytes = new Uint8Array(utf.length);
      for (let i = 0; i < utf.length; i++) bytes[i] = utf.charCodeAt(i);
      return 'SCRAWL1:' + G.b64enc(bytes);
    },
    decode(code) {
      const s = String(code).trim().replace(/^SCRAWL1:/, '');
      const bytes = G.b64dec(s);
      let utf = '';
      for (let i = 0; i < bytes.length; i++) utf += String.fromCharCode(bytes[i]);
      const o = JSON.parse(decodeURIComponent(escape(utf)));
      const pal = o.c.map((c) => (0xff000000 | parseInt(c, 36)) >>> 0);
      return {
        name: o.n,
        parts: o.q.map((p) => {
          const b = G.rleDecode(p.d, p.w * p.h);
          const px = new Array(p.w * p.h);
          for (let i = 0; i < px.length; i++) px[i] = b[i] ? pal[b[i] - 1] : 0;
          return { id: p.i, type: p.t, w: p.w, h: p.h, px, pivot: p.p, parent: p.r, attach: p.a, layer: p.l, joint: p.j, bend: p.b || undefined };
        }),
      };
    },
    valid(d) {
      if (!d || !Array.isArray(d.parts) || !d.parts.length) return false;
      if (!d.parts.some((p) => p.type === 'torso')) return false;
      return d.parts.every((p) => G.PART_TYPES[p.type] && p.w > 0 && p.h > 0 && p.px.length === p.w * p.h);
    },
  };
})();
