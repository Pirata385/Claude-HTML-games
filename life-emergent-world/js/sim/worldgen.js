// World generation: parameters → derived quantities → terrain (plates), oceans, internal heat, initial state.
// Derived values (mass, density, year length, surface pressure) are computed, never chosen independently,
// so the initial conditions cannot contradict each other.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const C = L.C, clamp = L.clamp;

  const PRESETS = {
    primordial: {
      name: 'Terra primordial',
      desc: 'Um planeta parecido com a Terra de ~3,8 bilhões de anos atrás: Sol mais fraco (78%), dias de 16 h, atmosfera de N₂ e CO₂ com metano, sem oxigênio, oceano global com poucas terras e vulcanismo intenso.',
      params: {
        seed: 'gaia', level: 5,
        star: { luminosity: 0.78, mass: 1.0 },
        orbit: { distance: 1.0 },
        planet: { radius: 6371, gravity: 9.81, dayHours: 16, obliquity: 23.4 },
        atmosphere: { N2: 0.8, CO2: 0.1, CH4: 0.001, O2: 0, Ar: 0.009 },
        water: { gel: 2600 },
        geology: { continents: 0.15, activity: 2.5, plates: 9 },
      },
    },
    oceanico: {
      name: 'Mundo oceânico',
      desc: 'Muita água e nenhuma crosta continental: um oceano quase sem fim, só com arcos e ilhas vulcânicas submersas.',
      params: {
        seed: 'thalassa', level: 5, star: { luminosity: 1.0, mass: 1.0 }, orbit: { distance: 1.05 },
        planet: { radius: 7000, gravity: 10.5, dayHours: 20, obliquity: 15 },
        atmosphere: { N2: 1.0, CO2: 0.02, CH4: 0, O2: 0, Ar: 0.01 }, water: { gel: 4500 },
        geology: { continents: 0, activity: 1.5, plates: 10 },
      },
    },
    gelado: {
      name: 'Mundo gelado',
      desc: 'Mais longe da estrela e com pouco CO₂: a água tende a congelar. Será que o calor interno e o efeito estufa bastam?',
      params: {
        seed: 'boreas', level: 5, star: { luminosity: 1.0, mass: 1.0 }, orbit: { distance: 1.3 },
        planet: { radius: 6000, gravity: 9.0, dayHours: 24, obliquity: 30 },
        atmosphere: { N2: 1.0, CO2: 0.0003, CH4: 0, O2: 0, Ar: 0.01 }, water: { gel: 1500 },
        geology: { continents: 0.3, activity: 1.0, plates: 8 },
      },
    },
    estufa: {
      name: 'Mundo estufa',
      desc: 'Mais perto da estrela e com 2 bar de CO₂. Muito vapor d\'água pode reforçar o aquecimento.',
      params: {
        seed: 'cytherea', level: 5, star: { luminosity: 1.0, mass: 1.0 }, orbit: { distance: 0.88 },
        planet: { radius: 6100, gravity: 8.9, dayHours: 40, obliquity: 5 },
        atmosphere: { N2: 1.0, CO2: 2.0, CH4: 0, O2: 0, Ar: 0.02 }, water: { gel: 2000 },
        geology: { continents: 0.25, activity: 2.0, plates: 8 },
      },
    },
    arido: {
      name: 'Mundo árido',
      desc: 'Planeta menor e seco, com pouca água em bacias isoladas e continentes extensos.',
      params: {
        seed: 'dune', level: 5, star: { luminosity: 1.0, mass: 1.0 }, orbit: { distance: 0.92 },
        planet: { radius: 4800, gravity: 6.5, dayHours: 30, obliquity: 25 },
        atmosphere: { N2: 0.6, CO2: 0.08, CH4: 0, O2: 0, Ar: 0.01 }, water: { gel: 80 },
        geology: { continents: 0.45, activity: 1.0, plates: 7 },
      },
    },
    'terra-atual': {
      name: 'Referência: Terra atual',
      desc: 'Parâmetros da Terra de hoje (inclusive o O₂ produzido pela vida). Serve para validar a calibração do clima: a média deve ficar perto de 15 °C.',
      params: {
        seed: 'terra', level: 5, star: { luminosity: 1.0, mass: 1.0 }, orbit: { distance: 1.0 },
        planet: { radius: 6371, gravity: 9.81, dayHours: 24, obliquity: 23.44 },
        atmosphere: { N2: 0.78, CO2: 0.00042, CH4: 0.0000019, O2: 0.21, Ar: 0.0093 }, water: { gel: 2650 },
        geology: { continents: 0.38, activity: 1.0, plates: 12 },
      },
    },
  };

  function merge(base, over) {
    const out = {};
    for (const k in base) out[k] = (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) ? merge(base[k], (over && over[k]) || {}) : base[k];
    if (over) for (const k in over) if (!(k in out)) out[k] = over[k]; else if (!(base[k] && typeof base[k] === 'object')) out[k] = over[k];
    return out;
  }
  const num = (v, d) => (Number.isFinite(+v) ? +v : d);

  // Main-sequence luminosity for a stellar mass (L☉): used to keep luminosity within what such a star can have.
  const lumMS = (m) => (m >= 0.43 ? Math.pow(m, 4) : 0.23 * Math.pow(m, 2.3));

  function normalizeParams(input) {
    const p = merge(PRESETS.primordial.params, input || {});
    p.name = String(p.name || (input && input.preset && PRESETS[input.preset] ? PRESETS[input.preset].name : 'Mundo'));
    p.seed = String(p.seed == null || p.seed === '' ? 'gaia' : p.seed).slice(0, 64);
    p.level = clamp(Math.round(num(p.level, 5)), 2, 6);
    const s = p.star;
    s.mass = clamp(num(s.mass, 1), 0.2, 3);
    const lm = lumMS(s.mass);
    s.luminosity = clamp(num(s.luminosity, lm), 0.5 * lm, 2.5 * lm);
    p.orbit.distance = clamp(num(p.orbit.distance, 1), 0.1, 10);
    const pl = p.planet;
    pl.radius = clamp(num(pl.radius, 6371), 1000, 15000);
    // density = 3g / (4πGR) must stay between ~900 kg/m³ (ice) and 12000 kg/m³ (compressed iron)
    const R = pl.radius * 1000, k = 4 * Math.PI * C.GRAV * R / 3;
    pl.gravity = clamp(num(pl.gravity, 9.81), Math.max(0.5, 905 * k), Math.min(40, 11990 * k));
    pl.dayHours = clamp(num(pl.dayHours, 24), 4, 2000);
    pl.obliquity = clamp(num(pl.obliquity, 23.4), 0, 90);
    let dry = 0;
    for (const g in L.GASES) { p.atmosphere[g] = clamp(num(p.atmosphere[g], 0), 0, 200); dry += p.atmosphere[g]; }
    if (dry < 1e-4) p.atmosphere.N2 += 1e-4 - dry; // a trace of gas keeps pressure strictly positive
    p.water.gel = clamp(num(p.water.gel, 2600), 0, 10000);
    const ge = p.geology;
    ge.continents = clamp(num(ge.continents, 0.2), 0, 0.9);
    ge.activity = clamp(num(ge.activity, 1), 0, 5);
    ge.plates = clamp(Math.round(num(ge.plates, 9)), 3, 20);
    return p;
  }

  function deriveParams(p) {
    const R = p.planet.radius * 1000, g = p.planet.gravity, areaTotal = 4 * Math.PI * R * R;
    const massPlanet = g * R * R / C.GRAV, density = massPlanet / (4 / 3 * Math.PI * R * R * R);
    const a = p.orbit.distance * C.AU, Ms = p.star.mass * C.MSUN;
    const yearSec = 2 * Math.PI * Math.sqrt(a * a * a / (C.GRAV * Ms));
    const daySec = p.planet.dayHours * 3600;
    const S0 = C.SOLAR * p.star.luminosity / (p.orbit.distance * p.orbit.distance);
    const starRadius = Math.pow(p.star.mass, 0.8); // R☉, main-sequence approximation
    const starTemp = 5772 * Math.pow(p.star.luminosity / (starRadius * starRadius), 0.25);
    let P0 = 0, mass = 0, moles = 0;
    const gasMass = {};
    for (const k in L.GASES) { const pa = p.atmosphere[k] * 1e5; gasMass[k] = pa * areaTotal / g; P0 += pa; mass += gasMass[k]; moles += gasMass[k] / L.GASES[k].M; }
    const mu = mass / moles;
    const Teq = Math.pow(S0 * 0.7 / (4 * C.SIGMA), 0.25);
    return { R, g, areaTotal, massPlanet, density, yearSec, daySec, omega: 2 * Math.PI / daySec, S0,
      obliquity: p.planet.obliquity * Math.PI / 180, starRadius, starTemp, gasMass, P0, mu, Teq };
  }

  // Area-weighted value below which a fraction q of the surface lies.
  function areaQuantile(vals, area, q) {
    const idx = Array.from(vals.keys()).sort((a, b) => vals[a] - vals[b]);
    let tot = 0; for (let i = 0; i < area.length; i++) tot += area[i];
    let acc = 0;
    for (const i of idx) { acc += area[i]; if (acc >= q * tot) return vals[i]; }
    return vals[idx[idx.length - 1]];
  }

  // Multi-source shortest distance (radians) over grid edges; carries the source index.
  function distanceField(grid, isSource) {
    const n = grid.n, dist = new Float64Array(n).fill(Infinity), src = new Int32Array(n).fill(-1);
    for (let i = 0; i < n; i++) if (isSource[i]) { dist[i] = 0; src[i] = i; }
    for (let pass = 0, changed = true; changed && pass < 200; pass++) {
      changed = false;
      for (let e = 0; e < grid.ne; e++) {
        const a = grid.ea[e], b = grid.eb[e], l = grid.elen[e];
        if (dist[a] + l < dist[b]) { dist[b] = dist[a] + l; src[b] = src[a]; changed = true; }
        else if (dist[b] + l < dist[a]) { dist[a] = dist[b] + l; src[a] = src[b]; changed = true; }
      }
    }
    return { dist, src };
  }

  function generateTerrain(W, rng, noise) {
    const grid = W.grid, n = W.n, p = W.params, act = p.geology.activity, pos = grid.pos;
    // 1. plates: nearest seed to a noise-warped position (irregular boundaries)
    const np = p.geology.plates, seeds = [], axis = [], bias = [];
    for (let k = 0; k < np; k++) {
      let x = rng.normal(), y = rng.normal(), z = rng.normal(), r = Math.hypot(x, y, z);
      seeds.push([x / r, y / r, z / r]);
      x = rng.normal(); y = rng.normal(); z = rng.normal(); r = Math.hypot(x, y, z);
      const w = rng.range(0.4, 1.0); axis.push([x / r * w, y / r * w, z / r * w]);
      bias.push(rng.range(-1, 1));
    }
    for (let i = 0; i < n; i++) {
      const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
      const wx = x + 0.35 * noise.fbm(x * 2 + 11, y * 2, z * 2, 3), wy = y + 0.35 * noise.fbm(x * 2, y * 2 + 23, z * 2, 3), wz = z + 0.35 * noise.fbm(x * 2, y * 2, z * 2 + 37, 3);
      let best = 0, bd = -Infinity;
      for (let k = 0; k < np; k++) { const d = wx * seeds[k][0] + wy * seeds[k][1] + wz * seeds[k][2]; if (d > bd) { bd = d; best = k; } }
      W.plate[i] = best;
    }
    // 2. continental crust: low-frequency field plus a per-plate tendency; threshold = area quantile
    const cField = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
      cField[i] = noise.fbm(x * 1.4 + 5, y * 1.4, z * 1.4, 5) + 0.18 * bias[W.plate[i]];
    }
    const frac = p.geology.continents;
    const thr = frac <= 0 ? Infinity : frac >= 1 ? -Infinity : areaQuantile(cField, grid.area, 1 - frac);
    // 3. plate boundaries: convergence = relative velocity towards each other
    const conv = new Float64Array(n), isB = new Uint8Array(n), cnt = new Float64Array(n);
    for (let e = 0; e < grid.ne; e++) {
      const a = grid.ea[e], b = grid.eb[e];
      if (W.plate[a] === W.plate[b]) continue;
      const A = axis[W.plate[a]], B = axis[W.plate[b]];
      const mx = (pos[3 * a] + pos[3 * b]) / 2, my = (pos[3 * a + 1] + pos[3 * b + 1]) / 2, mz = (pos[3 * a + 2] + pos[3 * b + 2]) / 2;
      // velocity = ω × r for each plate at the edge midpoint
      const vax = A[1] * mz - A[2] * my, vay = A[2] * mx - A[0] * mz, vaz = A[0] * my - A[1] * mx;
      const vbx = B[1] * mz - B[2] * my, vby = B[2] * mx - B[0] * mz, vbz = B[0] * my - B[1] * mx;
      let dx = pos[3 * b] - pos[3 * a], dy = pos[3 * b + 1] - pos[3 * a + 1], dz = pos[3 * b + 2] - pos[3 * a + 2];
      const r = Math.hypot(dx, dy, dz); dx /= r; dy /= r; dz /= r;
      const c = (vax - vbx) * dx + (vay - vby) * dy + (vaz - vbz) * dz; // > 0: plates approach
      conv[a] += c; conv[b] += c; cnt[a]++; cnt[b]++; isB[a] = 1; isB[b] = 1;
    }
    let cmax = 1e-9;
    for (let i = 0; i < n; i++) if (cnt[i]) { conv[i] /= cnt[i]; cmax = Math.max(cmax, Math.abs(conv[i])); }
    for (let i = 0; i < n; i++) conv[i] /= cmax;
    const bd = distanceField(grid, isB);
    // 4. hotspots (mantle plumes)
    const nh = Math.round(2 + act * 1.6), hot = new Uint8Array(n);
    for (let k = 0; k < nh; k++) hot[rng.int(n)] = 1;
    const hd = nh > 0 ? distanceField(grid, hot) : { dist: new Float64Array(n).fill(Infinity) };
    // 5. elevation (m) and internal heat flux (W/m²)
    const q0 = 0.03 + 0.03 * act;
    for (let i = 0; i < n; i++) {
      const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
      const sCont = L.smoothstep(-0.05, 0.05, cField[i] - thr);
      W.crust[i] = cField[i] >= thr ? 1 : 0;
      let h = -4300 + 4700 * sCont + 250 * noise.fbm(x * 6, y * 6, z * 6, 4);
      const d = bd.dist[i], c = conv[bd.src[i]] || 0;
      const wm = Math.exp(-(d / 0.055) * (d / 0.055)), wr = Math.exp(-(d / 0.09) * (d / 0.09));
      let geo = q0 * (W.crust[i] ? 0.8 : 1.2);
      if (c > 0) {
        if (W.crust[i]) h += 3400 * c * wm;
        else if (sCont > 0.01) h -= 1500 * c * wm;
        else h += 2600 * c * Math.exp(-(d / 0.03) * (d / 0.03)) - 1200 * c * wm;
        if (c > 0.25 && d < 0.05) { W.volcanic[i] = 1; geo += 0.08 * act * c; }
      } else if (c < 0) {
        if (!W.crust[i]) h += (-2500 - h) * wr * Math.min(1, -c * 1.5);
        else { h -= 900 * -c * wm; if (c < -0.4 && d < 0.04) W.volcanic[i] = 1; }
        geo += 0.25 * act * -c * wr;
      }
      const dh = hd.dist[i];
      if (dh < 0.12) {
        const wh = Math.exp(-(dh / 0.04) * (dh / 0.04));
        h += 3800 * wh; geo += 1.2 * act * wh;
        if (wh > 0.3) W.volcanic[i] = 1;
      }
      h += 900 * sCont * Math.max(0, noise.ridged(x * 3 + 7, y * 3, z * 3, 5) - 0.45);
      W.elev[i] = h;
      W.geo[i] = Math.max(0.01, geo);
    }
  }

  // Fill basins with the requested water mass: sea level by bisection, then exact rescaling.
  function fillOceans(W) {
    const n = W.n, area = W.grid.area, R2 = W.derived.R * W.derived.R;
    const target = W.params.water.gel * C.RHO_W * W.derived.areaTotal;
    if (target <= 0) return 0;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) { lo = Math.min(lo, W.elev[i]); hi = Math.max(hi, W.elev[i]); }
    hi += W.params.water.gel + 1;
    const massAt = (s) => { let m = 0; for (let i = 0; i < n; i++) if (s > W.elev[i]) m += (s - W.elev[i]) * area[i]; return m * R2 * C.RHO_W; };
    for (let it = 0; it < 80; it++) { const mid = (lo + hi) / 2; if (massAt(mid) < target) lo = mid; else hi = mid; }
    const s = hi;
    let m = 0;
    for (let i = 0; i < n; i++) { W.water[i] = s > W.elev[i] ? (s - W.elev[i]) * C.RHO_W : 0; m += W.water[i] * area[i]; }
    const k = target / (m * R2);
    for (let i = 0; i < n; i++) W.water[i] *= k;
    return s;
  }

  const FIELDS64 = ['elev', 'water', 'ice', 'vapor', 'T', 'C', 'geo', 'presBase', 'pres', 'windU', 'windV', 'cloud', 'rh',
    'precip', 'evap', 'insol', 'absorbed', 'olr', 'albedo', 'snowfall'];
  const FIELDS8 = ['crust', 'plate', 'volcanic', 'vent'];

  function allocWorld(params, grid) {
    const p = normalizeParams(params), d = deriveParams(p);
    grid = grid && grid.level === p.level ? grid : L.buildGrid(p.level);
    const n = grid.n, f = () => new Float64Array(n), b = () => new Uint8Array(n);
    // Declared as one literal so V8 keeps a fixed shape (fast property access in the hot loops).
    return {
      version: L.MODEL_VERSION, params: p, derived: d, grid, n, scratch: {},
      elev: f(), water: f(), ice: f(), vapor: f(), T: f(), C: f(), geo: f(), presBase: f(), pres: f(),
      windU: f(), windV: f(), cloud: f(), rh: f(), precip: f(), evap: f(), insol: f(), absorbed: f(), olr: f(),
      albedo: f(), snowfall: f(),
      crust: b(), plate: b(), volcanic: b(), vent: b(),
      atm: { mass: Object.assign({}, d.gasMass), aerosol: 0, partial: null, P0: 0, pDry: 0, mu: 0.029, H: 8000, zref: 0, Tmean: 288 },
      clock: { t: 0, step: 0 },
      rng: new L.RNG(p.seed + ':natureza'),
      events: [], newEvents: null, ledger: null, history: null, flags: {}, diag: {},
      vents: null, volcList: null, sun: null,
    };
  }

  function createWorld(params, onProgress, grid) {
    const report = onProgress || (() => {});
    report(0.05, 'Construindo a grade geodésica');
    const W = allocWorld(params, grid);
    const rng = new L.RNG(W.params.seed + ':relevo'), noise = new L.Noise3(rng);
    report(0.25, 'Placas tectônicas e relevo');
    generateTerrain(W, rng, noise);
    report(0.55, 'Água preenchendo as bacias');
    // datum: the initial sea level is 0 m (all altitudes shown relative to it)
    const sea = fillOceans(W);
    for (let i = 0; i < W.n; i++) W.elev[i] -= sea;
    // vents: deep, hot sea floor
    const ventList = [];
    for (let i = 0; i < W.n; i++) if (W.water[i] > 3e5 && W.geo[i] > 0.25) { W.vent[i] = 1; ventList.push(i); }
    W.vents = Int32Array.from(ventList);
    report(0.7, 'Temperatura inicial');
    initialClimate(W);
    return W;
  }

  // First guess: annual-mean radiative balance by latitude (North 1975 Legendre approximation),
  // then a vapour column at 70% relative humidity. The simulation adjusts everything from here.
  function initialClimate(W) {
    const d = W.derived, n = W.n;
    // initial vapour must come out of the water inventory: borrow it from the ocean proportionally
    L.atmo.refresh(W);
    const pbar = W.atm.pDry / 1e5, pco2 = W.atm.partial.CO2 / 1e5;
    const tau = Math.sqrt(pbar) * (0.075 * Math.log(1 + pco2 / 1e-6) + 0.6 * pco2 + 0.62) + 0.27;
    let need = 0, have = 0;
    for (let i = 0; i < n; i++) {
      const x = W.grid.sinLat[i], P2 = (3 * x * x - 1) / 2;
      const S = d.S0 / 4 * (1 - 0.482 * P2);
      let T = Math.pow(Math.max(S * 0.7 - 45, 10) * (1 + 0.75 * tau) / C.SIGMA, 0.25) - 0.0045 * Math.max(0, W.elev[i]);
      T = clamp(T, 120, 700);
      W.T[i] = T;
      W.vapor[i] = 0.7 * L.atmo.satColumn(T, d.g);
      need += W.vapor[i] * W.grid.area[i];
      have += W.water[i] * W.grid.area[i];
    }
    const k = have > 0 ? Math.min(1, 0.5 * have / Math.max(need, 1e-30)) : 0;
    const take = 1 - (k * need) / Math.max(have, 1e-30);
    for (let i = 0; i < n; i++) { W.vapor[i] *= k; W.water[i] *= take; }
    L.atmo.refresh(W);
    for (let i = 0; i < n; i++) W.C[i] = L.atmo.heatCapacity(W, i);
  }

  L.PRESETS = PRESETS;
  L.normalizeParams = normalizeParams;
  L.deriveParams = deriveParams;
  L.allocWorld = allocWorld;
  L.createWorld = createWorld;
  L.WORLD_FIELDS64 = FIELDS64;
  L.WORLD_FIELDS8 = FIELDS8;
})(typeof self !== 'undefined' ? self : globalThis);
