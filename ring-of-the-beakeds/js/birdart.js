// birdart.js — flat geometric vector art for every creature (birds, hybrids, people), drawn from a
// phenotype and a pose (see pose.js). Solid fills, no outlines. Draws in world units on a 2D context.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { TAU, clamp, Rng } = RB.core;
  const INK = '#23314a', BONE = '#f4ead2', WHITE = '#ffffff';

  // (in the outline pass, see olCtx, a round shape is filled a little bigger: cheaper than a line round it)
  function ell(ctx, x, y, rx, ry, rot) {
    const g = ctx.olPass ? ctx.olGrow() : 0;
    if (g < 0) return;
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.01, rx) + g, Math.max(0.01, ry) + g, rot || 0, 0, TAU);
    if (g) ctx.olFill(); else ctx.fill();
  }
  function circ(ctx, x, y, r) {
    const g = ctx.olPass ? ctx.olGrow() : 0;
    if (g < 0) return;
    ctx.beginPath(); ctx.arc(x, y, Math.max(0.01, r) + g, 0, TAU);
    if (g) ctx.olFill(); else ctx.fill();
  }
  function tri(ctx, x0, y0, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.fill(); }
  function seg(ctx, x0, y0, x1, y1, w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }

  // One-colour palette, for silhouettes and hit flashes.
  const silCache = {};
  function silPalette(P, col) {
    let s = silCache[col];
    if (!s) { s = silCache[col] = new Proxy({}, { get: () => col }); }
    return s;
  }
  // A silhouette is one colour all over. The palette covers the creature's own colours, but some parts
  // have fixed ones (the white of an eye and its pupil, a peacock's eyespots, talons, spurs, teeth, a
  // hat), so a silhouette is drawn through this stand-in for the context: every fill and stroke set on
  // it is the silhouette's colour. One per context and colour, its methods bound once.
  const silCtxs = new WeakMap();
  function silCtx(ctx, col) {
    let byCol = silCtxs.get(ctx);
    if (!byCol) silCtxs.set(ctx, (byCol = new Map()));
    let p = byCol.get(col);
    if (!p) {
      const fns = new Map();
      p = new Proxy(ctx, {
        get: (t, k) => { const v = t[k]; if (typeof v !== 'function') return v; let b = fns.get(k); if (!b) fns.set(k, (b = v.bind(t))); return b; },
        set: (t, k, v) => { t[k] = k === 'fillStyle' || k === 'strokeStyle' ? col : v; return true; },
      });
      byCol.set(col, p);
    }
    return p;
  }

  function patternData(P) {
    if (P._pat) return P._pat;
    const rng = new Rng(RB.genome.hash(P.g));
    const dots = [], blobs = [];
    for (let i = 0; i < 16; i++) { const a = rng.range(0, TAU), r = Math.sqrt(rng.next()) * 0.92; dots.push([Math.cos(a) * r, Math.sin(a) * r, rng.range(0.7, 1.3)]); }
    for (let i = 0; i < 3; i++) blobs.push([rng.range(-0.7, 0.7), rng.range(-0.5, 0.6), rng.range(0.28, 0.5), rng.range(0, 3)]);
    return (P._pat = { dots, blobs });
  }

  // line: with the Outline setting, how thick (in the canvas's own pixels) a line to draw round the
  // near wing, just outside it, so it stands out from the body it lies on
  function drawWing(ctx, P, pose, c, far, mx, my, ang, line) {
    if (P.WL < 2.5) return;
    const f = pose.f, ry = P.TD / 2, w = Math.max(0, pose.wing + (far ? -0.14 : 0));
    const spread = clamp(w, 0, 1);
    const L = P.WL * (far ? 0.94 : 1) * (1 + 0.25 * spread), wd = clamp(P.TD * 0.34, P.WL * 0.13, P.WL * 0.5) * (1 + 0.2 * spread), pt = P.wingPoint;
    ctx.save();
    ctx.translate(mx, my); ctx.rotate(ang); if (f < 0) ctx.scale(1, -1);
    ctx.translate(P.TL * 0.2, -ry * 0.3); ctx.rotate(Math.PI - 0.22 + w);
    // wing frame: +x along the wing, +y is the leading (upper) edge
    ctx.fillStyle = P.sw.bare ? c.skinDark : far ? c.wingDark : c.wing;
    const edge = () => { // round the wing from the root's lower corner, out to the tip and back to the root
      ctx.moveTo(-0.06 * L, wd * 0.25);
      ctx.quadraticCurveTo(0.35 * L, wd * 1.2, L, 0);
      ctx.quadraticCurveTo(0.45 * L * (1 - 0.3 * pt), -wd * (1.7 - 0.9 * pt), -0.06 * L, -wd * 0.6);
    };
    ctx.beginPath(); edge(); ctx.closePath(); ctx.fill();
    if (line > 0) {
      // the wing's own ground is clipped away, so the line lies only on what the wing covers (and on the
      // creature's outline where the wing reaches past the body); the root, where the wing grows from
      // the body, gets no line
      const m = ctx.getTransform(), sc = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1, R = L + wd * 2;
      ctx.save();
      ctx.beginPath(); ctx.rect(-R, -R, 2 * R + L, 2 * R); edge(); ctx.closePath(); ctx.clip('evenodd');
      ctx.beginPath(); edge();
      ctx.strokeStyle = OL_COL; ctx.lineWidth = 2 * line / sc; ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
      ctx.stroke(); ctx.restore();
    }
    if (P.look && P.look.scales && !P.sw.bare && !ctx.olPass) { // the coverts as scales, each feather edged in black
      ctx.save(); ctx.beginPath(); edge(); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = c.scale; ctx.lineWidth = wd * 0.08; ctx.lineCap = 'butt';
      const st = wd * 0.4;
      let row = 0;
      for (let y = -wd * 1.2; y < wd * 0.7; y += st * 0.7, row++) {
        for (let x = (row % 2) * st * 0.5; x < 0.62 * L; x += st) { ctx.beginPath(); ctx.arc(x, y, st * 0.5, -1.1, 1.1); ctx.stroke(); }
      }
      ctx.restore();
    }
    if (!P.sw.bare && !ctx.olPass) { // (inside the wing)
      ctx.fillStyle = c.wingTip;
      ctx.beginPath();
      ctx.moveTo(0.36 * L, -wd * 0.3);
      ctx.quadraticCurveTo(0.7 * L, wd * 0.12, L, 0);
      ctx.quadraticCurveTo(0.6 * L, -wd * (1.05 - 0.5 * pt), 0.36 * L, -wd * 0.3);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawTail(ctx, P, pose, c, bodyCol) {
    if (!(pose.tx === pose.tx) || P.tailL < 1) return;
    const dir = Math.atan2(pose.ty - pose.hy, pose.tx - pose.hx);
    const dx = Math.cos(dir), dy = Math.sin(dir);
    let ox = pose.hx - dx * P.TD * 0.12, oy = pose.hy - dy * P.TD * 0.12, len0 = P.tailL;
    if (P.sw.tailBone) {
      const px = -dy * P.TD * 0.22, py = dx * P.TD * 0.22;
      ctx.fillStyle = bodyCol;
      tri(ctx, ox + px, oy + py, ox - px, oy - py, ox + dx * P.tailL, oy + dy * P.tailL);
      ox += dx * P.tailL * 0.6; oy += dy * P.tailL * 0.6; len0 = P.tailL * 0.42;
    }
    if (P.sw.bare) return;
    const fan = pose.fan || 0; // a fan display (specials.js): the train raised and spread wide
    const n = Math.max(2, 3 + Math.round(P.tailFan * 6) + Math.round(fan * 6)), spread = (0.2 + P.tailFan * 1.3) * (1 + 1.4 * fan);
    const wF = clamp(len0 * 0.13, 1.2 * P.S, P.TD * 0.3) * (1 + 0.6 * P.tailFan);
    const eyes = P.tailFan > 0.8 && P.sheen > 0.6 && len0 > 20 * P.S;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1) - 0.5, a = dir + u * spread;
      const len = len0 * (1 - 0.3 * Math.abs(u) * 2 * (1 - P.tailFan));
      ctx.fillStyle = i % 2 ? c.tailDark : c.tail;
      ell(ctx, ox + Math.cos(a) * len / 2, oy + Math.sin(a) * len / 2, len / 2, wF, a);
      if (eyes && !ctx.olPass) {
        const ex = ox + Math.cos(a) * len * 0.86, ey = oy + Math.sin(a) * len * 0.86;
        ctx.fillStyle = c.accent; circ(ctx, ex, ey, wF * 0.95);
        ctx.fillStyle = INK; circ(ctx, ex, ey, wF * 0.45);
      }
    }
  }

  function drawLeg(ctx, P, leg, c, f, far, cl, bodyCol, feet) {
    const l1 = P.LL * (1 - P.shin), l2 = P.LL * P.shin;
    const k = RB.pose.knee(leg.ax, leg.ay, leg.fx, leg.fy, l1, l2, P.sw.knee ? -f : f);
    if (cl) {
      const col = far ? cl.pantsDark : cl.pants;
      seg(ctx, leg.ax, leg.ay, k.x, k.y, P.LT * 1.7, col);
      seg(ctx, k.x, k.y, leg.fx, leg.fy - P.LT * 0.5, P.LT * 1.45, col);
      if (feet && FOOTWEAR[feet]) { // the shoe takes the place of the person's own (trousers tucked in)
        drawShin(ctx, feet, leg.fx, leg.fy - P.LT * 0.5, k.x, k.y, P.LT * 1.1, far);
        ctx.save(); ctx.translate(leg.fx, leg.fy); if (f < 0) ctx.scale(-1, 1); drawFeetAcc(ctx, feet, P.FL * 0.95, P.LT * 1.1, far); ctx.restore();
        return;
      }
      ctx.fillStyle = far ? '#2c2422' : '#3a2e2a';
      ell(ctx, leg.fx + f * P.FL * 0.3, leg.fy - P.LT * 0.5, P.FL * 0.62, P.LT * 0.85, 0);
      return;
    }
    const legCol = P.sw.bare ? (far ? c.skinDark : c.skin) : far ? c.legDark : c.leg, shoe = feet && FOOTWEAR[feet];
    seg(ctx, k.x, k.y, leg.fx, leg.fy, P.LT, legCol);
    if (P.sw.bare) seg(ctx, leg.ax, leg.ay, k.x, k.y, P.LT * 1.5, legCol);
    else {
      // feathered thigh ("drumstick")
      const ta = Math.atan2(k.y - leg.ay, k.x - leg.ax);
      ctx.fillStyle = far ? c.bodyDark : bodyCol;
      ell(ctx, leg.ax + (k.x - leg.ax) * 0.52, leg.ay + (k.y - leg.ay) * 0.52, l1 * 0.6, clamp(P.TD * 0.2, P.LT * 1.2, P.TD * 0.32), ta);
    }
    // spur (inside a boot or a sock it stays hidden)
    if (P.spur > 0.25 && !(shoe && shoe.up >= 0.3)) {
      const qx = leg.fx + (k.x - leg.fx) * 0.3, qy = leg.fy + (k.y - leg.fy) * 0.3, sl = P.LT * (1.3 + 2.8 * P.spur);
      ctx.fillStyle = BONE;
      tri(ctx, qx, qy - P.LT * 0.5, qx, qy + P.LT * 0.5, qx - f * sl * 0.88, qy - sl * 0.48);
    }
    if (shoe) drawShin(ctx, feet, leg.fx, leg.fy, k.x, k.y, P.LT, far); // wrapped round the shin
    // foot
    const lift = leg.lift || 0;
    ctx.save();
    ctx.translate(leg.fx, leg.fy); ctx.rotate(f > 0 ? lift * 0.9 : Math.PI - lift * 0.9); if (f < 0) ctx.scale(1, -1);
    const FL = P.FL, LT = P.LT;
    if (shoe) { // the shoe is the foot now: no toes, no talons (feathered feet tuck into it)
      ctx.restore();
      if (P.sw.fluff) { ctx.fillStyle = far ? c.bodyDark : bodyCol; ell(ctx, leg.fx, leg.fy - P.LT * 1.6 - (shoe.up ? P.LL * P.shin * shoe.up : 0), P.FL * 0.4, P.LT * 1.5, 0); }
      ctx.save(); ctx.translate(leg.fx, leg.fy); ctx.rotate(f > 0 ? lift * 0.9 : Math.PI - lift * 0.9); if (f < 0) ctx.scale(1, -1);
      drawFeetAcc(ctx, feet, FL, LT, far);
      ctx.restore();
      return;
    }
    ctx.fillStyle = legCol;
    if (P.web > 0.5) tri(ctx, -FL * 0.1, -LT * 1.0, FL * 1.0, LT * 0.25, -FL * 0.1, LT * 0.5);
    else { tri(ctx, -FL * 0.12, -LT * 0.6, FL, LT * 0.12, -FL * 0.12, LT * 0.5); }
    tri(ctx, 0, -LT * 0.4, -FL * 0.38, LT * 0.3, 0, LT * 0.48);
    if (P.talon > 0.45) {
      ctx.fillStyle = INK;
      tri(ctx, FL * 0.82, -LT * 0.3, FL * (1.05 + 0.4 * P.talon), LT * 0.4, FL * 0.78, LT * 0.42);
      tri(ctx, -FL * 0.3, -LT * 0.1, -FL * (0.42 + 0.25 * P.talon), LT * 0.42, -FL * 0.22, LT * 0.4);
    }
    ctx.restore();
    if (P.sw.fluff) { ctx.fillStyle = far ? c.bodyDark : bodyCol; ell(ctx, leg.fx, leg.fy - P.LT * 0.9, P.FL * 0.55, P.LT * 1.7, 0); }
  }

  function drawArm(ctx, P, a, c, f, far, cl) {
    const l = P.armL / 2, e = RB.pose.knee(a.sx, a.sy, a.x, a.y, l, l, f);
    const skin = far ? c.skinDark : c.skin;
    const upper = cl ? (far ? cl.shirtDark : cl.shirt) : P.sw.bare ? skin : far ? c.wingDark : c.wing;
    const w = P.LT * (P.person ? 1.25 : 1.1);
    seg(ctx, a.sx, a.sy, e.x, e.y, w * 1.15, upper);
    seg(ctx, e.x, e.y, a.x, a.y, w, P.sw.bare ? skin : upper);
    ctx.fillStyle = P.sw.bare ? skin : c.leg; circ(ctx, a.x, a.y, w * 0.8);
    if (P.talon > 0.5) { ctx.fillStyle = INK; tri(ctx, a.x, a.y - w * 0.5, a.x + f * w * 1.9, a.y + w * 0.3, a.x, a.y + w * 0.6); }
  }

  // A falconer's hood over a bird's head (the head frame: R the head's radius, +x the beak): a leather
  // dome over the eyes, the beak left free, a plume on top, braces at the back.
  function drawFalconHood(ctx, R, leather, plume) {
    ctx.fillStyle = leather;
    ctx.beginPath(); ctx.moveTo(-R * 1.02, R * 0.55); ctx.quadraticCurveTo(-R * 1.25, -R * 1.25, -R * 0.1, -R * 1.22);
    ctx.quadraticCurveTo(R * 0.85, -R * 1.15, R * 0.98, -R * 0.28); ctx.lineTo(R * 0.52, -R * 0.12); ctx.quadraticCurveTo(R * 0.5, R * 0.3, R * 0.42, R * 0.6);
    ctx.quadraticCurveTo(-R * 0.3, R * 0.95, -R * 1.02, R * 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ell(ctx, -R * 0.35, -R * 0.25, R * 0.42, R * 0.6, -0.3); // the side panel
    ctx.fillStyle = '#d9a21b'; ell(ctx, R * 0.55, -R * 0.2, R * 0.12, R * 0.12, 0); // a brass boss over the eye
    seg(ctx, -R * 0.1, -R * 1.2, -R * 0.15, -R * 1.55, R * 0.1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = plume; ell(ctx, -R * 0.28, -R * 1.72, R * 0.12, R * 0.26, -0.5); ell(ctx, -R * 0.06, -R * 1.75, R * 0.1, R * 0.24, 0.3);
    seg(ctx, -R * 0.98, R * 0.1, -R * 1.25, R * 0.55, R * 0.08, leather); seg(ctx, -R * 0.9, R * 0.3, -R * 1.1, R * 0.8, R * 0.08, leather); // the braces
  }
  function drawHat(ctx, hat, R) {
    if (hat === 'tophat') {
      ctx.fillStyle = INK; ctx.fillRect(-R * 1.15, -R * 0.98, R * 2.3, R * 0.24); ctx.fillRect(-R * 0.72, -R * 2.25, R * 1.44, R * 1.35);
      ctx.fillStyle = '#e76f51'; ctx.fillRect(-R * 0.72, -R * 1.22, R * 1.44, R * 0.24);
    } else if (hat === 'cowboy') {
      ctx.fillStyle = '#9a5a3c'; ell(ctx, 0, -R * 0.82, R * 1.6, R * 0.26, 0);
      ctx.beginPath(); ctx.moveTo(-R * 0.75, -R * 0.85); ctx.lineTo(-R * 0.55, -R * 1.75); ctx.lineTo(0, -R * 1.55); ctx.lineTo(R * 0.55, -R * 1.75); ctx.lineTo(R * 0.75, -R * 0.85); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e9b44c'; ctx.fillRect(-R * 0.72, -R * 1.08, R * 1.44, R * 0.18);
    } else if (hat === 'party') {
      ctx.fillStyle = '#e9b44c'; tri(ctx, -R * 0.55, -R * 0.78, R * 0.55, -R * 0.78, 0, -R * 2.35);
      ctx.fillStyle = '#2a9d8f'; tri(ctx, -R * 0.3, -R * 1.45, R * 0.3, -R * 1.45, 0, -R * 2.35);
      ctx.fillStyle = '#e76f51'; circ(ctx, 0, -R * 2.38, R * 0.22);
    } else if (hat === 'crown') {
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath(); ctx.moveTo(-R * 0.8, -R * 0.75); ctx.lineTo(-R * 0.9, -R * 1.7); ctx.lineTo(-R * 0.4, -R * 1.25); ctx.lineTo(0, -R * 1.85); ctx.lineTo(R * 0.4, -R * 1.25); ctx.lineTo(R * 0.9, -R * 1.7); ctx.lineTo(R * 0.8, -R * 0.75); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e76f51'; circ(ctx, 0, -R * 1.05, R * 0.16);
    } else if (hat === 'bandana') {
      ctx.fillStyle = '#e76f51'; ctx.fillRect(-R * 1.02, -R * 0.78, R * 2.04, R * 0.4);
      tri(ctx, -R * 0.95, -R * 0.7, -R * 1.75, -R * 0.35, -R * 1.5, -R * 1.0);
    } else if (hat === 'helmet') {
      ctx.fillStyle = '#8b97a8'; ctx.beginPath(); ctx.arc(0, -R * 0.2, R * 1.12, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6b7686'; ctx.fillRect(-R * 1.2, -R * 0.32, R * 2.4, R * 0.2);
    } else if (hat === 'bucket') { // the BFC loyalty reward, worn upside down
      ctx.fillStyle = WHITE; ctx.beginPath(); ctx.moveTo(-R * 0.7, -R * 2.0); ctx.lineTo(R * 0.7, -R * 2.0); ctx.lineTo(R * 1.0, -R * 0.7); ctx.lineTo(-R * 1.0, -R * 0.7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d7372f';
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo((i * 0.42 - 0.12) * R, -R * 2.0); ctx.lineTo((i * 0.42 + 0.12) * R, -R * 2.0); ctx.lineTo((i * 0.6 + 0.17) * R, -R * 0.7); ctx.lineTo((i * 0.6 - 0.17) * R, -R * 0.7); ctx.closePath(); ctx.fill(); }
      ctx.fillRect(-R * 1.08, -R * 0.86, R * 2.16, R * 0.22);
    } else if (hat === 'star') { // sheriff
      ctx.fillStyle = '#6a5136'; ell(ctx, 0, -R * 0.82, R * 1.55, R * 0.24, 0); ctx.fillRect(-R * 0.7, -R * 1.7, R * 1.4, R * 0.9);
      ctx.fillStyle = '#f2c14e'; circ(ctx, R * 0.1, -R * 1.25, R * 0.24);
    } else if (hat === 'falconhood') { drawFalconHood(ctx, R, '#8a5a34', '#d7372f');
    } else if (hat === 'cowl') { // Old Tibúrcio's: a deep hood that leaves only his face in the open
      ctx.fillStyle = '#5a4636';
      ctx.beginPath(); ctx.ellipse(-R * 0.2, -R * 0.05, R * 1.3, R * 1.32, 0, 0, TAU);
      if (!ctx.olPass) { ctx.moveTo(R * 1.1, R * 0.08); ctx.ellipse(R * 0.5, R * 0.08, R * 0.6, R * 0.86, 0, TAU, 0, true); }
      ctx.fill();
      if (!ctx.olPass) { ctx.strokeStyle = '#3e3026'; ctx.lineWidth = R * 0.12; ctx.beginPath(); ctx.ellipse(R * 0.5, R * 0.08, R * 0.66, R * 0.92, 0, -2.2, 2.2, true); ctx.stroke(); }
    } else if (hat === 'fisher') { // Seu Tainha's sou'wester: yellow oilskin, the brim long at the back
      ctx.fillStyle = '#e9b44c'; ell(ctx, -R * 0.2, -R * 0.8, R * 1.55, R * 0.3, 0.08);
      ctx.beginPath(); ctx.moveTo(-R * 0.82, -R * 0.82); ctx.quadraticCurveTo(-R * 0.8, -R * 1.75, 0, -R * 1.72); ctx.quadraticCurveTo(R * 0.8, -R * 1.75, R * 0.82, -R * 0.82); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c9963a'; ctx.fillRect(-R * 0.8, -R * 1.02, R * 1.6, R * 0.16);
    } else if (hat === 'pith') { // a pith helmet, for an explorer of old bones
      ctx.fillStyle = '#d8c79a'; ell(ctx, 0, -R * 0.82, R * 1.55, R * 0.3, 0);
      ctx.beginPath(); ctx.arc(0, -R * 0.86, R * 0.95, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#b9a675'; ctx.fillRect(-R * 0.92, -R * 1.04, R * 1.84, R * 0.16); circ(ctx, 0, -R * 1.82, R * 0.12);
    } else if (hat === 'planter') { // the Coronel's: a white planter's hat with a black band, worn over the comb
      ctx.fillStyle = '#f7f4ea'; ell(ctx, 0, -R * 1.02, R * 1.85, R * 0.3, 0);
      ctx.beginPath(); ctx.moveTo(-R * 0.82, -R * 1.05); ctx.quadraticCurveTo(-R * 0.86, -R * 2.1, 0, -R * 2.12); ctx.quadraticCurveTo(R * 0.86, -R * 2.1, R * 0.82, -R * 1.05); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#23314a'; ctx.fillRect(-R * 0.84, -R * 1.42, R * 1.68, R * 0.26);
      ctx.strokeStyle = 'rgba(35,49,74,0.18)'; ctx.lineWidth = R * 0.08; ctx.beginPath(); ctx.moveTo(-R * 0.3, -R * 2.06); ctx.lineTo(-R * 0.18, -R * 1.5); ctx.stroke();
    }
  }


  // ---- accessories (all for show; see items.js). Each draws in the frame of the body part it sits on.
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  function ring(ctx, x, y, r, w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, Math.max(0.01, r), 0, TAU); ctx.stroke(); }
  function heart(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x - r * 0.45, y - r * 0.2, r * 0.5, Math.PI, 0); ctx.arc(x + r * 0.45, y - r * 0.2, r * 0.5, Math.PI, 0); ctx.lineTo(x, y + r * 0.85); ctx.closePath(); ctx.fill(); }
  // The newer hats, in the head's frame (as drawHat).
  function drawHat2(ctx, hat, R) {
    const T = now();
    if (hat === 'sombrero') {
      ctx.fillStyle = '#e2b862'; ell(ctx, 0, -R * 0.8, R * 2.3, R * 0.32, 0);
      ctx.beginPath(); ctx.moveTo(-R * 0.7, -R * 0.85); ctx.quadraticCurveTo(-R * 0.6, -R * 2.1, 0, -R * 2.05); ctx.quadraticCurveTo(R * 0.6, -R * 2.1, R * 0.7, -R * 0.85); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d7372f'; ctx.fillRect(-R * 0.68, -R * 1.12, R * 1.36, R * 0.2); ctx.fillStyle = '#2a9d8f'; ctx.fillRect(-R * 2.2, -R * 0.86, R * 4.4, R * 0.08);
    } else if (hat === 'viking') {
      ctx.fillStyle = BONE;
      ctx.beginPath(); ctx.moveTo(R * 0.55, -R * 0.75); ctx.quadraticCurveTo(R * 1.45, -R * 0.95, R * 1.3, -R * 2.0); ctx.quadraticCurveTo(R * 1.1, -R * 1.2, R * 0.45, -R * 1.2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-R * 0.55, -R * 0.75); ctx.quadraticCurveTo(-R * 1.45, -R * 0.95, -R * 1.3, -R * 2.0); ctx.quadraticCurveTo(-R * 1.1, -R * 1.2, -R * 0.45, -R * 1.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8b97a8'; ctx.beginPath(); ctx.arc(0, -R * 0.45, R * 1.05, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c9a227'; ctx.fillRect(-R * 1.08, -R * 0.55, R * 2.16, R * 0.2); ctx.fillRect(-R * 0.1, -R * 1.5, R * 0.2, R * 1.0);
    } else if (hat === 'propeller') {
      const cols = ['#e76f51', '#e9b44c', '#2a9d8f', '#3d6fa5'];
      for (let i = 0; i < 4; i++) { ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(0, -R * 0.55); ctx.arc(0, -R * 0.55, R * 0.95, Math.PI + i * Math.PI / 4, Math.PI + (i + 1) * Math.PI / 4); ctx.closePath(); ctx.fill(); }
      seg(ctx, 0, -R * 1.45, 0, -R * 1.9, R * 0.1, INK);
      const k = Math.cos(T * 18);
      ctx.fillStyle = '#d7372f'; ell(ctx, 0, -R * 1.95, R * 1.1 * Math.abs(k) + R * 0.08, R * 0.12, 0);
    } else if (hat === 'flowers') {
      const cols = ['#e76f51', '#f2c14e', '#d98cab', '#ffffff', '#6d4c7d'];
      for (let i = 0; i < 7; i++) { const a = Math.PI + 0.25 + i * (Math.PI - 0.5) / 6, x = Math.cos(a) * R * 0.95, y = Math.sin(a) * R * 0.95 - R * 0.1; ctx.fillStyle = '#7fb069'; ell(ctx, x, y + R * 0.08, R * 0.24, R * 0.1, a + 1.57); ctx.fillStyle = cols[i % cols.length]; circ(ctx, x, y, R * 0.2); ctx.fillStyle = '#f2c14e'; circ(ctx, x, y, R * 0.08); }
    } else if (hat === 'wizard') {
      ctx.fillStyle = '#3d4fa5'; ell(ctx, 0, -R * 0.8, R * 1.45, R * 0.24, 0);
      ctx.beginPath(); ctx.moveTo(-R * 0.75, -R * 0.82); ctx.quadraticCurveTo(-R * 0.3, -R * 2.0, -R * 0.75, -R * 2.9); ctx.lineTo(R * 0.75, -R * 0.82); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2c14e'; circ(ctx, -R * 0.05, -R * 1.45, R * 0.12); circ(ctx, R * 0.3, -R * 1.05, R * 0.09); circ(ctx, -R * 0.4, -R * 2.05, R * 0.08);
      ctx.beginPath(); ctx.arc(-R * 0.25, -R * 1.75, R * 0.18, 0.6, 5.0); ctx.arc(-R * 0.17, -R * 1.78, R * 0.14, 5.0, 0.6, true); ctx.closePath(); ctx.fill();
    } else if (hat === 'pirate') {
      ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(-R * 1.5, -R * 0.75); ctx.quadraticCurveTo(-R * 1.0, -R * 1.25, -R * 0.75, -R * 1.85); ctx.quadraticCurveTo(0, -R * 1.45, R * 0.75, -R * 1.85); ctx.quadraticCurveTo(R * 1.0, -R * 1.25, R * 1.5, -R * 0.75); ctx.quadraticCurveTo(0, -R * 0.55, -R * 1.5, -R * 0.75); ctx.fill();
      ctx.fillStyle = WHITE; circ(ctx, 0, -R * 1.2, R * 0.22); seg(ctx, -R * 0.3, -R * 0.9, R * 0.3, -R * 0.75, R * 0.07, WHITE); seg(ctx, R * 0.3, -R * 0.9, -R * 0.3, -R * 0.75, R * 0.07, WHITE);
      ctx.fillStyle = '#c9a227'; ctx.fillRect(-R * 1.45, -R * 0.82, R * 2.9, R * 0.08);
    } else if (hat === 'cone') {
      ctx.fillStyle = '#f08a2b'; ctx.beginPath(); ctx.moveTo(-R * 0.8, -R * 0.75); ctx.lineTo(-R * 0.18, -R * 2.6); ctx.lineTo(R * 0.18, -R * 2.6); ctx.lineTo(R * 0.8, -R * 0.75); ctx.closePath(); ctx.fill();
      ctx.fillStyle = WHITE; ctx.fillRect(-R * 0.6, -R * 1.35, R * 1.2, R * 0.22); ctx.fillRect(-R * 0.4, -R * 1.95, R * 0.8, R * 0.18);
      ctx.fillStyle = '#d06a1c'; ctx.fillRect(-R * 1.05, -R * 0.82, R * 2.1, R * 0.16);
    } else if (hat === 'fez') {
      ctx.fillStyle = '#b5232f'; ctx.beginPath(); ctx.moveTo(-R * 0.62, -R * 0.75); ctx.lineTo(-R * 0.48, -R * 1.65); ctx.lineTo(R * 0.48, -R * 1.65); ctx.lineTo(R * 0.62, -R * 0.75); ctx.closePath(); ctx.fill();
      const sw = Math.sin(T * 3) * 0.5;
      seg(ctx, 0, -R * 1.65, -R * 0.7 + sw * R * 0.4, -R * 1.1, R * 0.07, INK); ctx.fillStyle = INK; ell(ctx, -R * 0.72 + sw * R * 0.4, -R * 1.0, R * 0.1, R * 0.22, sw);
    } else if (hat === 'chef') {
      ctx.fillStyle = WHITE; ctx.fillRect(-R * 0.65, -R * 1.45, R * 1.3, R * 0.7);
      circ(ctx, -R * 0.45, -R * 1.75, R * 0.45); circ(ctx, R * 0.45, -R * 1.75, R * 0.45); circ(ctx, 0, -R * 2.05, R * 0.55);
      ctx.fillStyle = '#e4e0d6'; ctx.fillRect(-R * 0.68, -R * 0.95, R * 1.36, R * 0.2);
    } else if (hat === 'halo') {
      ctx.save(); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = R * 0.18; ctx.shadowColor = 'rgba(242,193,78,0.8)'; ctx.shadowBlur = R * 0.8;
      ctx.beginPath(); ctx.ellipse(0, -R * 1.7 + Math.sin(T * 2) * R * 0.08, R * 0.85, R * 0.24, 0, 0, TAU); ctx.stroke(); ctx.restore();
    } else if (hat === 'laurel') {
      ctx.fillStyle = '#5c9a4a';
      for (let i = 0; i < 6; i++) { const a = Math.PI + 0.35 + i * 0.42; ell(ctx, Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98, R * 0.26, R * 0.11, a + 1.2); ell(ctx, Math.cos(a + 0.2) * R * 1.08, Math.sin(a + 0.2) * R * 1.08, R * 0.2, R * 0.09, a + 0.4); }
    } else if (hat === 'bonnet') {
      ctx.fillStyle = '#f2b8c6'; ctx.beginPath(); ctx.arc(-R * 0.12, -R * 0.05, R * 1.12, Math.PI * 0.62, Math.PI * 1.85); ctx.closePath(); ctx.fill();
      ctx.fillStyle = WHITE; for (let i = 0; i < 6; i++) { const a = Math.PI * 0.68 + i * 0.37; circ(ctx, -R * 0.12 + Math.cos(a) * R * 1.12, -R * 0.05 + Math.sin(a) * R * 1.12, R * 0.13); }
      seg(ctx, R * 0.2, R * 0.6, R * 0.45, R * 1.05, R * 0.1, '#d98cab');
    }
  }
  // Glasses and such, in the head's frame: (ex, ey, er) the eye; P for the beak.
  function drawFace(ctx, id, P, R, ex, ey, er) {
    const lw = Math.max(0.6, R * 0.09), BD = P.BD || R * 0.4, xt = R * 0.85 + (P.BL || 0);
    const temple = (col) => seg(ctx, ex - er * 1.2, ey, -R * 0.85, ey - R * 0.05, lw, col);
    if (id === 'shades') { temple(INK); ctx.fillStyle = '#1b2236'; ctx.beginPath(); ctx.ellipse(ex + er * 0.15, ey + er * 0.1, er * 1.45, er * 1.05, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ell(ctx, ex - er * 0.35, ey - er * 0.35, er * 0.35, er * 0.18, -0.5); seg(ctx, ex + er * 1.5, ey, R * 0.62, ey + R * 0.05, lw, INK); }
    else if (id === 'roundshades') { // round mirrored lenses on thin wire, big enough to stick out past the head
      temple('#c9ccd3'); const lr = er * 1.75, g = ctx.createLinearGradient(ex, ey - lr, ex, ey + lr); g.addColorStop(0, '#9fd3f2'); g.addColorStop(0.55, '#2f4f7a'); g.addColorStop(1, '#7a6a8a');
      ctx.fillStyle = g; circ(ctx, ex + er * 0.2, ey, lr); ring(ctx, ex + er * 0.2, ey, lr, Math.max(0.5, lw * 0.6), '#c9ccd3'); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ell(ctx, ex - er * 0.3, ey - er * 0.6, er * 0.55, er * 0.22, -0.5); seg(ctx, ex + er * 0.2 + lr, ey, R * 0.66, ey + R * 0.05, Math.max(0.5, lw * 0.6), '#c9ccd3'); }
    else if (id === 'specs') { temple('#6b4a2e'); ring(ctx, ex, ey, er * 1.3, lw, '#6b4a2e'); seg(ctx, ex + er * 1.3, ey, R * 0.62, ey + R * 0.05, lw, '#6b4a2e'); }
    else if (id === 'monocle') { ring(ctx, ex, ey, er * 1.35, lw * 1.2, '#c9a227'); ctx.strokeStyle = '#c9a227'; ctx.lineWidth = lw * 0.6; ctx.beginPath(); ctx.moveTo(ex - er * 0.6, ey + er * 1.25); ctx.quadraticCurveTo(ex - R * 0.4, ey + R * 1.1, ex - R * 0.9, ey + R * 0.9); ctx.stroke(); }
    else if (id === 'hearts') { temple('#d7372f'); ctx.fillStyle = '#e8456a'; heart(ctx, ex, ey + er * 0.1, er * 1.5); ctx.fillStyle = 'rgba(255,255,255,0.4)'; circ(ctx, ex - er * 0.5, ey - er * 0.3, er * 0.25); }
    else if (id === 'patch') { seg(ctx, -R * 0.9, -R * 0.75, R * 0.6, R * 0.45, lw * 1.2, INK); ctx.fillStyle = INK; ell(ctx, ex, ey, er * 1.25, er * 1.1, 0); }
    else if (id === 'tache') { const mx = R * 0.6, my = BD * 0.35 + R * 0.08; ctx.fillStyle = '#4a3020'; ell(ctx, mx - R * 0.08, my, R * 0.3, R * 0.11, 0.35); ell(ctx, mx + R * 0.28, my + R * 0.02, R * 0.26, R * 0.1, -0.3); circ(ctx, mx - R * 0.36, my - R * 0.08, R * 0.08); }
    else if (id === 'nose') { ctx.fillStyle = '#e0242c'; circ(ctx, P.hasBeak ? xt - R * 0.05 : R * 1.05, P.hasBeak ? BD * 0.05 : R * 0.05, R * 0.3); ctx.fillStyle = 'rgba(255,255,255,0.5)'; circ(ctx, (P.hasBeak ? xt : R * 1.1) - R * 0.12, -R * 0.06, R * 0.08); }
    else if (id === 'goggles') { seg(ctx, -R * 0.95, ey - R * 0.05, ex, ey, R * 0.22, '#3a6b5e'); ctx.fillStyle = 'rgba(160,220,230,0.55)'; circ(ctx, ex, ey, er * 1.55); ring(ctx, ex, ey, er * 1.55, R * 0.14, '#2f4a3a'); }
    else if (id === 'mask') { ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(-R * 0.75, ey - er * 0.7); ctx.lineTo(R * 0.72, ey - er * 0.8); ctx.lineTo(R * 0.72, ey + er * 0.9); ctx.lineTo(-R * 0.75, ey + er * 0.8); ctx.closePath(); ctx.fill(); ctx.fillStyle = WHITE; circ(ctx, ex, ey, er * 0.85); ctx.fillStyle = INK; circ(ctx, ex + er * 0.18, ey, er * 0.45); seg(ctx, -R * 0.75, ey, -R * 1.25, ey + R * 0.25, lw, INK); }
  }
  // Round the neck, low on it where it meets the shoulders: a band across the neck from the nape to
  // the throat, and whatever hangs from it hanging straight down from the throat. (px, py): a point on
  // the neck's line; (tx, ty): the neck's direction there (towards the head); w: the neck's thickness;
  // f: the facing.
  function drawNeckAcc(ctx, id, px, py, tx, ty, w, f) {
    const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    let nx = -ty, ny = tx;
    if (nx * f + ny < 0) { nx = -nx; ny = -ny; } // the side of the neck facing forwards and down: the throat
    const hw = w * 0.55, ax = px - nx * hw, ay = py - ny * hw, zx = px + nx * hw, zy = py + ny * hw; // nape and throat
    const T = now(), u = Math.max(1.4, w * 0.75);
    const band = (col, thick) => seg(ctx, ax, ay, zx, zy, Math.max(0.8, thick), col);
    const beads = (col, r, n) => { ctx.fillStyle = col; for (let i = 0; i <= n; i++) { const k = i / n; circ(ctx, ax + (zx - ax) * k, ay + (zy - ay) * k, r); } };
    const hang = (draw) => { ctx.save(); ctx.translate(zx, zy); ctx.scale(f, 1); draw(); ctx.restore(); }; // upright at the throat
    if (id === 'bowtie') { band('#f4f1ea', u * 0.3); hang(() => { ctx.fillStyle = '#d7372f'; tri(ctx, 0, 0, u * 0.9, -u * 0.5, u * 0.9, u * 0.5); tri(ctx, 0, 0, -u * 0.6, -u * 0.5, -u * 0.6, u * 0.5); ctx.fillStyle = '#a3222b'; circ(ctx, 0, 0, u * 0.24); }); }
    else if (id === 'necktie') { band('#f4f1ea', u * 0.3); hang(() => { ctx.fillStyle = '#3d6fa5'; tri(ctx, -u * 0.22, -u * 0.18, u * 0.22, -u * 0.18, 0, u * 0.22); ctx.beginPath(); ctx.moveTo(-u * 0.1, u * 0.12); ctx.lineTo(u * 0.1, u * 0.12); ctx.lineTo(u * 0.28, u * 1.6); ctx.lineTo(0, u * 1.9); ctx.lineTo(-u * 0.28, u * 1.6); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e9b44c'; ctx.fillRect(-u * 0.18, u * 0.7, u * 0.36, u * 0.1); ctx.fillRect(-u * 0.22, u * 1.15, u * 0.44, u * 0.1); }); }
    else if (id === 'pearls') { beads('#f5f1e8', u * 0.18, 6); hang(() => { ctx.fillStyle = '#f5f1e8'; circ(ctx, u * 0.05, u * 0.3, u * 0.17); circ(ctx, u * 0.1, u * 0.62, u * 0.2); ctx.fillStyle = 'rgba(255,255,255,0.7)'; circ(ctx, u * 0.04, u * 0.56, u * 0.07); }); }
    else if (id === 'goldchain') { band('#c9922a', u * 0.22); beads('#e3b23c', u * 0.13, 7); hang(() => { seg(ctx, 0, 0, u * 0.08, u * 0.55, u * 0.12, '#e3b23c'); ctx.fillStyle = '#e3b23c'; circ(ctx, u * 0.1, u * 0.85, u * 0.32); ctx.fillStyle = '#c9922a'; circ(ctx, u * 0.1, u * 0.85, u * 0.16); }); }
    else if (id === 'bones') { band('#8a6a44', u * 0.12); ctx.fillStyle = BONE; for (let i = 0; i <= 4; i++) { const k = i / 4, bx = ax + (zx - ax) * k, by = ay + (zy - ay) * k; ell(ctx, bx, by, u * 0.22, u * 0.08, Math.atan2(zy - ay, zx - ax) + Math.PI / 2); } hang(() => { ctx.fillStyle = BONE; tri(ctx, -u * 0.12, 0, u * 0.12, 0, 0, u * 0.6); }); }
    else if (id === 'cowbell') { band('#6b4a2e', u * 0.25); hang(() => { const sw = Math.sin(T * 4) * 0.15; ctx.rotate(sw); ctx.fillStyle = '#c9a227'; ctx.beginPath(); ctx.moveTo(-u * 0.22, u * 0.05); ctx.lineTo(u * 0.22, u * 0.05); ctx.lineTo(u * 0.36, u * 0.75); ctx.lineTo(-u * 0.36, u * 0.75); ctx.closePath(); ctx.fill(); ctx.fillStyle = INK; circ(ctx, 0, u * 0.8, u * 0.09); }); }
    else if (id === 'ruff') { // a frilled collar all the way round: a flat ring across the neck
      ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(ny, nx));
      ctx.fillStyle = '#e4ddcc'; ell(ctx, 0, 0, w * 1.5, w * 0.4, 0);
      ctx.fillStyle = '#f5f1e8'; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; circ(ctx, Math.cos(a) * w * 1.28, Math.sin(a) * w * 0.32, w * 0.26); }
      ctx.restore();
    }
    else if (id === 'medal') { hang(() => { ctx.fillStyle = '#3d6fa5'; tri(ctx, -u * 0.4, -u * 0.05, -u * 0.02, -u * 0.05, -u * 0.06, u * 0.75); ctx.fillStyle = '#d7372f'; tri(ctx, u * 0.4, -u * 0.05, u * 0.02, -u * 0.05, u * 0.06, u * 0.75); ctx.fillStyle = '#f2c14e'; circ(ctx, 0, u * 0.92, u * 0.34); ctx.fillStyle = '#c9922a'; circ(ctx, 0, u * 0.92, u * 0.16); }); band('#3d6fa5', u * 0.18); }
    else if (id === 'binoculars') { band(INK, u * 0.12); hang(() => { ctx.fillStyle = '#2b2f3a'; ctx.fillRect(-u * 0.4, u * 0.2, u * 0.34, u * 0.6); ctx.fillRect(u * 0.06, u * 0.2, u * 0.34, u * 0.6); ctx.fillStyle = '#6fa8c9'; circ(ctx, -u * 0.23, u * 0.82, u * 0.12); circ(ctx, u * 0.23, u * 0.82, u * 0.12); }); }
  }
  // On the back, in the torso's frame (+x the chest, -y the back). behind: the pieces drawn behind the body.
  function drawBackAcc(ctx, id, rx, ry, behind) {
    const T = now();
    if (behind) {
      if (id === 'cape') { const fl = Math.sin(T * 5) * ry * 0.18; ctx.fillStyle = '#c0262d'; ctx.beginPath(); ctx.moveTo(rx * 0.55, -ry * 0.75); ctx.quadraticCurveTo(-rx * 0.2, -ry * 1.25 + fl, -rx * 1.6, -ry * 0.2 + fl); ctx.quadraticCurveTo(-rx * 1.1, ry * 0.4, -rx * 0.3, ry * 0.2); ctx.lineTo(rx * 0.4, -ry * 0.3); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#8f1c22'; ell(ctx, rx * 0.5, -ry * 0.7, ry * 0.2, ry * 0.12, 0); }
      else if (id === 'angel') { const fl = Math.sin(T * 3) * 0.08; ctx.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) ell(ctx, -rx * 0.15 - i * rx * 0.18, -ry * (1.05 + i * 0.12), ry * (0.9 - i * 0.12), ry * 0.32, -0.7 - i * 0.12 + fl); ctx.fillStyle = '#e8eef5'; ell(ctx, -rx * 0.1, -ry * 0.9, ry * 0.55, ry * 0.3, -0.5 + fl); }
      return;
    }
    if (id === 'backpack') { ctx.fillStyle = '#e76f51'; ctx.beginPath(); ctx.ellipse(-rx * 0.15, -ry * 0.95, rx * 0.42, ry * 0.42, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#c4553b'; ctx.fillRect(-rx * 0.4, -ry * 0.98, rx * 0.5, ry * 0.18); seg(ctx, rx * 0.15, -ry * 0.8, rx * 0.25, ry * 0.2, ry * 0.08, '#6b4a2e'); }
    else if (id === 'saddle') { ctx.fillStyle = '#8a5a3a'; ctx.beginPath(); ctx.moveTo(-rx * 0.55, -ry * 0.85); ctx.quadraticCurveTo(-rx * 0.6, -ry * 1.35, -rx * 0.35, -ry * 1.25); ctx.quadraticCurveTo(0, -ry * 0.95, rx * 0.25, -ry * 1.35); ctx.quadraticCurveTo(rx * 0.45, -ry * 1.2, rx * 0.35, -ry * 0.85); ctx.closePath(); ctx.fill(); seg(ctx, 0, -ry * 0.9, -rx * 0.05, ry * 0.7, ry * 0.06, '#5a3a24'); ctx.fillStyle = '#c9a227'; ctx.fillRect(-rx * 0.15, ry * 0.65, rx * 0.2, ry * 0.12); }
    else if (id === 'jetpack') { ctx.fillStyle = '#9aa6b5'; ctx.fillRect(-rx * 0.55, -ry * 1.45, rx * 0.28, ry * 0.85); ctx.fillRect(-rx * 0.22, -ry * 1.45, rx * 0.28, ry * 0.85); ctx.fillStyle = '#d7372f'; ctx.fillRect(-rx * 0.55, -ry * 1.5, rx * 0.61, ry * 0.12); const fz = 0.6 + 0.4 * Math.sin(T * 30); ctx.fillStyle = '#f2a541'; tri(ctx, -rx * 0.55, -ry * 0.62, -rx * 0.27, -ry * 0.62, -rx * 0.41, -ry * (0.62 - 0.55 * fz)); tri(ctx, -rx * 0.22, -ry * 0.62, rx * 0.06, -ry * 0.62, -rx * 0.08, -ry * (0.62 - 0.55 * fz)); }
    else if (id === 'shell') { ctx.fillStyle = '#5c8a4a'; ctx.beginPath(); ctx.ellipse(-rx * 0.05, -ry * 0.55, rx * 0.85, ry * 0.75, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#3f6a33'; ctx.lineWidth = ry * 0.07; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(-rx * 0.05 + i * rx * 0.45, -ry * 0.75, ry * 0.25, 0, TAU); ctx.stroke(); } ctx.fillStyle = '#a3b86c'; ctx.fillRect(-rx * 0.9, -ry * 0.62, rx * 1.7, ry * 0.12); }
  }
  // ---- footwear: worn, not stuck on. Each kind covers the lower leg up to a point (a share of the
  // shin: none for slippers, the ankle for sneakers, half the shin for skates, most of it for boots and
  // socks), wrapped round it, and takes the place of the foot: the toes vanish into a shoe the size
  // and shape of the foot. FOOTWEAR: { up (share of the shin), w (how much thicker than the leg),
  // col (or stripes: [colours]), cuff (a rim at the top) }.
  const FOOTWEAR = {
    sneakers: { up: 0.18, w: 1.55, col: '#f4f1ea', cuff: '#d7372f' },
    suedes: { up: 0.2, w: 1.55, col: '#b8a888', cuff: '#2b2320' },
    rainboots: { up: 0.62, w: 1.9, col: '#f2c14e', cuff: '#d9a21b' },
    socks: { up: 0.7, w: 1.3, stripes: ['#e76f51', '#ffffff'] },
    skates: { up: 0.45, w: 1.8, col: '#6d4c7d', cuff: '#4f3560' },
    slippers: { up: 0, w: 1, col: '#f7c6d4' },
  };
  // The part of the shin inside it, from the foot (fx, fy) towards the knee (kx, ky).
  function drawShin(ctx, id, fx, fy, kx, ky, LT, dark) {
    const F = FOOTWEAR[id];
    if (!F || !F.up) return;
    const tx = fx + (kx - fx) * F.up, ty = fy + (ky - fy) * F.up, w = LT * F.w;
    if (F.stripes) {
      const n = 6;
      for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; seg(ctx, fx + (tx - fx) * a, fy + (ty - fy) * a, fx + (tx - fx) * b, fy + (ty - fy) * b, w, shade2(F.stripes[i % F.stripes.length], dark)); }
    } else seg(ctx, fx, fy, tx, ty, w, shade2(F.col, dark));
    if (F.cuff) seg(ctx, tx + (fx - tx) * 0.05, ty + (fy - ty) * 0.05, tx, ty, w * 1.12, shade2(F.cuff, dark));
  }
  const shade2 = (col, dark) => (dark ? shadeHex(col, -0.12) : col);
  function shadeHex(hex, k) {
    const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v + (k < 0 ? v * k : (255 - v) * k))));
    return '#' + ((1 << 24) + (f(n >> 16) << 16) + (f((n >> 8) & 255) << 8) + f(n & 255)).toString(16).slice(1);
  }
  // The shoe itself, in the foot's frame (+x the toes, y down, the sole on y = 0 under the ankle):
  // FL the foot's length, LT the leg's thickness. It is the foot now.
  function drawFeetAcc(ctx, id, FL, LT, dark) {
    const H = Math.max(LT * 2.1, FL * 0.4), L = FL * 1.12, d = (col) => shade2(col, dark);
    const body = (col, x0, x1, top, bottom) => { // a rounded shoe: heel at x0, toe at x1
      ctx.fillStyle = d(col); ctx.beginPath(); ctx.moveTo(x0, bottom); ctx.lineTo(x0, top + H * 0.2); ctx.quadraticCurveTo(x0, top, x0 + H * 0.3, top);
      ctx.lineTo(x1 - H * 0.9, top); ctx.quadraticCurveTo(x1 - H * 0.25, top + H * 0.15, x1, bottom - H * 0.2); ctx.quadraticCurveTo(x1, bottom, x1 - H * 0.25, bottom); ctx.closePath(); ctx.fill();
    };
    const x0 = -Math.max(LT * 0.9, FL * 0.28);
    if (id === 'sneakers' || id === 'suedes') {
      const top = -H * 0.95, sole = id === 'suedes' ? '#f2efe8' : '#c9c2b2';
      body(id === 'suedes' ? '#b8a888' : '#f4f1ea', x0, L, top, LT * 0.35);
      ctx.fillStyle = d(sole); ctx.fillRect(x0 - LT * 0.1, LT * 0.15, L - x0 + LT * 0.05, Math.max(1, H * 0.22)); // the sole
      if (id === 'sneakers') { ctx.fillStyle = d('#d7372f'); ell(ctx, (x0 + L) * 0.45, top + H * 0.55, (L - x0) * 0.22, H * 0.16, -0.25); }
      ctx.strokeStyle = d(id === 'suedes' ? '#2b2320' : '#3a3a44'); ctx.lineWidth = Math.max(0.6, H * 0.08); ctx.lineCap = 'round'; // laces across the top
      for (let k = 0; k < 3; k++) { const lx = x0 + LT * 0.6 + k * (L - x0) * 0.13; ctx.beginPath(); ctx.moveTo(lx, top + H * 0.08); ctx.lineTo(lx + (L - x0) * 0.1, top + H * 0.3); ctx.stroke(); }
      if (id === 'suedes') { ctx.beginPath(); ctx.moveTo(x0 + LT * 0.6, top + H * 0.1); ctx.quadraticCurveTo(x0 - LT * 0.6, top + H * 0.6, x0 + LT * 0.2, top + H * 1.0); ctx.stroke(); } // a loose lace
    } else if (id === 'rainboots') {
      body('#f2c14e', x0, L * 0.98, -H * 0.9, LT * 0.3);
      ctx.fillStyle = d('#9a7a20'); ctx.fillRect(x0 - LT * 0.1, LT * 0.12, L - x0, Math.max(1, H * 0.2));
    } else if (id === 'socks') {
      body('#e76f51', x0, L * 0.92, -H * 0.75, LT * 0.35);
      ctx.fillStyle = d('#ffffff'); ell(ctx, L * 0.78, -H * 0.15, H * 0.42, H * 0.38, 0); ell(ctx, x0 + H * 0.25, -H * 0.15, H * 0.32, H * 0.36, 0); // toe and heel
    } else if (id === 'skates') {
      body('#6d4c7d', x0, L * 0.98, -H * 0.95, LT * 0.2);
      ctx.fillStyle = d('#9aa6b5'); ctx.fillRect(x0, LT * 0.15, L - x0, Math.max(1, H * 0.14));
      ctx.fillStyle = d('#f2c14e'); for (let k = 0; k < 3; k++) circ(ctx, x0 + (L - x0) * (0.18 + k * 0.32), LT * 0.15 + H * 0.38, H * 0.3);
    } else if (id === 'slippers') {
      ctx.fillStyle = d('#f7c6d4'); ell(ctx, (x0 + L) * 0.5, -H * 0.35, (L - x0) * 0.6, H * 0.75, 0);
      ell(ctx, L * 0.82, -H * 1.35, H * 0.22, H * 0.6, -0.3); ell(ctx, L * 0.6, -H * 1.35, H * 0.22, H * 0.6, 0.2); // the ears
      ctx.fillStyle = d('#e8a0b6'); ell(ctx, L * 0.82, -H * 1.35, H * 0.1, H * 0.38, -0.3);
      ctx.fillStyle = INK; circ(ctx, L * 0.92, -H * 0.5, H * 0.12);
    }
  }

  // At the base of the tail, in the world's frame: f the facing (the tail points the other way).
  function drawTailAcc(ctx, id, x, y, f, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(-f, 1);
    const T = now();
    if (id === 'ribbon') { ctx.fillStyle = '#e8456a'; ell(ctx, s * 0.25, -s * 0.18, s * 0.28, s * 0.16, -0.6); ell(ctx, s * 0.25, s * 0.18, s * 0.28, s * 0.16, 0.6); circ(ctx, s * 0.05, 0, s * 0.1); tri(ctx, 0, 0, s * 0.45, s * 0.55, s * 0.3, s * 0.6); }
    else if (id === 'flag') { seg(ctx, 0, 0, s * 0.35, -s * 1.6, s * 0.06, '#6b4a2e'); const wv = Math.sin(T * 6) * s * 0.08; ctx.fillStyle = '#2a9d8f'; ctx.beginPath(); ctx.moveTo(s * 0.33, -s * 1.55); ctx.quadraticCurveTo(s * 0.7, -s * 1.5 + wv, s * 0.95, -s * 1.38); ctx.quadraticCurveTo(s * 0.7, -s * 1.2 - wv, s * 0.28, -s * 1.2); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f2c14e'; circ(ctx, s * 0.58, -s * 1.38, s * 0.07); }
    else if (id === 'pompom') { const b = Math.sin(T * 6) * s * 0.05, cols = ['#e8456a', '#f2c14e', '#2a9d8f', '#6d4c7d', '#e76f51']; for (let i = 0; i < 7; i++) { const a = i * TAU / 7; ctx.fillStyle = cols[i % cols.length]; circ(ctx, s * 0.32 + Math.cos(a) * s * 0.16, -s * 0.05 + b + Math.sin(a) * s * 0.16, s * 0.14); } ctx.fillStyle = WHITE; circ(ctx, s * 0.32, -s * 0.05 + b, s * 0.1); }
    else if (id === 'streamers') { const cols = ['#e8456a', '#f2c14e', '#2a9d8f']; ctx.lineWidth = s * 0.07; ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.strokeStyle = cols[i]; ctx.beginPath(); ctx.moveTo(0, -s * 0.05 * i); for (let k = 1; k <= 8; k++) ctx.lineTo(k * s * 0.14, -s * 0.05 * i + Math.sin(T * 7 + k * 0.9 + i * 2) * s * 0.1 + k * s * 0.03); ctx.stroke(); } }
    else if (id === 'sparkler') { seg(ctx, 0, 0, s * 0.55, -s * 0.9, s * 0.05, '#8b97a8'); const cx = s * 0.55, cy = -s * 0.9; ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = s * 0.04; for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + T * 7, l = s * (0.15 + 0.15 * Math.abs(Math.sin(T * 13 + i))); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); ctx.stroke(); } ctx.fillStyle = WHITE; circ(ctx, cx, cy, s * 0.06); }
    ctx.restore();
  }
  // A little picture of an accessory, for shop and wardrobe lists.
  function accIcon(ctx, id, x, y, s) {
    const kind = (RB.items.ITEMS[id] || {}).kind;
    ctx.save(); ctx.translate(x, y);
    const R = s * (kind === 'face' ? 0.36 : 0.26);
    if (kind === 'hat' || kind === 'face') {
      ctx.translate(0, kind === 'hat' ? s * 0.22 : 0);
      ctx.fillStyle = '#e9dcc0'; circ(ctx, 0, 0, R); ctx.fillStyle = '#d9a21b'; tri(ctx, R * 0.6, -R * 0.25, R * 1.5, R * 0.1, R * 0.6, R * 0.35);
      if (kind === 'hat') { drawHat(ctx, id, R); drawHat2(ctx, id, R); }
      else drawFace(ctx, id, { BD: R * 0.5, BL: R * 0.6, hasBeak: true }, R, R * 0.28, -R * 0.18, R * 0.3);
    } else if (kind === 'neck') { seg(ctx, 0, -s * 0.45, 0, s * 0.3, s * 0.26, '#e9dcc0'); drawNeckAcc(ctx, id, 0, -s * 0.12, 0, -1, s * 0.3, 1); }
    else if (kind === 'back') { ctx.translate(s * 0.05, s * 0.18); drawBackAcc(ctx, id, s * 0.3, s * 0.22, true); ctx.fillStyle = '#e9dcc0'; ell(ctx, 0, 0, s * 0.32, s * 0.22, 0); drawBackAcc(ctx, id, s * 0.3, s * 0.22, false); }
    else if (kind === 'feet') { ctx.translate(-s * 0.2, s * 0.25); seg(ctx, 0, -s * 0.6, 0, 0, s * 0.1, '#e9b44c'); drawShin(ctx, id, 0, 0, 0, -s * 0.6, s * 0.1, false); drawFeetAcc(ctx, id, s * 0.55, s * 0.12, false); }
    else if (kind === 'tail') { ctx.translate(-s * 0.15, s * 0.3); ctx.fillStyle = '#e9dcc0'; ell(ctx, s * 0.15, 0, s * 0.25, s * 0.15, 0); drawTailAcc(ctx, id, -s * 0.05, 0, 1, s * 0.55); }
    else if (kind === 'body') { // the roast chicken suit: a little roast on a drumstick bone, a head out of its collar
      ctx.translate(-s * 0.06, s * 0.08);
      seg(ctx, -s * 0.02, s * 0.18, -s * 0.06, s * 0.42, s * 0.08, ROAST.bone); ctx.fillStyle = ROAST.bone; circ(ctx, -s * 0.1, s * 0.44, s * 0.05); circ(ctx, -s * 0.02, s * 0.44, s * 0.05);
      ctx.fillStyle = ROAST.dark; ell(ctx, 0, 0, s * 0.36, s * 0.27, -0.45);
      ctx.fillStyle = ROAST.skin; ell(ctx, -s * 0.02, -s * 0.02, s * 0.32, s * 0.23, -0.45);
      ctx.fillStyle = ROAST.shine; ell(ctx, -s * 0.06, -s * 0.12, s * 0.14, s * 0.05, -0.45);
      ctx.fillStyle = ROAST.dark; ell(ctx, -s * 0.2, -s * 0.17, s * 0.13, s * 0.05, -2.1); // the wing, swept back
      seg(ctx, s * 0.2, -s * 0.14, s * 0.28, -s * 0.38, s * 0.11, '#e9dcc0'); ctx.fillStyle = ROAST.deep; ell(ctx, s * 0.2, -s * 0.15, s * 0.08, s * 0.05, -0.45); seg(ctx, s * 0.21, -s * 0.17, s * 0.28, -s * 0.38, s * 0.11, '#e9dcc0');
      ctx.fillStyle = '#e9dcc0'; circ(ctx, s * 0.3, -s * 0.42, s * 0.12); ctx.fillStyle = '#d9a21b'; tri(ctx, s * 0.39, -s * 0.45, s * 0.52, -s * 0.4, s * 0.39, -s * 0.36);
      ctx.fillStyle = INK; circ(ctx, s * 0.32, -s * 0.45, s * 0.025);
    }
    ctx.restore();
  }


  // ---- bills of other shapes (genome.js: billShape), in the head's frame like the plain one:
  // +x the way the bill points, +y the chin side; x0 where it leaves the face, xt its tip.
  function drawShapedBill(ctx, P, c, R, x0, xt, BD, gape, headCol) {
    const L = xt - x0, sh = P.shape, poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); };
    const teeth = (xa, xb, y0, y1, n, up, size) => { ctx.fillStyle = WHITE; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = xa + (xb - xa) * u, y = y0 + (y1 - y0) * u, w = size * (1 - 0.35 * u); tri(ctx, x - w, y, x + w, y, x, y + (up ? -w * 2.2 : w * 2.2)); } };
    if (sh === 'spoon') { // a long flat bill ending in a round spoon
      const sR = Math.max(BD * 0.55, L * 0.11), xs = xt - sR * 1.5;
      poly([x0, BD * 0.1, xs, BD * 0.14 + gape, x0, BD * 0.5 + gape * 0.5], c.beakDark);
      poly([x0, -BD * 0.5, xs, -BD * 0.22, xs, BD * 0.14, x0, BD * 0.16], c.beak);
      ctx.fillStyle = c.beak; ell(ctx, xt - sR, 0, sR * 1.15, sR * 0.65, 0);
      ctx.strokeStyle = c.beakDark; ctx.lineWidth = Math.max(0.4, BD * 0.08); ctx.beginPath(); ctx.ellipse(xt - sR, 0, sR * 1.15, sR * 0.65, 0, 0, TAU); ctx.stroke();
    } else if (sh === 'down' || sh === 'up') { // a sickle curved down (ibis, curlew) or an awl curved up (avocet)
      const dn = sh === 'down', ty = dn ? L * 0.42 : -L * 0.3, tx = x0 + L * (dn ? 0.9 : 0.95);
      const curve = (dy, col, w) => {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x0, -BD * w + dy);
        ctx.quadraticCurveTo(x0 + L * (dn ? 0.72 : 0.55), (dn ? -BD * 0.45 : ty * 0.2 - BD * 0.4) + dy, tx, ty + dy);
        ctx.quadraticCurveTo(x0 + L * (dn ? 0.6 : 0.7), (dn ? ty * 0.25 + BD * 0.5 : BD * 0.35) + dy, x0, BD * w + dy); ctx.closePath(); ctx.fill();
      };
      curve(gape * 0.6, c.beakDark, 0.42); curve(0, c.beak, 0.5);
    } else if (sh === 'crossed') { // the tips cross over: the upper hooks down past the lower, the lower turns up
      poly([x0, BD * 0.15, xt - BD * 0.3, BD * 0.2 + gape * 0.5, xt - BD * 0.05, -BD * 0.5 + gape * 0.5, xt - BD * 0.4, BD * 0.05 + gape * 0.5, x0 - R * 0.05, BD * 0.62 + gape * 0.4], c.beakDark);
      ctx.fillStyle = c.beak; ctx.beginPath(); ctx.moveTo(x0, -BD * 0.62);
      ctx.quadraticCurveTo(x0 + L * 0.75, -BD * 0.85, xt, BD * 0.7); ctx.quadraticCurveTo(xt - BD * 0.35, BD * 0.2, x0, BD * 0.18); ctx.closePath(); ctx.fill();
    } else if (sh === 'casque') { // a big bill with a hollow helmet on top (hornbill)
      poly([x0, BD * 0.1, x0 + L * 0.85, BD * 0.22 + gape, x0 - R * 0.05, BD * 0.62 + gape * 0.4], c.beakDark);
      ctx.fillStyle = c.beak; ctx.beginPath(); ctx.moveTo(x0, -BD * 0.62); ctx.quadraticCurveTo(x0 + L * 0.7, -BD * 0.7, xt, BD * 0.25); ctx.lineTo(x0, BD * 0.18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.beak; ctx.beginPath(); ctx.moveTo(x0 - R * 0.12, -BD * 0.6); ctx.quadraticCurveTo(x0 - R * 0.05, -BD * 1.75, x0 + L * 0.3, -BD * 1.55);
      ctx.quadraticCurveTo(x0 + L * 0.62, -BD * 1.25, x0 + L * 0.66, -BD * 0.68); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c.beakDark; ctx.lineWidth = Math.max(0.4, BD * 0.1); ctx.beginPath(); ctx.moveTo(x0 + L * 0.52, -BD * 1.38); ctx.lineTo(x0 + L * 0.6, -BD * 0.7); ctx.stroke();
    } else if (sh === 'skimmer') { // the lower half longer than the upper, a black tip on each
      poly([x0, BD * 0.05, xt + L * 0.15, BD * 0.2 + gape, x0, BD * 0.55 + gape * 0.5], c.beak);
      poly([xt - L * 0.12, BD * 0.12 + gape * 0.8, xt + L * 0.15, BD * 0.2 + gape, xt - L * 0.1, BD * 0.32 + gape * 0.85], INK);
      poly([x0, -BD * 0.55, xt - L * 0.14, -BD * 0.05, x0, BD * 0.05], c.beak);
      poly([xt - L * 0.32, -BD * 0.18, xt - L * 0.14, -BD * 0.05, xt - L * 0.3, BD * 0.03], INK);
    } else if (sh === 'sword') { // a needle, longer than the bird
      poly([x0, BD * 0.05, xt - BD * 0.4, BD * 0.04 + gape * 0.3, x0, BD * 0.4 + gape * 0.3], c.beakDark);
      poly([x0, -BD * 0.45, xt, -BD * 0.02, x0, BD * 0.06], c.beak);
    } else if (sh === 'jaws' || sh === 'snout') {
      // toothy reptile jaws in the face's own skin: deep and heavy (tyrannosaur), or long and narrow
      // with a knob at the tip, like a crocodile's (spinosaur)
      const croc = sh === 'snout', dark = P.sw.bare ? c.skinDark : c.bodyDark, d = croc ? BD * 0.55 : BD * 0.8, jl = BD * (croc ? 0.12 : 0.2);
      // lower jaw
      poly([R * 0.25, jl + gape * 0.15, xt - d * (croc ? 0.25 : 0.45), jl + gape, xt - d * (croc ? 0.4 : 0.7), jl + d * (croc ? 0.55 : 0.85) + gape, R * 0.2, R * 0.8], dark);
      // upper jaw and snout
      ctx.fillStyle = headCol; ctx.beginPath(); ctx.moveTo(R * 0.15, -R * 0.62);
      if (croc) { ctx.lineTo(x0 + L * 0.35, -d * 0.55); ctx.lineTo(xt - d * 0.9, -d * 0.45); ctx.quadraticCurveTo(xt + d * 0.15, -d * 0.75, xt, jl * 0.5); }
      else { ctx.quadraticCurveTo(x0 + L * 0.45, -d * 0.95, xt - d * 0.35, -d * 0.45); ctx.quadraticCurveTo(xt + d * 0.05, -d * 0.2, xt - d * 0.05, jl); }
      ctx.lineTo(R * 0.35, jl); ctx.closePath(); ctx.fill();
      // both rows of teeth, over the lips: they interlock when the mouth is shut
      teeth(R * 0.5, xt - d * (croc ? 0.3 : 0.4), jl, jl, croc ? 10 : 8, false, Math.max(0.5, d * (croc ? 0.17 : 0.17)));
      teeth(R * 0.6, xt - d * (croc ? 0.45 : 0.6), jl + gape, jl + gape, croc ? 9 : 7, true, Math.max(0.5, d * (croc ? 0.15 : 0.15)));
      ctx.fillStyle = dark; ell(ctx, xt - d * (croc ? 0.25 : 0.45), -d * (croc ? 0.35 : 0.45), Math.max(0.4, d * 0.1), Math.max(0.3, d * 0.06), 0); // nostril
      ctx.strokeStyle = dark; ctx.lineWidth = Math.max(0.4, d * 0.06); ctx.beginPath(); ctx.moveTo(R * 0.4, jl); ctx.lineTo(xt - d * 0.1, jl); ctx.stroke(); // the lips
    }
  }
  // ---- a cormorant's bill (species.js: look.bill), in the head's frame like the others: long, slender
  // and straight, the same depth nearly to the end, where the upper half ends in a sharp hook (the nail)
  // that comes down over the tip of the lower one. The upper half is the genes' colour with a darker
  // ridge along the top and a groove down its side; the lower half is paler. At its base, bare skin
  // (yellow, in a great cormorant) runs back under the eye and down the throat, and the gape runs
  // back under the eye too.
  function drawCormorantBill(ctx, P, c, R, x0, xt, BD, gape) {
    const L = xt - x0, ol = ctx.olPass, xn = xt - L * 0.12; // xn: where the nail starts
    const drop = (x) => gape * Math.max(0, (x - x0) / L); // an open bill: the lower half swings down from its base
    // the bare skin at the base: the lores in front of the eye, and the throat under the bill
    if (c.gape) {
      ctx.fillStyle = c.gape; ctx.beginPath();
      ctx.moveTo(x0 + R * 0.05, -BD * 0.5);
      ctx.quadraticCurveTo(R * 0.52, -R * 0.42, R * 0.3, -R * 0.12);
      ctx.quadraticCurveTo(R * 0.02, R * 0.12, R * 0.08, R * 0.5);
      ctx.quadraticCurveTo(R * 0.3, R * 0.72, x0 + L * 0.2, BD * 0.6 + drop(x0 + L * 0.2) * 0.6);
      ctx.lineTo(x0, BD * 0.3); ctx.closePath(); ctx.fill();
    }
    // the lower half: slender, nearly as deep at the end as at the base, its blunt tip under the hook
    ctx.fillStyle = c.billLow || c.beakDark; ctx.beginPath();
    ctx.moveTo(x0 - R * 0.1, BD * 0.06);
    ctx.lineTo(xt - L * 0.09, BD * 0.06 + drop(xt - L * 0.09));
    ctx.quadraticCurveTo(xt - L * 0.04, BD * 0.12 + drop(xt), xt - L * 0.075, BD * 0.34 + drop(xt - L * 0.075));
    ctx.quadraticCurveTo(x0 + L * 0.55, BD * 0.44 + drop(x0 + L * 0.55), x0 + L * 0.12, BD * 0.6 + drop(x0 + L * 0.12));
    ctx.lineTo(x0 - R * 0.08, BD * 0.64); ctx.closePath(); ctx.fill();
    // the upper half: a straight ridge, a little hollow in the middle, then the nail hooked down over the tip
    ctx.fillStyle = c.beak; ctx.beginPath();
    ctx.moveTo(x0 - R * 0.1, -BD * 0.62);
    ctx.quadraticCurveTo(x0 + L * 0.45, -BD * 0.5, xn, -BD * 0.45);
    ctx.quadraticCurveTo(xt + L * 0.055, -BD * 0.52, xt - L * 0.012, BD * 0.56); // over the nail and down to the point
    ctx.quadraticCurveTo(xt - L * 0.03, BD * 0.14, xt - L * 0.1, BD * 0.07); // the inside of the hook
    ctx.lineTo(x0 - R * 0.1, BD * 0.1); ctx.closePath(); ctx.fill();
    if (ol) return; // (the rest lies inside the bill)
    // the darker ridge along the top, and the nail a shade paler, as a cormorant's is
    ctx.strokeStyle = c.beakDark; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(0.3, BD * 0.13);
    ctx.beginPath(); ctx.moveTo(x0, -BD * 0.54); ctx.quadraticCurveTo(x0 + L * 0.45, -BD * 0.43, xn, -BD * 0.39); ctx.stroke();
    ctx.fillStyle = 'rgba(255,248,230,0.12)'; ctx.beginPath();
    ctx.moveTo(xn, -BD * 0.45); ctx.quadraticCurveTo(xt + L * 0.055, -BD * 0.52, xt - L * 0.012, BD * 0.56);
    ctx.quadraticCurveTo(xt - L * 0.03, BD * 0.14, xt - L * 0.1, BD * 0.07); ctx.lineTo(xn, BD * 0.07); ctx.closePath(); ctx.fill();
    // the corner of the mouth: the gape runs back under the eye
    ctx.strokeStyle = 'rgba(35,49,74,0.5)'; ctx.lineWidth = Math.max(0.25, BD * 0.09);
    ctx.beginPath(); ctx.moveTo(R * 0.3, BD * 0.14); ctx.lineTo(x0 + L * 0.04, BD * 0.08); ctx.stroke();
  }
  // A sail along the back (genome.js: sail), in the torso's frame (-y is the back): skin stretched over
  // long spines, highest in the middle, coloured like a comb.
  function drawSail(ctx, P, c, rx, ry) {
    const xa = -rx * 0.8, xb = rx * 0.55, base = -ry * 0.55, H = Math.max(3, P.TD * 1.15), n = 10, tops = [];
    for (let i = 0; i <= n; i++) { const u = i / n; tops.push([xa + (xb - xa) * u, base - H * Math.pow(Math.sin(Math.PI * u), 0.8) * (0.9 + 0.1 * Math.sin(u * 17))]); }
    ctx.fillStyle = c.comb; ctx.beginPath(); ctx.moveTo(xa, base);
    for (const [x, y] of tops) ctx.lineTo(x, y);
    ctx.lineTo(xb, base); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(35,49,74,0.32)'; ctx.lineWidth = Math.max(0.5, P.TD * 0.04); ctx.lineCap = 'round';
    ctx.beginPath(); for (const [x, y] of tops.slice(1, -1)) { ctx.moveTo(x, base); ctx.lineTo(x, y - H * 0.04); } ctx.stroke();
  }
  // Head in its own frame: +x is the beak direction, +y is the chin side.
  function drawHead(ctx, P, c, o, pose, cl) {
    const R = P.HR, bare = P.sw.bare, eyeState = pose.eye || '', open = (pose.beakOpen || 0);
    const headCol = bare || P.bareHead > 0.5 ? c.skin : c.head;
    // behind the head: comb, crest, tufts, wattles, long hair
    if (P.comb > 0.12 && !P.person) {
      const cs = P.comb;
      ctx.fillStyle = c.comb; ctx.strokeStyle = c.comb; ctx.lineJoin = 'round'; ctx.lineWidth = R * 0.14;
      if (P.combType === 'single') {
        for (let i = 0; i < 4; i++) {
          const bx = R * (0.72 - i * 0.42);
          ctx.beginPath(); ctx.moveTo(bx - R * 0.3, -R * 0.55); ctx.lineTo(bx + R * 0.3, -R * 0.55);
          ctx.lineTo(bx - R * 0.06, -R * (0.8 + 0.8 * cs * (1 - 0.2 * Math.abs(i - 1.2)))); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else if (P.combType === 'rose') {
        ell(ctx, R * 0.1, -R * 0.94, R * 0.75 * cs + R * 0.1, R * 0.28 * cs + R * 0.08, 0);
        tri(ctx, -R * 0.4, -R * 1.05, -R * 0.4, -R * 0.75, -R * (0.9 + 0.5 * cs), -R * 1.0);
      } else if (P.combType === 'pea') {
        for (let i = 0; i < 3; i++) circ(ctx, R * (0.55 - i * 0.4), -R * 0.98, R * (0.14 + 0.1 * cs));
      } else if (P.combType === 'knob') circ(ctx, R * 0.72, -R * 0.62, R * (0.22 + 0.3 * cs));
      else {
        ctx.beginPath(); ctx.moveTo(R * 0.75, -R * 0.45); ctx.lineTo(R * 0.05, -R * (1.0 + 1.2 * cs)); ctx.lineTo(-R * 0.65, -R * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    if (P.sw.earTuft && !P.person) {
      ctx.fillStyle = c.head;
      tri(ctx, -R * 0.6, -R * 0.65, -R * 0.2, -R * 1.75, R * 0.05, -R * 0.8);
      tri(ctx, R * 0.2, -R * 0.82, R * 0.55, -R * 1.7, R * 0.78, -R * 0.55);
    }
    if (P.crest > 0.3 && !P.person) {
      const n = 3 + Math.round(P.crest * 2);
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 - 0.35 - i * 0.3, len = R * (0.7 + 1.7 * P.crest) * (1 - i * 0.08);
        ctx.fillStyle = i % 2 && P.sheen > 0.5 ? c.accent : c.head;
        ell(ctx, -R * 0.1 + Math.cos(a) * len * 0.45, -R * 0.6 + Math.sin(a) * len * 0.45, len / 2, R * 0.17, a);
      }
    }
    if (P.person && P.crest > 0.7) { ctx.fillStyle = c.hair; ell(ctx, -R * 0.72, R * 0.55, R * 0.48, R * (0.5 + P.crest), 0.1); }
    if (P.wattle > 0.2 && !P.person) { ctx.fillStyle = c.comb; ell(ctx, R * 0.42, R * 0.95, R * 0.22 * P.wattle + R * 0.05, R * 0.55 * P.wattle + R * 0.1, 0.15); }
    ctx.fillStyle = headCol; circ(ctx, 0, 0, R);
    if (P.look && !ctx.olPass) { // a great cormorant's face: a white cheek and throat (the bare skin at the bill comes with the bill)
      if (P.look.cheek) {
        ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.clip();
        ctx.fillStyle = c.cheek; ell(ctx, R * 0.0, R * 0.62, R * 0.88, R * 0.6, -0.25);
        ctx.restore();
      }
      if (P.look.gape && P.billKind !== 'cormorant') { ctx.fillStyle = c.gape; ell(ctx, R * 0.42, R * 0.12, R * 0.34, R * 0.26, 0.2); }
    }
    if (P.person && P.crest > 0.3) {
      ctx.fillStyle = c.hair; ctx.beginPath(); ctx.arc(0, 0, R * 1.07, -Math.PI / 2 + 0.75, -Math.PI - 0.5, true); ctx.closePath(); ctx.fill();
    }
    // beak, or a nose and mouth
    const BL = P.BL, BD = P.BD, hk = P.hook, x0 = R * 0.55, xt = R * 0.85 + BL, gape = open * (BL * 0.3 + R * 0.25);
    if (P.hasBeak && P.billKind === 'cormorant') drawCormorantBill(ctx, P, c, R, x0, xt, BD, gape);
    else if (P.hasBeak && P.shape && P.shape !== 'plain') drawShapedBill(ctx, P, c, R, x0, xt, BD, gape, headCol);
    else if (P.hasBeak) {
      if (P.pouch > 0.4) {
        ctx.fillStyle = c.beakDark; ctx.beginPath(); ctx.moveTo(x0, BD * 0.3);
        ctx.quadraticCurveTo((x0 + xt) / 2, BD * 0.3 + BL * 0.55 * P.pouch, xt - BD * 0.3, BD * 0.25); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = c.beakDark;
      if (P.flat > 0.5) {
        tri(ctx, x0, BD * 0.12, xt - BD * 0.5, BD * 0.32 + gape, x0, BD * 0.58 + gape * 0.5);
        ctx.fillStyle = c.beak;
        ctx.beginPath(); ctx.moveTo(x0, -BD * 0.5); ctx.lineTo(xt - BD * 0.45, -BD * 0.46);
        ctx.quadraticCurveTo(xt + BD * 0.2, -BD * 0.1, xt - BD * 0.12, BD * 0.26); ctx.lineTo(x0, BD * 0.2); ctx.closePath(); ctx.fill();
      } else {
        tri(ctx, x0, BD * 0.1, x0 + (xt - x0) * (0.92 - 0.3 * hk), BD * 0.22 + gape, x0 - R * 0.05, BD * 0.62 + gape * 0.4);
        ctx.fillStyle = c.beak;
        ctx.beginPath(); ctx.moveTo(x0, -BD * 0.62);
        ctx.quadraticCurveTo(x0 + (xt - x0) * 0.7, -BD * (0.62 + 0.25 * hk), xt, BD * (0.75 * hk - 0.05));
        ctx.lineTo(x0, BD * 0.18); ctx.closePath(); ctx.fill();
      }
      if (P.sw.teeth) {
        ctx.fillStyle = WHITE;
        const n = 5, y0 = BD * 0.18, y1 = BD * (0.75 * hk - 0.05), tw = Math.max(0.5, BL * 0.07);
        for (let i = 0; i < n; i++) {
          const u = 0.15 + 0.7 * i / (n - 1), x = x0 + (xt - x0) * u, y = y0 + (y1 - y0) * u;
          tri(ctx, x - tw, y - tw * 0.2, x + tw, y - tw * 0.2, x, y + tw * 2.2);
        }
      }
    } else {
      ctx.fillStyle = c.skinDark; tri(ctx, R * 0.9, -R * 0.12, R * 1.28, R * 0.2, R * 0.88, R * 0.3);
      if (open > 0.3) { ctx.fillStyle = INK; ell(ctx, R * 0.62, R * 0.52, R * 0.2, R * 0.2 * open + R * 0.06, 0); }
      else seg(ctx, R * 0.45, R * 0.52, R * 0.85, R * 0.5, R * 0.09, INK);
      if (P.sw.teeth) { ctx.fillStyle = WHITE; tri(ctx, R * 0.6, R * 0.5, R * 0.72, R * 0.5, R * 0.66, R * 0.72); }
    }
    // eye
    let ex = R * 0.28, ey = -R * 0.18, er = clamp(R * 0.34 * P.eye, R * 0.14, R * 0.72);
    if (P.sw.cyclops) { ex = R * 0.36; ey = -R * 0.05; er = Math.min(R * 0.8, er * 1.5); }
    if (P.person) er *= 0.8;
    if (P.dummy && eyeState !== 'ko') { // a rag doll's eye: a button sewn on
      ctx.fillStyle = '#3b2a1a'; circ(ctx, ex, ey, er); ctx.fillStyle = '#6b4f33'; circ(ctx, ex, ey, er * 0.72);
      ctx.fillStyle = '#3b2a1a'; for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) circ(ctx, ex + dx * er * 0.24, ey + dy * er * 0.24, er * 0.11);
    } else if (eyeState === 'ko') {
      seg(ctx, ex - er * 0.8, ey - er * 0.8, ex + er * 0.8, ey + er * 0.8, er * 0.36, INK);
      seg(ctx, ex - er * 0.8, ey + er * 0.8, ex + er * 0.8, ey - er * 0.8, er * 0.36, INK);
    } else if (eyeState === 'blink' || eyeState === 'sleep') {
      seg(ctx, ex - er * 0.9, ey + er * 0.1, ex + er * 0.9, ey + er * 0.1, er * 0.34, INK);
    } else if (!ctx.olPass || Math.hypot(ex, ey) + er > R) { // (an eye inside the head needs no outline)
      ctx.fillStyle = P.t.eyeTone > 0.75 ? c.iris : WHITE; circ(ctx, ex, ey, er);
      ctx.fillStyle = INK; circ(ctx, ex + er * 0.18, ey, er * (eyeState === 'scared' ? 0.3 : 0.55));
      ctx.fillStyle = WHITE; circ(ctx, ex + er * 0.32, ey - er * 0.26, er * 0.16);
      if (eyeState === 'angry') { ctx.fillStyle = INK; tri(ctx, ex - er * 1.25, ey - er * 1.35, ex + er * 1.35, ey - er * 0.3, ex + er * 0.6, ey - er * 1.3); }
    }
    if (o.acc && o.acc.face) drawFace(ctx, o.acc.face, P, R, ex, ey, er);
    if (o.hood) drawFalconHood(ctx, R, o.hood.leather, o.hood.plume); // a bird of prey's own hood, when it is on
    const hat = o.hat || (cl && cl.hat);
    if (hat) { drawHat(ctx, hat, R); drawHat2(ctx, hat, R); }
  }

  function drawNeckHead(ctx, P, pose, c, o, cl, bodyCol, rot, scale) {
    const f = pose.f, n = pose.neck.length;
    const bx = pose.cx, by = pose.cy;
    const pts = [bx, by];
    const cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i < n; i += 2) {
      const dx = (pose.neck[i] - bx) * scale, dy = (pose.neck[i + 1] - by) * scale;
      pts.push(bx + dx * cr - dy * sr, by + dx * sr + dy * cr);
    }
    const m = pts.length, hx = pts[m - 2], hy = pts[m - 1];
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = P.sw.bare || P.bareHead > 0.5 ? c.skin : P.hackle && c.hackle ? c.hackle : bodyCol; ctx.lineWidth = P.person ? Math.min(P.NT, P.HR * 0.95) : P.NT * (P.hackle ? 1.25 : 1);
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < m; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.stroke();
    if (!P.sw.bare && P.bareHead <= 0.5 && m >= 6) { // head-coloured top of the neck
      ctx.strokeStyle = c.head; ctx.beginPath(); ctx.moveTo((pts[m - 4] + hx) / 2, (pts[m - 3] + hy) / 2); ctx.lineTo(hx, hy); ctx.stroke();
    }
    if (P.sheen > 0.5 && !P.sw.bare && m >= 4) {
      const ax = pts[m - 4], ay = pts[m - 3];
      ctx.strokeStyle = c.accent; ctx.lineCap = 'butt'; ctx.beginPath();
      ctx.moveTo(ax + (hx - ax) * 0.25, ay + (hy - ay) * 0.25); ctx.lineTo(ax + (hx - ax) * 0.6, ay + (hy - ay) * 0.6); ctx.stroke(); ctx.lineCap = 'round';
    }
    if (o.acc && o.acc.neck && scale === 1 && m >= 4) { // low on the neck, where it meets the shoulders: before the head, which sits on top
      let len = 0; for (let i = 2; i < m; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
      let left = Math.min(len * (P.person ? 0.15 : 0.3), Math.max(0, len - P.HR * 0.9)), i = 2;
      while (i < m - 2) { const d = Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]); if (d >= left) break; left -= d; i += 2; }
      const qx = pts[i - 2], qy = pts[i - 1], dx = pts[i] - qx, dy = pts[i + 1] - qy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, left / d);
      const neckW = P.person ? Math.min(P.NT, P.HR * 0.95) : P.NT;
      drawNeckAcc(ctx, o.acc.neck, qx + dx * k, qy + dy * k, dx, dy, Math.max(neckW, P.HR * 0.45), f);
    }
    ctx.save();
    ctx.translate(hx, hy); ctx.rotate(pose.headAng + rot); if (f < 0) ctx.scale(1, -1);
    drawHead(ctx, P, c, o, pose, cl);
    ctx.restore();
  }

  // ---- the two mutants from the BFC vault (phenotype.js: mutant). Drawn from the same pose as any
  // bird (hind end, chest, legs, wing), so they walk, fight and tumble like one. In a silhouette (c is
  // not P.css) every colour is the silhouette's.
  const ROAST = { skin: '#c9772f', dark: '#8c4a1b', deep: '#6a3412', shine: '#f4b766', herb: '#56652a', pepper: '#3b2414', hole: '#4a1d0c', bone: '#efe4cc', boneDk: '#c9b48c' };
  const BUCKET = { red: '#c8202e', redDk: '#981824', white: '#f7f2e6', whiteDk: '#ddd3bf', nug: '#d9a441', nugDk: '#a8701f', nugLt: '#f2cd78', goo: '#8be04e' };
  // How far the body is tipped from the way it stands at rest (facing-relative: + is chest down).
  function restTip(P, pose) {
    if (P._restAng === undefined) { const p0 = RB.pose.animPose(P, { x: 0, y: 0, f: 1, time: 0, speed: 0 }); P._restAng = Math.atan2(p0.cy - p0.hy, p0.cx - p0.hx); }
    let a = Math.atan2(pose.cy - pose.hy, (pose.cx - pose.hx) * pose.f) - P._restAng;
    while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU;
    return a;
  }
  function drawMutant(ctx, P, pose, o, c) {
    const real = c === P.css, K = (pal, k) => (real ? pal[k] : c.body);
    if (P.mutant === 'roast') drawRoast(ctx, P, pose, real, (k) => K(ROAST, k));
    else drawBucket(ctx, P, pose, real, (k) => K(BUCKET, k));
  }
  // A drumstick leg: the meat on the thigh and the top of the shin, then the bare bone and its knob (no foot).
  function drumstick(ctx, P, leg, f, far, col) {
    const l1 = P.LL * (1 - P.shin), l2 = P.LL * P.shin;
    const k = RB.pose.knee(leg.ax, leg.ay, leg.fx, leg.fy, l1, l2, f);
    const mx = k.x + (leg.fx - k.x) * 0.38, my = k.y + (leg.fy - k.y) * 0.38, w = Math.max(1.4, P.LT);
    const kx = leg.fx, ky = leg.fy - w * 0.9;
    seg(ctx, mx, my, kx, ky, w * 1.15, col(far ? 'boneDk' : 'bone'));
    ctx.fillStyle = col(far ? 'boneDk' : 'bone'); circ(ctx, kx - w * 0.55, ky + w * 0.25, w * 0.85); circ(ctx, kx + w * 0.55, ky + w * 0.25, w * 0.85); // the knob
    // the meat: a fat teardrop from the hip down past the knee
    const ang = Math.atan2(my - leg.ay, mx - leg.ax), len = Math.hypot(mx - leg.ax, my - leg.ay), fat = Math.max(w * 2.6, P.TD * 0.32);
    ctx.save(); ctx.translate(leg.ax, leg.ay); ctx.rotate(ang);
    ctx.fillStyle = col(far ? 'dark' : 'skin');
    ctx.beginPath(); ctx.moveTo(-fat * 0.3, 0); ctx.bezierCurveTo(-fat * 0.3, -fat * 0.75, len * 0.6, -fat * 0.7, len + w * 0.6, -w * 0.5);
    ctx.lineTo(len + w * 0.6, w * 0.5); ctx.bezierCurveTo(len * 0.6, fat * 0.7, -fat * 0.3, fat * 0.75, -fat * 0.3, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col('shine'); ctx.globalAlpha *= far ? 0.25 : 0.5; ell(ctx, len * 0.3, -fat * 0.28, len * 0.22, fat * 0.12, 0); ctx.globalAlpha /= far ? 0.25 : 0.5;
    ctx.restore();
  }
  // A bare roasted wing held up and back: from the shoulder it rises behind the back, bends at the
  // elbow and the forewing points back towards the tail, the crispy tip hanging down. Angles are
  // worked out facing forward (ROAST_SLOPE undoes the body's standing slope, so the wings stay
  // swept back however the body is drawn), and it swings further back as the pose's wing opens.
  const ROAST_SLOPE = -0.62;
  function roastWing(ctx, P, rx, ry, lift, far, col) {
    const L0 = Math.max(P.WL, P.TL * 0.55), L = (P.mutant ? L0 : Math.min(L0, P.TL * 0.85)) * 0.6, w = Math.max(2, P.TD * 0.17); // the suit's wings stay roast-sized on a big-winged wearer
    ctx.save(); ctx.translate(rx * 0.12, -ry * (far ? 0.42 : 0.3));
    ctx.rotate(-ROAST_SLOPE); // now +x is forward, -y is up
    ctx.rotate(-1.62 - lift * 0.5 + (far ? -0.2 : 0)); // the upper wing: up and back
    ctx.fillStyle = col(far ? 'dark' : 'skin');
    ell(ctx, L * 0.5, 0, L * 0.58, w, 0);
    ctx.translate(L, 0); ctx.rotate(-1.15 - lift * 0.25); // the elbow: the forewing folds back towards the tail
    ell(ctx, L * 0.42, 0, L * 0.5, w * 0.8, 0);
    ctx.translate(L * 0.86, 0); ctx.rotate(-0.45); // the crispy tip, hanging back and down
    ctx.fillStyle = col(far ? 'deep' : 'dark'); ell(ctx, L * 0.18, 0, L * 0.24, w * 0.55, 0);
    ctx.restore();
  }
  // suit (optional): the roast chicken suit on a creature (drawRoastSuit) - { back, tail, head(sx, sy) }.
  // Where the mutant has its open cavity and a wisp of steam, the suit has a collar, and head() draws
  // the wearer's own neck and head out of it (sx, sy: the collar).
  function drawRoast(ctx, P, pose, real, col, suit) {
    const f = pose.f, hx = pose.hx, hy = pose.hy, cx = pose.cx, cy = pose.cy;
    const aF = ROAST_SLOPE + restTip(P, pose) * 0.85, mx = (hx + cx) / 2, my = (hy + cy) / 2 - P.TD * 0.12; // breast up, like a roast on the platter stood on end
    const TL = P.TL, TD = P.TD, ry = TD * 0.74, rx = TL * 0.42 + TD * 0.26, lift = clamp(0.45 + (pose.wing || 0), 0, 1.4);
    const frame = () => { ctx.translate(mx, my); ctx.scale(f, 1); ctx.rotate(aF); };
    const toWorld = (qx, qy) => [mx + f * (qx * Math.cos(aF) - qy * Math.sin(aF)), my + qx * Math.sin(aF) + qy * Math.cos(aF)];
    ctx.save(); frame(); roastWing(ctx, P, rx, ry, lift, true, col); ctx.restore();
    for (const leg of pose.legs) if (leg.side === 1) drumstick(ctx, P, leg, f, true, col);
    if (suit && suit.tail) { const q = toWorld(-rx * 0.98, -ry * 0.05); drawTailAcc(ctx, suit.tail, q[0], q[1], f, Math.max(TD * 0.6, 4)); } // on the parson's nose
    ctx.save(); frame();
    if (suit && suit.back) drawBackAcc(ctx, suit.back, rx, ry, true);
    // the body: plump, glossy, golden brown, a little darker round the edge
    ctx.fillStyle = col('dark'); ell(ctx, 0, 0, rx, ry, 0);
    ctx.fillStyle = col('skin'); ell(ctx, -rx * 0.04, -ry * 0.06, rx * 0.92, ry * 0.86, 0);
    ctx.fillStyle = col('dark'); ell(ctx, -rx * 0.98, -ry * 0.05, TD * 0.16, TD * 0.13, 0); // the parson's nose
    if (real) {
      ctx.fillStyle = col('shine'); ctx.globalAlpha *= 0.55; ell(ctx, -rx * 0.1, -ry * 0.48, rx * 0.5, ry * 0.18, -0.08); ctx.globalAlpha /= 0.55;
      const r = new Rng(91);
      for (let i = 0; i < 26; i++) { const a = r.range(0, TAU), d = Math.sqrt(r.next()) * 0.82; ctx.fillStyle = i % 3 ? col('pepper') : col('herb'); circ(ctx, Math.cos(a) * d * rx, Math.sin(a) * d * ry, TD * r.range(0.018, 0.035)); }
      ctx.strokeStyle = col('deep'); ctx.lineWidth = Math.max(0.6, TD * 0.035); ctx.lineCap = 'round'; // the trussing marks
      ctx.beginPath(); ctx.moveTo(-rx * 0.2, ry * 0.55); ctx.quadraticCurveTo(rx * 0.05, ry * 0.3, rx * 0.3, ry * 0.58); ctx.stroke();
    }
    if (suit) {
      if (suit.back) drawBackAcc(ctx, suit.back, rx, ry, false);
      // the collar: a rolled rim of golden skin round the opening the wearer's neck comes out of
      const cr = Math.max(TD * 0.2, P.NT * 0.62);
      ctx.fillStyle = col('deep'); ell(ctx, rx * 0.74, -ry * 0.5, cr * 1.1, cr * 0.8, 0.6);
      ctx.fillStyle = col('dark'); ell(ctx, rx * 0.72, -ry * 0.47, cr * 0.9, cr * 0.6, 0.6);
      ctx.restore();
      const q = toWorld(rx * 0.76, -ry * 0.54);
      suit.head(q[0], q[1]);
    } else {
      // where the neck was: an open cavity at the top of the breast, and a wisp of steam
      ctx.fillStyle = col('deep'); ell(ctx, rx * 0.74, -ry * 0.5, TD * 0.2, TD * 0.15, 0.6);
      ctx.fillStyle = col('hole'); ell(ctx, rx * 0.76, -ry * 0.52, TD * 0.13, TD * 0.09, 0.6);
      ctx.restore();
    }
    if (real && !suit) {
      const T = now(), q = toWorld(rx * 0.74, -ry * 0.5), sx = q[0], sy = q[1];
      ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(0.8, TD * 0.05); ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        const ph = (T * 0.7 + i * 0.5) % 1;
        ctx.globalAlpha = 0.35 * (1 - ph);
        ctx.beginPath(); ctx.moveTo(sx, sy - TD * 0.1 - ph * TD * 0.8);
        ctx.quadraticCurveTo(sx + TD * 0.15 * Math.sin(T * 3 + i), sy - TD * 0.4 - ph * TD * 0.8, sx - TD * 0.05, sy - TD * 0.7 - ph * TD * 0.8); ctx.stroke();
      }
      ctx.restore();
    }
    for (const leg of pose.legs) if (leg.side === 0) drumstick(ctx, P, leg, f, false, col);
    ctx.save(); frame(); roastWing(ctx, P, rx, ry, lift, false, col); ctx.restore();
  }
  // ---- the roast chicken suit (items.js: roastsuit, the Project Eternal Crispy feat's prize). A
  // full-body piece: whoever wears it is drawn as the roast chicken (its body, drumstick legs and bare
  // wings, no tail), but with its own neck and head out of the collar where the mutant has nothing.
  // Hat, face and neck pieces still show, and back and tail ones; the feet are bones, so no shoes.
  function drawRoastSuit(ctx, P, pose, o, c) {
    const real = c === P.css, acc = real && o.acc ? o.acc : {}, oo = real ? o : Object.assign({}, o, { acc: null });
    const cl = o.clothes && real ? o.clothes : null, bodyCol = P.sw.bare ? c.skin : c.body;
    drawRoast(ctx, P, pose, real, (k) => (real ? ROAST[k] : c.body), { back: acc.back, tail: acc.tail, head: (sx, sy) => {
      if (P.twoHeads) suitNeckHead(ctx, P, pose, c, oo, cl, bodyCol, -pose.f * 0.55, 0.92, sx, sy);
      suitNeckHead(ctx, P, pose, c, oo, cl, bodyCol, P.twoHeads ? pose.f * 0.12 : 0, 1, sx, sy);
    } });
  }
  // A neck from the suit's collar (sx, sy) to where the pose puts the head (as drawNeckHead: the neck's
  // end turned by rot and scaled about the chest), bowed the way the pose's own neck bends; then the head.
  function suitNeckHead(ctx, P, pose, c, o, cl, bodyCol, rot, scale, sx, sy) {
    const f = pose.f, n = pose.neck.length, bx = pose.cx, by = pose.cy, cr = Math.cos(rot), sr = Math.sin(rot);
    const at = (i) => { const dx = (pose.neck[i] - bx) * scale, dy = (pose.neck[i + 1] - by) * scale; return [bx + dx * cr - dy * sr, by + dx * sr + dy * cr]; };
    const h = at(n - 2), mid = at(Math.floor(n / 4) * 2), hx = h[0], hy = h[1];
    const kx = (mid[0] + (sx - bx) * 0.5 + (sx + hx) / 2) / 2, ky = (mid[1] + (sy - by) * 0.5 + (sy + hy) / 2) / 2; // the bend
    const q = (t) => [(1 - t) * (1 - t) * sx + 2 * (1 - t) * t * kx + t * t * hx, (1 - t) * (1 - t) * sy + 2 * (1 - t) * t * ky + t * t * hy];
    const w = P.person ? Math.min(P.NT, P.HR * 0.95) : P.NT * (P.hackle ? 1.25 : 1);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = w;
    ctx.strokeStyle = P.sw.bare || P.bareHead > 0.5 ? c.skin : P.hackle && c.hackle ? c.hackle : bodyCol;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(kx, ky, hx, hy); ctx.stroke();
    if (!P.sw.bare && P.bareHead <= 0.5) { // head-coloured top of the neck
      const a = q(0.72), b = q(0.86);
      ctx.strokeStyle = c.head; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(b[0], b[1], hx, hy); ctx.stroke();
    }
    if (o.acc && o.acc.neck && scale === 1) { // just above the collar
      const t = 0.25, p = q(t), dx = 2 * (1 - t) * (kx - sx) + 2 * t * (hx - kx), dy = 2 * (1 - t) * (ky - sy) + 2 * t * (hy - ky);
      drawNeckAcc(ctx, o.acc.neck, p[0], p[1], dx, dy, Math.max(w, P.HR * 0.45), f);
    }
    ctx.save();
    ctx.translate(hx, hy); ctx.rotate(pose.headAng + rot); if (f < 0) ctx.scale(1, -1);
    drawHead(ctx, P, c, o, pose, cl);
    ctx.restore();
  }
  // The nugget bucket: a striped bucket standing upright on stubby nugget legs, a heap of nuggets on
  // top (two of them peeking out with eyes), a little green goo down the side. It leans into a slam.
  function drawBucket(ctx, P, pose, real, col) {
    const f = pose.f, hx = pose.hx, hy = pose.hy, cx = pose.cx, cy = pose.cy;
    const tilt = f * (restTip(P, pose) + clamp(pose.wing || 0, 0, 1) * 0.35); // upright at rest, tipping as the body does; leaning into a slam
    const mx = (hx + cx) / 2, my = (hy + cy) / 2, TL = P.TL, TD = P.TD;
    const W = Math.max(TL * 0.95, TD * 1.1), H = TD * 1.35, w0 = W * 0.74, base = TD * 0.42, lw = Math.max(1.6, P.LT * 2.1);
    // the legs: short and thick, nugget-crumbed, with round nugget feet
    const leg1 = (leg, far) => {
      ctx.strokeStyle = col(far ? 'nugDk' : 'nug'); ctx.lineWidth = lw; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(leg.ax, leg.ay); ctx.lineTo(leg.fx, leg.fy - lw * 0.4); ctx.stroke();
      ctx.fillStyle = col(far ? 'nugDk' : 'nug'); ell(ctx, leg.fx + f * lw * 0.35, leg.fy - lw * 0.35, lw * 0.85, lw * 0.5, 0);
      if (real && !far) { ctx.fillStyle = col('nugDk'); for (let i = 1; i < 4; i++) circ(ctx, leg.ax + (leg.fx - leg.ax) * i / 4 + (i % 2 ? 1 : -1) * lw * 0.15, leg.ay + (leg.fy - leg.ay) * i / 4, lw * 0.09); }
    };
    for (const leg of pose.legs) if (leg.side === 1) leg1(leg, true);
    for (const leg of pose.legs) if (leg.side === 0) leg1(leg, false);
    ctx.save(); ctx.translate(mx, my + base); ctx.rotate(tilt);
    // the heap of nuggets above the rim (drawn first, the rim covers their bottoms)
    const r = new Rng(37), nug = (x, y, s, rot) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = col('nugDk'); ctx.beginPath(); ctx.ellipse(0, s * 0.08, s * 1.05, s * 0.78, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = col('nug'); ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(-s * 0.9, -s * 0.8, -s * 0.1, -s * 0.72); ctx.quadraticCurveTo(s * 0.9, -s * 0.85, s * 0.98, -s * 0.05); ctx.quadraticCurveTo(s * 0.7, s * 0.66, 0, s * 0.6); ctx.quadraticCurveTo(-s * 0.85, s * 0.6, -s, 0); ctx.fill();
      if (real) { ctx.fillStyle = col('nugLt'); ell(ctx, -s * 0.25, -s * 0.38, s * 0.35, s * 0.14, -0.2); ctx.fillStyle = col('nugDk'); for (let i = 0; i < 4; i++) circ(ctx, r.range(-0.6, 0.6) * s, r.range(-0.3, 0.4) * s, s * 0.07); }
      ctx.restore();
    };
    const ns = W * 0.17, top = -H;
    const heap = [[-0.3, -0.05, 1, 0.3], [0.28, -0.08, 1.05, -0.4], [0, -0.32, 1.1, 0.1], [-0.08, 0.05, 0.95, 0.9], [0.36, 0.08, 0.9, 0.2], [-0.38, 0.12, 0.9, -0.6], [0.12, -0.12, 0.95, 1.6]];
    for (const q of heap) nug(q[0] * W, top + q[1] * W - ns * 0.25, ns * q[2], q[3]);
    // two nuggets peek out with eyes (the mutant part), blinking now and then
    if (real) {
      const T = now(), blink = Math.sin(T * 1.7 + P.TL) > 0.96;
      for (const ex of [-0.06, 0.08]) {
        const x = ex * W + f * W * 0.06, y = top - W * 0.34;
        ctx.fillStyle = '#fffaf0'; ell(ctx, x, y, ns * 0.26, blink ? ns * 0.04 : ns * 0.3, 0);
        if (!blink) { ctx.fillStyle = INK; circ(ctx, x + f * ns * 0.09, y + ns * 0.04, ns * 0.13); }
      }
    }
    // the bucket: tapered, striped red and white, a rim on top and a badge on the front
    const side = (y) => w0 / 2 + (W / 2 - w0 / 2) * (y / top); // half-width at height y (0 = bottom)
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-w0 / 2, 0); ctx.lineTo(w0 / 2, 0); ctx.lineTo(W / 2, top); ctx.lineTo(-W / 2, top); ctx.closePath(); ctx.clip();
    ctx.fillStyle = col('white'); ctx.fillRect(-W / 2 - 2, top - 2, W + 4, -top + 4);
    const n = 7;
    for (let i = 0; i < n; i += 2) {
      const a0 = -1 + (2 * i + 1) / n - 1 / n, a1 = a0 + 2 / n;
      ctx.fillStyle = col('red'); ctx.beginPath(); ctx.moveTo(a0 * w0 / 2, 0); ctx.lineTo(a1 * w0 / 2, 0); ctx.lineTo(a1 * W / 2, top); ctx.lineTo(a0 * W / 2, top); ctx.closePath(); ctx.fill();
    }
    if (real) { ctx.fillStyle = 'rgba(0,0,0,0.13)'; ctx.beginPath(); ctx.moveTo(w0 * 0.22, 0); ctx.lineTo(w0 / 2, 0); ctx.lineTo(W / 2, top); ctx.lineTo(W * 0.26, top); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = col('whiteDk'); ctx.fillRect(-side(top) - 1.5, top - TD * 0.07, side(top) * 2 + 3, TD * 0.14); // the rim
    ctx.fillStyle = col('redDk'); ctx.fillRect(-w0 / 2, -TD * 0.06, w0, TD * 0.06); // the foot band
    if (real) {
      const by = top * 0.5, br = Math.min(W * 0.2, -top * 0.22);
      ctx.fillStyle = col('white'); circ(ctx, f * W * 0.02, by, br);
      ctx.strokeStyle = col('redDk'); ctx.lineWidth = Math.max(0.6, br * 0.12); ctx.beginPath(); ctx.arc(f * W * 0.02, by, br * 0.86, 0, TAU); ctx.stroke();
      ctx.fillStyle = col('red'); ctx.font = 'bold ' + Math.max(4, br * 0.72).toFixed(1) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('BFC', f * W * 0.02, by + br * 0.04);
      // the goo: green, dribbling down from the rim
      const T = now(), gx = -f * W * 0.3, gl = TD * (0.35 + 0.08 * Math.sin(T * 1.3));
      ctx.fillStyle = col('goo'); ctx.beginPath(); ctx.moveTo(gx - TD * 0.1, top); ctx.lineTo(gx + TD * 0.1, top);
      ctx.quadraticCurveTo(gx + TD * 0.06, top + gl * 0.6, gx + TD * 0.04, top + gl); ctx.arc(gx, top + gl, TD * 0.045, 0, Math.PI); ctx.quadraticCurveTo(gx - TD * 0.06, top + gl * 0.5, gx - TD * 0.1, top); ctx.fill();
    }
    ctx.restore();
  }
  function drawPass(ctx, P, pose, o, c) {
    if (P.mutant) { drawMutant(ctx, P, pose, o, c); return; } // the BFC vault's roast chicken and nugget bucket
    const suit = o.acc && o.acc.body, o0 = o; // a full-body suit (the roast chicken suit) is drawn in place of the body
    const f = pose.f, hx = pose.hx, hy = pose.hy, cx = pose.cx, cy = pose.cy;
    const ang = Math.atan2(cy - hy, cx - hx), mx = (hx + cx) / 2, my = (hy + cy) / 2;
    const TL = P.TL, TD = P.TD, ry = TD / 2, rx = TL / 2 + TD * 0.22;
    const cl = o.clothes && c === P.css ? o.clothes : null;
    const acc = c === P.css && o.acc ? o.acc : {}, oo = c === P.css ? o : Object.assign({}, o, { acc: null });
    o = oo;
    const bodyCol = P.sw.bare ? c.skin : c.body;
    if (P.sw.glow && c === P.css) {
      ctx.save(); ctx.fillStyle = c.accent;
      ctx.globalAlpha *= 0.1; circ(ctx, mx, my, TL * 1.15); ctx.globalAlpha *= 1.3; circ(ctx, mx, my, TL * 0.8);
      ctx.restore();
    }
    if (P.blessed && c === P.css) { // Furacão's blessing: a faint golden halo, crackling now and then
      const T = now();
      ctx.save(); ctx.fillStyle = '#ffd65a'; ctx.globalAlpha *= 0.14 + 0.05 * Math.sin(T * 3); circ(ctx, mx, my, TL * 1.05); ctx.restore();
      if (Math.sin(T * 7.3 + mx * 0.01) > 0.55) {
        ctx.save(); ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = Math.max(0.6, TD * 0.035); ctx.lineCap = 'round'; ctx.globalAlpha *= 0.85;
        const a0 = (T * 2.1) % TAU, r0 = TL * 0.75;
        ctx.beginPath(); ctx.moveTo(mx + Math.cos(a0) * r0, my + Math.sin(a0) * r0 * 0.8);
        for (let k = 1; k <= 3; k++) ctx.lineTo(mx + Math.cos(a0 + k * 0.18) * (r0 + (k % 2 ? 1 : -1) * TD * 0.15), my + Math.sin(a0 + k * 0.18) * (r0 * 0.8 + (k % 2 ? -1 : 1) * TD * 0.12));
        ctx.stroke(); ctx.restore();
      }
    }
    if (suit === 'roastsuit') { drawRoastSuit(ctx, P, pose, o0, c); return; }
    drawWing(ctx, P, pose, c, true, mx, my, ang);
    for (const leg of pose.legs) if (leg.side === 1) drawLeg(ctx, P, leg, c, f, true, cl, bodyCol, acc.feet);
    if (pose.arms) drawArm(ctx, P, pose.arms[1], c, f, true, cl);
    drawTail(ctx, P, pose, c, bodyCol);
    if (acc.tail) drawTailAcc(ctx, acc.tail, hx, hy, f, Math.max(TD * 0.6, 4));
    // torso, in its own frame: +x towards the chest, +y the belly side
    ctx.save();
    ctx.translate(mx, my); ctx.rotate(ang); if (f < 0) ctx.scale(1, -1);
    if (acc.back) drawBackAcc(ctx, acc.back, rx, ry, true);
    if (P.sw.sail && !P.person && !cl) drawSail(ctx, P, c, rx, ry);
    if (cl || P.person) {
      // a person's trunk: rounded at the hips, square at the shoulders, which end where the neck begins
      const hw = TD * 0.475, x0 = -TL / 2 + TD * 0.1 - hw, x1 = TL / 2, rr0 = hw, rr1 = TD * 0.28;
      ctx.fillStyle = cl ? cl.shirt : bodyCol;
      ctx.beginPath(); ctx.moveTo(x1 - rr1, -hw); ctx.arcTo(x1, -hw, x1, -hw + rr1, rr1); ctx.lineTo(x1, hw - rr1); ctx.arcTo(x1, hw, x1 - rr1, hw, rr1);
      ctx.lineTo(x0 + rr0, hw); ctx.arc(x0 + rr0, 0, hw, Math.PI / 2, Math.PI * 1.5); ctx.closePath(); ctx.fill();
      if (cl && cl.tie) { // a black string tie, down the front from the collar
        ctx.fillStyle = INK; const ty = hw * 0.55;
        tri(ctx, x1, ty - TD * 0.06, x1, ty + TD * 0.06, x1 - TD * 0.12, ty);
        ctx.strokeStyle = INK; ctx.lineWidth = Math.max(0.6, TD * 0.035); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1 - TD * 0.1, ty); ctx.lineTo(x1 - TD * 0.62, ty + TD * 0.08); ctx.moveTo(x1 - TD * 0.1, ty); ctx.lineTo(x1 - TD * 0.6, ty - TD * 0.04); ctx.stroke();
      }
    } else {
      const chestR = ry * (0.9 + 0.16 * P.chest);
      ctx.fillStyle = bodyCol;
      ell(ctx, 0, 0, rx, ry, 0); circ(ctx, TL / 2 - TD * 0.1, ry * 0.08, chestR);
      if (!P.sw.bare && (P.belly > 0.25 || P.pattern !== 'solid') && !ctx.olPass) { // (all inside the body: no outline)
        ctx.save();
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.arc(TL / 2 - TD * 0.1, ry * 0.08, chestR, 0, TAU); ctx.clip();
        if (P.belly > 0.25) { ctx.fillStyle = c.belly; ell(ctx, TL * 0.1, ry * (1.15 - 0.55 * P.belly), rx * 0.95, ry * 0.9, 0); }
        const pat = patternData(P);
        ctx.fillStyle = c.pat; ctx.strokeStyle = c.pat;
        if (P.pattern === 'barred') {
          const st = TD * 0.28;
          for (let x = -rx; x < rx + ry; x += st) ctx.fillRect(x, -ry * 1.2, st * 0.4, ry * 2.6);
        } else if (P.pattern === 'speckled') {
          for (const d of pat.dots) circ(ctx, d[0] * rx, d[1] * ry, TD * 0.065 * d[2]);
        } else if (P.pattern === 'laced') {
          ctx.lineWidth = TD * 0.04; ctx.lineCap = 'butt';
          let row = 0;
          for (let y = -ry * 0.7; y < ry * 1.1; y += TD * 0.23, row++) {
            for (let x = -rx + (row % 2) * TD * 0.15; x < rx + ry; x += TD * 0.3) { ctx.beginPath(); ctx.arc(x, y, TD * 0.12, 0, Math.PI); ctx.stroke(); }
          }
        } else if (P.pattern === 'pied') {
          for (const b of pat.blobs) ell(ctx, b[0] * rx, b[1] * ry, b[2] * rx, b[2] * ry * 1.3, b[3]);
        }
        ctx.restore();
      }
    }
    if (P.hackle && c.hackle && !cl) drawCape(ctx, P, c, rx, ry);
    if (acc.back) drawBackAcc(ctx, acc.back, rx, ry, false);
    ctx.restore();
    for (const leg of pose.legs) if (leg.side === 0) drawLeg(ctx, P, leg, c, f, false, cl, bodyCol, acc.feet);
    if (P.twoHeads) drawNeckHead(ctx, P, pose, c, o, cl, bodyCol, -f * 0.55, 0.92);
    drawNeckHead(ctx, P, pose, c, o, cl, bodyCol, P.twoHeads ? f * 0.12 : 0, 1);
    drawWing(ctx, P, pose, c, false, mx, my, ang, c === P.css ? wingLine : 0);
    if (pose.arms) drawArm(ctx, P, pose.arms[0], c, f, false, cl);
    if (cl && cl.cane && pose.arms) drawCane(ctx, P, pose, f);
  }
  // The silver hackle's cape, in the torso's frame (+x the chest, -y the back): long silver feathers
  // falling from the neck over the shoulders and the top of the breast, each with a dark streak.
  function drawCape(ctx, P, c, rx, ry) {
    const x0 = rx * 0.62, y0 = -ry * 0.55; // where the neck leaves the body
    ctx.fillStyle = c.hackle;
    ctx.beginPath(); ctx.moveTo(x0 + rx * 0.3, y0 - ry * 0.25);
    ctx.quadraticCurveTo(x0 + rx * 0.42, y0 + ry * 0.55, x0 + rx * 0.08, y0 + ry * 1.05); // down the breast
    for (let i = 0; i <= 6; i++) { const k = i / 6, x = x0 + rx * 0.08 - k * rx * 0.85, y = y0 + ry * (1.05 - 0.75 * k); ctx.lineTo(x + rx * 0.05, y + ry * 0.14); ctx.lineTo(x - rx * 0.05, y); } // feather tips
    ctx.quadraticCurveTo(x0 - rx * 0.6, y0 - ry * 0.5, x0 + rx * 0.3, y0 - ry * 0.25);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.streak || c.bodyDark; ctx.lineWidth = Math.max(0.5, ry * 0.06); ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) { const k = (i + 0.5) / 7, x = x0 + rx * 0.08 - k * rx * 0.82, y = y0 + ry * (1.0 - 0.72 * k); ctx.beginPath(); ctx.moveTo(x + rx * 0.06, y - ry * 0.45); ctx.lineTo(x, y + ry * 0.05); ctx.stroke(); }
  }
  // A walking cane in the near hand, its tip on the ground: dark wood, a crook and a gold band.
  function drawCane(ctx, P, pose, f) {
    const h = pose.arms[0], gy = Math.max(...pose.legs.map((l) => l.fy)), w = Math.max(1.2, P.LT * 0.55);
    const tx = h.x + f * P.LT * 1.2, ty = h.y;
    if (gy - ty < P.LT * 2) return; // the hand is down by the feet (a punch, a fall): no room for it
    ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = w; ctx.lineCap = 'round';
    const r = w * 2.2;
    ctx.beginPath(); ctx.moveTo(tx, gy); ctx.lineTo(tx, ty);
    if (f > 0) ctx.arc(tx - r, ty, r, 0, Math.PI, true); else ctx.arc(tx + r, ty, r, Math.PI, 0, false); // the crook arches over the hand
    ctx.stroke();
    ctx.fillStyle = '#e9b44c'; ctx.fillRect(tx - w * 0.75, ty + w * 1.4, w * 1.5, w * 1.1);
  }

  // ---- the outline (Settings: Outline, off unless switched on): a thin dark line round the outside of
  // the whole creature, hat and clothes and all. It is drawn first, under the creature, by drawing the
  // creature once more through olCtx below, where every shape is traced with a line instead of filled
  // (every line drawn a little wider): the line's inner half and every edge inside the creature end up
  // under the creature itself, so only a thin band outside it shows and nothing crosses a leg or the
  // body. No spare canvases and no copying pixels about: one more pass of the same shapes, in place.
  // The near wing gets a line of the same weight round it where it lies over the body (drawWing).
  // How thick: OL_W CSS pixels, to the nearest whole pixel of the screen's own on a sharp screen (one
  // pixel there), or as it is on a plain one, where a pixel is more than that. Faint parts (a glow, a
  // halo, a sheen) get none. (A faded creature's outline fades with it.)
  const OL_COL = '#20283a', OL_W = 0.65, OL_MIN = 9; // (OL_MIN: no outline on a creature whose body is shorter than this, in screen pixels)
  let wingLine = 0;
  const outlineOn = () => !!(RB.game && RB.game.settings && RB.game.settings.outline === true);
  // how far outside the creature the line reaches, in the canvas's own pixels
  function olWidth(ctx) {
    const want = OL_W * (ctx.canvas && ctx.canvas.clientWidth ? ctx.canvas.width / ctx.canvas.clientWidth : 1);
    return want < 1 ? want : Math.round(want);
  }
  // The stand-in context for the outline pass: fills become lines round the shape, lines grow by the
  // outline on each side, colours, shadows, text and pictures are left out. It keeps track of the
  // drawing's scale as it goes (save, restore, scale), so a line's width can be set in screen pixels.
  const olCtxs = new WeakMap();
  function olCtx(ctx) {
    let p = olCtxs.get(ctx);
    if (p) return p;
    const st = { w: 1, base: 1, sc: 1, stack: [] }, fns = new Map();
    const scaleNow = () => { const m = ctx.getTransform(); st.sc = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1; };
    const shows = () => ctx.globalAlpha >= st.base * 0.5;
    const line = (extra) => { const lw = ctx.lineWidth; ctx.lineWidth = extra + 2 * st.w / st.sc; ctx.stroke(); ctx.lineWidth = lw; };
    const over = {
      save: () => { st.stack.push(st.sc); ctx.save(); },
      restore: () => { ctx.restore(); if (st.stack.length) st.sc = st.stack.pop(); },
      scale: (x, y) => { ctx.scale(x, y); st.sc *= Math.sqrt(Math.abs(x * y)) || 1; },
      setTransform: (...a) => { ctx.setTransform(...a); scaleNow(); },
      transform: (...a) => { ctx.transform(...a); scaleNow(); },
      resetTransform: () => { ctx.resetTransform(); scaleNow(); },
      fill: () => { if (shows()) line(0); },
      stroke: () => { if (shows()) line(ctx.lineWidth); },
      fillRect: (x, y, w, h) => { if (shows()) { ctx.beginPath(); ctx.rect(x, y, w, h); line(0); } },
      strokeRect: (x, y, w, h) => { if (shows()) { ctx.beginPath(); ctx.rect(x, y, w, h); line(ctx.lineWidth); } },
      fillText: () => {}, strokeText: () => {}, drawImage: () => {},
      olPass: true, // (drawPass leaves out what lies inside the creature: patterns, eyes, wing tips)
      olGrow: () => (shows() ? st.w / st.sc : -1), // how much bigger to fill a round shape (-1: leave it out)
      olFill: () => ctx.fill(),
    };
    p = new Proxy(ctx, {
      get: (t, k) => { if (Object.prototype.hasOwnProperty.call(over, k)) return over[k]; const v = t[k]; if (typeof v !== 'function') return v; let b = fns.get(k); if (!b) fns.set(k, (b = v.bind(t))); return b; },
      set: (t, k, v) => {
        if (k === 'fillStyle' || k === 'strokeStyle' || k === 'lineJoin' || k === 'lineCap' || (typeof k === 'string' && k.startsWith('shadow'))) return true;
        t[k] = v; return true;
      },
    });
    p.st = st; p.scaleNow = scaleNow;
    olCtxs.set(ctx, p);
    return p;
  }
  function drawOutline(ctx, P, pose, o, w) {
    const p = olCtx(ctx), st = p.st;
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = OL_COL; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.shadowBlur = 0;
    st.w = w; st.base = ctx.globalAlpha; st.stack.length = 0; p.scaleNow();
    drawPass(p, P, pose, o, P.css);
    ctx.restore();
  }

  // o: { clothes: { shirt, shirtDark, pants, pantsDark, hat }, hat, sil (colour: draw a silhouette), flash (0..1 white),
  //   outline (false: never outlined, whatever Settings say) }
  function drawCreature(ctx, P, pose, o) {
    o = o || {};
    let w = !o.sil && o.outline !== false && outlineOn() && ctx.getTransform && ctx.canvas ? olWidth(ctx) : 0;
    if (w) { const m = ctx.getTransform(); if (P.TL * Math.hypot(m.a, m.b) < OL_MIN) w = 0; } // (too small to need one)
    if (w) drawOutline(ctx, P, pose, o, w);
    if (o.sil) drawPass(silCtx(ctx, o.sil), P, pose, o, silPalette(P, o.sil)); // nothing but the outline: no eyes, no eyespots
    else { wingLine = w; drawPass(ctx, P, pose, o, P.css); wingLine = 0; }
    if (o.flash > 0) { ctx.save(); ctx.globalAlpha *= clamp(o.flash, 0, 1); drawPass(silCtx(ctx, WHITE), P, pose, o, silPalette(P, WHITE)); ctx.restore(); }
  }

  function drawShadow(ctx, x, y, w) {
    ctx.save(); ctx.globalAlpha *= 0.16; ctx.fillStyle = INK; ell(ctx, x, y, w, w * 0.2, 0); ctx.restore();
  }

  // An egg tinted by the parents' colours. col = css fill, spot = css speckle colour.
  function drawEgg(ctx, x, y, r, col, spot, seed) {
    ctx.fillStyle = col; ell(ctx, x, y, r * 0.78, r, 0);
    const rng = new Rng(seed || 1);
    ctx.fillStyle = spot;
    for (let i = 0; i < 6; i++) { const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * 0.6; circ(ctx, x + Math.cos(a) * d * r * 0.7, y + Math.sin(a) * d * r * 0.9, r * rng.range(0.06, 0.13)); }
    ctx.save(); ctx.globalAlpha *= 0.35; ctx.fillStyle = WHITE; ell(ctx, x - r * 0.25, y - r * 0.4, r * 0.16, r * 0.3, 0.4); ctx.restore();
  }

  // Draw a creature fitted into a box (for cards, lists and the codex). Returns the scale used.
  function drawFitted(ctx, P, x, y, w, h, o) {
    o = o || {};
    const pose = RB.pose.animPose(P, { x: 0, y: 0, f: o.f || 1, time: o.time || 0, phase: o.phase || 0, speed: o.speed || 0 });
    if (o.eye) pose.eye = o.eye;
    const b = RB.pose.bounds(P, pose);
    const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    const sc = Math.min(w / bw, h / bh) * (o.fill || 0.92);
    ctx.save();
    ctx.translate(x + w / 2 - (b.x0 + bw / 2) * sc, y + h / 2 - (b.y0 + bh / 2) * sc + (o.dy || 0));
    ctx.scale(sc, sc);
    drawCreature(ctx, P, pose, o);
    ctx.restore();
    return sc;
  }

  RB.art = { outlineOn, drawCreature, drawShadow, drawEgg, drawFitted, drawHat, drawHat2, accIcon, INK, BONE };
})();
