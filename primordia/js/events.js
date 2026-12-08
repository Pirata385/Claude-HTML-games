// Cataclysms the player can unleash. Each one only changes physical and chemical quantities
// (energy, heat, dust, aerosols, gases, ozone, UV, insolation); the extinctions that follow come from
// the same climate, chemistry and tolerance rules as everything else.
(function (root) {
  const PR = root.PR = root.PR || {};
  const { W, H, N, VX, VY, VZ } = PR.planet;
  const MT = 4.184e15; // joules per megaton of TNT

  const TYPES = {
    meteor: {
      name: 'Asteroid impact', icon: '☄',
      params: [
        { key: 'diameter', label: 'Diameter', unit: 'km', min: 0.5, max: 300, value: 10, log: true },
        { key: 'speed', label: 'Speed', unit: 'km/s', min: 11, max: 70, value: 20 },
        { key: 'kind', label: 'Composition', options: ['stony', 'iron', 'carbonaceous', 'icy comet'], value: 'stony' },
      ],
      describe(p) {
        const rho = { stony: 3000, iron: 7800, carbonaceous: 2200, 'icy comet': 900 }[p.kind];
        const r = p.diameter * 500, m = rho * 4 / 3 * Math.PI * r ** 3, E = 0.5 * m * (p.speed * 1000) ** 2;
        return `Mass ${m.toExponential(1)} kg · Energy ${(E / MT).toExponential(1)} Mt TNT (Chicxulub ≈ 1e8)`;
      },
    },
    supervolcano: {
      name: 'Supervolcano', icon: '🌋',
      params: [{ key: 'vei', label: 'Explosivity (VEI)', min: 7, max: 9, value: 8, step: 0.5 }],
      describe(p) { return `Erupts about ${Math.round(10 ** (p.vei - 6))} km³ of magma, with sulfur aerosols and CO₂.`; },
    },
    traps: {
      name: 'Flood basalt (traps)', icon: '♨',
      params: [{ key: 'volume', label: 'Lava volume', unit: 'million km³', min: 0.5, max: 6, value: 3 }],
      describe(p) { return `A million years of eruptions: CO₂, SO₂, warming and acid oceans (Siberian Traps ≈ 3).`; },
    },
    grb: {
      name: 'Gamma-ray burst', icon: '✷',
      params: [{ key: 'strength', label: 'Fluence', unit: '× lethal', min: 0.5, max: 10, value: 3 }],
      describe() { return 'Strips the ozone layer and floods the surface with UV for years.'; },
    },
    flare: {
      name: 'Stellar superflare', icon: '☀',
      params: [{ key: 'strength', label: 'Strength', unit: '× Carrington', min: 100, max: 100000, value: 5000, log: true }],
      describe() { return 'A burst of UV and heat from the star; thins the ozone.'; },
    },
    glaciation: {
      name: 'Global glaciation (solar dimming)', icon: '❄',
      params: [{ key: 'dim', label: 'Dimming', unit: '%', min: 3, max: 20, value: 9 }, { key: 'years', label: 'Duration', unit: 'Myr', min: 0.5, max: 10, value: 2 }],
      describe(p) { return `Sunlight drops by ${p.dim}% for ${p.years} million years; ice may run away.`; },
    },
    anoxia: {
      name: 'Ocean anoxia (H₂S release)', icon: '☠',
      params: [{ key: 'strength', label: 'Severity', min: 1, max: 10, value: 5 }],
      describe() { return 'Oceans lose their oxygen; toxic hydrogen sulfide bubbles into the air.'; },
    },
  };

  function cellDistanceKm(world, a, b) {
    const d = VX[a] * VX[b] + VY[a] * VY[b] + VZ[a] * VZ[b];
    return Math.acos(PR.clamp(d, -1, 1)) * world.planet.radiusM / 1000;
  }
  function forCellsWithin(world, cell, km, fn) {
    for (let i = 0; i < N; i++) { const d = cellDistanceKm(world, cell, i); if (d <= km) fn(i, d); }
  }
  function kill(world, i, survival) {
    if (!world.life) return;
    for (const d of world.life.demes) if (d.cell === i) d.B *= survival;
  }
  function addHeat(world, i, K) {
    if (!world.heat) world.heat = new Float32Array(N);
    world.heat[i] += K;
  }
  function addElement(world, sym, i, amount) {
    world.extraEl = world.extraEl || {};
    if (!world.extraEl[sym]) world.extraEl[sym] = new Float32Array(N);
    world.extraEl[sym][i] = Math.min(1.5, world.extraEl[sym][i] + amount);
  }
  function slowTime(world, years) { world.fineUntil = Math.max(world.fineUntil, world.age + years); }

  function trigger(world, type, cell, given) {
    const p = {}; // defaults for any parameter the caller leaves out
    for (const q of TYPES[type].params) p[q.key] = q.value;
    Object.assign(p, given || {});
    const atm = world.atm, mpb = world.molsPerBar;
    const ev = { type, age: world.age, cell, params: { ...p }, before: world.life ? world.life.speciesAlive : 0, biomass: world.life ? world.life.biomass : 0 };
    let text = '';
    if (type === 'meteor') {
      const rho = { stony: 3000, iron: 7800, carbonaceous: 2200, 'icy comet': 900 }[p.kind];
      const L = p.diameter * 1000, v = p.speed * 1000, m = rho * Math.PI / 6 * L ** 3;
      const E = 0.5 * m * v * v;
      const g = world.planet.g;
      // Collins et al. (2005) transient crater, final crater ≈ 1.3× (km)
      const Dtc = 1.161 * Math.pow(rho / 2700, 1 / 3) * Math.pow(L, 0.78) * Math.pow(v, 0.44) * Math.pow(g, -0.22) * Math.pow(Math.sin(Math.PI / 4), 1 / 3);
      const Dc = Dtc * 1.3 / 1000;
      const ocean = world.height[cell] < 0;
      ev.energyMt = E / MT; ev.crater = Dc;
      const fireball = 2.5 * Dc + 60 * Math.pow(E / 1e23, 1 / 3) * 10; // thermal-radiation kill radius (km)
      forCellsWithin(world, cell, Math.max(fireball, Dc), (i, d) => {
        if (d < Dc / 2 + 150) { // the crater and its rim melt
          kill(world, i, 0); addHeat(world, i, 900);
          if (d < Dc / 2) world.height[i] = Math.min(world.height[i], world.height[i] - Math.min(4000, Dc * 8));
          else world.height[i] += Math.min(1500, Dc * 3);
          for (const s in world.aq) if (PR.geochem.DECAY[s]) world.aq[s][i] = 0;
        } else {
          const f = 1 - d / fireball;
          kill(world, i, world.height[i] < 0 ? 1 - 0.4 * f : 1 - 0.95 * f);
          addHeat(world, i, 120 * f);
        }
      });
      if (ocean) { // megatsunami along coasts
        const R = 300 * Math.pow(E / 1e21, 0.25);
        forCellsWithin(world, cell, R, (i, d) => { if (world.height[i] >= 0 && world.height[i] < 400) kill(world, i, 0.2 + 0.7 * d / R); });
      }
      // Dust and soot block sunlight for years; sulfate aerosols from vaporised rock.
      world.dustTau += 1.4 * Math.log10(1 + E / 1e20);
      world.aerosol += 0.4 * Math.log10(1 + E / 1e21);
      if (E > 1e26) { // globe-scale heat pulse: the oceans boil at the top
        const K = 60 * Math.log10(E / 1e26 + 1) * 3;
        for (let i = 0; i < N; i++) addHeat(world, i, K);
      }
      atm.CO2 += E / 1e23 * 2e15 / mpb; // vaporised carbonates and burning forests
      const deliver = { stony: [['Ni', 0.3], ['Ir', 0.6], ['Fe', 0.2], ['Pt', 0.4], ['Co', 0.3]], iron: [['Fe', 0.8], ['Ni', 0.8], ['Ir', 0.8], ['Co', 0.5], ['Pt', 0.6]],
        carbonaceous: [['Ni', 0.2], ['Ir', 0.4], ['C', 0.3]], 'icy comet': [['C', 0.2], ['N', 0.2]] }[p.kind];
      forCellsWithin(world, cell, Dc * 6 + 500, (i, d) => { for (const [s, a] of deliver) addElement(world, s, i, a * (1 - d / (Dc * 6 + 500))); });
      if (p.kind === 'carbonaceous' || p.kind === 'icy comet') forCellsWithin(world, cell, 2000, (i) => { world.aq.AA[i] += 0.01; world.aq.HCN[i] += 0.05; });
      PR.geochem.refreshCatalysts(world);
      slowTime(world, 40);
      text = `A ${p.diameter} km ${p.kind} asteroid struck at ${p.speed} km/s: ${(E / MT).toExponential(1)} Mt TNT, a ${Dc.toFixed(0)} km crater${ocean ? ' and megatsunamis' : ''}.`;
    } else if (type === 'supervolcano') {
      const V = 10 ** (p.vei - 6); // km³
      forCellsWithin(world, cell, 120 * Math.sqrt(V / 1000) + 150, (i, d) => { kill(world, i, d < 150 ? 0 : 0.4); addHeat(world, i, d < 150 ? 300 : 30); });
      forCellsWithin(world, cell, 1500 * Math.sqrt(V / 1000), (i) => kill(world, i, 0.6)); // ashfall
      world.aerosol += 0.6 * Math.log10(1 + V / 50);
      atm.CO2 += V * 1e9 * 2.5e3 * 0.005 / 0.044 / mpb; atm.SO2 += V * 3e9 / mpb;
      slowTime(world, 15);
      text = `A VEI ${p.vei} supervolcano erupted ${Math.round(V)} km³ of magma.`;
    } else if (type === 'traps') {
      // Basalt at 3000 kg/m³ carrying ~0.5 wt% CO2 (plus what it bakes out of the crust it crosses),
      // released over a million years. Siberian-scale traps add a few thousandths of a bar.
      const massKg = p.volume * 1e15 * 3000;
      world.trap = { until: world.age + 1e6, molPerYr: massKg * 0.005 / 0.044 / 1e6, cell };
      world.volcanism = 1 + p.volume * 0.25;
      forCellsWithin(world, cell, 600, (i) => { kill(world, i, 0.05); addHeat(world, i, 200); if (world.height[i] > 0) world.height[i] += 300; });
      text = `Flood basalts began to pour out: ${p.volume} million km³ over the next million years.`;
    } else if (type === 'grb') {
      atm.O3scale = Math.max(0.01, 0.4 / p.strength);
      world.uvBurst += 6 * p.strength;
      atm.N2 *= 0.999; atm.CO2 += 1e-6; // NOx chemistry (minor)
      slowTime(world, 20);
      text = `A gamma-ray burst hit ${world.planet.name}: the ozone layer is ${Math.round((1 - atm.O3scale) * 100)}% gone.`;
    } else if (type === 'flare') {
      const s = Math.log10(p.strength);
      atm.O3scale = Math.max(0.05, 1 - s * 0.18);
      world.uvBurst += s * 2;
      for (let i = 0; i < N; i++) addHeat(world, i, s * 2);
      slowTime(world, 8);
      text = `${world.star.name} unleashed a superflare (${p.strength}× Carrington).`;
    } else if (type === 'glaciation') {
      world.orbitalForcing = 1 - p.dim / 100;
      world.glacialUntil = world.age + p.years * 1e6;
      text = `${world.star.name} dimmed by ${p.dim}%: a long winter begins.`;
    } else if (type === 'anoxia') {
      atm.H2S += 2e-4 * p.strength; atm.O2 *= Math.max(0.3, 1 - p.strength * 0.06);
      for (let i = 0; i < N; i++) if (world.height[i] < 0) world.aq.H2S[i] += 0.05 * p.strength;
      world.anoxiaUntil = world.age + 2e5 * p.strength;
      world.anoxia = p.strength;
      slowTime(world, 10);
      text = 'The oceans turned anoxic and began to exhale hydrogen sulfide.';
    }
    ev.text = text;
    world.events.push(ev);
    world.pendingReports = world.pendingReports || [];
    world.pendingReports.push(ev);
    PR.world.note(world, text, 'event');
    return ev;
  }

  function update(world, dt) {
    if (world.trap) {
      if (world.age > world.trap.until) { world.trap = null; world.volcanism = 1; }
      else {
        const rate = world.trap.molPerYr || 0; // older saves stored a different field
        world.atm.CO2 += rate * dt / world.molsPerBar; world.aerosol = Math.max(world.aerosol, 0.15);
      }
    }
    if (world.glacialUntil && world.age > world.glacialUntil) { world.orbitalForcing = 1; world.glacialUntil = 0; }
    if (world.anoxiaUntil && world.age > world.anoxiaUntil) { world.anoxia = 0; world.anoxiaUntil = 0; }
    // extinction report a while after each event
    if (world.pendingReports && world.pendingReports.length) {
      const due = world.pendingReports.filter((e) => world.age - e.age > (e.type === 'traps' || e.type === 'glaciation' ? 2e6 : 3e5));
      for (const e of due) {
        world.pendingReports.splice(world.pendingReports.indexOf(e), 1);
        if (!world.life || !e.before) continue;
        const L = world.life;
        const lost = [...L.species.values()].filter((s) => s.died !== null && s.died >= e.age && s.established).length;
        const pct = Math.round(100 * Math.min(1, lost / Math.max(1, e.before)));
        e.lostPct = pct;
        PR.world.note(world, `Aftermath of the ${TYPES[e.type].name.toLowerCase()}: ${lost} species lost (${pct}% of those alive)${pct >= 50 ? ' — a mass extinction.' : '.'}`, pct >= 50 ? 'extinct' : 'event');
      }
    }
  }

  PR.events = { TYPES, trigger, update, cellDistanceKm };
})(typeof window !== 'undefined' ? window : globalThis);
