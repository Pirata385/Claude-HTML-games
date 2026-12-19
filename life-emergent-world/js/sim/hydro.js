// Water cycle: freezing/melting, evaporation, vapour transport, precipitation, surface runoff, glacier flow.
// All transfers move mass between cells or phases; nothing is created or lost silently.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const C = L.C;
  const H = L.HYDRO = {
    TAU_EVAP: 2.5 * 86400,   // s: evaporation relaxation at a 5 m/s wind
    WET: 20,                 // kg/m²: water/ice film that counts as a fully wet surface (also soil retention)
    SUBLIM: 0.3,             // sublimation efficiency relative to evaporation
    TAU_COND: 3 * 3600,      // s: removal of supersaturation
    TAU_RAIN: 26 * 86400,    // s: rain-out time of a column at 60% relative humidity (∝ x⁻⁴)
    K_ICE: 2.2,              // W m⁻¹ K⁻¹: ice conductivity (limits ice growth on water)
    KAPPA_V: 1.5e6,          // m²/s: large-scale eddy diffusivity of vapour
    NSUB_MAX: 4,             // maximum advection sub-steps per step
    GLACIER_MIN: 2e4,        // kg/m²: ice thicker than ~22 m creeps downhill
    F_TOP: 0.5,              // fraction of condensation heat released aloft and radiated straight to space
  };
  const LS = C.LV + C.LF;

  function phase(W, dt) {
    const n = W.n, T0 = C.T0;
    for (let i = 0; i < n; i++) {
      const T = W.T[i], Ci = W.C[i];
      if (T < T0 && W.water[i] > 0) {
        const I = Math.max(W.ice[i], 10);
        const grow = Math.sqrt(I * I + 2 * H.K_ICE * (T0 - T) * C.RHO_ICE * dt / C.LF) - I;
        const f = Math.min(W.water[i], Ci * (T0 - T) / C.LF, grow);
        if (f > 0) { W.water[i] -= f; W.ice[i] += f; W.T[i] = T + C.LF * f / Ci; }
      } else if (T > T0 && W.ice[i] > 0) {
        const mlt = Math.min(W.ice[i], Ci * (T - T0) / C.LF);
        W.ice[i] -= mlt; W.water[i] += mlt; W.T[i] = T - C.LF * mlt / Ci;
      }
    }
  }

  function dewPoint(V, T, g) {
    const e = V / (2200 * 9.81 / g) * C.RV * T;
    if (e <= 1e-12) return 30;
    const x = Math.log(e / 610.94) / 17.625;
    if (x >= 0.9) return T;
    return (C.T0 - 30.11 * x) / (1 - x);
  }

  // Vapour transport: upwind advection by the diagnostic wind (sub-stepped, outflow-limited), then implicit
  // large-scale eddy mixing. Both are flux-form, hence mass-conserving.
  function transportVapor(W, dt) {
    const S = L.climate.scratch(W), g = W.grid, n = W.n, ne = g.ne, R = W.derived.R, V = W.vapor;
    const ue = S.flux, out = S.out, fac = S.z;
    let maxRate = 0;
    for (let i = 0; i < n; i++) out[i] = 0;
    for (let e = 0; e < ne; e++) {
      const a = g.ea[e], b = g.eb[e];
      const u = 0.5 * (W.windU[a] * g.edirA[2 * e] + W.windV[a] * g.edirA[2 * e + 1] - W.windU[b] * g.edirB[2 * e] - W.windV[b] * g.edirB[2 * e + 1]);
      const q = u * g.eface[e] / R;   // sr/s swept per unit column
      ue[e] = q;
      if (q > 0) out[a] += q; else out[b] -= q;
    }
    for (let i = 0; i < n; i++) { const r = out[i] / g.area[i]; if (r > maxRate) maxRate = r; }
    const nsub = Math.max(1, Math.min(H.NSUB_MAX, Math.ceil(dt * maxRate / 0.8)));
    const h = dt / nsub;
    let limited = 0;
    for (let s = 0; s < nsub; s++) {
      for (let i = 0; i < n; i++) out[i] = 0;
      for (let e = 0; e < ne; e++) { const q = ue[e]; if (q > 0) out[g.ea[e]] += q * h * V[g.ea[e]]; else out[g.eb[e]] -= q * h * V[g.eb[e]]; }
      for (let i = 0; i < n; i++) {
        const have = 0.9 * V[i] * g.area[i];
        if (out[i] > have) { fac[i] = have / out[i]; limited++; } else fac[i] = 1;
      }
      for (let i = 0; i < n; i++) out[i] = 0; // reused as mass change
      for (let e = 0; e < ne; e++) {
        const q = ue[e], a = g.ea[e], b = g.eb[e];
        const m = q > 0 ? q * h * V[a] * fac[a] : q * h * V[b] * fac[b];
        out[a] -= m; out[b] += m;
      }
      for (let i = 0; i < n; i++) V[i] += out[i] / g.area[i];
    }
    W.diag.advSub = nsub; W.diag.advLimited = limited / (n * nsub);
    // implicit eddy mixing
    const x = S.x, m = S.m, k = S.k, kv = H.KAPPA_V * L.climate.transportScale(W) / (R * R);
    for (let i = 0; i < n; i++) { x[i] = V[i]; m[i] = g.area[i]; }
    for (let e = 0; e < ne; e++) k[e] = kv * g.eface[e] / g.elen[e];
    W.diag.cgVap = L.solveImplicit(g, m, k, dt, x, S, 1e-3, 12);
    for (let i = 0; i < n; i++) S.r[i] = 0;
    for (let e = 0; e < ne; e++) { const a = g.ea[e], b = g.eb[e], f = dt * k[e] * (x[b] - x[a]); S.r[a] += f; S.r[b] -= f; }
    let clip = 0;
    const R2 = R * R;
    for (let i = 0; i < n; i++) {
      let v = V[i] + S.r[i] / m[i];
      if (v < 0) { clip -= v * g.area[i] * R2; v = 0; }
      V[i] = v;
    }
    W.ledger.water.clip += clip; W.ledger.energy.clip += C.LV * clip;
  }

  // Evaporation + precipitation as one local process, integrated exponentially so that its equilibrium does
  // not depend on the step length. In terms of column relative humidity x = V/Ws (Ws: saturated column):
  //   dx/dt = a(1 − x) − q(x),  a = wet·(0.5 + |wind|/10)/τ_evap,  q(x) = x·(x/0.6)⁴/τ_rain + max(0, x − 1)/τ_cond
  // linearised around its equilibrium x*. Mass is closed exactly: P = V0 + E − V_end.
  function exchange(W, dt) {
    const n = W.n, g = W.derived.g, emaK = 1 - Math.exp(-dt / Math.max(dt, 86400));
    const tr = H.TAU_RAIN, tc = H.TAU_COND, k4 = 1 / (0.1296 * tr); // 0.6⁴ = 0.1296
    const q = (x) => x * x * x * x * x * k4 + (x > 1 ? (x - 1) / tc : 0);
    let topLoss = 0;
    const dq = (x) => 5 * x * x * x * x * k4 + (x > 1 ? 1 / tc : 0);
    for (let i = 0; i < n; i++) {
      const T = W.T[i], V0 = W.vapor[i], Ws = L.atmo.satColumn(T, g), x0 = V0 / Ws;
      const wind = Math.hypot(W.windU[i], W.windV[i]);
      let wet, fromIce = false;
      if (W.water[i] > 0) wet = Math.min(1, W.water[i] / H.WET);
      else { wet = H.SUBLIM * Math.min(1, W.ice[i] / H.WET); fromIce = wet > 0; }
      const a = wet * (0.5 + wind / 10) / H.TAU_EVAP;
      let xe;
      if (a > 0) { // equilibrium a(1 − x) = q(x): Newton with bracketing (f is strictly decreasing)
        let lo = 0, hi = Math.max(1.5, x0), x = Math.min(Math.max(x0, 0.05), hi);
        for (let it = 0; it < 12; it++) {
          const f = a * (1 - x) - q(x);
          if (f > 0) lo = x; else hi = x;
          let xn = x + f / (a + dq(x));
          if (!(xn > lo && xn < hi)) xn = 0.5 * (lo + hi);
          if (Math.abs(xn - x) < 1e-7) { x = xn; break; }
          x = xn;
        }
        xe = x;
      } else xe = 0;
      const lam = a + dq(a > 0 ? xe : x0);
      const ex = Math.exp(-lam * dt);
      let xEnd, E;
      if (a > 0) {
        xEnd = xe + (x0 - xe) * ex;
        const I = xe * dt + (x0 - xe) * (1 - ex) / lam;
        E = Math.max(0, Ws * a * (dt - I));
      } else {
        // no surface water: the column only rains out; exact decay for the q ∝ x⁵ law
        xEnd = x0 > 0 ? x0 * Math.pow(1 + 4 * k4 * Math.pow(x0, 4) * dt, -0.25) : 0;
        if (xEnd > 1) xEnd = 1 + (xEnd - 1) * Math.exp(-dt / tc);
        E = 0;
      }
      const Lh = fromIce ? C.LV + C.LF : C.LV;
      const avail = fromIce ? W.ice[i] : W.water[i];
      if (E > avail) E = avail;
      let Vend = Math.max(0, xEnd * Ws);
      let P = V0 + E - Vend;
      if (P < 0) { P = 0; Vend = V0 + E; }
      // energy limit on the net evaporation: cooling may close at most half of the gap to the dew point
      const net = E - P;
      if (net > 0) {
        const lim = 0.5 * W.C[i] * Math.max(0, T - dewPoint(V0, T, g)) / Lh;
        if (net > lim) { E -= net - lim; Vend = V0 + E - P; if (Vend < 0) { P += Vend; Vend = 0; } }
      }
      if (fromIce) W.ice[i] -= E; else W.water[i] -= E;
      W.vapor[i] = Vend;
      let Tn = T - Lh * E / W.C[i], snow = 0;
      if (P > 0) {
        const Lp = T < C.T0 ? LS : C.LV, top = H.F_TOP * Lp * P;
        if (T < C.T0) { W.ice[i] += P; snow = P; } else W.water[i] += P;
        Tn += (Lp * P - top) / W.C[i];
        W.olr[i] += top / dt; topLoss += top * W.grid.area[i];
      }
      W.T[i] = Tn;
      W.evap[i] += (E / dt - W.evap[i]) * emaK;
      W.precip[i] += (P / dt - W.precip[i]) * emaK;
      W.snowfall[i] += (snow / dt - W.snowfall[i]) * emaK;
    }
    W.ledger.energy.olr -= topLoss * W.derived.R * W.derived.R;
  }

  // Generic downhill transfer of a column quantity Q (kg/m²) driven by the difference in surface height.
  // rate(i, depth, slope) gives a speed (m/s); keep (kg/m²) stays in place. Exactly mass-conserving.
  function route(W, dt, Q, rho, keep, speed, minQ, latent) {
    const S = L.climate.scratch(W), g = W.grid, n = W.n, ne = g.ne, R = W.derived.R;
    const head = S.aux, out = S.out, mv = S.flux, fac = S.z, dq = S.b;
    for (let i = 0; i < n; i++) { head[i] = W.elev[i] + W.water[i] / C.RHO_W + W.ice[i] / C.RHO_ICE; out[i] = 0; }
    for (let e = 0; e < ne; e++) {
      const a = g.ea[e], b = g.eb[e], dh = head[a] - head[b];
      let src = dh > 0 ? a : b, dst = dh > 0 ? b : a;
      const adh = Math.abs(dh);
      mv[e] = 0;
      if (adh <= 0 || Q[src] <= minQ) continue;
      const len = g.elen[e] * R;
      // mass (kg/m² × sr) that would equalise the two heads, measured in this column's density
      const eq = adh * rho / (1 / g.area[src] + 1 / g.area[dst]);
      const v = speed(Q[src] / rho, adh / len);
      const phi = Math.min(1, v * dt / len);
      const m = Math.min(eq, (Q[src] - keep) * g.area[src]) * phi / 7;
      if (m > 0) { mv[e] = dh > 0 ? m : -m; out[src] += m; }
    }
    for (let i = 0; i < n; i++) { const have = Math.max(0, Q[i] - keep) * g.area[i]; fac[i] = out[i] > have ? (have / out[i]) : 1; dq[i] = 0; }
    for (let e = 0; e < ne; e++) {
      const m = mv[e];
      if (m === 0) continue;
      const a = g.ea[e], b = g.eb[e];
      const t = m > 0 ? m * fac[a] : m * fac[b];
      dq[a] -= t; dq[b] += t;
    }
    let clip = 0;
    for (let i = 0; i < n; i++) { const v = Q[i] + dq[i] / g.area[i]; if (v < 0) { clip -= v * g.area[i] * R * R; Q[i] = 0; } else Q[i] = v; }
    W.ledger.water.clip += clip; W.ledger.energy.clip += latent * clip;
  }
  // Manning-type speed for a water film/river of depth h (m) on slope s; deep water equalises quickly.
  const waterSpeed = (h, s) => Math.min(3, h > 50 ? 3 : 1.2 * Math.pow(h, 2 / 3) * Math.sqrt(s) + 1e-4 * h);
  const iceSpeed = (h, s) => Math.min(3e-5, 1e-6 * Math.pow(h / 50, 3) * Math.min(1, s * 200));

  function flow(W, dt) { route(W, dt, W.water, C.RHO_W, H.WET, waterSpeed, H.WET, 0); }
  function glacier(W, dt) { route(W, dt, W.ice, C.RHO_ICE, 0, iceSpeed, H.GLACIER_MIN, -C.LF); }

  L.hydro = { phase, exchange, transportVapor, flow, glacier, dewPoint };
})(typeof self !== 'undefined' ? self : globalThis);
