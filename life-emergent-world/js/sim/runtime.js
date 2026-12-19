// Host-agnostic message protocol around one world. The same object runs inside the Web Worker and,
// when workers are unavailable (e.g. file:// in Chromium), on the main thread.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const C = L.C;
  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const TEX_W = 256;

  class Runtime {
    constructor(post) {
      this.post = post; this.W = null; this.sched = new L.Scheduler();
      this.lastTick = nowMs(); this.pool = []; this.waitingAck = false; this.dirty = true;
      this.rate = 0; this.rateAcc = 0; this.rateTime = 0; this.lastSnap = 0; this.lastStats = 0; this.lastHist = 0;
    }

    handle(m) {
      try {
        switch (m.type) {
          case 'init': return this.init(m);
          case 'speed': this.sched.setLevel(m.level); this.dirty = true; return;
          case 'tool': {
            if (!this.W) return;
            const r = L.applyTool(this.W, m.action);
            this.dirty = true;
            this.post({ type: 'toolResult', ok: r.ok, msg: r.msg });
            return;
          }
          case 'inspect': if (this.W) this.post({ type: 'inspect', data: this.inspect(m.cell | 0) }); return;
          case 'ack': if (m.buffer) this.pool.push(m.buffer); this.waitingAck = false; return;
          case 'save': {
            if (!this.W) return;
            const buf = L.saveState(this.W, { speed: this.sched.level });
            this.post({ type: 'saved', buffer: buf, slot: m.slot, name: this.W.params.name, t: this.W.clock.t, year: this.W.clock.t / this.W.derived.yearSec }, [buf]);
            return;
          }
          case 'load': {
            const W = L.loadState(m.buffer, this.W && this.W.grid);
            this.W = W; this.sched.setLevel(0); this.dirty = true; this.pool = []; this.waitingAck = false;
            this.post(this.readyMsg());
            return;
          }
          case 'report': if (this.W) this.post({ type: 'report', text: this.report() }); return;
          case 'history': if (this.W) this.post({ type: 'history', history: this.W.history.toJSON() }); return;
        }
      } catch (e) {
        this.post({ type: 'error', msg: String((e && e.message) || e), during: m.type });
      }
    }

    init(m) {
      const report = (f, label) => this.post({ type: 'progress', f, label });
      const W = L.createWorld(m.params, (f, l) => report(f * 0.5, l), this.W && this.W.grid);
      L.initSimulation(W);
      const years = Math.max(0, Math.min(+m.spinupYears || 0, 20));
      if (years > 0) {
        const dt = L.modeDt('seasonal', W.derived), steps = Math.ceil(years * W.derived.yearSec / dt);
        for (let s = 0; s < steps; s++) {
          L.step(W, 'seasonal', dt);
          if (s % 12 === 0) report(0.5 + 0.5 * s / steps, `Estabilizando o clima (${(W.clock.t / W.derived.yearSec).toFixed(1)} de ${years} anos)`);
        }
        L.logEvent(W, 'estabilizacao', `Estabilização inicial: ${years} ano(s) simulados em passos sazonais antes da observação.`);
      }
      this.W = W; this.sched.setLevel(0); this.dirty = true; this.pool = []; this.waitingAck = false;
      this.post(this.readyMsg());
    }

    readyMsg() {
      const W = this.W, g = W.grid;
      const grid = {
        n: g.n, level: g.level, pos: Float32Array.from(g.pos), tris: g.tris.slice(), polyStart: g.polyStart.slice(), poly: g.poly.slice(),
        nbrStart: g.nbrStart.slice(), nbr: g.nbr.slice(), texW: TEX_W, texH: Math.ceil(g.n / TEX_W), sampleCount: Math.min(g.n, 2562),
      };
      W.newEvents = null; // all events so far travel in this message
      return { type: 'ready', grid, info: this.info(), events: W.events.slice(), history: W.history.toJSON(), stats: L.computeStats(W) };
    }

    info() {
      const W = this.W, d = W.derived, p = W.params;
      return {
        name: p.name, seed: p.seed, params: p,
        derived: { R: d.R, g: d.g, S0: d.S0, yearSec: d.yearSec, daySec: d.daySec, density: d.density, massPlanet: d.massPlanet, starTemp: d.starTemp, starRadius: d.starRadius, obliquity: d.obliquity },
        speeds: L.SPEEDS.map((s) => s.label), vents: Array.from(W.vents || []), model: L.MODEL_VERSION,
      };
    }

    // Packs the fields drawn by the renderer into three RGBA float textures (TEX_W wide). The sign of the
    // geothermal flux carries the crust type (negative = oceanic basalt), so no fourth plane is needed.
    snapshot() {
      const W = this.W, n = W.n, texH = Math.ceil(n / TEX_W), plane = TEX_W * texH * 4, len = plane * 3;
      let f = this.pool.pop();
      let a = f && f.byteLength === len * 4 ? new Float32Array(f) : new Float32Array(len);
      for (let i = 0; i < n; i++) {
        const o = 4 * i;
        a[o] = W.elev[i]; a[o + 1] = W.water[i]; a[o + 2] = W.ice[i]; a[o + 3] = W.T[i];
        a[plane + o] = W.cloud[i]; a[plane + o + 1] = W.rh[i]; a[plane + o + 2] = W.precip[i]; a[plane + o + 3] = W.pres[i];
        a[2 * plane + o] = W.windU[i]; a[2 * plane + o + 1] = W.windV[i]; a[2 * plane + o + 2] = W.crust[i] ? W.geo[i] : -(W.geo[i] + 1e-9); a[2 * plane + o + 3] = W.insol[i];
      }
      return a;
    }

    tick(budgetMs) {
      const t = nowMs(), real = (t - this.lastTick) / 1000;
      this.lastTick = t;
      const W = this.W;
      if (!W) return false;
      const cfg = this.sched.config(W);
      const steps = this.sched.advance(W, real, budgetMs, nowMs);
      if (steps) this.dirty = true;
      this.rateAcc += steps * cfg.dt; this.rateTime += real;
      if (this.rateTime >= 0.5) { this.rate = this.rateAcc / this.rateTime; this.rateAcc = 0; this.rateTime = 0; }
      const t2 = nowMs();
      if (!this.waitingAck && (this.dirty || cfg.perSec > 0) && t2 - this.lastSnap > 45) this.sendSnapshot(cfg, t2);
      return cfg.perSec > 0;
    }

    sendSnapshot(cfg, t) {
      const W = this.W, d = W.derived;
      const fields = this.snapshot();
      const tDisp = W.clock.t + (cfg.perSec ? Math.min(this.sched.debt, cfg.dt) : 0);
      const season = 2 * Math.PI * tDisp / d.yearSec;
      const msg = {
        type: 'snap', fields, t: W.clock.t, tDisplay: tDisp, step: W.clock.step, level: this.sched.level, mode: cfg.mode, dt: cfg.dt,
        requested: cfg.perSec, rate: this.rate, behind: this.sched.behind,
        sun: { dec: Math.asin(Math.sin(d.obliquity) * Math.sin(season)), lon: -2 * Math.PI * tDisp / d.daySec, diurnal: cfg.mode === 'diurnal' || !cfg.mode },
        aerosol: W.atm.aerosol, P0: W.atm.P0, S0: d.S0, diag: Object.assign({}, W.diag),
      };
      if (t - this.lastStats > 400 || this.dirty) { msg.stats = L.computeStats(W); msg.ledger = W.ledger; msg.gases = this.gases(); this.lastStats = t; }
      if (t - this.lastHist > 2000) { msg.history = W.history.toJSON(); this.lastHist = t; }
      if (W.newEvents && W.newEvents.length) { msg.newEvents = W.newEvents; W.newEvents = null; }
      this.waitingAck = true; this.dirty = false; this.lastSnap = t;
      this.post(msg, [fields.buffer]);
    }

    gases() {
      const W = this.W, out = {};
      for (const k in L.GASES) out[k] = W.atm.partial[k];
      out.H2O = W.atm.partial.H2O; out.mu = W.atm.mu; out.P0 = W.atm.P0; out.H = W.atm.H;
      return out;
    }

    inspect(c) {
      const W = this.W, d = W.derived, g = W.grid;
      if (c < 0 || c >= W.n) return null;
      const Ws = L.atmo.satColumn(W.T[c], d.g);
      return {
        cell: c, lat: g.lat[c] * 180 / Math.PI, lon: g.lon[c] * 180 / Math.PI, areaKm2: g.area[c] * d.R * d.R / 1e6,
        elev: W.elev[c], water: W.water[c], ice: W.ice[c], vapor: W.vapor[c], satVapor: Ws, rh: W.rh[c],
        T: W.T[c], pres: W.pres[c], boil: L.atmo.boilingPoint(W.presBase[c]), cloud: W.cloud[c],
        precip: W.precip[c], evap: W.evap[c], snowfall: W.snowfall[c], windU: W.windU[c], windV: W.windV[c],
        insol: W.insol[c], absorbed: W.absorbed[c], olr: W.olr[c], albedo: W.albedo[c], geo: W.geo[c], C: W.C[c],
        crust: W.crust[c], plate: W.plate[c], volcanic: W.volcanic[c], vent: W.vent[c],
      };
    }

    report() {
      const W = this.W, d = W.derived, p = W.params, s = L.computeStats(W), lg = W.ledger, h = W.history;
      const yr = (t) => (t / d.yearSec).toFixed(2);
      const c = (k) => (k - C.T0).toFixed(1);
      const lines = [];
      lines.push(`# LIFE: An Emergent World — relatório`, '', `Mundo: **${p.name}** · semente \`${p.seed}\` · modelo ${L.MODEL_VERSION}`, `Ano ${yr(W.clock.t)} (passo ${W.clock.step})`, '');
      lines.push('## Parâmetros', '', `- Estrela: ${p.star.luminosity} L☉, ${p.star.mass} M☉ (≈ ${d.starTemp.toFixed(0)} K); distância ${p.orbit.distance} UA; fluxo ${d.S0.toFixed(0)} W/m²`,
        `- Planeta: raio ${p.planet.radius} km, gravidade ${p.planet.gravity} m/s² (densidade ${d.density.toFixed(0)} kg/m³), dia ${p.planet.dayHours} h, ano ${(d.yearSec / 86400).toFixed(1)} dias terrestres, inclinação ${p.planet.obliquity}°`,
        `- Água inicial: camada global equivalente de ${p.water.gel} m · crosta continental ${(p.geology.continents * 100).toFixed(0)}% · atividade geológica ${p.geology.activity}`, '');
      lines.push('## Estado atual', '', `- Temperatura média ${c(s.Tmean)} °C (mín ${c(s.Tmin)}, máx ${c(s.Tmax)})`, `- Gelo ${(s.iceFrac * 100).toFixed(1)}% da superfície · água líquida cobre ${(s.oceanFrac * 100).toFixed(1)}%`,
        `- Pressão ${(s.P0 / 1e5).toFixed(3)} bar · CO₂ ${(s.pCO2 / 1e5).toPrecision(3)} bar · vapor médio ${s.vaporMean.toFixed(1)} kg/m²`, `- Albedo planetário ${s.albedo.toFixed(3)} · absorvido ${s.absorbedMean.toFixed(1)} W/m² · emitido ${s.olrMean.toFixed(1)} W/m²`, '');
      lines.push('## Contabilidade (desde a formação)', '', '| Termo | Valor |', '| --- | --- |');
      for (const k in lg.water) lines.push(`| Água: ${k} | ${(lg.water[k] / 1e12).toPrecision(4)} Gt |`);
      for (const k in lg.energy) lines.push(`| Energia: ${k} | ${(lg.energy[k] / 1e21).toPrecision(4)} ZJ |`);
      for (const k in lg.co2) lines.push(`| CO₂: ${k} | ${(lg.co2[k] / 1e12).toPrecision(4)} Gt |`);
      lines.push('', '## Linha do tempo', '');
      for (const e of W.events) lines.push(`- Ano ${yr(e.t)}: ${e.text}`);
      lines.push('', '## Série temporal (CSV)', '', '```csv', L.HIST_COLS.join(','));
      for (let i = 0; i < h.len; i++) lines.push(L.HIST_COLS.map((k) => +h.cols[k][i].toPrecision(6)).join(','));
      lines.push('```', '');
      return lines.join('\n');
    }
  }

  L.Runtime = Runtime;
  L.TEX_W = TEX_W;
})(typeof self !== 'undefined' ? self : globalThis);
