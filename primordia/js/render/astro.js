// Astronomical scale: the star system, and the planet as a rotating pixel globe projected from the
// surface texture, with clouds, day/night terminator and an atmosphere coloured by its composition.
(function (root) {
  const PR = root.PR = root.PR || {};
  const P = PR.pix;

  function atmosphereColor(world) {
    const a = world.atm, Pt = world.pressure || 1;
    if ((a.CH4 || 0) / Math.max(1e-6, a.CO2 || 1e-6) > 0.1 && (a.CH4 || 0) > 1e-3) return P.hex('#d8913a'); // organic haze
    if ((a.CO2 || 0) > 2) return P.hex('#e8d29a'); // thick CO2: Venus-like
    if ((a.SO2 || 0) > 1e-4 || world.aerosol > 0.5) return P.hex('#d8d0b0');
    if (world.dustTau > 1) return P.hex('#9a8070');
    return Pt > 0.3 ? P.hex('#6aa6ff') : P.hex('#8ab0d8');
  }

  // Draw the globe centred at (cx, cy) with radius r. rotLon/rotLat in degrees (the sub-camera point).
  function globe(fb, world, cx, cy, r, rotLon, rotLat, t, opts = {}) {
    const tex = world._detail, DW = PR.mapView.DW, DH = PR.mapView.DH;
    const lon0 = rotLon * Math.PI / 180, lat0 = rotLat * Math.PI / 180;
    const cl0 = Math.cos(lat0), sl0 = Math.sin(lat0), co0 = Math.cos(lon0), so0 = Math.sin(lon0);
    // light from the upper left, slightly toward the viewer
    let lx = -0.62, ly = -0.45, lz = 0.64; const ln = Math.hypot(lx, ly, lz); lx /= ln; ly /= ln; lz /= ln;
    const atmo = atmosphereColor(world), thick = PR.clamp(0.04 + 0.03 * Math.log10(1 + (world.pressure || 1) * 3), 0.02, 0.12);
    const night = P.hex('#05070f');
    const clouds = opts.clouds !== false, cloud = world.cloud, W = PR.planet.W, H = PR.planet.H;
    const R2 = r * r, Ro = r * (1 + thick), Ro2 = Ro * Ro;
    const x0 = Math.max(0, Math.floor(cx - Ro)), x1 = Math.min(fb.w - 1, Math.ceil(cx + Ro));
    const y0 = Math.max(0, Math.floor(cy - Ro)), y1 = Math.min(fb.h - 1, Math.ceil(cy + Ro));
    const drift = t * 0.01, k = opts.k || 1, BAY = P.BAYER, sun = opts.sun;
    for (let y = y0; y <= y1; y += k) {
      const dy = (y + k / 2 - cy);
      for (let x = x0; x <= x1; x += k) {
        const dx = (x + k / 2 - cx), d2 = dx * dx + dy * dy;
        if (d2 > Ro2) continue;
        const idx = y * fb.w + x;
        const put = (c) => { if (k === 1) { fb.px[idx] = c; return; } for (let yy = y; yy < Math.min(y + k, fb.h); yy++) fb.px.fill(c, yy * fb.w + x, yy * fb.w + Math.min(x + k, fb.w)); };
        if (d2 > R2) { // atmosphere rim
          const f = 1 - (Math.sqrt(d2) - r) / (Ro - r);
          const lit = PR.clamp(0.3 + (-(dx / r) * lx - (dy / r) * ly) * 0.8, 0, 1);
          put(P.mix(fb.px[idx], atmo, f * f * 0.85 * lit));
          continue;
        }
        const nx = dx / r, ny = -dy / r, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        // rotate view vector into planet coordinates (tilt by lat0, then spin by lon0)
        const yy = ny * cl0 + nz * sl0, zz = -ny * sl0 + nz * cl0;
        const wx = zz * co0 - nx * so0, wz = zz * so0 + nx * co0;
        const lat = Math.asin(PR.clamp(yy, -1, 1)), lon = Math.atan2(wz, wx);
        // dithered texture lookup: blends neighbouring texels without smoothing the pixels
        const dth = BAY[(y & 3) * 4 + (x & 3)];
        const u = ((((lon / Math.PI + 1) / 2) * DW | 0) % DW + DW) % DW, v = PR.clamp(((0.5 - lat / Math.PI) * DH) | 0, 0, DH - 1);
        let c = tex[v * DW + u];
        if (clouds) { // smooth cloud banks drifting with the winds, dithered at their edges
          const cu = (lon / Math.PI + 1) / 2 * W + drift * 6, cvv = (0.5 - lat / Math.PI) * H;
          const n = PR.mapView.vnoise(cu * 1.5, cvv * 1.5, 3) * 0.8 + PR.mapView.vnoise(cu * 5, cvv * 5, 4) * 0.2;
          const cv = PR.mapView.bilinear(cloud, cu - 0.5, cvv - 0.5) + (n - 0.5) * 0.9 - 0.3;
          if (cv > 0.4) { const a = Math.min(1, (cv - 0.4) * 7); if (dth < a) c = cv > 0.5 ? 0xfff4f4f4 : 0xffd6dce2; }
        }
        // lighting with a pixel-art terminator
        const sx = dx / r, sy = dy / r;
        let L;
        if (sun) { // the real sun: day side, twilight band, night side turning with the planet
          const e = wx * sun.x + yy * sun.y + wz * sun.z;
          L = e > 0.1 ? 0.4 + 0.6 * Math.min(1, e * 1.3) : e > -0.1 ? (dth < (e + 0.1) / 0.2 ? 0.4 : 0.12) : 0.06;
        } else {
          L = -sx * lx - sy * ly + nz * lz;
          L = L > 0.08 ? 0.35 + 0.65 * Math.min(1, L * 1.2) : L > -0.08 ? (dth < (L + 0.08) / 0.16 ? 0.35 : 0.12) : 0.07;
        }
        c = L < 0.1 ? P.mix(night, c, 0.09) : P.shade(c, L);
        if (L < 0.1 && world.volcano[Math.min(H - 1, (v / 4) | 0) * W + ((u / 4) | 0)] > 0.6) c = P.hex('#ff7a2a'); // lava glows at night
        // limb haze
        const edge = Math.sqrt(d2) / r;
        if (edge > 0.82) c = P.mix(c, atmo, (edge - 0.82) * 1.6 * Math.max(0.2, L));
        put(c);
      }
    }
  }

  function starfield(fb, seed, offx = 0, offy = 0) {
    for (let k = 0; k < (fb.w * fb.h) / 260; k++) {
      const x = Math.floor(PR.hash01(k, 1, seed) * fb.w + offx) % fb.w, y = Math.floor(PR.hash01(k, 2, seed) * fb.h + offy) % fb.h;
      const b = PR.hash01(k, 3, seed);
      fb.set((x + fb.w) % fb.w, (y + fb.h) % fb.h, b > 0.96 ? 0xffffffff : b > 0.8 ? 0xffc0b0a0 : 0xff6a5a50);
    }
  }

  function starDisc(fb, world, cx, cy, r, t) {
    const sc = PR.mapView.starColor(world.star.Teff);
    // corona: dithered rings fading outward
    for (let k = 3; k >= 1; k--) fb.discD(cx, cy, r * (1 + k * 0.28), P.mix(sc, 0xff000000, 0.3 + k * 0.12), 0.12 + (3 - k) * 0.12);
    // limb darkening: the edge of a star is cooler and dimmer than its centre (banded)
    for (let k = 0; k < 5; k++) fb.disc(cx, cy, r * (1 - k * 0.16), P.mix(P.shade(sc, 0.72), 0xffffffff, k * 0.16));
    // granulation / flare flicker
    for (let k = 0; k < Math.max(3, r); k++) {
      const a = PR.hash01(k, (t * 3) | 0, 9) * Math.PI * 2, rr = r * Math.sqrt(PR.hash01(k, (t * 3) | 0, 10));
      fb.set(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, P.shade(sc, 0.85));
    }
    if (world.uvBurst > 1) for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283 + t; fb.line(cx, cy, cx + Math.cos(a) * r * 3, cy + Math.sin(a) * r * 3, sc, 0.4); }
  }

  // System view. s in [0,1]: 0 shows the whole orbit, 1 is close on the planet.
  function system(fb, world, s, t, planetLon) {
    const w = fb.w, h = fb.h;
    starfield(fb, 7);
    // The camera starts centred on the star with the whole orbit in view, then glides to the planet
    // while zooming in, so the hand-off to the globe band is continuous.
    const R0 = Math.min(w, h) * 0.4, zoom = 1 + s * s * 5, f = s * s * (3 - 2 * s);
    const ang = t * 0.15;
    const wpx = Math.cos(ang) * R0, wpy = Math.sin(ang) * R0 * 0.35;
    const sx = w / 2 - wpx * f * zoom, sy = h / 2 - wpy * f * zoom;
    const orbitR = R0 * zoom;
    // the habitable zone: where liquid water is possible for this star today (dithered band)
    const hz = world.star.hz, Lnow = PR.climate.luminosity(world);
    if (hz) {
      const rin = orbitR * Math.sqrt(Lnow / hz.inner) / world.planet.au, rout = orbitR * Math.sqrt(Lnow / hz.outer) / world.planet.au;
      const green = P.hex('#2f7a4a'), steps = Math.min(2400, Math.round(rout * 4));
      for (let k = 0; k < steps; k++) {
        const a = k / steps * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        for (let rr = rin; rr <= rout; rr += Math.max(1, (rout - rin) / 14)) {
          const x = sx + ca * rr, y = sy + sa * rr * 0.35;
          if (P.BAYER[((y | 0) & 3) * 4 + ((x | 0) & 3)] < 0.18) fb.blend(x, y, green, 0.7);
        }
      }
      if (s < 0.3) fb.text('HABITABLE ZONE', sx + rout * 0.72 - 28, sy + rout * 0.35 * 0.72 + 6, P.hex('#4aa86a'));
    }
    const n = Math.min(1600, Math.round(220 * zoom));
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2;
      if (k % 3) fb.set(sx + Math.cos(a) * orbitR, sy + Math.sin(a) * orbitR * 0.35, 0xff40465a);
    }
    const sr = Math.max(3, Math.min(w, h) * 0.035 * Math.sqrt(world.star.radius) * (1 + s * 3));
    const px = sx + Math.cos(ang) * orbitR, py = sy + Math.sin(ang) * orbitR * 0.35;
    const pr = Math.max(2, 2 + s * s * Math.min(w, h) * 0.3);
    const behind = Math.sin(ang) < 0;
    if (!behind) starDisc(fb, world, sx, sy, sr, t);
    globe(fb, world, px, py, pr, planetLon, 10, t, { clouds: pr > 8 });
    if (world.planet.moon) {
      const ma = t * 0.9, mr = pr * 2.4 + 3;
      const mx = px + Math.cos(ma) * mr, my = py + Math.sin(ma) * mr * 0.4;
      fb.disc(mx, my, Math.max(1, pr * world.planet.moonSize), 0xff9c9890);
      fb.disc(mx - pr * world.planet.moonSize * 0.3, my - pr * world.planet.moonSize * 0.3, Math.max(0.6, pr * world.planet.moonSize * 0.5), 0xffc8c4bc);
    }
    if (behind) starDisc(fb, world, sx, sy, sr, t);
    if (s < 0.35) {
      fb.text(world.star.name, sx - world.star.name.length * 2, sy + sr + 4, 0xffb8c0d8);
      fb.text(world.planet.name, px - world.planet.name.length * 2, py + pr + 4, 0xff9ad0ff);
    }
    return { px, py, pr };
  }

  PR.astro = { globe, system, starfield, starDisc, atmosphereColor };
})(typeof window !== 'undefined' ? window : globalThis);
