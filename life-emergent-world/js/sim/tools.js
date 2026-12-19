// Player interventions. The player changes conditions, never organisms or outcomes. Every change is
// explained (message + event log) and booked in the ledger as an external intervention.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const C = L.C;

  const fmtE = (j) => {
    const a = Math.abs(j);
    return a >= 1e21 ? (j / 1e21).toFixed(2) + ' ZJ' : a >= 1e18 ? (j / 1e18).toFixed(2) + ' EJ' : a >= 1e15 ? (j / 1e15).toFixed(2) + ' PJ' : (j / 1e12).toFixed(2) + ' TJ';
  };
  const fmtM = (kg) => {
    const a = Math.abs(kg);
    return a >= 1e15 ? (kg / 1e15).toFixed(2) + ' Tt' : a >= 1e12 ? (kg / 1e12).toFixed(2) + ' Gt' : (kg / 1e9).toFixed(2) + ' Mt';
  };
  const where = (W, c) => `${(W.grid.lat[c] * 180 / Math.PI).toFixed(0)}°, ${(W.grid.lon[c] * 180 / Math.PI).toFixed(0)}°`;

  function region(W, c, radiusKm) {
    const r = Math.max(1, +radiusKm || 500) * 1000 / W.derived.R;
    const cells = L.cellsWithin(W.grid, c, r);
    let area = 0; for (const i of cells) area += W.grid.area[i];
    return { cells, r, area: area * W.derived.R * W.derived.R };
  }
  // after water changes the heat capacity follows; keep T and book the implied energy as part of the tool
  function recapacity(W, cells) {
    let de = 0;
    const R2 = W.derived.R * W.derived.R;
    for (const i of cells) { const c = L.atmo.heatCapacity(W, i); de += (c - W.C[i]) * (W.T[i] - C.T0) * W.grid.area[i] * R2; W.C[i] = c; }
    W.ledger.energy.tool += de;
  }

  const TOOLS = {
    aquecer(W, a, sign = 1) {
      const c = a.cell | 0, dT = Math.max(0.1, Math.min(+a.amount || 5, 100)) * sign, reg = region(W, c, a.radius);
      let e = 0;
      const R2 = W.derived.R * W.derived.R;
      for (const i of reg.cells) { const Tn = Math.max(20, W.T[i] + dT); e += W.C[i] * (Tn - W.T[i]) * W.grid.area[i] * R2; W.T[i] = Tn; }
      W.ledger.energy.tool += e;
      const sun = W.derived.S0 / 4 * 0.7 * reg.area * W.derived.daySec;
      return `${sign > 0 ? 'Aquecimento' : 'Resfriamento'} de ${Math.abs(dT).toFixed(1)} K em ${reg.cells.length} regiões perto de ${where(W, c)} (${(reg.area / 1e6).toFixed(0)} km²): ${fmtE(e)}, o equivalente a ${(Math.abs(e) / sun).toFixed(1)} dias de luz da estrela sobre a área. Oceanos, com muita capacidade térmica, exigem muito mais energia que a terra.`;
    },
    resfriar(W, a) { return TOOLS.aquecer(W, a, -1); },
    'agua+'(W, a) {
      const c = a.cell | 0, depth = Math.max(0.01, Math.min(+a.amount || 10, 5000)), reg = region(W, c, a.radius);
      const R2 = W.derived.R * W.derived.R;
      let m = 0;
      for (const i of reg.cells) { W.water[i] += depth * C.RHO_W; m += depth * C.RHO_W * W.grid.area[i] * R2; }
      W.ledger.water.tool += m; recapacity(W, reg.cells);
      return `${fmtM(m)} de água adicionados perto de ${where(W, c)} (${depth} m sobre ${(reg.area / 1e6).toFixed(0)} km²), à temperatura local. A água escoa morro abaixo, evapora ou congela conforme as condições.`;
    },
    'agua-'(W, a) {
      const c = a.cell | 0, depth = Math.max(0.01, Math.min(+a.amount || 10, 5000)), reg = region(W, c, a.radius);
      const R2 = W.derived.R * W.derived.R;
      let m = 0;
      for (const i of reg.cells) { const take = Math.min(W.water[i], depth * C.RHO_W); W.water[i] -= take; m += take * W.grid.area[i] * R2; }
      W.ledger.water.tool -= m; recapacity(W, reg.cells);
      return m > 0 ? `${fmtM(m)} de água líquida removidos perto de ${where(W, c)}. Onde não havia água, nada foi retirado.` : `Não havia água líquida para remover perto de ${where(W, c)}.`;
    },
    elevar(W, a, sign = 1) {
      const c = a.cell | 0, h = Math.max(1, Math.min(+a.amount || 500, 8000)) * sign, reg = region(W, c, a.radius);
      const cx = W.grid.pos[3 * c], cy = W.grid.pos[3 * c + 1], cz = W.grid.pos[3 * c + 2];
      for (const i of reg.cells) {
        const d = Math.acos(Math.min(1, cx * W.grid.pos[3 * i] + cy * W.grid.pos[3 * i + 1] + cz * W.grid.pos[3 * i + 2])) / reg.r;
        const w = Math.cos(Math.min(1, d) * Math.PI / 2) ** 2;
        W.elev[i] += h * w;
      }
      return `Relevo ${sign > 0 ? 'elevado' : 'rebaixado'} em até ${Math.abs(h).toFixed(0)} m perto de ${where(W, c)}. A água se redistribui pela gravidade; a pressão do ar e a temperatura mudam com a altitude.`;
    },
    rebaixar(W, a) { return TOOLS.elevar(W, a, -1); },
    erupcao(W, a) {
      const c = a.cell | 0, mag = Math.max(0.1, Math.min(+a.amount || 1, 5));
      L.geology.erupt(W, c, mag, 'jogador');
      return `Erupção de magnitude ${mag.toFixed(1)} provocada em ${where(W, c)}: libera calor, CO₂ e vapor d'água, e cinzas que refletem luz da estrela por cerca de um ano.`;
    },
    gas(W, a) {
      const g = a.gas;
      if (!L.GASES[g]) throw new Error('gás desconhecido');
      const bar = Math.max(0, Math.min(+a.value, 200));
      const before = W.atm.mass[g] || 0, after = bar * 1e5 * W.derived.areaTotal / W.derived.g;
      W.atm.mass[g] = after;
      if (g === 'CO2') W.ledger.co2.tool += after - before;
      L.atmo.refresh(W);
      const extra = g === 'CO2' ? ' CO₂ retém radiação infravermelha (efeito estufa); cada duplicação acrescenta cerca de 3,7 W/m² de forçamento.'
        : g === 'CH4' ? ' Metano é um gás de efeito estufa potente.'
          : ' Mais gás aumenta a pressão, a capacidade térmica do ar, o transporte de calor e alarga as linhas de absorção dos gases de efeito estufa.';
      return `${L.GASES[g].name}: ${(before * W.derived.g / W.derived.areaTotal / 1e5).toPrecision(3)} → ${bar.toPrecision(3)} bar (${fmtM(after - before)}). Pressão na superfície agora ${(W.atm.P0 / 1e5).toFixed(3)} bar.${extra}`;
    },
    estrela(W, a) {
      const s = W.params.star, before = s.luminosity;
      const lm = s.mass >= 0.43 ? Math.pow(s.mass, 4) : 0.23 * Math.pow(s.mass, 2.3);
      s.luminosity = Math.max(0.5 * lm, Math.min(+a.value || before, 2.5 * lm));
      const d = L.deriveParams(W.params);
      W.derived.S0 = d.S0; W.derived.starTemp = d.starTemp;
      return `Luminosidade da estrela: ${before.toFixed(2)} → ${s.luminosity.toFixed(2)} L☉ (limite para uma estrela de ${s.mass} M☉). Fluxo no planeta: ${d.S0.toFixed(0)} W/m².`;
    },
  };

  function applyTool(W, action) {
    const fn = action && TOOLS[action.tool];
    if (!fn) return { ok: false, msg: 'Ferramenta desconhecida. O jogador muda condições do mundo, não cria seres nem resultados.' };
    if (action.cell != null && !(action.cell >= 0 && action.cell < W.n)) return { ok: false, msg: 'Região inválida.' };
    try {
      const msg = fn(W, action);
      L.logEvent(W, 'jogador', msg, action.cell == null ? -1 : action.cell | 0);
      return { ok: true, msg };
    } catch (e) {
      return { ok: false, msg: String(e.message || e) };
    }
  }

  L.applyTool = applyTool;
  L.TOOL_IDS = Object.keys(TOOLS);
})(typeof self !== 'undefined' ? self : globalThis);
