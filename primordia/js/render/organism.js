// Organism scale: a top-down look into one cell, with every organism drawn procedurally from its
// genome at its true size for the current metres-per-pixel: membranes that wobble, beating flagella
// and cilia, undulating segmented bodies, legs stepping with two-bone IK, pulsing bells, swaying fronds.
(function (root) {
  const PR = root.PR = root.PR || {};
  const P = PR.pix;
  const TAU = Math.PI * 2;

  function bodyColor(world, g, ph) {
    let c = P.hsl(g.t.hue, 0.5 + 0.2 * g.t.pattern, 0.45);
    if (ph.diet === 'photosynthesiser') c = P.mix(PR.mapView.plantColor(world), c, 0.35);
    if (ph.diet === 'chemosynthesiser') c = P.mix(P.hex('#9a6ab0'), c, 0.5);
    return c;
  }

  // ---------- creatures ----------
  function microbe(fb, world, g, ph, x, y, s, head, t, ph0) {
    const col = bodyColor(world, g, ph), dark = P.shade(col, 0.5), lite = P.mix(col, 0xffffffff, 0.45);
    const R = s / 2, elong = g.b.flag > 0 ? 1.7 : 1.05;
    const ch = Math.cos(head), sh = Math.sin(head);
    const n = 20, pts = [];
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU;
      const r = R * (1 + 0.07 * Math.sin(3 * a + t * 3 + ph0) + 0.04 * Math.sin(5 * a - t * 2));
      const lx = Math.cos(a) * r * elong, ly = Math.sin(a) * r;
      pts.push([x + lx * ch - ly * sh, y + lx * sh + ly * ch]);
    }
    // flagella trail behind
    for (let f = 0; f < g.b.flag; f++) {
      let px = x - ch * R * elong, py = y - sh * R * elong;
      const off = (f - (g.b.flag - 1) / 2) * 0.5;
      for (let k = 1; k <= 12; k++) {
        const along = k * R * 0.32, lat = Math.sin(k * 0.9 - t * 14 + ph0 + f) * R * 0.35 * (k / 12) + off * R * 0.4;
        const nx = x - ch * (R * elong + along) - sh * lat, ny = y - sh * (R * elong + along) + ch * lat;
        fb.line(px, py, nx, ny, dark); px = nx; py = ny;
      }
    }
    fb.poly(pts, col);
    if (g.t.shell > 0.4) { // silica frustule or carbonate plates
      fb.outlinePoly(pts, P.hex('#e8e4d8'));
      for (let k = 0; k < n; k += 2) fb.set((pts[k][0] + x) / 2, (pts[k][1] + y) / 2, P.hex('#d8d2c0'));
    } else fb.outlinePoly(pts, dark);
    if (g.b.cilia && s > 6) {
      for (let k = 0; k < n; k++) {
        const a = Math.atan2(pts[k][1] - y, pts[k][0] - x) + 0.5 * Math.sin(t * 10 - k * 0.7);
        fb.line(pts[k][0], pts[k][1], pts[k][0] + Math.cos(a) * R * 0.3, pts[k][1] + Math.sin(a) * R * 0.3, dark);
      }
    }
    if (s > 4) {
      fb.disc(x + ch * R * 0.2 - sh * R * 0.1, y + sh * R * 0.2 + ch * R * 0.1, Math.max(0.8, R * 0.28), dark); // nucleoid
      fb.set(x - R * 0.35, y - R * 0.35, lite);
      if (ph.diet === 'photosynthesiser') for (let k = 0; k < 4; k++) fb.disc(x + Math.cos(k * 1.7 + ph0) * R * 0.5, y + Math.sin(k * 1.7 + ph0) * R * 0.5, Math.max(0.6, R * 0.14), P.shade(col, 0.7));
    }
  }

  function leg(fb, hx, hy, fx, fy, len, side, c) {
    // two-bone IK: thigh and shin of length len/2, knee pushed outward
    const dx = fx - hx, dy = fy - hy, d = Math.min(len * 0.98, Math.hypot(dx, dy)) || 1;
    const a = len / 2, cosA = PR.clamp((d * d) / (2 * a * d), -1, 1);
    const base = Math.atan2(dy, dx), bend = Math.acos(cosA) * side;
    const kx = hx + Math.cos(base + bend) * a, ky = hy + Math.sin(base + bend) * a;
    const ex = hx + Math.cos(base) * d, ey = hy + Math.sin(base) * d;
    const w = Math.max(1, len * 0.08);
    fb.thick(hx, hy, kx, ky, w, c); fb.thick(kx, ky, ex, ey, Math.max(1, w * 0.7), c);
  }

  function animal(fb, world, g, ph, x, y, s, head, t, ph0, speed) {
    const col = bodyColor(world, g, ph), dark = P.shade(col, 0.45), lite = P.mix(col, 0xffffffff, 0.35), alt = P.shade(col, 0.72);
    const ch = Math.cos(head), sh = Math.sin(head);
    const land = ph.land && world.height[0] !== undefined;
    if (g.b.sym === 0) { // radial: bell with trailing tentacles (jelly), or disc on legs
      const pulse = 1 + 0.12 * Math.sin(t * 4 + ph0), R = s * 0.32 * pulse;
      for (let k = 0; k < Math.max(4, g.b.tent); k++) {
        const a = k / Math.max(4, g.b.tent) * TAU;
        let px = x + Math.cos(a) * R * 0.7, py = y + Math.sin(a) * R * 0.7;
        for (let j = 1; j <= 8; j++) {
          const sway = Math.sin(t * 3 + j * 0.8 + k) * 0.35;
          const nx = px + Math.cos(a + sway) * s * 0.07 - ch * s * 0.02, ny = py + Math.sin(a + sway) * s * 0.07 - sh * s * 0.02;
          fb.line(px, py, nx, ny, alt); px = nx; py = ny;
        }
      }
      fb.disc(x, y, R, col); fb.ring(x, y, R, dark);
      fb.disc(x - R * 0.3, y - R * 0.3, R * 0.25, lite);
      if (g.t.pattern > 0.5) for (let k = 0; k < 6; k++) fb.disc(x + Math.cos(k + ph0) * R * 0.55, y + Math.sin(k + ph0) * R * 0.55, Math.max(0.7, R * 0.1), alt);
      return;
    }
    const n = Math.max(2, g.b.seg + 1), Lb = s, sp = Lb / n;
    const water = !ph.land;
    const pts = [];
    for (let k = 0; k < n; k++) {
      const u = k / (n - 1);
      const und = (water ? 0.16 : 0.03) * Lb * Math.sin(k * 0.9 - t * (6 + 6 * speed) + ph0) * u;
      const ax = x + ch * (Lb / 2 - k * sp) - sh * und, ay = y + sh * (Lb / 2 - k * sp) + ch * und;
      const r = Lb * 0.12 * (1 - 0.55 * Math.pow(u, 1.4)) * (k === 0 ? 0.95 : 1) * (1 + 0.4 * g.t.shell);
      pts.push([ax, ay, Math.max(0.8, r)]);
    }
    // legs, from the belly outwards (drawn first, under the body)
    const pairs = g.b.limbs;
    if (pairs && !water || pairs && g.b.fins === 0) {
      const legLen = Lb * (0.3 + 0.03 * (8 - pairs));
      for (let p = 0; p < pairs; p++) {
        const k = 1 + Math.floor(p * (n - 2) / Math.max(1, pairs));
        const [ax, ay, r] = pts[Math.min(n - 1, k)];
        for (const side of [-1, 1]) {
          const ph = t * (5 + 8 * speed) + p * Math.PI + (side > 0 ? Math.PI : 0) + ph0;
          const step = Math.sin(ph) * legLen * 0.35;
          const hx = ax - sh * r * side, hy = ay + ch * r * side;
          const fx = hx - sh * legLen * 0.75 * side + ch * step, fy = hy + ch * legLen * 0.75 * side + sh * step;
          leg(fb, hx, hy, fx, fy, legLen, side, dark);
        }
      }
    }
    // fins
    if (g.b.fins && water) {
      const flap = Math.sin(t * 8 + ph0) * 0.5;
      const [ax, ay, r] = pts[1];
      for (const side of [-1, 1]) {
        const a = head + side * (1.9 + flap * 0.4);
        fb.poly([[ax, ay], [ax + Math.cos(a) * r * 2.2, ay + Math.sin(a) * r * 2.2], [ax + Math.cos(a - side * 0.6) * r * 1.4 - ch * r, ay + Math.sin(a - side * 0.6) * r * 1.4 - sh * r]], alt);
      }
      const [tx, ty, tr] = pts[n - 1];
      const ta = head + Math.PI + Math.sin(t * 8 + ph0) * 0.5;
      fb.poly([[tx, ty], [tx + Math.cos(ta + 0.5) * tr * 4, ty + Math.sin(ta + 0.5) * tr * 4], [tx + Math.cos(ta - 0.5) * tr * 4, ty + Math.sin(ta - 0.5) * tr * 4]], alt);
    }
    // body: tail to head
    for (let k = n - 1; k >= 0; k--) {
      const [ax, ay, r] = pts[k];
      fb.disc(ax, ay, r + 0.8, dark);
    }
    for (let k = n - 1; k >= 0; k--) {
      const [ax, ay, r] = pts[k];
      fb.disc(ax, ay, r, g.t.pattern > 0.55 && k % 2 ? alt : col);
      if (g.t.shell > 0.5 && r > 2) fb.ring(ax, ay, r * 0.8, dark);
    }
    const [hx, hy, hr] = pts[0];
    fb.disc(hx - sh * hr * 0.3 + ch * hr * 0.2, hy + ch * hr * 0.3 * 0 + sh * hr * 0.2 - hr * 0.3, Math.max(0.6, hr * 0.3), lite);
    // tentacles / feelers at the head
    if (g.b.tent) for (let k = 0; k < Math.min(6, g.b.tent); k++) {
      let px = hx + ch * hr, py = hy + sh * hr;
      const a0 = head + (k - (Math.min(6, g.b.tent) - 1) / 2) * 0.35;
      for (let j = 1; j <= 6; j++) {
        const a = a0 + Math.sin(t * 5 + j + k) * 0.3;
        const nx = px + Math.cos(a) * hr * 0.6, ny = py + Math.sin(a) * hr * 0.6;
        fb.line(px, py, nx, ny, dark); px = nx; py = ny;
      }
    }
    // jaws for predators
    if (g.t.aggression > 0.45 && hr > 2) {
      const open = 0.3 + 0.3 * Math.abs(Math.sin(t * 6 + ph0));
      for (const side of [-1, 1]) {
        const a = head + side * open;
        fb.line(hx + ch * hr * 0.8, hy + sh * hr * 0.8, hx + Math.cos(a) * hr * 1.7, hy + Math.sin(a) * hr * 1.7, P.hex('#f0e8d0'));
      }
    }
    // eyes
    if (g.b.eyes && hr > 1.5) {
      for (const side of (g.b.eyes > 1 ? [-1, 1] : [0])) {
        const ex = hx + ch * hr * 0.45 - sh * hr * 0.5 * side, ey = hy + sh * hr * 0.45 + ch * hr * 0.5 * side;
        fb.disc(ex, ey, Math.max(0.6, hr * 0.28), 0xfff8f8f8);
        fb.set(ex + ch * hr * 0.1, ey + sh * hr * 0.1, 0xff101010);
      }
    }
  }

  function plant(fb, world, g, ph, x, y, s, t, ph0, land) {
    const col = bodyColor(world, g, ph), dark = P.shade(col, 0.55), lite = P.mix(col, 0xffffffff, 0.3);
    if (land) { // canopy from above
      const R = s * 0.45;
      fb.discA(x + R * 0.15, y + R * 0.2, R, 0xff101010, 0.35);
      fb.disc(x, y, R, dark);
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * TAU + ph0, rr = R * 0.55;
        fb.disc(x + Math.cos(a) * rr * 0.6, y + Math.sin(a) * rr * 0.6 + Math.sin(t + k) * 0.3, R * 0.5, col);
      }
      fb.disc(x - R * 0.25, y - R * 0.3, R * 0.35, lite);
      return;
    }
    // swaying fronds radiating from a holdfast (kelp/seaweed seen from above)
    const fr = 3 + Math.round(g.t.pattern * 5);
    for (let k = 0; k < fr; k++) {
      let a = k / fr * TAU + ph0, px = x, py = y;
      for (let j = 1; j <= 8; j++) {
        a += Math.sin(t * 1.5 + j * 0.6 + k) * 0.12;
        const nx = px + Math.cos(a) * s * 0.06, ny = py + Math.sin(a) * s * 0.06;
        fb.thick(px, py, nx, ny, Math.max(1, s * 0.04 * (1 - j / 10)), j % 2 ? col : dark);
        px = nx; py = ny;
      }
    }
    fb.disc(x, y, Math.max(1, s * 0.05), dark);
  }

  function sessile(fb, world, g, ph, x, y, s, t, ph0) { // sponges, corals, anemones
    const col = bodyColor(world, g, ph), dark = P.shade(col, 0.5);
    const n = Math.max(5, g.b.tent || 6);
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU + ph0;
      let px = x, py = y;
      for (let j = 1; j <= 5; j++) {
        const aa = a + Math.sin(t * 2 + j + k) * 0.25;
        const nx = px + Math.cos(aa) * s * 0.09, ny = py + Math.sin(aa) * s * 0.09;
        fb.thick(px, py, nx, ny, Math.max(1, s * 0.05), j === 5 ? P.mix(col, 0xffffffff, 0.4) : col);
        px = nx; py = ny;
      }
    }
    fb.disc(x, y, s * 0.15, dark); fb.disc(x, y, s * 0.08, P.shade(col, 0.3));
  }

  function creature(fb, world, d, x, y, s, head, t, ph0, speed) {
    const g = d.g, ph = d.ph;
    if (s < 2.2) { fb.disc(x, y, Math.max(0.5, s / 2), bodyColor(world, g, ph)); return; }
    const land = world.height[d.cell] >= 0;
    if (!ph.macro && !ph.multicell) return microbe(fb, world, g, ph, x, y, s, head, t, ph0);
    if (ph.diet === 'photosynthesiser' && ph.motility < 0.25) return plant(fb, world, g, ph, x, y, s, t, ph0, land);
    if (ph.motility < 0.15) return sessile(fb, world, g, ph, x, y, s, t, ph0);
    if (!ph.macro) return microbe(fb, world, g, ph, x, y, s, head, t, ph0);
    return animal(fb, world, g, ph, x, y, s, head, t, ph0, speed);
  }

  // ---------- the scene ----------
  const BG = {
    water: P.hex('#0f3a5c'), waterHi: P.hex('#2a6f96'), floor: P.hex('#3a3a36'), sand: P.hex('#b89a64'), soil: P.hex('#6b5a46'),
    rock: P.hex('#6e665e'), ice: P.hex('#d8eaf2'), ventRock: P.hex('#2a2422'), smoke: P.hex('#141210'),
  };
  function hashGrain(wx, wy, grain, salt) { return PR.hash01(Math.floor(wx / grain), Math.floor(wy / grain), salt); }

  // cam: { cell, mpp, ox, oy } ox/oy: camera position in metres inside the cell (arbitrary origin)
  function scene(fb, world, cam, t, hits) {
    const { cell, mpp } = cam;
    const ocean = world.height[cell] < 0, ice = world.ice[cell] > 0.6, vent = world.vent[cell] > 0;
    const depth = -world.height[cell];
    const w = fb.w, h = fb.h;
    // background, textured in world coordinates at a few scales so it holds up at any zoom
    const g1 = mpp * 3, g2 = mpp * 12;
    let base, var1, var2;
    if (ocean) {
      base = depth > 200 ? P.mix(BG.water, P.hex('#071a2e'), Math.min(1, depth / 4000)) : P.mix(BG.waterHi, BG.water, depth / 200);
      if (world.aq.FEO[cell] > 0.02 && (world.atm.O2 || 0) < 1e-4) base = P.mix(base, P.hex('#1f5a4c'), 0.4);
      var1 = P.shade(base, 1.12); var2 = P.shade(base, 0.85);
    } else if (ice) { base = BG.ice; var1 = P.hex('#eef6fa'); var2 = P.hex('#bcd6e2'); }
    else {
      const pr = world.precip[cell];
      base = pr < 0.05 ? BG.sand : P.mix(BG.soil, BG.rock, world.felsic[cell] * 0.5);
      const o2 = world.atm.O2 || 0; if (o2 > 1e-3) base = P.mix(base, P.hex('#9b5434'), 0.35);
      if (world.veg[cell] > 0.1) base = P.mix(base, P.shade(PR.mapView.plantColor(world), 0.7), Math.min(0.6, world.veg[cell]));
      var1 = P.shade(base, 1.1); var2 = P.shade(base, 0.82);
    }
    for (let y = 0; y < h; y++) {
      const wy = cam.oy + (y - h / 2) * mpp;
      for (let x = 0; x < w; x++) {
        const wx = cam.ox + (x - w / 2) * mpp;
        const a = hashGrain(wx, wy, g1, 1), b = hashGrain(wx, wy, g2, 2);
        let c = b > 0.7 ? var1 : b < 0.25 ? var2 : base;
        if (a > 0.93) c = var1; else if (a < 0.05) c = var2;
        fb.px[y * w + x] = c;
      }
    }
    if (ocean) { // caustics
      const cg = mpp * 18;
      for (let k = 0; k < (w * h) / 90; k++) {
        const x = PR.hash01(k, 11, 0) * w, y = PR.hash01(k, 12, 0) * h;
        const v = Math.sin((x * mpp + cam.ox) / cg + t * 1.3) + Math.sin((y * mpp + cam.oy) / cg * 1.3 - t);
        if (v > 1.55) fb.blend(x, y, 0xffffffff, 0.25);
      }
    }
    if (vent && mpp < 0.6 && mpp > 2e-4) { // chimneys and black smoke
      for (let k = 0; k < 5; k++) {
        const wx = PR.hash01(k, cell, 21) * 30 - 15, wy = PR.hash01(k, cell, 22) * 30 - 15;
        const x = w / 2 + (wx - cam.ox) / mpp, y = h / 2 + (wy - cam.oy) / mpp, r = 0.6 / mpp;
        fb.disc(x, y, r, BG.ventRock); fb.disc(x, y, r * 0.45, P.hex('#ff8a3a'));
        for (let j = 0; j < 14; j++) {
          const ph = (t * 0.6 + j / 14) % 1;
          fb.discA(x + Math.sin(j * 3.1 + t) * r * ph * 2, y - ph * r * 6, r * (0.4 + ph), BG.smoke, 0.35 * (1 - ph));
        }
      }
    }
    if (world.heat && world.heat[cell] > 50) fb.rectA(0, 0, w, h, P.hex('#ff6a1a'), Math.min(0.7, world.heat[cell] / 600));
    // organisms
    const L = world.life;
    if (!L) return;
    const demes = L.demes.filter((d) => d.cell === cell);
    demes.sort((a, b) => a.ph.size - b.ph.size);
    const viewW = w * mpp, viewH = h * mpp;
    for (const d of demes) {
      const size = d.ph.size, s = size / mpp;
      const fav = PR.life.isFavClade(L, d.sp);
      const count = PR.clamp(Math.round(Math.log10(d.B + 1) * 1.6) - 3, 1, 16);
      if (s < 0.7) { // too small to resolve: a haze of dots
        const n = Math.min(500, count * 30);
        const col = bodyColor(world, d.g, d.ph);
        for (let k = 0; k < n; k++) {
          const x = (PR.hash01(k, d.id, 31) * w + t * 2 * d.ph.motility * (PR.hash01(k, d.id, 33) - 0.5) * 8 + w * 4) % w;
          const y = (PR.hash01(k, d.id, 32) * h + h * 4) % h;
          fb.blend(x, y, col, 0.25 + 0.4 * Math.min(1, s * 3));
        }
        continue;
      }
      if (s > Math.max(w, h) * 3) continue; // far too big to see from here
      const T = size * 30; // tile in which a deme's visible individuals live
      const tilesX = Math.ceil(viewW / T) + 1, tilesY = Math.ceil(viewH / T) + 1;
      const per = Math.max(1, Math.min(count, Math.floor(260 / (tilesX * tilesY))));
      const tx0 = Math.floor((cam.ox - viewW / 2) / T) - 1, ty0 = Math.floor((cam.oy - viewH / 2) / T) - 1;
      const speed = d.ph.motility;
      for (let ty = ty0; ty <= ty0 + tilesY + 1; ty++) for (let tx = tx0; tx <= tx0 + tilesX + 1; tx++) {
        for (let j = 0; j < per; j++) {
          const ph0 = PR.hash01(tx * 31 + j, ty * 17 + d.id, 41) * TAU;
          const hx = (tx + PR.hash01(tx + j * 7, ty, d.id)) * T, hy = (ty + PR.hash01(tx, ty + j * 13, d.id + 1)) * T;
          const amp = speed * T * 0.45, f = 0.15 + 0.4 * speed;
          const wx = hx + Math.sin(t * f + ph0) * amp + Math.sin(t * f * 0.37 + ph0 * 2) * amp * 0.6;
          const wy = hy + Math.cos(t * f * 0.83 + ph0) * amp;
          const vx = Math.cos(t * f + ph0) * f + Math.cos(t * f * 0.37 + ph0 * 2) * 0.37 * f * 0.6, vy = -Math.sin(t * f * 0.83 + ph0) * 0.83 * f;
          const head = speed > 0.02 ? Math.atan2(vy, vx) : ph0;
          const x = w / 2 + (wx - cam.ox) / mpp, y = h / 2 + (wy - cam.oy) / mpp;
          if (x < -s * 2 || y < -s * 2 || x > w + s * 2 || y > h + s * 2) continue;
          creature(fb, world, d, x, y, s, head, t, ph0, speed);
          if (fav && s > 3) fb.ring(x, y, s * 0.75 + 2, P.hex('#ffd24a'));
          if (hits && hits.length < 400) hits.push({ x, y, r: Math.max(3, s * 0.6), deme: d });
        }
      }
    }
  }

  PR.organisms = { scene, creature, bodyColor };
})(typeof window !== 'undefined' ? window : globalThis);
