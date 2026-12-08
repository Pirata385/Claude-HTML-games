// Star and planet generation. Physical relations used:
//  main-sequence luminosity L ∝ M^4, lifetime t ∝ M^-2.5, Teff ∝ M^0.5;
//  rocky radius R ∝ M^0.27, g = G·M/R², v_esc = √(2GM/R);
//  Jeans escape parameter λ = (v_esc / v_thermal)² decides which gases the atmosphere keeps.
(function (root) {
  const PR = root.PR = root.PR || {};
  const W = 128, H = 64, N = W * H;
  const kB = 1.380649e-23, AMU = 1.6605e-27;

  const SYL = ['ka', 'ri', 'to', 'ne', 'ul', 'zo', 'xi', 'mar', 'th', 'eo', 'ly', 'qu', 'an', 'os', 've', 'ra', 'gal', 'ion', 'ce', 'du', 'ph', 'yr', 'sa', 'tem'];
  function makeName(rng) {
    let s = '';
    const n = rng.int(2, 3);
    for (let i = 0; i < n; i++) s += rng.pick(SYL);
    return s[0].toUpperCase() + s.slice(1);
  }

  // Grid geometry: equirectangular, wraps east–west.
  const LAT = new Float32Array(H), COSLAT = new Float32Array(H);
  for (let y = 0; y < H; y++) { LAT[y] = 90 - (y + 0.5) * 180 / H; COSLAT[y] = Math.cos(LAT[y] * Math.PI / 180); }
  const VX = new Float32Array(N), VY = new Float32Array(N), VZ = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const la = LAT[y] * Math.PI / 180, lo = ((x + 0.5) * 360 / W - 180) * Math.PI / 180, i = y * W + x;
    VX[i] = Math.cos(la) * Math.cos(lo); VY[i] = Math.sin(la); VZ[i] = Math.cos(la) * Math.sin(lo);
  }
  const wrapX = (x) => ((x % W) + W) % W;
  const idx = (x, y) => y * W + wrapX(x);
  function neighbors4(i, out) {
    const x = i % W, y = (i / W) | 0; let n = 0;
    out[n++] = idx(x - 1, y); out[n++] = idx(x + 1, y);
    if (y > 0) out[n++] = i - W;
    if (y < H - 1) out[n++] = i + W;
    return n;
  }

  // Jeans escape: e-folding retention time (years) for a gas of molecular mass m (amu).
  function jeans(mAmu, vEsc, Texo) {
    const vth = Math.sqrt(2 * kB * Texo / (mAmu * AMU));
    const lambda = (vEsc / vth) ** 2;
    const tau = 1e3 * Math.exp(Math.min(lambda, 700)) / (1 + lambda);
    return { lambda, vth, tau, retained: lambda > 30 };
  }

  // Habitable zone in insolation relative to Earth's (Kopparapu et al. 2013): inner edge at the
  // runaway greenhouse, outer edge at the maximum CO2 greenhouse, both shifting with the star's colour.
  function habitableZone(Teff) {
    const t = Teff - 5780;
    const f = (S, a, b, c, d) => S + a * t + b * t * t + c * t ** 3 + d * t ** 4;
    return {
      inner: f(1.0385, 1.2456e-4, 1.4612e-8, -7.6345e-12, -1.7511e-15),
      outer: f(0.3507, 5.9578e-5, 1.6707e-9, -3.0058e-12, -5.1925e-16),
    };
  }

  function generate(seed) {
    const rng = new PR.RNG('planet:' + seed);
    const noise = new PR.Noise3(PR.hashString('terrain:' + seed));
    const noise2 = new PR.Noise3(PR.hashString('detail:' + seed));

    // ---------- Star ----------
    const Ms = rng.range(0.55, 1.3);
    const star = {
      mass: Ms, L0: Math.pow(Ms, 4), Teff: 5772 * Math.pow(Ms, 0.505), radius: Math.pow(Ms, 0.8),
      lifetime: 10e9 * Math.pow(Ms, -2.5), name: makeName(rng),
    };
    star.uvFactor = Math.pow(star.Teff / 5772, 4); // hotter stars emit relatively more UV

    // ---------- Planet ----------
    const Mp = rng.range(0.4, 2.6);
    const Rp = Math.pow(Mp, 0.27);
    const planet = {
      name: makeName(rng), mass: Mp, radius: Rp,
      g: 9.81 * Mp / (Rp * Rp), vEsc: 11186 * Math.sqrt(Mp / Rp),
      tilt: rng.range(0, 40), day: rng.range(10, 60), moon: rng.chance(0.6), moonSize: rng.range(0.15, 0.4),
      radiusM: 6.371e6 * Rp,
    };
    planet.areaM2 = 4 * Math.PI * planet.radiusM ** 2;
    // Orbit: always inside the star's habitable zone (Kopparapu et al. 2013) at the age the story
    // starts. Whether the planet is actually warm, hot or frozen is up to its air.
    const age0 = rng.range(30e6, 60e6); // the magma ocean has just solidified
    const L0start = star.L0 * (0.7 + 0.3 * age0 / (0.46 * star.lifetime));
    const hz = habitableZone(star.Teff);
    planet.Sstart = rng.range(hz.outer, hz.inner); // insolation relative to Earth's today
    planet.au = Math.sqrt(L0start / planet.Sstart);
    planet.flux0 = star.L0 / planet.au ** 2;
    planet.year = Math.sqrt(planet.au ** 3 / Ms); // Kepler's third law, in Earth years
    star.hz = hz;

    // ---------- Terrain: plates on the sphere ----------
    const nPlates = rng.int(9, 16);
    const plates = [];
    const oceanFrac = rng.range(0.45, 0.88);
    for (let p = 0; p < nPlates; p++) {
      const z = rng.range(-1, 1), t = rng.range(0, Math.PI * 2), r = Math.sqrt(1 - z * z);
      const v = [rng.normal(), rng.normal(), rng.normal()];
      plates.push({ x: r * Math.cos(t), y: z, z: r * Math.sin(t), v, continental: rng.chance(1 - oceanFrac + 0.05) });
    }
    if (!plates.some((p) => p.continental)) plates[0].continental = true;
    const plate = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      // warp the sample point so plate edges are ragged
      const wx = VX[i] + 0.25 * noise.noise(VX[i] * 3, VY[i] * 3, VZ[i] * 3);
      const wy = VY[i] + 0.25 * noise.noise(VX[i] * 3 + 9, VY[i] * 3, VZ[i] * 3);
      const wz = VZ[i] + 0.25 * noise.noise(VX[i] * 3, VY[i] * 3 + 9, VZ[i] * 3);
      let best = 0, bd = -9;
      for (let p = 0; p < nPlates; p++) {
        const d = wx * plates[p].x + wy * plates[p].y + wz * plates[p].z;
        if (d > bd) { bd = d; best = p; }
      }
      plate[i] = best;
    }
    // Boundary type from relative plate motion along the boundary normal.
    const boundary = new Float32Array(N); // >0 convergent, <0 divergent
    const nb = new Int32Array(4);
    for (let i = 0; i < N; i++) {
      const k = neighbors4(i, nb);
      for (let j = 0; j < k; j++) {
        const o = nb[j];
        if (plate[o] === plate[i]) continue;
        const A = plates[plate[i]], B = plates[plate[o]];
        const nx = VX[o] - VX[i], ny = VY[o] - VY[i], nz = VZ[o] - VZ[i];
        const rel = (A.v[0] - B.v[0]) * nx + (A.v[1] - B.v[1]) * ny + (A.v[2] - B.v[2]) * nz;
        boundary[i] += rel * 20;
      }
    }
    // Distance to nearest boundary (BFS), and the type carried along.
    const dist = new Float32Array(N).fill(99), btype = new Float32Array(N);
    let q = [];
    for (let i = 0; i < N; i++) if (boundary[i] !== 0) { dist[i] = 0; btype[i] = boundary[i]; q.push(i); }
    while (q.length) {
      const nq = [];
      for (const i of q) {
        const k = neighbors4(i, nb);
        for (let j = 0; j < k; j++) if (dist[nb[j]] > dist[i] + 1 && dist[i] < 8) { dist[nb[j]] = dist[i] + 1; btype[nb[j]] = btype[i]; nq.push(nb[j]); }
      }
      q = nq;
    }
    const hraw = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const P = plates[plate[i]];
      let h = P.continental ? 0.35 : -0.55;
      const fall = Math.exp(-dist[i] / 2.2);
      const b = PR.clamp(btype[i], -2, 2);
      if (b > 0) h += (P.continental ? 0.55 : -0.25) * b * 0.5 * fall; // mountains / trenches
      else h += (P.continental ? -0.25 : 0.25) * -b * 0.5 * fall; // rift / mid-ocean ridge
      h += 0.45 * noise.fbm(VX[i] * 2.2, VY[i] * 2.2, VZ[i] * 2.2, 5);
      h += 0.12 * noise2.fbm(VX[i] * 8, VY[i] * 8, VZ[i] * 8, 3);
      hraw[i] = h;
    }
    // Sea level: the quantile that gives the target ocean fraction (area-weighted by cos(lat)).
    const order = Array.from(hraw.keys()).sort((a, b) => hraw[a] - hraw[b]);
    let totalW = 0; for (let y = 0; y < H; y++) totalW += COSLAT[y] * W;
    let acc = 0, sea = 0;
    for (const i of order) { acc += COSLAT[(i / W) | 0]; if (acc >= oceanFrac * totalW) { sea = hraw[i]; break; } }
    let hmin = Infinity, hmax = -Infinity;
    for (let i = 0; i < N; i++) { hmin = Math.min(hmin, hraw[i] - sea); hmax = Math.max(hmax, hraw[i] - sea); }
    const height = new Float32Array(N);
    const reliefScale = 1 / Math.sqrt(planet.g / 9.81); // weaker gravity, taller mountains
    for (let i = 0; i < N; i++) {
      const h = hraw[i] - sea;
      height[i] = (h > 0 ? (h / hmax) * 7000 : -(h / hmin) * 9000 - 200) * reliefScale;
      if (h <= 0) height[i] = Math.min(height[i], -20);
    }

    // Volcanoes and hydrothermal vents
    const vent = new Float32Array(N), volcano = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const b = btype[i];
      if (dist[i] <= 1 && b < -0.3 && height[i] < 0) vent[i] = Math.min(1, -b * 0.6);
      if (dist[i] <= 2 && b > 0.4 && height[i] > 0 && rng.chance(0.12)) volcano[i] = rng.range(0.4, 1);
    }
    const hotspots = rng.int(3, 7);
    for (let k = 0; k < hotspots; k++) {
      const i = rng.int(0, N - 1);
      if (height[i] < 0) vent[i] = Math.max(vent[i], 0.8); else volcano[i] = 1;
    }
    let ventCount = 0; for (let i = 0; i < N; i++) if (vent[i] > 0) ventCount++;
    if (ventCount < 6) { // guarantee hydrothermal activity somewhere in the ocean
      for (let tries = 0; tries < 5000 && ventCount < 6; tries++) { const i = rng.int(0, N - 1); if (height[i] < -1000 && !vent[i]) { vent[i] = 0.7; ventCount++; } }
    }
    // Crust type: mafic (oceanic, Fe/Mg rich) vs felsic (continental, Si/K rich), 0..1
    const felsic = new Float32Array(N);
    for (let i = 0; i < N; i++) felsic[i] = PR.clamp((plates[plate[i]].continental ? 0.7 : 0.15) + 0.3 * noise2.noise(VX[i] * 4 + 3, VY[i] * 4, VZ[i] * 4), 0, 1);

    // ---------- Atmosphere ----------
    const Texo = 900 * Math.pow(planet.flux0 * star.uvFactor, 0.25) + 200;
    const pressure = rng.range(0.4, 2.5) * Math.pow(Mp, 0.6); // background gases (N2, Ar…)
    const reducing = rng.range(0, 1); // 1 = strongly reducing (H2, CH4, NH3), 0 = neutral (CO2, N2)
    // Volatile carbon: Earth holds ~60–90 bar of CO2 locked in carbonates. A young planet still has
    // much of its inventory in the air, so it starts as a hot, steamy CO2 world; weathering on land
    // and on the seafloor then draws it down over tens of millions of years.
    const volatile = rng.range(0.15, 1.8) * (1.2 - reducing * 0.8);
    const co2Start = 60 * volatile * Math.pow(Mp, 0.9) * rng.range(0.35, 0.9);
    const frac = {
      N2: rng.range(0.55, 0.9), CO2: 0,
      CH4: rng.range(0.0005, 0.02) * reducing, H2: rng.range(0.001, 0.06) * reducing, NH3: rng.range(0, 0.0004) * reducing,
      CO: rng.range(0, 0.01) * reducing, Ar: rng.range(0.005, 0.015), H2S: rng.range(0.00001, 0.0005), SO2: rng.range(0, 0.00005),
      He: 0.0005, O2: 1e-7, O3: 0,
    };
    const ftot = Object.values(frac).reduce((a, b) => a + b, 0);
    const atm = {};
    for (const [k, v] of Object.entries(frac)) atm[k] = (v / ftot) * pressure;
    atm.CO2 = co2Start;
    const escape = {};
    for (const g of ['H2', 'He', 'N2', 'O2', 'CO2', 'CH4', 'NH3', 'H2O', 'Ar']) {
      const m = g === 'H2O' ? 18 : g === 'He' ? 4 : g === 'Ar' ? 40 : PR.chem.SP[g].mass;
      escape[g] = jeans(m, planet.vEsc, Texo);
    }

    const world = {
      seed: String(seed), W, H, N, star, planet, plates, plate, height, vent, volcano, felsic, boundary: btype,
      oceanFrac, atm, escape, Texo, reducing,
      age: age0, volatile, // years since the planet formed; the story starts as the crust solidifies
    };
    world.molsPerBar = (planet.areaM2 * 1e5 / planet.g) / 0.029;
    let oceanCells = 0, depthSum = 0;
    for (let i = 0; i < N; i++) if (height[i] < 0) { oceanCells += COSLAT[(i / W) | 0]; depthSum += -height[i] * COSLAT[(i / W) | 0]; }
    world.oceanCellsW = oceanCells;
    // litres of water per (cos-weighted) ocean cell column
    world.cellAreaM2 = planet.areaM2 / totalW;
    world.meanDepth = depthSum / Math.max(1, oceanCells);
    return world;
  }

  PR.planet = { W, H, N, LAT, COSLAT, VX, VY, VZ, idx, wrapX, neighbors4, generate, jeans, makeName, habitableZone };
})(typeof window !== 'undefined' ? window : globalThis);
