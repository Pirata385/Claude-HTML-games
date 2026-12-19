// Atmosphere: gas inventory, hydrostatic pressure, water-vapour saturation, column heat capacity.
// Well-mixed gases are global inventories (kg); water vapour is a per-cell column (kg/m²).
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const C = L.C;

  // Molar masses (kg/mol). Display names in Portuguese.
  const GASES = {
    N2: { M: 0.028014, name: 'N₂ (nitrogênio)' },
    O2: { M: 0.031998, name: 'O₂ (oxigênio)' },
    CO2: { M: 0.04401, name: 'CO₂ (dióxido de carbono)' },
    CH4: { M: 0.01604, name: 'CH₄ (metano)' },
    Ar: { M: 0.039948, name: 'Ar (argônio)' },
  };
  const M_H2O = 0.018015;
  const MIXED_LAYER = 50000;   // kg/m²: ocean mixed layer (50 m) that exchanges heat on these time scales
  const C_GROUND = 2.0e6;      // J m⁻² K⁻¹: rock/regolith layer reached by the daily/seasonal heat wave
  const HV0 = 2200;            // m: water-vapour scale height at g = 9.81 m/s²

  // Saturation vapour pressure (Pa): Magnus form (Alduchov & Eskridge 1996) over water, Buck-type over ice.
  // Bounded for very hot states (the asymptote keeps the model numerically safe; see modelos.md).
  function satPressure(T) {
    if (T >= C.T0) return 610.94 * Math.exp(17.625 * (T - C.T0) / (T - 30.11));
    if (T < 20) T = 20;
    return 611.15 * Math.exp(22.452 * (T - C.T0) / (T - 0.61));
  }
  // Saturated column of water vapour (kg/m²) above a surface at temperature T for gravity g.
  function satColumn(T, g) {
    return satPressure(T) / (C.RV * T) * HV0 * (9.81 / g);
  }
  // Boiling point (K) at pressure P (Pa): inverse of the Magnus curve. Above ~2.2e7 Pa water is supercritical.
  function boilingPoint(P) {
    const x = Math.log(Math.max(P, 1) / 610.94) / 17.625;
    if (x >= 0.9) return 647.1;
    const T = (C.T0 - 30.11 * x) / (1 - x);
    return Math.min(T, 647.1);
  }

  // Recompute global pressure, mean molar mass, scale height and per-cell surface pressure.
  function refresh(W) {
    const d = W.derived, g = d.g, A = d.areaTotal, R2 = d.R * d.R, grid = W.grid, n = W.n;
    let mass = 0, moles = 0, pDry = 0;
    const partial = W.atm.partial || (W.atm.partial = {});
    for (const k in GASES) {
      const m = W.atm.mass[k] || 0;
      partial[k] = m * g / A; pDry += partial[k]; mass += m; moles += m / GASES[k].M;
    }
    let vap = 0, zsum = 0, Tsum = 0;
    for (let i = 0; i < n; i++) {
      const a = grid.area[i];
      vap += W.vapor[i] * a; Tsum += W.T[i] * a;
      zsum += (W.elev[i] + W.water[i] / C.RHO_W + W.ice[i] / C.RHO_ICE) * a;
    }
    const vapMass = vap * R2;
    partial.H2O = vapMass * g / A;
    mass += vapMass; moles += vapMass / M_H2O;
    const P0 = pDry + partial.H2O;
    const mu = moles > 0 ? mass / moles : 0.029;
    const Tm = Tsum / (4 * Math.PI);
    const H = C.RGAS * Tm / (mu * g);
    const zref = zsum / (4 * Math.PI);
    W.atm.P0 = P0; W.atm.pDry = pDry; W.atm.mu = mu; W.atm.H = H; W.atm.zref = zref; W.atm.Tmean = Tm;
    for (let i = 0; i < n; i++) {
      const zs = W.elev[i] + W.water[i] / C.RHO_W + W.ice[i] / C.RHO_ICE;
      W.presBase[i] = P0 * Math.exp(-(zs - zref) / H);
    }
  }

  // Effective heat capacity of each column (J m⁻² K⁻¹): air + ground + ocean mixed layer (insulated by ice) + ice.
  function heatCapacity(W, i) {
    const air = C.CP_AIR * W.presBase[i] / W.derived.g;
    const wat = C.CW * Math.min(W.water[i], MIXED_LAYER) / (1 + W.ice[i] / 1000);
    return air + C_GROUND + wat + C.CICE * Math.min(W.ice[i], 2000);
  }

  L.GASES = GASES;
  L.atmo = { satPressure, satColumn, boilingPoint, refresh, heatCapacity, MIXED_LAYER, M_H2O };
})(typeof self !== 'undefined' ? self : globalThis);
