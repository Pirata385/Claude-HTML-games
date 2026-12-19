// Climate: insolation, albedo, grey-atmosphere radiation (semi-implicit), implicit heat transport,
// and the diagnostic pressure/wind/cloud fields. See docs/modelos.md for equations and limits.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const C = L.C;

  // Tunable model constants (calibrated against the present-day Earth reference; see modelos.md).
  const K = L.CLIMATE = {
    ALB_OCEAN: 0.07, ALB_BASALT: 0.14, ALB_GRANITE: 0.24, ALB_ICE: 0.58, ALB_CLOUD: 0.26,
    ICE_COVER: 80,        // kg/m² of ice/snow that fully covers a surface
    TAU_CO2_LOG: 0.075,   // grey optical depth per e-fold of pCO₂ (≈ 3.7 W/m² per doubling at Earth's state)
    TAU_CO2_LIN: 0.6,     // extra optical depth per bar of CO₂ (thick CO₂ atmospheres)
    TAU_CH4: 0.018, TAU_H2O: 0.088, H2O_EXP: 0.6, TAU_CLOUD: 0.45,
    D_ATM: 0.45,          // large-scale atmospheric heat diffusion, W m⁻² K⁻¹ (Earth, 1 bar, 24 h day)
    D_OCEAN: 0.25,        // extra heat diffusion between open-ocean cells
    LAPSE: 0.0065,        // K/m: temperature is diffused as potential temperature T + Γz
    KAPPA_P: 110,         // Pa per K of temperature anomaly (thermal lows/highs), at 1 bar
    FRICTION: 1.2e-5,     // s⁻¹ surface drag in the wind balance
    WIND_MAX: 40,
  };

  // Top-of-atmosphere insolation (W/m²) per cell for this step.
  function insolation(W, mode, t, dt) {
    const d = W.derived, g = W.grid, n = W.n, Q = W.insol;
    const tm = t + dt / 2;
    const season = 2 * Math.PI * (tm / d.yearSec);
    const dec = Math.asin(Math.sin(d.obliquity) * Math.sin(season));
    const sd = Math.sin(dec), cd = Math.cos(dec), S0 = d.S0 * (1 - 0); // circular orbit (Part 1)
    W.sun = { dec, lon: -2 * Math.PI * (tm / d.daySec) };
    if (mode === 'diurnal') {
      const rot = 2 * Math.PI * (tm / d.daySec);
      for (let i = 0; i < n; i++) {
        const mu = g.sinLat[i] * sd + g.cosLat[i] * cd * Math.cos(g.lon[i] + rot);
        Q[i] = mu > 0 ? S0 * mu : 0;
      }
    } else {
      const td = Math.tan(dec);
      for (let i = 0; i < n; i++) {
        const sl = g.sinLat[i], cl = g.cosLat[i];
        const x = cl > 1e-9 ? -(sl / cl) * td : (sl * sd > 0 ? -2 : 2);
        const h0 = x >= 1 ? 0 : x <= -1 ? Math.PI : Math.acos(x);
        Q[i] = Math.max(0, S0 / Math.PI * (h0 * sl * sd + cl * cd * Math.sin(h0)));
      }
    }
  }

  // Grey optical depth of well-mixed gases at the reference (global mean) pressure.
  function gasTau(W) {
    const p = W.atm.partial, P0bar = W.atm.P0 / 1e5;
    const co2 = p.CO2 / 1e5, ch4 = p.CH4 / 1e5;
    const broad = Math.sqrt(Math.max(P0bar, 0));
    return { broad, tauGas: broad * (K.TAU_CO2_LOG * Math.log(1 + co2 / 1e-6) + K.TAU_CO2_LIN * co2 + K.TAU_CH4 * Math.log(1 + ch4 / 2e-7)) };
  }

  // Radiation: absorbed sunlight + internal heat − outgoing long-wave, linearised implicitly in T.
  function radiation(W, dt) {
    const n = W.n, area = W.grid.area, R2 = W.derived.R * W.derived.R, P0 = W.atm.P0;
    const { broad, tauGas } = gasTau(W);
    const pbar = P0 / 1e5;
    const rRay = 0.3 * (1 - Math.exp(-pbar / 6));
    const rAer = 0.4 * (1 - Math.exp(-W.atm.aerosol));
    let eSolar = 0, eOlr = 0, eGeo = 0, eClip = 0;
    for (let i = 0; i < n; i++) {
      const ice = W.ice[i], wat = W.water[i], cl = W.cloud[i];
      let as = W.crust[i] ? K.ALB_GRANITE : K.ALB_BASALT;
      const fw = wat >= 1000 ? 1 : wat / 1000;
      as += (K.ALB_OCEAN - as) * fw;
      const fi = ice >= K.ICE_COVER ? 1 : ice / K.ICE_COVER;
      as += (K.ALB_ICE - as) * fi;
      let a = cl * K.ALB_CLOUD + (1 - cl * K.ALB_CLOUD) * as;
      a = rAer + (1 - rAer) * a;
      a = rRay + (1 - rRay) * a;
      W.albedo[i] = a;
      const qa = W.insol[i] * (1 - a);
      W.absorbed[i] = qa;
      const pr = W.presBase[i] / P0;
      const tau = (tauGas + broad * K.TAU_H2O * Math.pow(W.vapor[i], K.H2O_EXP)) * pr + K.TAU_CLOUD * cl;
      const k = C.SIGMA / (1 + 0.75 * tau);
      const T = W.T[i], T3 = T * T * T, F = k * T3 * T, dF = 4 * k * T3;
      const Ci = W.C[i];
      let Tn = T + dt * (qa + W.geo[i] - F) / (Ci + dF * dt);
      const emitted = dt * (F + dF * (Tn - T)); // J/m², consistent with the update above
      W.olr[i] = emitted / dt;
      const A = area[i] * R2;
      eSolar += qa * dt * A; eGeo += W.geo[i] * dt * A; eOlr -= emitted * A;
      if (Tn < 20 || Tn > 4000) { const Tc = Tn < 20 ? 20 : 4000; eClip += Ci * (Tc - Tn) * A; Tn = Tc; }
      W.T[i] = Tn;
    }
    const E = W.ledger.energy;
    E.solar += eSolar; E.olr += eOlr; E.geo += eGeo; E.clip += eClip;
  }

  // Preconditioned conjugate gradient for (diag(m) + dt·Lk) x = m·x0 (graph Laplacian with edge weights k).
  // x holds the initial guess (x0) on entry and the solution on exit. Returns the iteration count.
  function solveImplicit(grid, m, k, dt, x, S, tol, maxIt) {
    const n = grid.n, ne = grid.ne, ea = grid.ea, eb = grid.eb;
    const b = S.b, r = S.r, z = S.z, p = S.p, Ap = S.Ap, dg = S.dg;
    for (let i = 0; i < n; i++) { b[i] = m[i] * x[i]; dg[i] = m[i]; }
    for (let e = 0; e < ne; e++) { const w = dt * k[e]; dg[ea[e]] += w; dg[eb[e]] += w; }
    // r = b − A x
    for (let i = 0; i < n; i++) r[i] = 0;
    for (let e = 0; e < ne; e++) { const a = ea[e], c = eb[e], f = dt * k[e] * (x[a] - x[c]); r[a] -= f; r[c] += f; }
    let bb = 0, rz = 0;
    for (let i = 0; i < n; i++) { bb += b[i] * b[i]; z[i] = r[i] / dg[i]; p[i] = z[i]; rz += r[i] * z[i]; }
    const lim = tol * tol * bb;
    let it = 0;
    for (; it < maxIt; it++) {
      let rr = 0;
      for (let i = 0; i < n; i++) rr += r[i] * r[i];
      if (rr <= lim) break;
      for (let i = 0; i < n; i++) Ap[i] = m[i] * p[i];
      for (let e = 0; e < ne; e++) { const a = ea[e], c = eb[e], f = dt * k[e] * (p[a] - p[c]); Ap[a] += f; Ap[c] -= f; }
      let pAp = 0;
      for (let i = 0; i < n; i++) pAp += p[i] * Ap[i];
      if (!(pAp > 0)) break;
      const alpha = rz / pAp;
      let rzn = 0;
      for (let i = 0; i < n; i++) { x[i] += alpha * p[i]; r[i] -= alpha * Ap[i]; z[i] = r[i] / dg[i]; rzn += r[i] * z[i]; }
      const beta = rzn / rz; rz = rzn;
      for (let i = 0; i < n; i++) p[i] = z[i] + beta * p[i];
    }
    return it;
  }
  function scratch(W) {
    const S = W.scratch, n = W.n, ne = W.grid.ne;
    if (!S.b || S.b.length !== n) {
      for (const f of ['b', 'r', 'z', 'p', 'Ap', 'dg', 'x', 'm', 'aux', 'out']) S[f] = new Float64Array(n);
      S.k = new Float64Array(ne); S.flux = new Float64Array(ne);
    }
    return S;
  }

  // Rotation and pressure scale the large-scale eddy transport (slower rotation, thicker air → more transport).
  function transportScale(W) {
    const pbar = Math.max(W.atm.P0 / 1e5, 1e-4);
    const rot = Math.pow(Math.min(Math.max(W.derived.daySec / 86400, 0.1), 100), 0.3);
    return Math.pow(pbar, 0.7) * rot;
  }

  // Implicit diffusion of potential temperature, applied as edge fluxes (exactly conservative).
  function transportHeat(W, dt) {
    const S = scratch(W), g = W.grid, n = W.n, ne = g.ne, x = S.x, m = S.m, k = S.k;
    const datm = K.D_ATM * transportScale(W);
    for (let i = 0; i < n; i++) {
      const zs = Math.max(0, W.elev[i] + W.water[i] / C.RHO_W);
      S.aux[i] = K.LAPSE * zs;
      x[i] = W.T[i] + S.aux[i];
      m[i] = W.C[i] * g.area[i];
    }
    for (let e = 0; e < ne; e++) {
      const a = g.ea[e], b = g.eb[e];
      let D = datm;
      if (W.water[a] > 1e5 && W.water[b] > 1e5) D += K.D_OCEAN / (1 + 0.5 * (W.ice[a] + W.ice[b]) / 1000);
      k[e] = D * g.eface[e] / g.elen[e];
    }
    W.diag.cgHeat = solveImplicit(g, m, k, dt, x, S, 1e-4, 25);
    for (let i = 0; i < n; i++) S.r[i] = 0;
    for (let e = 0; e < ne; e++) { const a = g.ea[e], b = g.eb[e], f = dt * k[e] * (x[b] - x[a]); S.r[a] += f; S.r[b] -= f; }
    for (let i = 0; i < n; i++) W.T[i] += S.r[i] / m[i];
  }

  // Diagnostic fields: relative humidity, clouds, pressure anomaly and wind.
  function diagnose(W) {
    L.atmo.refresh(W);
    const g = W.grid, n = W.n, ne = g.ne, d = W.derived, S = scratch(W);
    const kp = K.KAPPA_P * (W.atm.P0 / 1e5);
    let th = 0;
    for (let i = 0; i < n; i++) {
      const Ws = L.atmo.satColumn(W.T[i], d.g);
      const rh = W.vapor[i] / Ws;
      W.rh[i] = rh;
      // cover from column humidity; optical thickness grows with the water available to condense
      // stratiform part from humidity, convective part from rain rate
      let c = (rh - 0.45) / 0.5; c = c <= 0 ? 0 : c >= 1 ? 1 : c;
      const cv = 1 - Math.exp(-W.precip[i] * 86400 / 6);
      W.cloud[i] = (c > cv ? c : cv) * (1 - Math.exp(-W.vapor[i] / 8));
      S.aux[i] = W.T[i] + K.LAPSE * Math.max(0, W.elev[i] + W.water[i] / C.RHO_W);
      th += S.aux[i] * g.area[i];
    }
    th /= 4 * Math.PI;
    const pa = S.out;
    for (let i = 0; i < n; i++) pa[i] = -kp * (S.aux[i] - th);
    // one smoothing pass (removes grid-scale noise from the pressure anomaly)
    const ps = S.z;
    for (let i = 0; i < n; i++) {
      let s = pa[i] * 2, w = 2;
      for (let q = g.nbrStart[i]; q < g.nbrStart[i + 1]; q++) { s += pa[g.nbr[q]]; w++; }
      ps[i] = s / w;
    }
    // Green–Gauss gradient on the Voronoi cells: ∇p ≈ 1/(A R) Σ ℓ (p_b − p_a)/2 n̂
    const gx = S.b, gy = S.r;
    for (let i = 0; i < n; i++) { gx[i] = 0; gy[i] = 0; }
    for (let e = 0; e < ne; e++) {
      const a = g.ea[e], b = g.eb[e], dp = 0.5 * (ps[b] - ps[a]) * g.eface[e];
      gx[a] += dp * g.edirA[2 * e]; gy[a] += dp * g.edirA[2 * e + 1];
      gx[b] -= dp * g.edirB[2 * e]; gy[b] -= dp * g.edirB[2 * e + 1];
    }
    const twoOm = 2 * d.omega, Rm = d.R, mu = W.atm.mu;
    for (let i = 0; i < n; i++) {
      W.pres[i] = W.presBase[i] + ps[i];
      const rho = Math.max(W.presBase[i], 1) * mu / (C.RGAS * W.T[i]);
      const s = 1 / (g.area[i] * Rm * rho);
      const Gx = -gx[i] * s, Gy = -gy[i] * s;
      const f = twoOm * g.sinLat[i], r = K.FRICTION * (W.water[i] > 1000 ? 1 : 1.8), den = r * r + f * f;
      let u = (r * Gx + f * Gy) / den, v = (r * Gy - f * Gx) / den;
      const sp = Math.hypot(u, v);
      if (sp > K.WIND_MAX) { u *= K.WIND_MAX / sp; v *= K.WIND_MAX / sp; }
      W.windU[i] = u; W.windV[i] = v;
    }
  }

  L.climate = { insolation, radiation, transportHeat, diagnose, gasTau, transportScale, scratch };
  L.solveImplicit = solveImplicit;
})(typeof self !== 'undefined' ? self : globalThis);
