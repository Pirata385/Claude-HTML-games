// Organism scale: the micro world's individuals drawn as HD pixel art, every part built from genes.
// Cells: shape (coccus, rod, vibrio, spirillum, amoeboid), membrane, wall or silica frustule or
// chalk plates, flagella as travelling waves, beating cilia, nucleoid or nucleus, mitochondria,
// chloroplasts, contractile vacuole, eyespot, gas vesicles, colonies, constriction before division,
// lysis on death. Animals: a width profile along a segmented axis, paired fins, legs stepping with
// two-bone IK, tentacles, spines, eyes, antennae, jaws, tail fin, exoskeleton plates or shell,
// spots and stripes; radial bodies pulse; plants branch and sway.
(function (root) {
  const PR = root.PR = root.PR || {};
  const P = PR.pix;
  const TAU = Math.PI * 2;
  const LX = -0.6, LY = -0.7; // light from the upper left

  // ---------- colour from chemistry ----------
  // Pigments follow the metabolism: chlorophyll tuned to the star's light, bacteriochlorophyll
  // purples for anoxygenic phototrophs, pale archaea, amber fermenters; carotenoids or melanin
  // where UV is fierce; a little of the free "hue" gene on top.
  function bodyColor(world, g, ph) {
    const has = (rx) => PR.genome.hasEnz(g, rx) > 0.05;
    let c;
    if (has('PHOTO')) c = PR.mapView.plantColor(world);
    else if (has('ANOXY')) c = P.hex(g.t.hue > 180 ? '#8b4a9e' : '#9a6a3a');
    else if (has('METHANOGEN')) c = P.hex('#a99bc8');
    else if (ph.diet === 'predator') c = P.hex(ph.multicell ? '#c86a4a' : '#9ccfc0');
    else if (has('RESP')) c = P.hex('#c9b27a');
    else c = P.hex('#cbb68a');
    if (ph.multicell && !has('PHOTO')) c = P.mix(c, P.hsl(g.t.hue, 0.55, 0.5), 0.55);
    else c = P.mix(c, P.hsl(g.t.hue, 0.5, 0.55), 0.12);
    if (g.t.uvTol > 0.55) c = P.mix(c, g.t.uvTol > 0.8 ? P.hex('#3a2a20') : P.hex('#e08a2a'), (g.t.uvTol - 0.55) * 0.8); // melanin / carotenoids
    return c;
  }

  const rot = (x, y, ch, sh, lx, ly) => [x + lx * ch - ly * sh, y + lx * sh + ly * ch];

  // ---------- single cells ----------
  function cellOutline(b, ph, L, Wd, t, phase, pinch) {
    const n = PR.clamp(Math.round((L + Wd) * 1.4), 14, 72), pts = [];
    const rod = b.aspect > 1.7, spiral = b.curve > 0.6 && b.aspect > 3;
    for (let k = 0; k < n; k++) {
      const th = k / n * TAU, c = Math.cos(th), s = Math.sin(th);
      let x = (rod ? Math.sign(c) * Math.pow(Math.abs(c), 0.55) : c) * L / 2, y = s * Wd / 2;
      if (ph.euk && b.lobes > 0.05) { // amoeboid: lobes and slowly extending pseudopods
        const r = 1 + b.lobes * (0.18 * Math.sin(3 * th + phase * 0.25) + 0.3 * Math.pow(Math.max(0, Math.sin(2 * th - phase * 0.11)), 4));
        x *= r; y *= r;
      }
      y *= 1 + 0.04 * Math.sin(5 * th + phase); // membrane flicker
      const u = x / (L / 2);
      if (spiral) y += Math.sin(u * Math.PI * 1.5 + phase * 0.8) * Wd * 0.7; // a helix seen from above
      else if (b.curve > 0.05) y += b.curve * u * u * Wd * 0.9; // vibrio
      if (pinch > 0) { const f = Math.exp(-((x / (L * 0.12)) ** 2)); x *= 1 + 0.25 * pinch; y *= 1 - 0.55 * pinch * f; }
      pts.push([x, y]);
    }
    return pts;
  }

  function drawCell(fb, world, a, x, y, s, head, t, alpha) {
    const g = a.g, ph = a.ph, b = g.b;
    const col = bodyColor(world, g, ph);
    if (s < 2.6) { fb.set(x, y, col); if (s >= 1.6) { fb.set(x + 1, y, P.shade(col, 0.6)); } return; }
    const L = s, Wd = Math.max(1.6, s / b.aspect), ch = Math.cos(head), sh = Math.sin(head), phase = a.phase;
    const pinch = a.energy > 1.75 ? PR.clamp((a.energy - 1.75) / 0.25, 0, 1) : 0;
    const local = cellOutline(b, ph, L, Wd, t, phase, pinch);
    const pts = local.map(([lx, ly]) => rot(x, y, ch, sh, lx, ly));
    const dark = P.shade(col, 0.35), lite = P.mix(col, 0xffffffff, 0.35);
    // colony mates (filament, sphere, sheet) share the gel or the chain
    if (b.colony && s > 4) colony(fb, world, a, x, y, s, head, t, col);
    // flagella (under the body)
    if (b.flag) flagella(fb, a, x, y, L, Wd, ch, sh, t, dark);
    // wall: a thicker rim
    if (b.wall === 1) fb.poly(local.map(([lx, ly]) => rot(x, y, ch, sh, lx * 1 + Math.sign(lx) * 1.2, ly + Math.sign(ly) * 1.2)), P.shade(col, 0.45));
    fb.body(pts, col, { outline: dark });
    if (alpha < 1) return;
    // interior
    if (s > 6) interior(fb, world, a, x, y, L, Wd, ch, sh, t, col);
    if (b.wall === 2) frustule(fb, local, x, y, ch, sh, L, Wd);
    if (b.wall === 3) plates(fb, local, x, y, ch, sh, s);
    if (ph.euk && b.cilia > 0.15 && s > 7) cilia(fb, local, x, y, ch, sh, phase, b.cilia, dark, s);
    if (b.eyespot && s > 6) fb.disc(...rot(x, y, ch, sh, L * 0.32, -Wd * 0.18), Math.max(1, s * 0.05), P.hex('#e8402a'));
    fb.set(...rot(x, y, ch, sh, -L * 0.18, -Wd * 0.28), lite);
  }

  function flagella(fb, a, x, y, L, Wd, ch, sh, t, col) {
    const b = a.g.b, n = b.flag, euk = a.ph.euk;
    const len = L * b.flagLen, segs = PR.clamp(Math.round(len / 2), 6, 40), step = len / segs;
    const w = euk && L > 30 ? 2 : 1;
    for (let f = 0; f < n; f++) {
      let ox, oy, dir, sideOff;
      if (euk) { ox = L / 2; oy = (f - (n - 1) / 2) * Wd * 0.2; dir = 0; sideOff = (f - (n - 1) / 2) * 0.9; } // pulling from the front
      else if (b.flagPos) { const s2 = (f / Math.max(1, n - 1) - 0.5) * 2; ox = s2 * L * 0.3; oy = (f % 2 ? 1 : -1) * Wd / 2; dir = Math.PI; sideOff = (f % 2 ? 1 : -1) * 0.25; }
      else { ox = -L / 2; oy = (f - (n - 1) / 2) * Wd * 0.25; dir = Math.PI; sideOff = 0; }
      let [px, py] = rot(x, y, ch, sh, ox, oy);
      for (let k = 1; k <= segs; k++) {
        const along = k * step, u = k / segs;
        // a wave travelling from base to tip; eukaryotic flagella sweep in a breaststroke
        const lat = euk ? Math.sin(a.phase * 0.7 + f * Math.PI) * along * 0.55 * u + Math.sin(k * 0.8 - a.phase * 1.4) * Wd * 0.15
          : Math.sin(k * 0.85 - a.phase * 2.2 + f) * Wd * 0.45 * Math.min(1, u * 3) + sideOff * along;
        const lx = ox + Math.cos(dir) * along, ly = oy + lat;
        const [nx, ny] = rot(x, y, ch, sh, lx, ly);
        if (w > 1) fb.thick(px, py, nx, ny, w, col); else fb.line(px, py, nx, ny, col);
        px = nx; py = ny;
      }
    }
  }

  function cilia(fb, local, x, y, ch, sh, phase, cover, col, s) {
    const n = local.length, len = Math.max(2, s * 0.07), stepK = Math.max(1, Math.round(n / (n * cover)));
    for (let k = 0; k < n; k += stepK) {
      const [lx, ly] = local[k], nrm = Math.atan2(ly, lx);
      const beat = 0.7 * Math.sin(phase * 2.5 - k * 0.6); // metachronal wave runs around the cell
      const [bx, by] = rot(x, y, ch, sh, lx, ly);
      const ang = Math.atan2(sh, ch) + nrm + beat;
      fb.line(bx, by, bx + Math.cos(ang) * len, by + Math.sin(ang) * len, col);
    }
  }

  function interior(fb, world, a, x, y, L, Wd, ch, sh, t, col) {
    const g = a.g, ph = a.ph, b = g.b, seed = a.seed;
    const at = (u, v) => rot(x, y, ch, sh, u * L / 2, v * Wd / 2);
    const cyto = P.mix(col, 0xffffffff, 0.12);
    // translucent cytoplasm: a dithered lighter core
    fb.discD(x, y, Math.min(L, Wd) * 0.34, cyto, 0.5);
    if (!ph.euk) {
      // nucleoid: a tangle of DNA near the middle; ribosomes; thylakoids in cyanobacteria
      const dna = P.shade(col, 0.55);
      for (let k = 0; k < 5; k++) { const u = (PR.hash01(k, seed * 1e3 | 0, 1) - 0.5) * 0.7, v = (PR.hash01(k, seed * 1e3 | 0, 2) - 0.5) * 0.5; fb.disc(...at(u, v), Math.max(0.7, Wd * 0.08), dna); }
      if (PR.genome.hasEnz(g, 'PHOTO') > 0.05 && L > 10) for (let r = 0.75; r > 0.45; r -= 0.15) ringIn(fb, at, r, P.shade(col, 0.8));
      if (b.gasVes) for (let k = 0; k < 5; k++) { const [px, py] = at((PR.hash01(k, 3, seed * 1e3 | 0) - 0.5) * 0.8, (PR.hash01(k, 4, seed * 1e3 | 0) - 0.5) * 0.6); fb.rect(px, py, Math.max(1, Wd * 0.12), Math.max(1, Wd * 0.06), 0xffeef6ff); }
      return;
    }
    // eukaryote: nucleus with nucleolus, mitochondria, chloroplasts, vacuole, food vacuoles
    const nr = Math.max(1.5, Math.min(L, Wd) * 0.2);
    const [nx, ny] = at(0.12, -0.05);
    fb.sphere(nx, ny, nr, P.mix(col, P.hex('#6a5aa0'), 0.45), { lx: LX, ly: LY });
    if (nr > 3) fb.disc(nx + nr * 0.15, ny + nr * 0.1, nr * 0.35, P.hex('#3a2e60'));
    const mito = P.hex('#d88a4a');
    for (let k = 0; k < 4; k++) {
      const u = (PR.hash01(k, 7, seed * 1e3 | 0) - 0.5) * 1.1, v = (PR.hash01(k, 8, seed * 1e3 | 0) - 0.5) * 1.0, ang = PR.hash01(k, 9, 1) * TAU;
      const [mx, my] = at(u, v), ml = Math.max(1.5, Wd * 0.12);
      fb.thick(mx - Math.cos(ang) * ml, my - Math.sin(ang) * ml, mx + Math.cos(ang) * ml, my + Math.sin(ang) * ml, Math.max(1.2, ml * 0.7), mito);
    }
    if (b.plast || PR.genome.hasEnz(g, 'PHOTO') > 0.05) {
      const green = PR.mapView.plantColor(world);
      for (let k = 0; k < 6; k++) { const [px, py] = at((PR.hash01(k, 11, seed * 1e3 | 0) - 0.5) * 1.2, (PR.hash01(k, 12, seed * 1e3 | 0) - 0.5) * 1.1); fb.sphere(px, py, Math.max(1.2, Wd * 0.1), green, { lx: LX, ly: LY, spec: false }); }
    }
    // contractile vacuole: fills and empties every few seconds
    const vr = Math.max(1, Wd * 0.12 * (0.4 + 0.6 * Math.abs(Math.sin(a.phase * 0.15))));
    const [vx, vy] = at(-0.55, 0.2); fb.disc(vx, vy, vr, P.mix(col, 0xffffffff, 0.6)); fb.ring(vx, vy, vr, P.shade(col, 0.6));
    if (ph.diet === 'predator') for (let k = 0; k < 2; k++) fb.disc(...at(-0.1 - k * 0.25, 0.3 - k * 0.5), Math.max(1, Wd * 0.09), P.hex('#5a3a2a'));
  }
  function ringIn(fb, at, r, c) { for (let k = 0; k < 24; k++) { const th = k / 24 * TAU; fb.set(...at(Math.cos(th) * r, Math.sin(th) * r), c); } }

  function frustule(fb, local, x, y, ch, sh, L, Wd) { // diatom: glassy valve with rows of pores
    const glass = P.hex('#e8f0e4');
    for (let i = 0, j = local.length - 1; i < local.length; j = i++) fb.line(...rot(x, y, ch, sh, ...local[j]), ...rot(x, y, ch, sh, ...local[i]), glass);
    for (let u = -0.85; u <= 0.85; u += Math.max(0.08, 3 / L)) {
      const [ax, ay] = rot(x, y, ch, sh, u * L / 2, -Wd * 0.38), [bx, by] = rot(x, y, ch, sh, u * L / 2, Wd * 0.38);
      fb.line(ax, ay, bx, by, P.mix(glass, 0xff000000, 0.25), 0.45);
    }
    fb.line(...rot(x, y, ch, sh, -L * 0.4, 0), ...rot(x, y, ch, sh, L * 0.4, 0), glass); // raphe
  }
  function plates(fb, local, x, y, ch, sh, s) { // coccolithophore: chalk plates around the cell
    const n = local.length, step = Math.max(2, Math.round(n / 10)), pr = Math.max(1.2, s * 0.09);
    for (let k = 0; k < n; k += step) { const [px, py] = rot(x, y, ch, sh, local[k][0] * 1.05, local[k][1] * 1.05); fb.sphere(px, py, pr, P.hex('#f2eee2'), { lx: LX, ly: LY, spec: false }); }
  }

  function colony(fb, world, a, x, y, s, head, t, col) {
    const b = a.g.b, n = 3 + Math.floor(a.seed * 5), ch = Math.cos(head), sh = Math.sin(head);
    const gel = P.mix(col, 0xffffffff, 0.5);
    if (b.colony === 1) { // filament: a chain of cells behind
      for (let k = 1; k <= n; k++) {
        const [cx, cy] = rot(x, y, ch, sh, -k * s * 0.95, Math.sin(k * 0.7 + a.phase * 0.2) * s * 0.15);
        fb.sphere(cx, cy, s * 0.42, col, { lx: LX, ly: LY });
      }
    } else if (b.colony === 2) { // hollow sphere of cells in a gel (Volvox-like)
      const R = s * 1.15;
      fb.discD(x, y, R, gel, 0.12); fb.ring(x, y, R, P.shade(col, 0.6));
      for (let k = 0; k < 10 + n; k++) { const th = k / (10 + n) * TAU + a.phase * 0.05; fb.sphere(x + Math.cos(th) * R * 0.85, y + Math.sin(th) * R * 0.85, Math.max(1, s * 0.16), col, { lx: LX, ly: LY, spec: false }); }
    } else { // sheet
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) { const [cx, cy] = rot(x, y, ch, sh, i * s * 0.9, j * s * 0.9); fb.sphere(cx, cy, s * 0.42, col, { lx: LX, ly: LY }); }
    }
  }

  // ---------- animals ----------
  function widthAt(b, u) { // width profile: 4 control points, head (u=0) to tail (u=1)
    const ws = [b.w0, b.w1, b.w2, b.w3], f = u * 3, k = Math.min(2, Math.floor(f)), r = f - k;
    const w = ws[k] + (ws[k + 1] - ws[k]) * (r * r * (3 - 2 * r));
    return Math.max(0.02, w) * (u > 0.94 ? (1 - u) / 0.06 * 0.7 + 0.3 : 1);
  }

  function drawAnimal(fb, world, a, x, y, Lpx, head, t) {
    const g = a.g, ph = a.ph, b = g.b;
    const col = bodyColor(world, g, ph), dark = P.shade(col, 0.32), alt = P.shade(col, 0.72), lite = P.mix(col, 0xffffffff, 0.35);
    if (!b.sym) return radialAnimal(fb, world, a, x, y, Lpx, head, t, col, dark);
    const ch = Math.cos(head), sh = Math.sin(head);
    const n = Math.max(6, b.seg * 3 + 3), spine = [];
    const swim = !ph.land, wave = swim ? (b.tailFin || b.seg >= 4 ? 0.1 : 0.04) : 0.015;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      const und = wave * Lpx * Math.sin(u * 5 - a.gait * 1.2) * Math.pow(u, 1.5);
      spine.push(rot(x, y, ch, sh, Lpx / 2 - u * Lpx, und));
    }
    const left = [], right = [];
    for (let k = 0; k <= n; k++) {
      const u = k / n, p = spine[k], q = spine[Math.min(n, k + 1)], o = spine[Math.max(0, k - 1)];
      const tx = q[0] - o[0], ty = q[1] - o[1], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
      const w = widthAt(b, u) * Lpx * (u < 0.04 ? Math.sqrt(u / 0.04) * 0.8 + 0.2 : 1);
      left.push([p[0] + nx * w, p[1] + ny * w]); right.push([p[0] - nx * w, p[1] - ny * w]);
    }
    const segOf = (s) => Math.round((0.12 + 0.7 * (s + 0.5) / Math.max(1, b.seg)) * n); // trunk segment → spine index
    // appendages under the body
    if (b.app === 2) legs(fb, a, spine, left, right, n, segOf, Lpx, dark, alt);
    if (b.app === 1) for (let s = 0; s < b.seg; s++) for (let k = 0; k < b.appN; k++) fins(fb, a, spine, left, right, segOf(s), Lpx, alt, dark, k);
    if (b.app === 3) for (let s = 0; s < b.seg; s++) tentacles(fb, a, left, right, segOf(s), Lpx, alt, t);
    if (b.tailFin) tailFin(fb, a, spine, n, Lpx, alt, dark);
    const outline = left.concat(right.slice().reverse());
    fb.body(outline, col, { outline: dark, lx: LX, ly: LY });
    // dorsal darkening (countershading seen from above) and patterns
    if (b.counter > 0.3) for (let k = 2; k < n - 1; k++) fb.disc(spine[k][0], spine[k][1], Math.max(0.8, widthAt(b, k / n) * Lpx * 0.25 * b.counter), alt);
    pattern(fb, a, spine, left, right, n, Lpx, col);
    if (b.skel === 2) for (let s = 1; s <= b.seg; s++) { const k = Math.min(n, segOf(s - 1) + 1); fb.line(left[k][0], left[k][1], right[k][0], right[k][1], dark); }
    if (b.skel === 3) shell(fb, spine, n, b, Lpx, col);
    if (b.app === 4) for (let s = 0; s < b.seg; s++) { const k = segOf(s); for (const side of [left, right]) { const p = side[k], c = spine[k]; fb.line(p[0], p[1], p[0] + (p[0] - c[0]) * 0.9, p[1] + (p[1] - c[1]) * 0.9, P.hex('#f0e8d0')); } }
    headParts(fb, a, spine, left, right, n, Lpx, head, dark, lite);
  }

  function legs(fb, a, spine, left, right, n, segOf, Lpx, dark, alt) {
    const b = a.g.b, legLen = b.appLen * Lpx * 0.6, w = Math.max(1, b.appThick * legLen * 1.2);
    const pairs = Math.max(1, b.seg - 1) * b.appN;
    for (let p = 0; p < pairs; p++) {
      const s = Math.floor(p / b.appN), k = Math.min(n - 1, segOf(s) + (p % b.appN));
      for (const [side, sg] of [[left, 1], [right, -1]]) {
        const hip = side[k], c = spine[k];
        const ox = hip[0] - c[0], oy = hip[1] - c[1], ol = Math.hypot(ox, oy) || 1;
        const fx0 = spine[0][0] - spine[n][0], fy0 = spine[0][1] - spine[n][1], fl = Math.hypot(fx0, fy0) || 1;
        const phase = a.gait + p * Math.PI * 0.7 + (sg > 0 ? 0 : Math.PI); // alternating gait
        const swing = Math.sin(phase) * legLen * 0.35, lift = Math.max(0, Math.cos(phase));
        const foot = [hip[0] + ox / ol * legLen * 0.75 + fx0 / fl * swing, hip[1] + oy / ol * legLen * 0.75 + fy0 / fl * swing];
        ik(fb, hip, foot, legLen * (1 - 0.1 * lift), b.joints, sg, w, dark, alt);
      }
    }
  }
  function ik(fb, hip, foot, len, joints, side, w, dark, alt) {
    const dx = foot[0] - hip[0], dy = foot[1] - hip[1], d = Math.min(len * 0.97, Math.hypot(dx, dy)) || 1;
    const segL = len / 2, base = Math.atan2(dy, dx), bend = Math.acos(PR.clamp(d / (2 * segL), -1, 1)) * side;
    const knee = [hip[0] + Math.cos(base + bend) * segL, hip[1] + Math.sin(base + bend) * segL];
    const end = [hip[0] + Math.cos(base) * d, hip[1] + Math.sin(base) * d];
    fb.thick(hip[0], hip[1], knee[0], knee[1], w + 1.5, dark); fb.thick(knee[0], knee[1], end[0], end[1], w + 1, dark);
    fb.thick(hip[0], hip[1], knee[0], knee[1], w, alt); fb.thick(knee[0], knee[1], end[0], end[1], Math.max(1, w * 0.75), alt);
    if (joints > 2) { const mid = [(knee[0] + end[0]) / 2, (knee[1] + end[1]) / 2]; fb.disc(mid[0], mid[1], Math.max(0.8, w * 0.6), dark); }
    fb.disc(knee[0], knee[1], Math.max(0.8, w * 0.55), dark);
  }
  function fins(fb, a, spine, left, right, k, Lpx, alt, dark, idx) {
    const b = a.g.b, flap = Math.sin(a.gait * 1.5 + idx) * 0.35, len = b.appLen * Lpx * 0.35;
    for (const [side, sg] of [[left, 1], [right, -1]]) {
      const p = side[k], c = spine[k], back = spine[Math.min(spine.length - 1, k + 2)];
      const ox = p[0] - c[0], oy = p[1] - c[1], ol = Math.hypot(ox, oy) || 1;
      const bx = back[0] - c[0], by = back[1] - c[1];
      const tip = [p[0] + ox / ol * len * (0.8 + flap * sg) + bx * 0.8, p[1] + oy / ol * len * (0.8 + flap * sg) + by * 0.8];
      const pts = [p, tip, [p[0] + bx * 1.2, p[1] + by * 1.2]];
      fb.poly(pts, alt); fb.outlinePoly(pts, dark);
    }
  }
  function tentacles(fb, a, left, right, k, Lpx, alt, t) {
    const len = a.g.b.appLen * Lpx * 0.5;
    for (const [side, sg] of [[left, 1], [right, -1]]) {
      let [px, py] = side[k];
      for (let j = 1; j <= 8; j++) { const ang = Math.atan2(py - side[0][1], px - side[0][0]) + Math.sin(t * 2 + j * 0.7 + k) * 0.4 * sg; const nx = px + Math.cos(ang) * len / 8, ny = py + Math.sin(ang) * len / 8; fb.line(px, py, nx, ny, alt); px = nx; py = ny; }
    }
  }
  function tailFin(fb, a, spine, n, Lpx, alt, dark) {
    const b = a.g.b, tip = spine[n], pre = spine[n - 1], ang = Math.atan2(tip[1] - pre[1], tip[0] - pre[0]);
    const sz = b.finSize * Lpx * 0.3, beat = Math.sin(a.gait * 1.2) * 0.35;
    const P1 = [tip[0] + Math.cos(ang + 0.6 + beat) * sz, tip[1] + Math.sin(ang + 0.6 + beat) * sz];
    const P2 = [tip[0] + Math.cos(ang - 0.6 + beat) * sz, tip[1] + Math.sin(ang - 0.6 + beat) * sz];
    const mid = [tip[0] + Math.cos(ang + beat) * sz * (b.tailFin === 2 ? 0.45 : b.tailFin === 3 ? 1.1 : 0.9), tip[1] + Math.sin(ang + beat) * sz * (b.tailFin === 2 ? 0.45 : b.tailFin === 3 ? 1.1 : 0.9)];
    const pts = [tip, P1, mid, P2];
    fb.poly(pts, alt); fb.outlinePoly(pts, dark);
  }
  function pattern(fb, a, spine, left, right, n, Lpx, col) {
    const b = a.g.b, pc = P.mix(P.hsl(a.g.t.hue + 160, 0.5, 0.35), col, 0.35);
    if (b.patKind === 1) for (let k = 0; k < 10; k++) { // spots
      const i = 1 + Math.floor(PR.hash01(k, a.g.id, 1) * (n - 2)), v = PR.hash01(k, a.g.id, 2) * 1.4 - 0.7;
      const L = left[i], R = right[i]; fb.disc(L[0] + (R[0] - L[0]) * (0.5 + v * 0.4), L[1] + (R[1] - L[1]) * (0.5 + v * 0.4), Math.max(0.8, Lpx * 0.03 * b.patScale * 2), pc);
    } else if (b.patKind === 2) { // transverse stripes
      const every = Math.max(1, Math.round(n * b.patScale * 0.3));
      for (let k = 2; k < n - 1; k += every) fb.line(left[k][0], left[k][1], right[k][0], right[k][1], pc);
    } else if (b.patKind === 3) for (let k = 1; k < n; k++) fb.line(spine[k - 1][0], spine[k - 1][1], spine[k][0], spine[k][1], pc); // dorsal stripe
  }
  function shell(fb, spine, n, b, Lpx, col) {
    const m = spine[Math.round(n * 0.45)], r = Math.max(b.w1, b.w2) * Lpx * 1.15;
    const sc = P.mix(col, P.hex('#e8d8b0'), 0.6);
    fb.sphere(m[0], m[1], r, sc, { lx: LX, ly: LY });
    for (let k = 1; k <= 3; k++) fb.ring(m[0], m[1], r * k / 4, P.shade(sc, 0.75)); // growth rings
  }
  function headParts(fb, a, spine, left, right, n, Lpx, head, dark, lite) {
    const b = a.g.b, h = spine[0], hw = widthAt(b, 0.08) * Lpx, ch = Math.cos(head), sh = Math.sin(head);
    // antennae
    for (let k = 0; k < b.ant; k++) for (const sg of [-1, 1]) {
      let px = h[0] - sh * hw * 0.4 * sg, py = h[1] + ch * hw * 0.4 * sg;
      const L = b.antLen * Lpx * 0.4, segs = 6;
      for (let j = 1; j <= segs; j++) { const ang = head + sg * (0.35 + k * 0.4) + Math.sin(a.phase * 0.4 + j + k) * 0.15; const nx = px + Math.cos(ang) * L / segs, ny = py + Math.sin(ang) * L / segs; fb.line(px, py, nx, ny, dark); px = nx; py = ny; }
    }
    // jaws or a mouth
    if (b.jaw && hw > 2) {
      const open = 0.25 + 0.5 * a.mouth;
      for (const sg of [-1, 1]) { const ang = head + sg * open, L = hw * 1.3; fb.thick(h[0], h[1], h[0] + Math.cos(ang) * L, h[1] + Math.sin(ang) * L, Math.max(1, hw * 0.25), P.hex('#e8dcc0')); }
    } else if (b.mouth > 0.2 && hw > 2) fb.disc(h[0] + ch * hw * 0.2, h[1] + sh * hw * 0.2, Math.max(0.7, hw * 0.25 * b.mouth * (0.6 + 0.4 * a.mouth)), P.hex('#2a1010'));
    // eyes
    if (b.eyes && hw > 1.5) {
      const er = Math.max(0.8, hw * b.eyeSize * 1.6), blink = Math.sin(a.phase * 0.05 + a.seed * 20) > 0.985;
      const places = b.eyes === 1 ? [[0.55, 0]] : b.eyes === 2 ? [[0.45, 0.55], [0.45, -0.55]] : b.eyes === 3 ? [[0.45, 0.55], [0.45, -0.55], [0.7, 0]] : [[0.45, 0.6], [0.45, -0.6], [0.2, 0.45], [0.2, -0.45]];
      for (const [u, v] of places) {
        const ex = h[0] - ch * hw * (1 - u) * 0.6 - sh * hw * v, ey = h[1] - sh * hw * (1 - u) * 0.6 + ch * hw * v;
        if (blink) { fb.line(ex - er, ey, ex + er, ey, dark); continue; }
        fb.sphere(ex, ey, er, 0xfff4f0e8, { lx: LX, ly: LY, outline: dark, spec: false });
        fb.disc(ex + ch * er * 0.25, ey + sh * er * 0.25, Math.max(0.6, er * 0.5), 0xff101018);
        if (er > 2) fb.set(ex - er * 0.3, ey - er * 0.35, 0xffffffff);
      }
    }
  }

  function radialAnimal(fb, world, a, x, y, Lpx, head, t, col, dark) {
    const b = a.g.b, k = b.radial, R = Lpx * 0.3 * (1 + 0.1 * Math.sin(a.phase * 0.6));
    const arms = b.app === 2 || b.app === 4, alt = P.shade(col, 0.72);
    if (arms) { // a starfish-like body: tapering arms with tube feet
      for (let i = 0; i < k; i++) {
        const th = head + i / k * TAU, L = R * (1.2 + 2.2 * b.appLen);
        const pts = [[x + Math.cos(th - 0.35) * R * 0.8, y + Math.sin(th - 0.35) * R * 0.8], [x + Math.cos(th) * L, y + Math.sin(th) * L], [x + Math.cos(th + 0.35) * R * 0.8, y + Math.sin(th + 0.35) * R * 0.8]];
        fb.body(pts, col, { outline: dark });
        for (let j = 2; j < 7; j++) fb.set(x + Math.cos(th) * L * j / 8, y + Math.sin(th) * L * j / 8, alt);
      }
    } else { // a bell with trailing tentacles (jelly)
      const nt = Math.max(k, b.app === 3 ? k * 2 : k);
      for (let i = 0; i < nt; i++) {
        let th = i / nt * TAU, px = x + Math.cos(th) * R * 0.85, py = y + Math.sin(th) * R * 0.85;
        const L = R * (1 + 2 * b.appLen);
        for (let j = 1; j <= 10; j++) { const sway = Math.sin(a.phase * 0.5 + j * 0.6 + i) * 0.25; const nx = px + Math.cos(th + sway) * L / 10, ny = py + Math.sin(th + sway) * L / 10; fb.line(px, py, nx, ny, alt); px = nx; py = ny; }
      }
    }
    fb.sphere(x, y, R, col, { lx: LX, ly: LY, outline: dark });
    for (let i = 0; i < k; i++) { const th = head + i / k * TAU; fb.line(x, y, x + Math.cos(th) * R * 0.8, y + Math.sin(th) * R * 0.8, P.shade(col, 0.8)); } // radial canals
    if (b.eyes) for (let i = 0; i < k; i++) { const th = head + (i + 0.5) / k * TAU; fb.disc(x + Math.cos(th) * R * 0.9, y + Math.sin(th) * R * 0.9, Math.max(0.7, R * 0.07), 0xff101018); }
  }

  function plant(fb, world, a, x, y, Lpx, t, land) {
    const g = a.g, b = g.b, col = bodyColor(world, g, a.ph), dark = P.shade(col, 0.45), lite = P.mix(col, 0xffffffff, 0.25);
    if (land) { // canopy from above: leafy clumps casting a shadow
      const R = Lpx * 0.45;
      fb.discD(x + R * 0.2, y + R * 0.25, R, 0xff101010, 0.45);
      const n = 5 + (b.radial || 5);
      for (let k = 0; k < n; k++) { const th = k / n * TAU + a.seed * 6, rr = R * (0.35 + 0.3 * PR.hash01(k, g.id, 3)); fb.sphere(x + Math.cos(th) * rr + Math.sin(t + k) * 0.4, y + Math.sin(th) * rr, R * 0.42, k % 2 ? col : P.shade(col, 0.9), { lx: LX, ly: LY, outline: dark, spec: false }); }
      fb.sphere(x, y, R * 0.45, lite, { lx: LX, ly: LY, outline: false, spec: false });
      return;
    }
    // seaweed seen from above: fronds branching from a holdfast, each ending in a leafy blade,
    // swaying in the current
    const fr = Math.max(3, b.radial), depth = PR.clamp(Math.round(b.seg / 3), 1, 3);
    const blade = (x0, y0, ang, len) => { // a leaf-shaped blade: shaded body polygon
      const n = 10, pts = [];
      for (let k = 0; k <= n; k++) { const u = k / n, wdt = Math.sin(u * Math.PI) * len * 0.28 * (0.6 + b.finSize); pts.push([x0 + Math.cos(ang) * u * len - Math.sin(ang) * wdt, y0 + Math.sin(ang) * u * len + Math.cos(ang) * wdt]); }
      for (let k = n; k >= 0; k--) { const u = k / n, wdt = Math.sin(u * Math.PI) * len * 0.28 * (0.6 + b.finSize); pts.push([x0 + Math.cos(ang) * u * len + Math.sin(ang) * wdt, y0 + Math.sin(ang) * u * len - Math.cos(ang) * wdt]); }
      fb.body(pts, col, { outline: dark, lx: LX, ly: LY });
      fb.line(x0, y0, x0 + Math.cos(ang) * len * 0.85, y0 + Math.sin(ang) * len * 0.85, P.shade(col, 0.8)); // midrib
    };
    const branch = (px, py, ang, len, d) => {
      const segs = 4; let cx = px, cy = py;
      for (let j = 1; j <= segs; j++) {
        ang += Math.sin(t * 1.2 + j * 0.6 + d + a.seed * 9) * 0.05;
        const nx = cx + Math.cos(ang) * len / segs, ny = cy + Math.sin(ang) * len / segs;
        const wd = Math.max(1.5, len * 0.1 * (1 - j / (segs + 3)));
        fb.thick(cx, cy, nx, ny, wd + 1.5, dark); fb.thick(cx, cy, nx, ny, wd, col);
        cx = nx; cy = ny;
      }
      if (d < depth) { branch(cx, cy, ang - 0.5, len * 0.7, d + 1); branch(cx, cy, ang + 0.5, len * 0.7, d + 1); }
      else blade(cx, cy, ang, Math.max(3, len * (0.8 + b.appLen)));
    };
    for (let k = 0; k < fr; k++) branch(x, y, k / fr * TAU + a.seed * 3, Lpx * 0.22, 1);
    fb.sphere(x, y, Math.max(2, Lpx * 0.07), P.shade(col, 0.7), { lx: LX, ly: LY, outline: dark });
  }

  function sessile(fb, world, a, x, y, Lpx, t) { // anemones, sponges, corals
    const g = a.g, b = g.b, col = bodyColor(world, g, a.ph), dark = P.shade(col, 0.4);
    const n = Math.max(6, b.radial * 2), R = Lpx * 0.22;
    for (let k = 0; k < n; k++) {
      let th = k / n * TAU + a.seed * 4, px = x + Math.cos(th) * R * 0.7, py = y + Math.sin(th) * R * 0.7;
      for (let j = 1; j <= 6; j++) {
        const aa = th + Math.sin(t * 1.6 + j + k) * 0.22, L = Lpx * 0.05 * (0.5 + b.appLen);
        const nx = px + Math.cos(aa) * L, ny = py + Math.sin(aa) * L;
        fb.thick(px, py, nx, ny, Math.max(1, Lpx * 0.03 * (1 - j / 8)), j === 6 ? P.mix(col, 0xffffffff, 0.45) : col); px = nx; py = ny;
      }
    }
    fb.sphere(x, y, R, col, { lx: LX, ly: LY, outline: dark });
    fb.disc(x, y, R * 0.35, P.shade(col, 0.3)); // oral disc
  }

  // ---------- prebiotic vesicles and marine snow ----------
  function vesicle(fb, v, x, y, r, t) {
    const memb = P.hex('#d8c070'), inner = P.hex('#3a6a7a');
    if (v.stage === 1) { // bursting: membrane fragments flying apart
      const f = Math.min(1, v.t / 2);
      for (let k = 0; k < 10; k++) { const th = k / 10 * TAU, rr = r * (1 + f); fb.line(x + Math.cos(th) * rr, y + Math.sin(th) * rr, x + Math.cos(th + 0.3) * rr, y + Math.sin(th + 0.3) * rr, memb, 1 - f); }
      return;
    }
    if (r < 1.5) { fb.set(x, y, memb); return; }
    fb.discD(x, y, r, P.mix(inner, memb, 0.2), 0.12);
    fb.ring(x, y, r, memb); if (r > 4) fb.ring(x, y, r - 1.5, P.shade(memb, 0.7)); // the two leaflets of the bilayer
    for (let k = 0; k < Math.min(v.rna, 8); k++) { // RNA strands drifting inside
      let px = x + Math.cos(k * 2.3 + t * 0.3) * r * 0.5, py = y + Math.sin(k * 1.7 + t * 0.2) * r * 0.5;
      for (let j = 0; j < 4; j++) { const nx = px + Math.cos(k + j + t) * r * 0.12, ny = py + Math.sin(k * 2 + j) * r * 0.12; fb.line(px, py, nx, ny, P.hex('#e85a8a')); px = nx; py = ny; }
    }
  }

  // ---------- the background ----------
  const BG = { water: P.hex('#0f3a5c'), waterHi: P.hex('#2a6f96'), sand: P.hex('#b89a64'), soil: P.hex('#6b5a46'), rock: P.hex('#6e665e'), ice: P.hex('#d8eaf2'), ventRock: P.hex('#2a2422'), smoke: P.hex('#141210') };
  function background(fb, world, cam, t) {
    const { cell, mpp } = cam, w = fb.w, h = fb.h;
    const ocean = world.height[cell] < 0, ice = world.ice[cell] > 0.6, depth = -world.height[cell];
    let base;
    if (ocean) {
      base = depth > 200 ? P.mix(BG.water, P.hex('#071a2e'), Math.min(1, depth / 4000)) : P.mix(BG.waterHi, BG.water, depth / 200);
      if (world.aq.FEO[cell] > 0.02 && (world.atm.O2 || 0) < 1e-4) base = P.mix(base, P.hex('#1f5a4c'), 0.35); // iron-green Archean sea
      if (world.T[cell] > 340) base = P.mix(base, P.hex('#4a6a6a'), 0.3);
    } else if (ice) base = BG.ice;
    else {
      base = world.precip[cell] < 0.05 ? BG.sand : P.mix(BG.soil, BG.rock, world.felsic[cell] * 0.5);
      if ((world.atm.O2 || 0) > 1e-3) base = P.mix(base, P.hex('#9b5434'), 0.35);
    }
    fb.clear(base);
    // Grains at the octave that reads best at this zoom: clay flakes, silt, sand, pebbles, boulders.
    // Anchored in world coordinates so they stay put as you pan.
    const target = 26 * mpp, oct = Math.pow(4, Math.round(Math.log(target / 1e-6) / Math.log(4))) * 1e-6;
    const grainCol = ocean ? P.mix(base, P.hex('#8a8a70'), 0.35) : P.shade(base, 1.15);
    for (const [scale, density, alpha] of [[oct, 0.45, 1], [oct / 4, 0.7, 0.3]]) {
      const cellW = scale * 3, x0 = Math.floor((cam.ox - w * mpp / 2) / cellW), x1 = Math.ceil((cam.ox + w * mpp / 2) / cellW);
      const y0 = Math.floor((cam.oy - h * mpp / 2) / cellW), y1 = Math.ceil((cam.oy + h * mpp / 2) / cellW);
      if ((x1 - x0) * (y1 - y0) > 6000) continue;
      for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
        if (PR.hash01(gx, gy, Math.round(Math.log2(scale)) + 77) > density * 0.5) continue;
        const wx = (gx + PR.hash01(gx, gy, 3)) * cellW, wy = (gy + PR.hash01(gx, gy, 4)) * cellW;
        const sx = w / 2 + (wx - cam.ox) / mpp, sy = h / 2 + (wy - cam.oy) / mpp, r = scale / mpp * (0.4 + PR.hash01(gx, gy, 5));
        if (sx < -r || sy < -r || sx > w + r || sy > h + r) continue;
        const gc = P.mix(grainCol, PR.hash01(gx, gy, 6) > 0.5 ? P.hex('#c8b890') : P.hex('#5a5a50'), 0.3 * PR.hash01(gx, gy, 7));
        if (alpha < 1) { // fine silt: a few specks rather than whole grains
          fb.set(sx, sy, gc); if (r > 2) { fb.set(sx + 1, sy, P.shade(gc, 0.85)); fb.set(sx, sy + 1, P.shade(gc, 0.75)); }
        }
        else fb.sphere(sx, sy, r, P.mix(gc, base, 0.35), { lx: LX, ly: LY, outline: P.mix(P.shade(gc, 0.6), base, 0.3), spec: false });
      }
    }
    if (ocean) { // caustics: shifting nets of light (dithered)
      const cg = Math.max(mpp * 24, 1e-9), step = 3;
      for (let k = 0; k < (w * h) / 140; k++) {
        const x = PR.hash01(k, 11, 0) * w, y = PR.hash01(k, 12, 0) * h;
        const v = Math.sin((x * mpp + cam.ox) / cg + t * 1.1) + Math.sin((y * mpp + cam.oy) / cg * 1.3 - t * 0.9);
        if (v > 1.5 && depth < 400) fb.blend(x, y, 0xffffffff, 0.22); void step;
      }
    }
    if (world.vent[cell] > 0 && mpp < 0.6 && mpp > 2e-6) { // chimneys and smoke
      for (let k = 0; k < 5; k++) {
        const wx = PR.hash01(k, cell, 21) * 30 - 15, wy = PR.hash01(k, cell, 22) * 30 - 15;
        const x = w / 2 + (wx - cam.ox) / mpp, y = h / 2 + (wy - cam.oy) / mpp, r = 0.6 / mpp;
        if (x < -r * 8 || y < -r * 8 || x > w + r * 8 || y > h + r * 8) continue;
        fb.sphere(x, y, r, BG.ventRock, { lx: LX, ly: LY }); fb.sphere(x, y, r * 0.45, P.hex('#ff8a3a'), { lx: LX, ly: LY, outline: P.hex('#8a2a0a') });
        for (let j = 0; j < 14; j++) {
          const ph = (t * 0.6 + j / 14) % 1;
          fb.discD(x + Math.sin(j * 3.1 + t) * r * ph * 2, y - ph * r * 6, r * (0.4 + ph), BG.smoke, 0.5 * (1 - ph));
        }
      }
    }
    if (world.heat && world.heat[cell] > 50) fb.rectA(0, 0, w, h, P.hex('#ff6a1a'), Math.min(0.7, world.heat[cell] / 600));
  }

  // ---------- the scene ----------
  // cam: { cell, mpp, ox, oy } (ox/oy: camera position in metres inside the cell)
  function scene(fb, world, cam, t, hits, mw) {
    const { cell, mpp } = cam, w = fb.w, h = fb.h;
    background(fb, world, cam, t);
    const L = world.life;
    // organisms too small to resolve: a haze of specks, density by biomass
    if (L) for (const d of L.demes) {
      if (d.cell !== cell) continue;
      const s = d.ph.size / mpp;
      if (s >= 1.2) continue;
      // specks drift and jitter; denser populations make a visible bloom
      const n = Math.min(2500, Math.round(Math.pow(Math.log10(d.B + 1), 2) * 18));
      const col = P.mix(bodyColor(world, d.g, d.ph), 0xffffffff, 0.15);
      for (let k = 0; k < n; k++) {
        const x = (PR.hash01(k, d.id, 31) * w + t * 3 * d.ph.motility * (PR.hash01(k, d.id, 33) - 0.5) * 8 + w * 8) % w;
        const y = (PR.hash01(k, d.id, 32) * h + t * 0.6 * (PR.hash01(k, d.id, 34) - 0.5) + h * 8) % h;
        fb.blend(x, y, col, 0.45 + 0.5 * Math.min(1, s * 2));
      }
    }
    if (!mw) return;
    const toScreen = (obj) => { const [dx, dy] = PR.micro.rel(mw, obj, cam.ox, cam.oy); return [w / 2 + dx / mpp, h / 2 + dy / mpp]; };
    for (const f of mw.flakes) { // marine snow: irregular clumps of dead matter
      const [x, y] = toScreen(f), r = Math.min(6, f.r / mpp), c = P.mix(P.hex('#8a8670'), P.hex('#c8c0a0'), f.life);
      if (r < 1.2) { fb.set(x, y, c); continue; }
      for (let k = 0; k < 5; k++) fb.disc(x + (PR.hash01(k, f.x * 1e7 | 0, 1) - 0.5) * r * 1.6, y + (PR.hash01(k, f.y * 1e7 | 0, 2) - 0.5) * r * 1.6, Math.max(0.7, r * 0.35), k % 2 ? c : P.shade(c, 0.75));
    }
    for (const v of mw.vesicles) { const [x, y] = toScreen(v); const r = v.r / mpp; if (x < -r || y < -r || x > w + r || y > h + r) continue; vesicle(fb, v, x, y, r, t); }
    const landHere = world.height[cell] >= 0;
    const agents = mw.agents.filter((a) => a.stage !== 'dead').sort((a, b) => a.ph.size - b.ph.size);
    for (const a of agents) {
      let [x, y] = toScreen(a);
      let s = a.ph.size * a.scale / mpp;
      if (x < -s * 3 || y < -s * 3 || x > w + s * 3 || y > h + s * 3) continue;
      if (a.stage === 'eaten' && a.eatenBy) { // pulled into the hunter's mouth
        const [ex, ey] = toScreen(a.eatenBy), f = Math.min(1, a.stageT / 0.6);
        x += (ex - x) * f; y += (ey - y) * f; s *= 1 - f * 0.8;
      }
      if (a.stage === 'dying') { lysis(fb, world, a, x, y, s, t); continue; }
      drawOne(fb, world, a, x, y, s, t, 1, landHere);
      if (L && PR.life.isFavClade(L, a.sp) && s > 3) corner(fb, x, y, s * 0.7 + 3, P.hex('#ffd24a'));
      if (mw.track === a) corner(fb, x, y, s * 0.8 + 6, 0xffffffff);
      if (hits && hits.length < 600) hits.push({ x, y, r: Math.max(4, s * 0.6), agent: a });
    }
  }
  function drawOne(fb, world, a, x, y, s, t, alpha, land) {
    const ph = a.ph;
    if (!ph.multicell) return drawCell(fb, world, a, x, y, s, a.head, t, alpha);
    if (ph.diet === 'photosynthesiser' && a.g.t.motility < 0.25) return plant(fb, world, a, x, y, s, t, land);
    if (a.g.t.motility < 0.15) return sessile(fb, world, a, x, y, s, t);
    return drawAnimal(fb, world, a, x, y, s, a.head, t);
  }
  function lysis(fb, world, a, x, y, s, t) {
    const f = Math.min(1, a.stageT / 1.2), col = bodyColor(world, a.g, a.ph);
    if (a.ph.multicell) { fb.discD(x, y, s * 0.4, P.shade(col, 0.6), 0.8 * (1 - f)); return; }
    for (let k = 0; k < 12; k++) { // membrane pieces and spilled contents
      const th = k / 12 * TAU + a.seed * 6, rr = s * 0.5 * (1 + f * 1.5);
      fb.line(x + Math.cos(th) * rr, y + Math.sin(th) * rr, x + Math.cos(th + 0.25) * rr, y + Math.sin(th + 0.25) * rr, P.shade(col, 0.4), 1 - f);
      fb.blend(x + Math.cos(th * 1.7) * rr * 0.6, y + Math.sin(th * 1.7) * rr * 0.6, col, 1 - f);
    }
  }
  function corner(fb, x, y, r, c) { // selection brackets, pixel style
    const L = Math.max(3, r * 0.35);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      fb.line(x + sx * r, y + sy * r, x + sx * (r - L), y + sy * r, c); fb.line(x + sx * r, y + sy * r, x + sx * r, y + sy * (r - L), c);
    }
  }

  // A portrait of a genotype (for the inspector): one individual centred in a small framebuffer.
  function portrait(fb, world, g, ph, t) {
    fb.clear(P.hex('#0a1626'));
    const a = { g, ph, phase: t * 6, gait: t * 3, head: -0.4, energy: 1, scale: 1, seed: (g.id % 97) / 97, mouth: 0.5 * (1 + Math.sin(t * 2)), stage: 'alive' };
    const s = Math.min(fb.w, fb.h) * (ph.multicell ? 0.62 : 0.5);
    drawOne(fb, world, a, fb.w / 2, fb.h / 2, s, t, 1, ph.land);
  }

  PR.organisms = { scene, bodyColor, portrait, drawOne };
})(typeof window !== 'undefined' ? window : globalThis);
