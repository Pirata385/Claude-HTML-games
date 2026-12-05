// Planet surface colours: a 4× detail texture built from the cell fields (terrain, sea, ice, plants,
// microbial mats, lava) plus scientific overlays. Shared by the globe and the flat map.
(function (root) {
  const PR = root.PR = root.PR || {};
  const { W, H, N, VX, VY, VZ } = PR.planet;
  const P = PR.pix;
  const S = 4, DW = W * S, DH = H * S;

  const C = {
    deep: P.hex('#0a1a3c'), mid: P.hex('#123a6e'), shallow: P.hex('#1f6f9e'), coast: P.hex('#3ea0b5'),
    ferrous: P.hex('#1f5a4c'), steam: P.hex('#b9b4aa'), ice: P.hex('#e4f0f5'), iceShade: P.hex('#b9d3e0'),
    basalt: P.hex('#5c5753'), granite: P.hex('#8a7f74'), rust: P.hex('#9b5434'), sand: P.hex('#c9a86a'),
    rock: P.hex('#77695c'), peak: P.hex('#a49c94'), snow: P.hex('#f2f6f8'), lava: P.hex('#ff7a1a'), lavaHot: P.hex('#ffd34a'),
    vent: P.hex('#ff9a4a'),
  };

  // Plant pigment follows the star's light (after Kiang 2007): M/K stars dark red to black, G green, F blue-green.
  function plantColor(world) {
    const T = world.star.Teff;
    const stops = [[3200, '#2a1a2e'], [4200, '#5a2a30'], [5000, '#5b6a2a'], [5800, '#3f8a3a'], [6600, '#2f8a78'], [7500, '#4a7aa0']];
    for (let k = 1; k < stops.length; k++) if (T <= stops[k][0]) {
      const t = (T - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]);
      return P.mix(P.hex(stops[k - 1][1]), P.hex(stops[k][1]), t);
    }
    return P.hex('#4a7aa0');
  }
  function starColor(Teff) {
    const stops = [[3000, [255, 170, 100]], [4000, [255, 205, 150]], [5000, [255, 228, 200]], [5800, [255, 244, 232]], [6600, [248, 248, 255]], [7500, [220, 230, 255]]];
    if (Teff <= stops[0][0]) return P.rgb(...stops[0][1]);
    for (let k = 1; k < stops.length; k++) if (Teff <= stops[k][0]) {
      const t = (Teff - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]);
      return P.rgb(...stops[k - 1][1].map((v, j) => v + (stops[k][1][j] - v) * t | 0));
    }
    return P.rgb(...stops[stops.length - 1][1]);
  }

  // Static sub-cell relief noise, generated once per planet.
  function prepare(world) {
    const nz = new PR.Noise3(PR.hashString('relief:' + world.seed));
    const rel = new Float32Array(DW * DH);
    for (let v = 0; v < DH; v++) for (let u = 0; u < DW; u++) {
      const la = (90 - (v + 0.5) * 180 / DH) * Math.PI / 180, lo = ((u + 0.5) * 360 / DW - 180) * Math.PI / 180;
      const x = Math.cos(la) * Math.cos(lo), y = Math.sin(la), z = Math.cos(la) * Math.sin(lo);
      rel[v * DW + u] = nz.fbm(x * 14, y * 14, z * 14, 4);
    }
    world._relief = rel;
    world._detail = new Uint32Array(DW * DH);
    world._overlay = new Float32Array(N);
  }

  function bilinear(arr, fx, fy) {
    const x0 = Math.floor(fx), y0 = PR.clamp(Math.floor(fy), 0, H - 1), y1 = Math.min(H - 1, y0 + 1);
    const tx = fx - x0, ty = PR.clamp(fy - y0, 0, 1);
    const xa = ((x0 % W) + W) % W, xb = (xa + 1) % W;
    const a = arr[y0 * W + xa], b = arr[y0 * W + xb], c = arr[y1 * W + xa], d = arr[y1 * W + xb];
    return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
  }

  // overlay: { kind: 'terrain'|'temperature'|'life'|'lineage'|'species'|'element'|'promise', id }
  function build(world, overlay) {
    if (!world._relief) prepare(world);
    const out = world._detail, rel = world._relief;
    const plant = plantColor(world);
    const o2 = world.atm.O2 || 0, oxic = PR.clamp(Math.log10(o2 / 1e-5 + 1) / 4, 0, 1);
    const L = world.life;
    // per-cell overlay value 0..1 (or -1 for none)
    const ov = world._overlay; ov.fill(-1);
    let ramp = null;
    if (overlay && overlay.kind !== 'terrain') ramp = overlayValues(world, overlay, ov);
    const mats = new Uint32Array(N), matA = new Float32Array(N);
    if (L) for (let i = 0; i < N; i++) {
      const k = L.cellTop[i];
      if (k < 0) continue;
      const d = L.demes[k]; if (!d) continue;
      const a = PR.clamp((Math.log10(L.cellB[i] + 1) - 5) / 6, 0, 0.7);
      if (a <= 0) continue;
      mats[i] = P.hsl(d.g.t.hue, 0.55, d.ph.diet === 'photosynthesiser' ? 0.4 : 0.35); matA[i] = a;
    }
    for (let v = 0; v < DH; v++) {
      const fy = (v + 0.5) / S - 0.5;
      for (let u = 0; u < DW; u++) {
        const fx = (u + 0.5) / S - 0.5;
        const ci = Math.min(H - 1, (v / S) | 0) * W + ((u / S) | 0);
        const r = rel[v * DW + u];
        const h = bilinear(world.height, fx, fy) + r * 450;
        const T = world.T[ci];
        let c;
        if (h < 0) {
          const d = -h;
          c = d > 3500 ? P.mix(C.mid, C.deep, Math.min(1, (d - 3500) / 3000)) : d > 400 ? P.mix(C.shallow, C.mid, (d - 400) / 3100) : P.mix(C.coast, C.shallow, d / 400);
          const fe = world.aq.FEO[ci];
          if (fe > 0.02 && o2 < 1e-4) c = P.mix(c, C.ferrous, Math.min(0.5, fe * 3)); // Archean green seas
          if (T > world.Tboil) c = P.mix(c, C.steam, 0.8);
          if (matA[ci] > 0 && d < 1500) c = P.mix(c, mats[ci], matA[ci] * (1 - d / 1500) * 0.8);
          const ice = bilinear(world.ice, fx, fy) + r * 0.3;
          if (ice > 0.5) c = ice > 0.7 ? C.ice : C.iceShade;
        } else {
          const pr = world.precip[ci], fel = world.felsic[ci];
          let base = P.mix(C.basalt, C.granite, fel);
          base = P.mix(base, C.rust, oxic * 0.7);
          if (pr < 0.05 && T > 270) base = P.mix(base, C.sand, 0.6);
          if (h > 2500) base = P.mix(base, C.peak, Math.min(1, (h - 2500) / 3000));
          const veg = world.veg[ci];
          if (veg > 0) base = P.mix(base, P.shade(plant, 0.8 + 0.3 * r), Math.min(0.9, veg * 1.2));
          if (matA[ci] > 0 && veg < 0.1) base = P.mix(base, mats[ci], matA[ci] * 0.5);
          // hill shading
          const hx = bilinear(world.height, fx - 0.25, fy - 0.25) + rel[v * DW + Math.max(0, u - 1)] * 450;
          const sh = PR.clamp(1 + (hx - h) / 1800, 0.75, 1.25);
          c = P.shade(base, sh);
          const ice = bilinear(world.ice, fx, fy) + r * 0.4;
          if (ice > 0.45 || h + T * 0 > 5200) c = P.shade(C.snow, sh);
        }
        // lava and impact heat
        if (world.heat && world.heat[ci] > 60) c = P.mix(c, world.heat[ci] > 400 ? C.lavaHot : C.lava, Math.min(0.9, world.heat[ci] / 500));
        // overlay
        if (ramp) {
          const val = ov[ci];
          if (val >= 0) c = P.mix(c, ramp(val), 0.78);
          else if (overlay.kind !== 'lineage') c = P.shade(c, 0.55);
        }
        out[v * DW + u] = c;
      }
    }
    // vents glow
    for (let i = 0; i < N; i++) if (world.vent[i] > 0.4) {
      const u = (i % W) * S + 2, v = ((i / W) | 0) * S + 2;
      out[v * DW + u] = C.vent;
    }
    world._detailStamp = performance.now();
    return out;
  }

  const RAMPS = {
    heat: (t) => t < 0.5 ? P.mix(P.hex('#2c3cff'), P.hex('#f2f2f2'), t * 2) : P.mix(P.hex('#f2f2f2'), P.hex('#ff3a20'), (t - 0.5) * 2),
    life: (t) => t < 0.5 ? P.mix(P.hex('#1a1030'), P.hex('#3fbf5a'), t * 2) : P.mix(P.hex('#3fbf5a'), P.hex('#f8f070'), (t - 0.5) * 2),
    chem: (t) => t < 0.5 ? P.mix(P.hex('#101828'), P.hex('#c05ad8'), t * 2) : P.mix(P.hex('#c05ad8'), P.hex('#ffd0f0'), (t - 0.5) * 2),
    fav: (t) => P.mix(P.hex('#ffd24a'), P.hex('#ffffff'), t),
  };

  function overlayValues(world, ov, out) {
    const L = world.life;
    if (ov.kind === 'temperature') { for (let i = 0; i < N; i++) out[i] = PR.clamp((world.T[i] - 230) / 120, 0, 1); return RAMPS.heat; }
    if (ov.kind === 'life') { if (L) for (let i = 0; i < N; i++) out[i] = L.cellB[i] > 0 ? PR.clamp((Math.log10(L.cellB[i]) - 4) / 8, 0, 1) : -1; return RAMPS.life; }
    if (ov.kind === 'lineage') {
      if (L && L.favorite) for (const d of L.demes) if (PR.life.isFavClade(L, d.sp)) out[d.cell] = Math.max(out[d.cell], PR.clamp((Math.log10(d.B) - 3) / 8, 0, 1));
      return RAMPS.fav;
    }
    if (ov.kind === 'promise') { for (let i = 0; i < N; i++) { const p = PR.geochem.abioticPromise(world, i); out[i] = p > 0 ? PR.clamp((Math.log10(p) + 5) / 4, 0, 1) : -1; } return RAMPS.chem; }
    if (ov.kind === 'species') {
      const a = world.aq[ov.id]; if (!a) return null;
      for (let i = 0; i < N; i++) { const c = a[i]; out[i] = c > 1e-12 ? PR.clamp((Math.log10(c) + 9) / 9, 0, 1) : -1; }
      return RAMPS.chem;
    }
    if (ov.kind === 'element') { for (let i = 0; i < N; i++) out[i] = PR.clamp(PR.geochem.availability(world, i, ov.id) / 1.2, 0, 1); return RAMPS.chem; }
    return null;
  }

  PR.mapView = { DW, DH, S, build, plantColor, starColor, bilinear, RAMPS };
})(typeof window !== 'undefined' ? window : globalThis);
