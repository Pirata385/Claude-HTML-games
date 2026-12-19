// Bookkeeping: conserved totals and the named terms that change them; global statistics; history; events.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const C = L.C;

  function createLedger() {
    return {
      // every term is "added to the planet" (negative = removed), cumulative since creation
      water: { outgas: 0, tool: 0, clip: 0 },
      energy: { solar: 0, olr: 0, geo: 0, volcanic: 0, tool: 0, reservoir: 0, clip: 0 },
      co2: { outgas: 0, weathering: 0, tool: 0 },
    };
  }

  // Water (kg), energy (J, sensible heat relative to 273.15 K plus latent heat) and atmospheric CO₂ (kg).
  function totals(W) {
    const n = W.n, a = W.grid.area, R2 = W.derived.R * W.derived.R;
    let w = 0, e = 0;
    for (let i = 0; i < n; i++) {
      w += (W.water[i] + W.ice[i] + W.vapor[i]) * a[i];
      e += (W.C[i] * (W.T[i] - C.T0) + C.LV * W.vapor[i] - C.LF * W.ice[i]) * a[i];
    }
    return { water: w * R2, energy: e * R2, co2: W.atm.mass.CO2 || 0 };
  }

  // Heat capacity follows the water/ice in each column. Temperature is kept; the energy that implies is
  // booked as exchange with unmodelled reservoirs (deep ocean, deeper rock).
  function updateCapacity(W) {
    const n = W.n, a = W.grid.area, R2 = W.derived.R * W.derived.R;
    let de = 0;
    for (let i = 0; i < n; i++) {
      const c = L.atmo.heatCapacity(W, i);
      de += (c - W.C[i]) * (W.T[i] - C.T0) * a[i];
      W.C[i] = c;
    }
    W.ledger.energy.reservoir += de * R2;
  }

  function computeStats(W) {
    const n = W.n, a = W.grid.area, R2 = W.derived.R * W.derived.R, d = W.derived;
    let T = 0, Tmin = Infinity, Tmax = -Infinity, ice = 0, ocean = 0, land = 0, Tl = 0, To = 0, vap = 0, pr = 0, ev = 0, cl = 0;
    let ins = 0, abs = 0, olr = 0, geo = 0, wl = 0, wi = 0, wv = 0;
    for (let i = 0; i < n; i++) {
      const ai = a[i], t = W.T[i];
      T += t * ai; if (t < Tmin) Tmin = t; if (t > Tmax) Tmax = t;
      if (W.ice[i] >= 50) ice += ai;
      if (W.water[i] >= 1000) { ocean += ai; To += t * ai; } else { land += ai; Tl += t * ai; }
      vap += W.vapor[i] * ai; pr += W.precip[i] * ai; ev += W.evap[i] * ai; cl += W.cloud[i] * ai;
      ins += W.insol[i] * ai; abs += W.absorbed[i] * ai; olr += W.olr[i] * ai; geo += W.geo[i] * ai;
      wl += W.water[i] * ai; wi += W.ice[i] * ai; wv += W.vapor[i] * ai;
    }
    const A = 4 * Math.PI, wt = wl + wi + wv;
    return {
      t: W.clock.t, year: W.clock.t / d.yearSec,
      Tmean: T / A, Tmin, Tmax, Tland: land ? Tl / land : NaN, Tocean: ocean ? To / ocean : NaN,
      iceFrac: ice / A, oceanFrac: ocean / A, vaporMean: vap / A, precipMean: pr / A, evapMean: ev / A, cloudMean: cl / A,
      insolMean: ins / A, absorbedMean: abs / A, olrMean: olr / A, geoMean: geo / A,
      albedo: ins > 0 ? 1 - abs / ins : NaN,
      P0: W.atm.P0, pCO2: W.atm.partial.CO2, pCH4: W.atm.partial.CH4, pN2: W.atm.partial.N2, pO2: W.atm.partial.O2,
      aerosol: W.atm.aerosol,
      waterTotal: wt * R2, liquidFrac: wt > 0 ? wl / wt : 0, iceWaterFrac: wt > 0 ? wi / wt : 0, vaporFrac: wt > 0 ? wv / wt : 0,
    };
  }

  // History: fixed columns; when full, pairs are averaged and the sampling interval doubles, so the whole
  // run stays represented (at decreasing resolution) without growing memory.
  const HIST_COLS = ['t', 'Tmean', 'Tmin', 'Tmax', 'iceFrac', 'oceanFrac', 'vaporMean', 'precipMean', 'cloudMean', 'albedo', 'pCO2', 'P0', 'absorbedMean', 'olrMean'];
  class History {
    constructor(cap = 1024, interval = 6 * 3600) {
      this.cap = cap; this.len = 0; this.interval = interval; this.next = 0;
      this.cols = {}; for (const c of HIST_COLS) this.cols[c] = new Float64Array(cap);
    }
    maybePush(stats) {
      if (stats.t < this.next) return false;
      if (this.len === this.cap) {
        for (const c of HIST_COLS) { const v = this.cols[c]; for (let i = 0; i < this.cap / 2; i++) v[i] = c === 't' ? v[2 * i] : (v[2 * i] + v[2 * i + 1]) / 2; }
        this.len = this.cap / 2; this.interval *= 2;
      }
      for (const c of HIST_COLS) this.cols[c][this.len] = stats[c];
      this.len++;
      this.next = stats.t + this.interval;
      return true;
    }
    toJSON() { const o = { cap: this.cap, len: this.len, interval: this.interval, next: this.next, cols: {} }; for (const c of HIST_COLS) o.cols[c] = Array.from(this.cols[c].subarray(0, this.len)); return o; }
    static fromJSON(o) { const h = new History(o.cap, o.interval); h.len = o.len; h.next = o.next; for (const c of HIST_COLS) h.cols[c].set(o.cols[c] || []); return h; }
  }

  function logEvent(W, type, text, cell) {
    const ev = { t: W.clock.t, step: W.clock.step, type, text, cell: cell == null ? -1 : cell };
    W.events.push(ev);
    (W.newEvents || (W.newEvents = [])).push(ev);
    return ev;
  }

  // Threshold crossings with hysteresis: observations of what happened, never triggers of anything.
  const RULES = [
    { id: 'bola-de-neve', on: (s) => s.iceFrac > 0.85, off: (s) => s.iceFrac < 0.75, text: (s) => `Gelo cobre ${(s.iceFrac * 100).toFixed(0)}% da superfície: o planeta virou uma bola de neve.` },
    { id: 'gelo-polar', on: (s) => s.iceFrac > 0.02, off: (s) => s.iceFrac < 0.005, text: (s) => `Surgiram capas de gelo permanentes (${(s.iceFrac * 100).toFixed(1)}% da superfície).`, offText: () => 'O gelo desapareceu da superfície.' },
    { id: 'congelamento', on: (s) => s.Tmean < 273.15, off: (s) => s.Tmean > 274.15, text: (s) => `Temperatura média abaixo do ponto de fusão da água (${(s.Tmean - 273.15).toFixed(1)} °C).`, offText: (s) => `Temperatura média voltou acima de 0 °C (${(s.Tmean - 273.15).toFixed(1)} °C).` },
    { id: 'vapor-dominante', on: (s) => s.vaporFrac > 0.5, off: (s) => s.vaporFrac < 0.4, text: () => 'Mais da metade da água do planeta está na atmosfera como vapor: estufa descontrolada.', offText: () => 'O vapor voltou a condensar: a maior parte da água está de novo na superfície.' },
    { id: 'sem-agua-liquida', on: (s) => s.waterTotal > 0 && s.liquidFrac < 0.01, off: (s) => s.liquidFrac > 0.02, text: () => 'Quase não resta água líquida na superfície.', offText: () => 'Voltou a existir água líquida em quantidade.' },
  ];
  function detectEvents(W, s) {
    const f = W.flags || (W.flags = {});
    for (const r of RULES) {
      if (!f[r.id] && r.on(s)) { f[r.id] = true; logEvent(W, r.id, r.text(s)); }
      else if (f[r.id] && r.off(s)) { f[r.id] = false; if (r.offText) logEvent(W, r.id + '-fim', r.offText(s)); }
    }
  }

  L.createLedger = createLedger;
  L.totals = totals;
  L.updateCapacity = updateCapacity;
  L.computeStats = computeStats;
  L.History = History;
  L.HIST_COLS = HIST_COLS;
  L.logEvent = logEvent;
  L.detectEvents = detectEvents;
})(typeof self !== 'undefined' ? self : globalThis);
