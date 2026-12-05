// Life: populations ("demes") of one genotype in one cell, with biomass B in mol of carbon.
// Each step, demes in a cell compete for that cell's resources (light, H2, sulfide, organic matter,
// prey) in proportion to biomass × affinity; production supports biomass against turnover and
// stress mortality. Metabolism exchanges real gases with the atmosphere (O2, CO2, CH4, H2, H2S).
// Mutation, migration and speciation run on top. Nothing is scripted.
(function (root) {
  const PR = root.PR = root.PR || {};
  const { W, H, N, COSLAT } = PR.planet;
  const G = PR.genome, C = PR.chem;
  const MAX_DEMES = 1100, MAX_PER_CELL = 9;
  const B_MIN = 1e2; // mol C: below this a deme is gone

  function init(world) {
    return {
      demes: [], species: new Map(), nextDeme: 1, nextSpecies: 1,
      biomass: 0, speciesAlive: 0, extinctions: 0, cellB: new Float32Array(N), cellTop: new Int32Array(N).fill(-1),
      detritus: new Float32Array(N), favorite: null, gasFlux: {},
    };
  }

  function newSpecies(world, g, parent, cell) {
    const L = world.life;
    const sp = {
      id: L.nextSpecies++, parent: parent ? parent.id : null, name: G.speciesName(g, world.rng), born: world.age, died: null,
      founder: G.clone(g), hue: g.t.hue, maxB: 0, B: 0, demes: 0, depth: parent ? parent.depth + 1 : 0, originCell: cell,
      desc: G.describe(g), children: [],
    };
    sp.founder.id = g.id;
    L.species.set(sp.id, sp);
    if (parent) parent.children.push(sp.id);
    return sp;
  }

  function addDeme(world, g, sp, cell, B) {
    const L = world.life;
    const d = { id: L.nextDeme++, g, sp: sp.id, cell, B, age: world.age, ph: G.express(g), x: cell % W + 0.5, y: ((cell / W) | 0) + 0.5 };
    L.demes.push(d);
    return d;
  }

  // Seed the first protocell (called by abiogenesis).
  function seed(world, cell) {
    const avail = (sym) => PR.geochem.availability(world, cell, sym);
    const vent = world.vent[cell] > 0;
    // hydrogen (from vents or the air) is the likeliest first food; otherwise ferment dissolved sugars
    const rx = vent || (world.atm.H2 || 0) > 1e-4 || world.aq.GLU[cell] < 1e-3 ? 'METHANOGEN' : 'FERM';
    const g = G.make({
      enz: [{ rx, eff: 0.12, cof: G.bestCofactor(rx, avail) }],
      t: { tOpt: Math.round(world.T[cell] + 40 * world.vent[cell]), tWidth: 12, salt: world.height[cell] < 0 ? 0.8 : 0.1, uvTol: 0.1,
        o2Tol: 0.05, desic: 0.05, logSize: -6, motility: 0.1, aggression: 0, shell: 0, mutRate: -1, hue: world.rng.range(0, 360), pattern: 0.2, adhesion: 0 },
      b: { flag: world.rng.chance(0.5) ? 1 : 0, aspect: world.rng.range(1, 2.5), wall: 0, flagLen: world.rng.range(1, 3) }, // a simple protocell
    });
    const sp = newSpecies(world, g, null, cell);
    addDeme(world, g, sp, cell, 1e6);
    return sp;
  }

  const sat = (c, k) => c / (c + k);

  // Environment fitness 0..1 of a genotype in a cell (temperature, habitat, salinity, UV, O2, ice).
  function performance(world, d, i) {
    const t = d.g.t, ph = d.ph;
    const T = world.T[i];
    let p = Math.exp(-(((T - t.tOpt) / t.tWidth) ** 2));
    if (T > world.Tboil + 5 && world.height[i] < 0) p *= 0.01;
    const ocean = world.height[i] < 0;
    if (ocean) {
      p *= Math.exp(-(((1 - t.salt) / 0.55) ** 2));
      if (ph.land && ph.macro) p *= 0.5;
    } else {
      const wetness = Math.min(1, world.precip[i] / 0.3);
      p *= Math.min(1, t.desic * t.desic * 1.6 + wetness * 0.3 * (1 - t.salt));
      p *= Math.exp(-((t.salt / 0.6) ** 2));
    }
    const exposure = ocean ? (world.height[i] > -150 ? 0.3 : 0.04) : 1;
    p *= Math.exp(-world.uv[i] * exposure * (1 - t.uvTol) * (1 - 0.5 * t.shell) * 0.8);
    const o2 = world.atm.O2 || 0;
    if (o2 > 1e-5) p *= Math.exp(-(1 - t.o2Tol) * (1 - t.o2Tol) * Math.log10(o2 / 1e-5) * 0.9);
    if (world.ice[i] > 0.5) p *= 1 - 0.85 * world.ice[i] * PR.clamp((t.tOpt - 265) / 20, 0, 1);
    if (world.anoxia && ocean) p *= Math.exp(-world.anoxia * (G.hasEnz(d.g, 'RESP') > 0.05 ? 0.35 : 0.05));
    const h2s = world.atm.H2S || 0;
    if (h2s > 5e-5 && G.hasEnz(d.g, 'RESP') > 0.05) p *= Math.exp(-(h2s - 5e-5) / 2e-4);
    if (ph.macro) { // diffusion limit: large bodies need oxygen and an aerobic metabolism
      // (photosynthetic bodies make their own oxygen: multicellular algae are not held back)
      // ~0.0004 bar at 0.1 mm (sponge-like diffusion), 0.006 at 1 cm, 0.1 bar at 1 m (with circulation)
      const need = 4e-4 * Math.pow(ph.size / 1e-4, 0.6);
      const alga = G.hasEnz(d.g, 'PHOTO') > 0.05 && t.aggression < 0.45 && ph.motility < 0.3;
      if (!alga) p *= G.hasEnz(d.g, 'RESP') > 0.05 ? Math.min(1, o2 / need) : 0.02;
    }
    return p;
  }

  // fraction of the prey biomass in a cell that falls in a hunter's prey window (0..1)
  function preyFit(pred, list) {
    let m = 0, tot = 0;
    for (const q of list) if (q !== pred && q.sp !== pred.sp) { m += q.B * predMatch(pred, q); tot += q.B; }
    return tot > 0 ? m / tot : 0;
  }
  function predMatch(pred, prey) {
    // prey near the size the predator's mouth suits; armour, speed and poor eyesight spoil the hunt
    const r = Math.log10((prey.ph.escapeSize || prey.ph.size) / pred.ph.size);
    let m = Math.exp(-(((r - pred.ph.preyPeak) / 0.7) ** 2));
    m *= 1 - 0.65 * prey.ph.armor;
    m *= 1 - 0.4 * prey.ph.motility * (1 - pred.ph.motility * 0.5);
    return m;
  }

  let lastSupplies = null; // per-cell supplies of the last update (for tests and diagnostics)
  const YIELD = { light: 1, anoxy: 1, h2: 0.12, glu: 0.45, prey: 0.3 }; // phagotrophs keep ~30% of what they eat
  // How well a genotype can take up each resource in a cell: enzyme efficiency × metal fit ×
  // metal availability, scaled by environmental performance, costs and size (diffusion, canopy).
  function affinities(world, i, g, ph, perf, ocean, o2, nh3) {
    const sizeMic = ph.size / 1e-6;
    const diffusion = Math.pow((ph.cellSize || ph.size) / 1e-6, -0.3); // small cells take up dissolved food better (each cell feeds)
    const cof = (rx) => { const e = G.enzyme(g, rx); return e ? e.eff * C.cofactorFit(C.RX[rx], e.cof) * Math.min(1, 0.3 + PR.geochem.availability(world, i, e.cof)) : 0; };
    const generalist = Math.pow(8 / g.t.tWidth, 0.25);
    const load = 1 - 0.3 * Math.pow(10, g.t.mutRate); // mutational load: most mutations are harmful
    const cost = (1 - 0.04 * g.enz.length) * generalist * (1 - 0.15 * g.t.o2Tol) * (1 - 0.1 * g.t.uvTol) * (1 - 0.25 * g.t.shell) * load * ph.cost;
    const nfix = cof('NFIX');
    const nitro = Math.max(sat(nh3, 0.001), nfix * 0.9);
    const k = perf * cost * nitro;
    const canopy = !ocean ? Math.pow(Math.max(1, sizeMic / 1e4), 0.15) : Math.pow(sizeMic, -0.1);
    const respPart = cof('RESP') * sat(o2, 1e-4) * 8, fermPart = cof('FERM');
    // a body cannot be both a good photosynthesiser (still, spread out to the light) and a good
    // hunter (fast, with a gut): multicellular lineages split into algae and animals
    let lightK = 1, preyK = 1;
    if (ph.multicell) { // phased in with size: small colonies can still be mixotrophs
      const ts = PR.clamp((Math.log10(ph.size) + 5) / 2, 0, 1); // 0 at 10 µm, 1 at 1 mm
      lightK = 1 - ts * (1 - (1 - 0.7 * Math.min(1, g.t.aggression * 1.6)) * (1 - 0.5 * ph.motility));
      if (cof('PHOTO') > 0) preyK = 1 - 0.65 * ts;
    }
    return {
      a: {
        light: cof('PHOTO') * k * canopy * lightK,
        anoxy: cof('ANOXY') * k * canopy,
        h2: cof('METHANOGEN') * k * diffusion,
        // (colonies of heterotrophic cells stir up a shared feeding current, like choanoflagellates)
        glu: (respPart + fermPart) * k * (g.t.aggression > 0.3 ? 1 : diffusion) * (ph.euk ? 1 + 0.25 * Math.min(1, g.t.adhesion * 3) : 1),
        prey: ph.canHunt ? 6 * g.t.aggression * perf * cost * (0.5 + ph.motility) * (0.7 + 0.3 * ph.sense) * preyK : 0,
      },
      nfix, respFrac: respPart + fermPart > 0 ? respPart / (respPart + fermPart) : 0,
    };
  }
  // Expected growth of a genotype in a cell, from its affinities weighted by what the cell supplies.
  function score(world, i, g, ph, S) {
    const ocean = world.height[i] < 0;
    const perf = performance(world, { g, ph }, i);
    const a = affinities(world, i, g, ph, perf, ocean, world.atm.O2 || 0, world.aq.NH3[i]).a;
    if (a.prey > 0 && S.list) a.prey *= Math.min(1, 2 * preyFit({ ph, g, sp: -1 }, S.list));
    let s = 0; for (const r in YIELD) s += (S[r] || 0) * a[r] * YIELD[r];
    // the hunters that would find this genotype in their prey window
    let pressure = 0;
    if (S.preds) for (const p of S.preds) pressure += p.B * p.a.prey * predMatch(p, { ph, g });
    pressure /= (S.cellB || 0) + 1;
    return s * Math.pow((ph.metSize || ph.size) / 1e-6, -0.25) / (1 + 5 * pressure); // faster turnover for small bodies
  }

  // The great transitions, announced the first time they happen.
  const MILESTONES = [
    ['photo', (d) => G.hasEnz(d.g, 'PHOTO') > 0.05, (sp) => `Oxygenic photosynthesis: ${sp} splits water with light and releases oxygen.`],
    ['euk', (d) => d.ph.euk, (sp) => `Endosymbiosis: ${sp} has swallowed a respiring bacterium and kept it. The first eukaryote, with a nucleus and mitochondria.`],
    ['plast', (d) => d.g.b.plast, (sp) => `A eukaryote, ${sp}, has kept a photosynthetic bacterium as a chloroplast: the first alga.`],
    ['multi', (d) => d.ph.multicell, (sp) => `Multicellular life: the cells of ${sp} stay together after dividing.`],
    ['macro', (d) => d.ph.size > 1e-3, (sp) => `Visible life: ${sp} grows bodies over a millimetre long.`],
    ['eyes', (d) => d.ph.multicell && d.g.b.eyes > 0, (sp) => `Eyes: ${sp} can see.`],
    ['fins', (d) => d.ph.multicell && (d.g.b.tailFin > 0 || d.g.b.app === 1), (sp) => `Fins: ${sp} swims with fins.`],
    ['legs', (d) => d.ph.multicell && d.g.b.app === 2, (sp) => `Legs: ${sp} walks.`],
    ['land', (d) => d.ph.land && d.B > 1e4, (sp) => `Life on land: ${sp} has left the water.`],
  ];
  function milestones(world, L, demes) {
    L.done = L.done || {};
    for (const [key, test, text] of MILESTONES) {
      if (L.done[key]) continue;
      const d = demes.find((e) => e.B > 1e3 && test(e));
      if (!d) continue;
      L.done[key] = world.age;
      const sp = L.species.get(d.sp);
      PR.world.note(world, text(sp ? sp.name : 'a new lineage'), 'milestone');
    }
  }

  function update(world, dt) {
    const L = world.life;
    if (!L || !L.demes.length) { if (L) { L.biomass = 0; L.speciesAlive = 0; } return; }
    const rng = world.rng, atm = world.atm, aq = world.aq;
    const o2 = atm.O2 || 0, H2 = atm.H2 || 0;
    // group demes by cell
    const byCell = new Map(), supplies = new Map();
    lastSupplies = supplies;
    for (const d of L.demes) { let a = byCell.get(d.cell); if (!a) byCell.set(d.cell, (a = [])); a.push(d); }
    const gas = { O2: 0, CO2: 0, CH4: 0, H2: 0, H2S: 0, N2: 0 };
    let photoFix = 0, buriedTotal = 0, respO2 = 0;
    // carbon fixation slows as CO2 runs out (half-saturation ~200 ppm of a bar, as for RuBisCO)
    const carbonLim = sat(atm.CO2 || 0, 2e-4);
    const Gmax = 2.5; // how far biomass can move toward its target per step (e-folds)
    let vegSum = 0, vegCells = 0;
    L.cellB.fill(0);
    for (const [i, list] of byCell) {
      const ocean = world.height[i] < 0, area = COSLAT[(i / W) | 0];
      const vol = world.vol[i];
      const po4 = aq.PO4[i], nh3 = aq.NH3[i];
      const nutrient = sat(po4, 0.0005);
      // Resource supplies (mol C per year) in this cell
      const light = world.light[i] * area;
      const S = {
        light: 9e11 * light * (ocean ? 1 : 0.8) * nutrient * carbonLim, // ~Earth's ocean productivity per area
        anoxy: 9e11 * light * sat(aq.H2S[i], 0.01) * nutrient * 0.6 * carbonLim,
        h2: 3e10 * area * sat(H2 * 0.78 + 0.4 * world.vent[i], 0.02) * (1 + 3 * world.vent[i]) * nutrient,
        glu: Math.min(aq.GLU[i] * vol * 6e-3 / Math.max(1, dt) + L.detritus[i], 1e13),
        prey: 0,
      };
      // per-deme affinities
      for (const d of list) {
        const perf = performance(world, d, i);
        d.perf = perf;
        const f = affinities(world, i, d.g, d.ph, perf, ocean, o2, nh3);
        d.a = f.a; d.nfix = f.nfix; d.respFrac = f.respFrac;
        d.yield = YIELD;
        d.turn = 15 * Math.pow((d.ph.metSize || d.ph.size) / 1e-6, -0.25) * (1 + 0.6 * d.ph.motility); // turnover (1/yr)
      }
      // a hunter's take depends on how much of the prey here fits its mouth: hunters and prey
      // co-evolve in size (an arms race)
      for (const pr of list) if (pr.a.prey > 0) pr.a.prey *= Math.min(1, 2 * preyFit(pr, list));
      // prey supply: trophic transfer from organisms the hunters here can catch
      let potPrey = 0, cellB = 0;
      const preds = list.filter((pr) => pr.a.prey > 0);
      for (const prey of list) {
        let w = 0;
        for (const pr of preds) if (pr !== prey && pr.sp !== prey.sp) w += pr.B * pr.a.prey * predMatch(pr, prey);
        prey._predW = w;
        if (w > 0) S.prey += prey.B * prey.turn * 0.5;
        potPrey += prey.B * prey.turn * 0.5; cellB += prey.B;
      }
      // what a mutant would face here: prey it could hunt (even before any hunter lives here) and
      // the hunters that would hunt it
      supplies.set(i, { ...S, prey: Math.max(S.prey, potPrey * 0.2), preds, cellB, list });
      // share each resource
      const prod = new Map();
      let usedGlu = 0;
      for (const r of ['light', 'anoxy', 'h2', 'glu', 'prey']) {
        if (S[r] <= 0) continue;
        let tot = 0; for (const d of list) tot += d.B * d.a[r];
        if (tot <= 0) continue;
        const sumAff = list.reduce((s, d) => s + d.a[r], 0) / list.length;
        const used = S[r] * tot / (tot + 1e6 * sumAff + 1e-9); // a sparse population cannot use all of it
        for (const d of list) {
          if (d.a[r] <= 0) continue;
          const share = d.B * d.a[r] / tot;
          prod.set(d, (prod.get(d) || 0) + share * used * d.yield[r] * (r === 'prey' ? 1 : 1));
          // gas exchange for the carbon fixed or consumed
          const p = share * used * d.yield[r];
          if (r === 'light') { gas.O2 += p * dt; gas.CO2 -= p * dt; photoFix += p * dt; }
          else if (r === 'anoxy') { gas.CO2 -= p * dt; aq.H2S[i] = Math.max(0, aq.H2S[i] - 2 * p * dt * 1000 / vol); aq.S[i] += 2 * p * dt * 1000 / vol; }
          else if (r === 'h2') { const cat = p / d.yield.h2; gas.CH4 += cat * dt; gas.H2 -= 4 * cat * dt; gas.CO2 -= (cat + p) * dt; }
          else if (r === 'glu') {
            const c = p / d.yield.glu, resp = d.respFrac;
            gas.O2 -= c * resp * dt; gas.CO2 += c * (resp + (1 - resp) * 0.5) * dt; gas.CH4 += c * (1 - resp) * 0.5 * dt;
            respO2 += c * resp * dt;
          }
        }
        if (r === 'glu') { usedGlu = used; const take = used * dt * 1000 / (6 * vol); aq.GLU[i] = Math.max(0, aq.GLU[i] - take); }
      }
      // biomass update toward production / (turnover + stress)
      let detr = 0, veg = 0;
      for (const d of list) {
        const P = prod.get(d) || 0;
        const stress = d.perf < 0.05 ? 8 : 0;
        // predation pressure: how much hunting biomass is matched to this prey
        const predLoss = d._predW > 0 ? d.turn * 1.2 * d._predW / (d._predW + 0.3 * d.B + 1) : 0;
        const target = P / (d.turn + stress + predLoss);
        const ratio = target / Math.max(1e-30, d.B);
        // move toward the target at the population's own pace (turnover), so a short tick at slow
        // speeds changes little and a long one settles
        const pace = 1 - Math.exp(-(d.turn + stress) * dt);
        const f = (ratio <= 0 ? -Gmax * 2 : PR.clamp(Math.log(ratio), -Gmax * (stress ? 3 : 1), Gmax)) * pace;
        d.B *= Math.exp(f) * Math.exp(0.08 * Math.sqrt(Math.min(1, dt / 2e4)) * rng.normal()); // drift
        detr += Math.min(d.B, target) * d.turn * 0.9;
        if (!ocean && d.a.light > 0) veg += d.B;
        L.cellB[i] += d.B;
      }
      L.detritus[i] = detr;
      // Dead matter nobody ate: almost all is remineralised (oxidised by O2, or fermented to CH4 + CO2
      // without it); a small fraction is buried, which is what leaves free oxygen behind.
      const eaten = Math.min(detr, S.glu > 0 ? usedGlu : 0);
      const rest = Math.max(0, detr - eaten) * dt;
      const buried = rest * 0.003, remin = rest - buried;
      buriedTotal += buried;
      const ox = Math.min(remin, Math.max(0, (atm.O2 || 0) * world.molsPerBar * 0.001 / Math.max(1, byCell.size) + gas.O2 * 0));
      gas.O2 -= ox; gas.CO2 += ox + (remin - ox) * 0.5; gas.CH4 += (remin - ox) * 0.5;
      aq.GLU[i] += buried * 0.02 * 1000 / (6 * vol);
      if (!ocean) { const v = PR.clamp(Math.log10(1 + veg / 1e8) / 4, 0, 1); world.veg[i] = v; vegSum += v; vegCells++; }
    }
    world.vegMean = vegCells ? vegSum / Math.max(1, N * 0.3) : 0;
    // apply gas fluxes (mol) to the atmosphere
    const mpb = world.molsPerBar;
    // Buried organic carbon becomes kerogen. Where it reaches the surface again, and in reduced
    // minerals (Fe2+, sulfides), oxygen is consumed: O2 lives a few million years in the air, so
    // its level is set by burial against this weathering, not by photosynthesis alone.
    world.kerogen = (world.kerogen || 0) + buriedTotal;
    const o2mol = (atm.O2 || 0) * mpb;
    if (o2mol > 0) {
      const sink = o2mol * (1 - Math.exp(-dt / 3e6));
      const kero = Math.min(world.kerogen, sink * 0.5);
      world.kerogen -= kero;
      gas.O2 -= sink; gas.CO2 += kero;
    }
    // Apply the gas exchange, integrated over the step in short sub-steps in which photosynthesis
    // follows the CO2 left and respiration the O2 left. Mass balance holds in each sub-step: carbon
    // cannot be fixed from CO2 that is not there, and oxygen that is not there cannot be breathed
    // (that respiration falls back to fermentation, half CO2 and half CH4). At high speed the step
    // is long, and this keeps the air from swinging.
    const other = {};
    for (const k in gas) other[k] = gas[k];
    other.O2 -= photoFix - respO2; other.CO2 += photoFix - respO2; // what is neither photosynthesis nor respiration
    const nSub = Math.max(1, Math.ceil(dt / 2e4)), hf = 1 / nSub;
    const cl0 = sat(atm.CO2 || 0, 2e-4) || 1e-9, rs0 = sat(atm.O2 || 0, 1e-4) || 1e-9;
    for (let k = 0; k < nSub; k++) {
      const co2 = (atm.CO2 || 0) * mpb, o2 = (atm.O2 || 0) * mpb;
      let ph = photoFix * hf * Math.min(4, sat(co2 / mpb, 2e-4) / cl0);
      let rp = respO2 * hf * (rs0 > 1e-6 ? Math.min(4, sat(o2 / mpb, 1e-4) / rs0) : (o2 > 0 ? 1 : 0));
      const co2There = co2 + rp + Math.max(0, other.CO2 * hf);
      if (ph > co2There) ph = Math.max(0, co2There);
      const o2There = o2 + ph + Math.min(0, other.O2 * hf) + Math.max(0, other.O2 * hf);
      let ferm = 0;
      if (rp > o2There) { ferm = rp - Math.max(0, o2There); rp -= ferm; }
      atm.O2 = Math.max(0, (o2 + ph - rp + other.O2 * hf) / mpb);
      atm.CO2 = Math.max(0, (co2 - ph + rp + 0.5 * ferm + other.CO2 * hf) / mpb);
      for (const g in other) if (g !== 'O2' && g !== 'CO2') atm[g] = Math.max(0, (atm[g] || 0) + (other[g] * hf + (g === 'CH4' ? 0.5 * ferm : 0)) / mpb);
    }
    L.gasFlux = gas;

    // ---------- Mutation and migration ----------
    const born = [], subSpeciate = [];
    const mutEnv = { o2: atm.O2 || 0 };
    const step = dt / 2e4;
    for (const d of L.demes) {
      if (d.B < B_MIN) continue;
      // Substitution inside the deme: a mutation sweeps the whole population with a probability set
      // by its selective advantage here (harmful ones are lost; neutral ones fix by drift). Neutral
      // substitutions keep ticking regardless — the molecular clock that lets isolated
      // populations drift apart.
      // (event counts are Poisson in the step, so long steps at high speed keep the same rates)
      const subRate = Math.pow(10, d.g.t.mutRate) * 0.2 * step;
      const nSub = Math.min(6, rng.poisson(subRate));
      const S = nSub ? supplies.get(d.cell) : null;
      let s0 = S ? score(world, d.cell, d.g, d.ph, S) : 0; // the resident's score, kept as substitutions sweep
      // at most two candidates are judged per step; on long steps each carries a batch of mutations
      const tries = Math.min(2, nSub), per = tries ? Math.ceil(nSub / tries) : 0;
      for (let ks = 0; ks < tries; ks++) {
        let { g, changes } = G.mutate(d.g, rng, (sym) => PR.geochem.availability(world, d.cell, sym), mutEnv);
        for (let km = 1; km < per; km++) { const m = G.mutate(g, rng, (sym) => PR.geochem.availability(world, d.cell, sym), mutEnv); g = m.g; changes = changes.concat(m.changes); }
        const ph = G.express(g);
        const s1 = S ? score(world, d.cell, g, ph, S) : 0;
        const sel = s0 > 0 ? Math.log(Math.max(1e-9, s1) / s0) : 0;
        if (rng.chance(PR.clamp(0.5 + 10 * sel, 0, 1))) {
          d.g = g; d.ph = ph; d.changes = changes; s0 = s1;
          const sp = L.species.get(d.sp);
          if (sp && G.distance(d.g, sp.founder) > 3.5) subSpeciate.push(d);
        }
      }
      // neutral substitutions fix at the neutral mutation rate, whatever the population size
      const nNeutral = rng.poisson(0.012 * step);
      if (nNeutral > 0) {
        const n = G.clone(d.g); n.id = d.g.id; n.nd += nNeutral + rng.poisson(nNeutral); d.g = n;
        const sp = L.species.get(d.sp);
        if (sp && G.distance(d.g, sp.founder) > 3.5) subSpeciate.push(d);
      }
      // offshoot mutants (most are outcompeted and pruned): at most ~one per step even when the
      // step is long; adaptation itself runs through the substitutions above
      const lam = Math.min(1, Math.pow(10, d.g.t.mutRate) * Math.log10(d.B) * 0.05 * step);
      const nMut = Math.min(2, rng.poisson(lam));
      for (let k = 0; k < nMut; k++) {
        const { g, changes } = G.mutate(d.g, rng, (sym) => PR.geochem.availability(world, d.cell, sym), mutEnv);
        const share = 0.02;
        born.push({ g, from: d, cell: d.cell, B: d.B * share, changes });
        d.B *= 1 - share;
      }
      // dispersal to a neighbouring cell (currents carry plankton; motile organisms choose)
      // migration: n emigration events this step, each taking 5% of the biomass; on long steps they
      // are pooled into at most two moves carrying the same total (same flux, much less work)
      const nMig = Math.min(12, rng.poisson((0.25 + 1.5 * d.ph.motility) * step));
      if (nMig > 0) {
        const total = 1 - Math.pow(0.95, nMig), moves = step > 5 ? 1 : Math.min(2, nMig);
        const nb = new Int32Array(4), n = PR.planet.neighbors4(d.cell, nb);
        for (let km = 0; km < moves; km++) {
          let dest = nb[rng.int(0, n - 1)];
          if (d.ph.motility > 0.2) { // chemotaxis / migration: look at two options
            const alt = nb[rng.int(0, n - 1)];
            if (alt !== dest && performance(world, d, alt) > performance(world, d, dest)) dest = alt;
          }
          born.push({ g: d.g, from: d, cell: dest, B: d.B * total / moves, migrant: true });
        }
        d.B *= 1 - total;
      }
    }
    for (const b of born) {
      const sp = L.species.get(b.from.sp);
      if (b.migrant) {
        // Gene flow: a migrant joins a deme of its own species already living there; the neutral
        // clocks blend by biomass, which keeps connected populations from drifting apart.
        const same = (byCell.get(b.cell) || []).find((e) => e.sp === b.from.sp && e.B >= B_MIN);
        if (same) {
          // (done stochastically: a quarter of the merges with four times the share — same mean, less work)
          if (same.g !== b.g && rng.chance(0.25)) { same.g = G.blend(same.g, b.g, Math.min(0.6, 4 * b.B / (same.B + b.B)), rng); same.ph = G.express(same.g); }
          same.B += b.B; continue;
        }
        addDeme(world, b.g, sp, b.cell, b.B);
        continue;
      }
      // new species when far enough from the species' founder
      let target = sp;
      if (G.distance(b.g, sp.founder) > 3.5) {
        target = newSpecies(world, b.g, sp, b.cell);
        const pathway = b.changes.find((c) => c.startsWith('new pathway'));
        if (pathway) target.innovation = pathway.slice(13);
      }
      addDeme(world, b.g, target, b.cell, b.B);
    }

    // Demes whose genome drifted past the species threshold: join a sister species living in the
    // same or a neighbouring cell (one regional population), or found a new one (allopatry).
    if (subSpeciate.length) {
      const nb = new Int32Array(4);
      for (const d of subSpeciate) {
        const sp = L.species.get(d.sp);
        if (!sp || G.distance(d.g, sp.founder) <= 3.5) continue;
        const n = PR.planet.neighbors4(d.cell, nb);
        let join = null;
        for (const cid of sp.children) {
          const c = L.species.get(cid);
          if (!c || c.died !== null || G.distance(d.g, c.founder) > 3.5) continue;
          for (let k = -1; k < n && !join; k++) {
            const cell = k < 0 ? d.cell : nb[k];
            const list = byCell.get(cell);
            if (list && list.some((e) => e.sp === cid)) join = c;
          }
          if (join) break;
        }
        if (!join) {
          join = newSpecies(world, d.g, sp, d.cell);
          const pathway = (d.changes || []).find((c) => c.startsWith('new pathway'));
          if (pathway) join.innovation = pathway.slice(13);
        }
        d.sp = join.id;
        (byCell.get(d.cell) || []).push(d);
      }
    }

    // ---------- Pruning and bookkeeping ----------
    let demes = L.demes.filter((d) => d.B >= B_MIN && isFinite(d.B));
    // per-cell cap: keep the largest
    const counts = new Map();
    demes.sort((a, b) => b.B - a.B);
    demes = demes.filter((d) => { const c = (counts.get(d.cell) || 0) + 1; counts.set(d.cell, c); return c <= MAX_PER_CELL; });
    if (demes.length > MAX_DEMES) demes.length = MAX_DEMES;
    L.demes = demes;
    for (const sp of L.species.values()) { sp.B = 0; sp.demes = 0; }
    let total = 0;
    for (const d of demes) { const sp = L.species.get(d.sp); sp.B += d.B; sp.demes++; total += d.B; }
    L.biomass = total;
    let alive = 0;
    for (const [id, sp] of L.species) {
      if (sp.died !== null) continue;
      if (sp.B > sp.maxB) sp.maxB = sp.B;
      if (!sp.established && sp.B > 1e5 && (world.age - sp.born > 2e6 || !sp.parent)) { // lasted 2 Myr: a real species
        sp.established = true;
        if (sp.parent) {
          const pn = L.species.get(sp.parent);
          if (pn) PR.world.note(world, `New species: ${sp.name}, a ${G.describe(sp.founder)}, branched from ${pn.name}.`, isFavClade(L, sp.id) ? 'fav' : 'evo');
        }
      }
      if (sp.demes === 0) {
        if (!sp.established) { // never took hold: forget it
          L.species.delete(id);
          const pn = L.species.get(sp.parent); if (pn) pn.children = pn.children.filter((c) => c !== id);
          continue;
        }
        sp.died = world.age; L.extinctions++;
        if (isFavClade(L, sp.id)) PR.world.note(world, `Your favourite lineage lost ${sp.name}.`, 'extinct');
        continue;
      }
      if (sp.established) alive++;
    }
    L.speciesAlive = alive;
    milestones(world, L, demes);
    // most abundant deme per cell (for rendering)
    L.cellTop.fill(-1);
    const best = new Map();
    for (let k = 0; k < demes.length; k++) { const d = demes[k]; if (!best.has(d.cell)) { best.set(d.cell, k); L.cellTop[d.cell] = k; } }
    if (!demes.length && !L.dead) { L.dead = true; PR.world.note(world, 'Life on this planet has gone extinct.', 'extinct'); }
    // prune long-dead leaf species from memory, keep the tree readable
    if (L.species.size > 2500) {
      for (const [id, sp] of L.species) if (sp.died !== null && sp.children.length === 0 && world.age - sp.died > 5e8 && L.species.size > 2000) L.species.delete(id);
    }
  }

  function isFavClade(L, id) {
    if (!L.favorite) return false;
    let sp = L.species.get(id);
    while (sp) { if (sp.id === L.favorite) return true; sp = L.species.get(sp.parent); }
    return false;
  }

  PR.life = { init, update, seed, performance, isFavClade, addDeme, newSpecies, score, affinities, _supplies: () => lastSupplies };
})(typeof window !== 'undefined' ? window : globalThis);
