// Slow geology: volcanic outgassing (CO₂, H₂O), silicate weathering (CO₂ sink, WHAK-type law),
// stochastic eruptions (seeded Poisson process) and stratospheric aerosol decay.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const C = L.C;
  const YEAR = 365.25 * 86400; // geological rates are quoted per Earth year
  const GEO = L.GEOLOGY = {
    CO2_OUT: 2.6e11,     // kg CO₂ per year at activity 1 (Earth-like background outgassing)
    H2O_OUT: 2.0e11,     // kg H₂O per year at activity 1
    ERUPT_RATE: 0.15,    // large eruptions per year at activity 1
    WEATHER_T: 13.7,     // K: e-folding of weathering with temperature
    WEATHER_P: 0.3,      // exponent on pCO₂
    PRECIP_REF: 3.2e-5,  // kg m⁻² s⁻¹: reference precipitation (~1 m/yr)
  };

  function erupt(W, c, mag, cause) {
    const d = W.derived, R2 = d.R * d.R, A = W.grid.area[c] * R2;
    mag = Math.max(0.1, Math.min(mag, 5));
    const heat = 5e17 * mag, co2 = 5e11 * mag, h2o = 2e11 * mag;
    W.elev[c] += 150 * mag;                              // new lava and ash on the vent
    W.T[c] += heat / (W.C[c] * A); W.ledger.energy.volcanic += heat;
    W.atm.mass.CO2 = (W.atm.mass.CO2 || 0) + co2; W.ledger.co2.outgas += co2;
    W.vapor[c] += h2o / A; W.ledger.water.outgas += h2o; W.ledger.energy.volcanic += C.LV * h2o; // vapour carries latent heat
    W.atm.aerosol += 0.05 * mag;
    if (!W.volcanic[c]) { W.volcanic[c] = 1; W.volcList = null; } // rebuilt in index order (same as after loading)
    const lat = (W.grid.lat[c] * 180 / Math.PI).toFixed(0), lon = (W.grid.lon[c] * 180 / Math.PI).toFixed(0);
    L.logEvent(W, 'erupcao', `${cause === 'jogador' ? 'Erupção provocada' : 'Erupção vulcânica'} (magnitude ${mag.toFixed(1)}) em ${lat}°, ${lon}°: +${(co2 / 1e9).toFixed(0)} Mt de CO₂, +${(h2o / 1e9).toFixed(0)} Mt de vapor, cinzas na estratosfera.`, c);
  }

  function step(W, dt) {
    const d = W.derived, act = W.params.geology.activity, yrs = dt / YEAR, R2 = d.R * d.R, n = W.n, grid = W.grid;
    // background outgassing at volcanic cells
    const co2o = GEO.CO2_OUT * act * yrs;
    W.atm.mass.CO2 += co2o; W.ledger.co2.outgas += co2o;
    if (!W.volcList) { const v = []; for (let i = 0; i < n; i++) if (W.volcanic[i]) v.push(i); W.volcList = v; }
    const h2o = GEO.H2O_OUT * act * yrs;
    if (h2o > 0 && W.volcList.length) {
      const each = h2o / W.volcList.length;
      for (const c of W.volcList) W.vapor[c] += each / (grid.area[c] * R2);
      W.ledger.water.outgas += h2o; W.ledger.energy.volcanic += C.LV * h2o;
    }
    // silicate weathering on wet, ice-free land
    const pco2 = W.atm.partial.CO2 / 1e5;
    if (pco2 > 0) {
      let w = 0;
      const fp = Math.pow(pco2 / 2.8e-4, GEO.WEATHER_P);
      for (let i = 0; i < n; i++) {
        if (W.water[i] > 1000 || W.ice[i] > 10 || W.T[i] < C.T0) continue;
        w += grid.area[i] / (4 * Math.PI) / 0.29 * (W.precip[i] / GEO.PRECIP_REF) * Math.exp((W.T[i] - 288) / GEO.WEATHER_T);
      }
      const take = Math.min(0.5 * W.atm.mass.CO2, GEO.CO2_OUT * w * fp * yrs);
      W.atm.mass.CO2 -= take; W.ledger.co2.weathering -= take;
    }
    // aerosols fall out with a ~1 year e-folding time
    W.atm.aerosol *= Math.exp(-dt / YEAR);
    // eruptions: exactly one random draw per step keeps the sequence deterministic
    const pr = 1 - Math.exp(-GEO.ERUPT_RATE * act * yrs);
    if (W.rng.next() < pr && W.volcList.length) {
      const c = W.volcList[W.rng.int(W.volcList.length)];
      erupt(W, c, Math.exp(0.6 * W.rng.normal()), 'natural');
    }
  }

  L.geology = { step, erupt };
})(typeof self !== 'undefined' ? self : globalThis);
