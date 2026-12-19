// Time: speed levels with fixed step modes, the full physical step, and real-time pacing.
// A speed level fixes (mode, dt); the machine's speed only decides how many steps run per real second,
// never what a step computes. If the machine cannot keep up, the effective rate drops (and is reported).
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});

  L.SPEEDS = [
    { label: 'Pausado', n: 0, unit: null, mode: null },
    { label: '1 hora/s', n: 1, unit: 'h', mode: 'diurnal' },
    { label: '6 horas/s', n: 6, unit: 'h', mode: 'diurnal' },
    { label: '1 dia/s', n: 1, unit: 'dia', mode: 'diurnal' },
    { label: '1 semana/s', n: 1, unit: 'semana', mode: 'daily' },
    { label: '1 mês/s', n: 1, unit: 'mes', mode: 'daily' },
    { label: '1 ano/s', n: 1, unit: 'ano', mode: 'seasonal' },
    { label: '10 anos/s', n: 10, unit: 'ano', mode: 'seasonal' },
  ];
  L.MODE_LABEL = { diurnal: 'ciclo diurno resolvido', daily: 'média diária de insolação', seasonal: 'passos sazonais (ano/48)' };

  function unitSec(u, d) {
    return u === 'h' ? 3600 : u === 'dia' ? d.daySec : u === 'semana' ? 7 * d.daySec : u === 'mes' ? d.yearSec / 12 : u === 'ano' ? d.yearSec : 0;
  }
  function modeDt(mode, d) {
    if (mode === 'diurnal') return d.daySec / 48;
    if (mode === 'daily') return Math.min(d.daySec, d.yearSec / 48);
    return d.yearSec / 48;
  }

  function initSimulation(W) {
    W.ledger = W.ledger || L.createLedger();
    W.history = W.history || new L.History();
    W.flags = W.flags || {};
    W.diag = W.diag || {};
    L.climate.insolation(W, 'daily', W.clock.t, 0);
    L.atmo.refresh(W);
    for (let i = 0; i < W.n; i++) W.C[i] = L.atmo.heatCapacity(W, i);
    L.climate.diagnose(W);
    if (!W.events.length) {
      const d = W.derived;
      L.logEvent(W, 'inicio', `Mundo "${W.params.name}" formado (semente "${W.params.seed}"): ${(d.S0).toFixed(0)} W/m² da estrela, ano de ${(d.yearSec / 86400).toFixed(0)} dias terrestres, dia de ${W.params.planet.dayHours} h, pressão de ${(W.atm.P0 / 1e5).toFixed(2)} bar.`);
    }
    return W;
  }

  // One physical step (operator splitting; order documented in docs/design.md).
  function step(W, mode, dt) {
    if (!W.diag) W.diag = {};
    L.climate.insolation(W, mode, W.clock.t, dt);
    L.climate.radiation(W, dt);
    L.climate.transportHeat(W, dt);
    L.hydro.phase(W, dt);
    L.hydro.transportVapor(W, dt);
    L.hydro.exchange(W, dt);
    L.hydro.flow(W, dt);
    L.hydro.glacier(W, dt);
    L.updateCapacity(W);
    L.geology.step(W, dt);
    L.climate.diagnose(W);
    W.clock.t += dt; W.clock.step++;
    if (W.clock.t >= W.history.next) {
      const s = L.computeStats(W);
      W.history.maybePush(s);
      L.detectEvents(W, s);
    }
  }

  class Scheduler {
    constructor() { this.level = 0; this.debt = 0; this.behind = false; }
    setLevel(level) { this.level = Math.max(0, Math.min(L.SPEEDS.length - 1, level | 0)); this.debt = 0; }
    config(W) {
      const sp = L.SPEEDS[this.level];
      if (!sp.mode) return { perSec: 0, mode: null, dt: 0 };
      return { perSec: sp.n * unitSec(sp.unit, W.derived), mode: sp.mode, dt: modeDt(sp.mode, W.derived) };
    }
    // Runs whole steps owed for realSec of wall time, within budgetMs. Returns the number of steps.
    advance(W, realSec, budgetMs, now) {
      const cfg = this.config(W);
      if (!cfg.perSec) { this.debt = 0; this.behind = false; return 0; }
      this.debt += cfg.perSec * Math.min(realSec, 0.25);
      const t0 = now();
      let steps = 0;
      while (this.debt >= cfg.dt) {
        step(W, cfg.mode, cfg.dt);
        this.debt -= cfg.dt; steps++;
        if (now() - t0 > budgetMs) break;
      }
      this.behind = this.debt > 2 * cfg.dt;
      const maxDebt = Math.max(cfg.dt, cfg.perSec * 0.25);
      if (this.debt > maxDebt) this.debt = maxDebt;
      return steps;
    }
  }

  L.modeDt = modeDt;
  L.unitSec = unitSec;
  L.initSimulation = initSimulation;
  L.step = step;
  L.Scheduler = Scheduler;
})(typeof self !== 'undefined' ? self : globalThis);
