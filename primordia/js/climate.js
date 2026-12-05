// Climate physics on the grid.
//  - daily-mean insolation by latitude with axial tilt, averaged over the year;
//  - grey-atmosphere greenhouse: Ts = Te·(1 + ¾τ)^¼, τ from CO2, CH4 and water vapour (Clausius–Clapeyron);
//  - surface, ice and cloud albedo (ice–albedo feedback can run away to a snowball);
//  - meridional heat diffusion, lapse rate with altitude;
//  - moisture carried by zonal winds, rain-out and orographic rain;
//  - faint young star: luminosity grows with age.
(function (root) {
  const PR = root.PR = root.PR || {};
  const { W, H, N, LAT, COSLAT } = PR.planet;
  const SIGMA = 5.670374e-8;

  function luminosity(world) {
    const s = world.star, t = world.age;
    let L = s.L0 * (0.7 + 0.3 * t / (0.46 * s.lifetime));
    if (t > s.lifetime) L *= 1 + 40 * Math.min(1, (t - s.lifetime) / (0.1 * s.lifetime)); // red giant
    return L;
  }
  function solarConstant(world) { return 1361 * luminosity(world) / (world.planet.au ** 2); }

  // Annual-mean daily insolation for each grid row (W/m²) for a given solar constant and tilt.
  function rowInsolation(S0, tiltDeg) {
    const out = new Float32Array(H), eps = tiltDeg * Math.PI / 180;
    for (let y = 0; y < H; y++) {
      const phi = LAT[y] * Math.PI / 180;
      let sum = 0;
      for (let k = 0; k < 24; k++) {
        const dec = Math.asin(Math.sin(eps) * Math.sin(2 * Math.PI * k / 24));
        const c = -Math.tan(phi) * Math.tan(dec);
        const h0 = c >= 1 ? 0 : c <= -1 ? Math.PI : Math.acos(c);
        sum += S0 / Math.PI * (h0 * Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.sin(h0));
      }
      out[y] = sum / 24;
    }
    return out;
  }

  function boilingPoint(Pbar) { // Clausius–Clapeyron for water
    return 1 / (1 / 373.15 - 8.314 * Math.log(Math.max(0.006, Pbar) / 1.013) / 40700);
  }
  function satVapour(T) { return 6.11 * Math.exp(17.27 * (T - 273.15) / Math.max(1, T - 35.85)); } // hPa

  function totalPressure(atm) { let p = 0; for (const k in atm) p += atm[k]; return p; }

  function init(world) {
    world.T = new Float32Array(N).fill(288);
    world.ice = new Float32Array(N);
    world.precip = new Float32Array(N);
    world.cloud = new Float32Array(N).fill(0.5);
    world.light = new Float32Array(N);
    world.uv = new Float32Array(N);
    world.veg = new Float32Array(N); // land plant cover, written by life
    world.waterAct = new Float32Array(N).fill(1); // water activity (wet–dry cycles)
    world.dustTau = 0; world.aerosol = 0; world.orbitalForcing = 1; world.uvBurst = 0;
    world.meanT = 288;
    for (let k = 0; k < 30; k++) update(world, 1e5);
  }

  function update(world, dt) {
    const atm = world.atm, P = totalPressure(atm);
    world.pressure = P;
    world.Tboil = boilingPoint(P);
    const S0 = solarConstant(world) * world.orbitalForcing;
    world.S0 = S0;
    if (!world._Q || Math.abs(world._QS - S0) > 0.5) { world._Q = rowInsolation(S0, world.planet.tilt); world._QS = S0; }
    const Q = world._Q;

    // Greenhouse optical depth
    const broad = Math.sqrt(Math.max(0.05, P));
    const tCO2 = 0.1 * Math.log(1 + (atm.CO2 || 0) / 1e-4);
    const tCH4 = 0.06 * Math.log(1 + (atm.CH4 || 0) / 1e-6);
    const tNH3 = 0.05 * Math.log(1 + (atm.NH3 || 0) / 1e-6);
    let oceanLiquid = 0, oceanAll = 0;
    for (let i = 0; i < N; i += 7) if (world.height[i] < 0) { oceanAll++; if (world.ice[i] < 0.5) oceanLiquid++; }
    const wet = oceanAll ? 0.25 + 0.75 * oceanLiquid / oceanAll : 0.1;
    // Vapour grows ~6%/K (Clausius–Clapeyron) but its absorption bands saturate, so τ grows more slowly;
    // above ~330 K the feedback exceeds 1 and a runaway (moist) greenhouse follows.
    const tH2O = Math.min(30, 0.64 * Math.exp(0.025 * (world.meanT - 288)) * wet);
    const tau = (tCO2 + tCH4 + tNH3 + tH2O) * broad;
    world.tau = tau;
    const ghf = Math.pow(1 + 0.75 * tau, 0.25);
    // Organic haze (CH4/CO2 > 0.1) reflects sunlight: the anti-greenhouse of a Titan-like sky.
    const haze = (atm.CH4 || 0) / Math.max(1e-6, atm.CO2 || 1e-6) > 0.1 ? Math.min(0.25, 0.4 * (atm.CH4 || 0) / Math.max(0.001, P)) : 0;
    world.haze = haze;
    world.dustTau = Math.max(0, world.dustTau);
    const dimming = Math.exp(-world.dustTau - world.aerosol);

    // Radiative equilibrium per cell
    const Trad = world._Trad || (world._Trad = new Float32Array(N));
    const rowMean = new Float64Array(H), rowW = new Float64Array(H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, ocean = world.height[i] < 0, ice = world.ice[i];
        let a = ocean ? 0.06 : 0.3 - 0.14 * world.veg[i];
        a = a * (1 - ice) + 0.62 * ice;
        const c = world.cloud[i];
        const aEff = c * 0.42 + (1 - c) * a + haze + 0.25 * (1 - dimming);
        const Te = Math.pow(Math.max(1, Q[y] * (1 - Math.min(0.95, aEff)) * dimming) / SIGMA, 0.25);
        let Ts = Te * ghf;
        if (!ocean) Ts -= 6.5 * world.height[i] / 1000;
        Trad[i] = Ts;
        rowMean[y] += Ts; rowW[y]++;
      }
      rowMean[y] /= rowW[y];
    }
    // Meridional heat transport: diffuse the zonal means (atmosphere + ocean), thicker air carries more.
    const D = Math.min(0.48, 0.3 * Math.sqrt(P));
    const rm = Float64Array.from(rowMean);
    for (let it = 0; it < 40; it++) {
      const prev = Float64Array.from(rm);
      for (let y = 0; y < H; y++) {
        const a = prev[Math.max(0, y - 1)], b = prev[Math.min(H - 1, y + 1)];
        rm[y] = prev[y] + D * ((a + b) / 2 - prev[y]);
      }
      // keep the energy-weighted mean fixed (diffusion only moves heat)
    }
    let sumT = 0, sumW = 0;
    const relax = Math.min(1, dt / 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, ocean = world.height[i] < 0;
      const keep = ocean ? 0.35 : 0.75; // oceans damp local contrasts
      const target = rm[y] + keep * (Trad[i] - rowMean[y]) + (world.heat ? world.heat[i] : 0);
      world.T[i] += (target - world.T[i]) * relax;
      sumT += world.T[i] * COSLAT[y]; sumW += COSLAT[y];
    }
    world.meanT = sumT / sumW;

    // Ice
    for (let i = 0; i < N; i++) {
      const T = world.T[i];
      const target = world.height[i] < 0 ? PR.clamp((271.5 - T) / 6, 0, 1) : PR.clamp((269 - T) / 8, 0, 1) * (world.precip[i] > 0.05 ? 1 : 0.3);
      world.ice[i] += (target - world.ice[i]) * Math.min(1, dt / 200);
    }
    moisture(world);

    // Light and UV at the surface
    const uvTop = world.star.uvFactor * (1 + 4 * Math.exp(-world.age / 0.6e9)) * (1 + world.uvBurst);
    const o2 = atm.O2 || 0;
    const ozone = Math.min(1.2, Math.sqrt(o2 / 0.21)) * (atm.O3scale === undefined ? 1 : atm.O3scale);
    world.ozone = ozone;
    world.uvTop = uvTop;
    const shield = Math.exp(-6 * ozone) * (1 - Math.min(0.7, haze * 3));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      world.light[i] = Q[y] / 340 * (1 - 0.5 * world.cloud[i]) * (1 - 0.9 * world.ice[i]) * dimming;
      world.uv[i] = uvTop * shield * (world.height[i] < 0 ? 0.15 : 1) * (1 - 0.3 * world.cloud[i]);
    }
    world.pH = PR.clamp(8.2 - 0.5 * Math.log10(Math.max(1e-7, atm.CO2 || 1e-7) / 2.8e-4), 5.5, 9.6);
    world.lightning = PR.clamp(0.1 + (world.meanT - 245) / 50, 0.1, 2.5) * (0.5 + world.cloudMean) * (1 + 0.5 * (world.volcanism || 1));
    // decay of transient forcing
    const f = Math.exp(-dt / 3);
    world.dustTau *= f; world.aerosol *= Math.exp(-dt / 2); world.uvBurst *= Math.exp(-dt / 5);
    if (world.heat) { let any = false; for (let i = 0; i < N; i++) { world.heat[i] *= f; if (Math.abs(world.heat[i]) > 0.5) any = true; } if (!any) world.heat = null; }
  }

  // Moisture carried by prevailing winds; rain-out with Hadley-cell banding and orographic lift.
  function moisture(world) {
    const es288 = satVapour(288);
    let cloudSum = 0;
    for (let y = 0; y < H; y++) {
      const lat = Math.abs(LAT[y]);
      const dir = lat < 30 || lat > 62 ? -1 : 1; // trade winds / westerlies / polar easterlies
      const band = 0.18 + 0.4 * Math.exp(-((LAT[y] / 9) ** 2)) - 0.12 * Math.exp(-(((lat - 27) / 8) ** 2)) + 0.12 * Math.exp(-(((lat - 55) / 10) ** 2));
      let m = 0;
      for (let pass = 0; pass < 2; pass++) for (let k = 0; k < W; k++) {
        const x = dir > 0 ? k : W - 1 - k, i = y * W + x;
        const prevX = (x - dir + W) % W, prev = y * W + prevX;
        const ocean = world.height[i] < 0;
        if (ocean && world.ice[i] < 0.8 && world.T[i] < world.Tboil) m += 0.5 * satVapour(world.T[i]) / es288;
        const lift = Math.max(0, world.height[i] - Math.max(0, world.height[prev])) / 1500;
        const rate = PR.clamp(band * (ocean ? 0.6 : 1) + lift, 0.02, 0.95);
        const p = m * rate;
        m -= p;
        if (pass === 1) {
          world.precip[i] = p;
          world.cloud[i] = PR.clamp(0.2 + 0.55 * Math.min(1, m / 2) + 0.4 * p, 0.05, 0.95);
          cloudSum += world.cloud[i];
          // Water activity: shallow seas and wet–dry land pools evaporate and concentrate solutes.
          const h = world.height[i];
          if (ocean) world.waterAct[i] = h > -150 ? 0.08 : h > -600 ? 0.6 : 1;
          else world.waterAct[i] = p > 0.04 && p < 0.9 ? PR.clamp(0.02 + p * 0.3, 0.02, 1) : 1;
        }
      }
    }
    world.cloudMean = cloudSum / N;
  }

  PR.climate = { init, update, luminosity, solarConstant, rowInsolation, boilingPoint, satVapour, totalPressure };
})(typeof window !== 'undefined' ? window : globalThis);
