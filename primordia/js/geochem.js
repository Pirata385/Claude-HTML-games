// Geochemistry: dissolved species in every cell, the global atmosphere, and the fluxes between them.
// Units: dissolved species in mM; atmosphere in bar (partial pressures); conversions through the
// planet's real mass of air (mol per bar) and each cell's reactive water volume.
(function (root) {
  const PR = root.PR = root.PR || {};
  const { W, H, N, COSLAT } = PR.planet;
  const C = PR.chem;
  const AQ = ['HCN', 'HCHO', 'AA', 'RIB', 'ADE', 'PO4', 'NUC', 'LIP', 'PEP', 'RNA', 'GLU', 'FEO', 'NH3', 'H2S', 'S', 'FE2O3'];
  const GASES = ['H2', 'He', 'N2', 'O2', 'O3', 'CO2', 'CO', 'CH4', 'NH3', 'H2S', 'SO2', 'Ar'];
  // Henry's law solubility at 298 K (mM per bar) and its temperature coefficient (K).
  const HENRY = { CO2: [33.4, 2400], H2: [0.78, 500], CH4: [1.4, 1600], N2: [0.64, 1300], O2: [1.3, 1500] };
  // Abiotic decay: half-life (years) at 298 K and activation energy (kJ/mol) of hydrolysis/decomposition.
  const DECAY = { HCN: [300, 80], HCHO: [800, 80], AA: [1e5, 125], RIB: [60, 110], ADE: [1e4, 110], NUC: [2e3, 100],
    LIP: [1e6, 120], PEP: [2e5, 110], RNA: [800, 95], GLU: [2e4, 100], FE2O3: [5e3, 0], S: [1e4, 30] };
  const ORGANIC = { HCN: 1, HCHO: 1, AA: 1, RIB: 1, ADE: 1, NUC: 1, LIP: 1, PEP: 1, RNA: 1, GLU: 1 };
  const ABIOTIC = C.REACTIONS.filter((r) => r.phase === 'aq' && !r.bio);
  const CHUNKS = 4;
  const KM = 0.002; // half-saturation (mM) in the rate law

  function henry(gas, T) {
    const h = HENRY[gas];
    return h[0] * Math.exp(h[1] * (1 / Math.max(250, T) - 1 / 298));
  }

  // Availability (0..1) of an element in a cell, from crustal abundance, local geology and redox.
  const availCache = {};
  function availability(world, i, sym) {
    const el = PR.EL[sym];
    let base = PR.clamp((Math.log10(Math.max(1e-6, el.crust)) + 3) / 8, 0, 1);
    if (!availCache[sym]) {
      const nz = new PR.Noise3(PR.hashString('ore:' + sym + world.seed));
      const arr = new Float32Array(N);
      const { VX, VY, VZ } = PR.planet;
      for (let k = 0; k < N; k++) arr[k] = Math.exp(1.2 * nz.fbm(VX[k] * 3, VY[k] * 3, VZ[k] * 3, 3));
      availCache[sym] = arr;
    }
    let a = base * availCache[sym][i];
    const f = world.felsic[i];
    if (['Fe', 'Mg', 'Ni', 'Cr', 'Co', 'Mn'].includes(sym)) a *= 1.4 - 0.8 * f;
    if (['K', 'Si', 'Al', 'U', 'Th', 'B', 'Li'].includes(sym)) a *= 0.6 + 0.8 * f;
    if (world.vent[i] > 0 && ['Fe', 'Ni', 'Co', 'Zn', 'Cu', 'Mn', 'W'].includes(sym)) a *= 1.5;
    const o2 = world.atm.O2 || 0, ox = PR.clamp(Math.log10(o2 / 1e-6 + 1) / 5, 0, 1); // 0 anoxic .. 1 oxic
    if (world.height[i] < 0) {
      if (sym === 'Fe') a *= 0.25 + 4 * (world.aq.FEO[i] || 0); // ferrous iron dissolves only without O2
      if (sym === 'Mo' || sym === 'Cu' || sym === 'Zn') a *= 0.3 + 1.2 * ox; // released by oxidative weathering
    }
    if (world.extraEl && world.extraEl[sym]) a += world.extraEl[sym][i];
    return PR.clamp(a, 0, 1.5);
  }

  function init(world) {
    world.aq = {};
    for (const s of AQ) world.aq[s] = new Float32Array(N);
    // Reactive volume (litres): surface mixed layer for oceans, ponds and wet soils on land.
    world.vol = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const y = (i / W) | 0, A = world.cellAreaM2 * COSLAT[y];
      world.vol[i] = world.height[i] < 0 ? A * Math.min(-world.height[i], 200) * 1000 : A * 0.05 * 1000;
    }
    for (let i = 0; i < N; i++) {
      if (world.height[i] < 0) {
        world.aq.PO4[i] = 0.0005 + 0.002 * PR.hash01(i, 7);
        world.aq.FEO[i] = 0.05 * (1 - Math.min(1, (world.atm.O2 || 0) * 1e4)) + 0.4 * world.vent[i];
        world.aq.NH3[i] = 0.002; world.aq.H2S[i] = 0.002 + 0.2 * world.vent[i];
      } else {
        world.aq.PO4[i] = 0.002 * (0.5 + PR.hash01(i, 9));
      }
    }
    world.flux = { outgas: 0, weather: 0, burial: 0 };
    refreshCatalysts(world);
    // neighbour lists for shallow-sea mixing, and the deep-ocean cell list
    const nb = new Int32Array(4);
    world.deep = []; world.shallow = [];
    for (let i = 0; i < N; i++) {
      if (world.height[i] < -600) world.deep.push(i);
      else if (world.height[i] < 0) {
        const k = PR.planet.neighbors4(i, nb), list = [];
        for (let j = 0; j < k; j++) if (world.height[nb[j]] < 0) list.push(nb[j]);
        world.shallow.push([i, list]);
      }
    }
    world.chunk = 0;
    world.organicTotals = {};
    world.prebiotic = 0;
  }

  // Mineral catalysis factors per cell (geology changes slowly; refreshed now and then).
  function refreshCatalysts(world) {
    world.catal = {}; world.borate = new Float32Array(N);
    for (const rx of ABIOTIC) if (rx.catalyst) world.catal[rx.id] = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      for (const rx of ABIOTIC) if (rx.catalyst) {
        let c = 0; for (const el of rx.catalyst) c += availability(world, i, el);
        world.catal[rx.id][i] = c / rx.catalyst.length;
      }
      world.borate[i] = 1 + 8 * availability(world, i, 'B');
    }
    world._catAge = world.age;
  }

  const sat = (c) => c / (c + KM);
  function evolve(c, P, L, dt) {
    if (L <= 0) return { c: Math.max(0, c + P * dt), lost: 0 };
    const e = Math.exp(-L * dt), cn = Math.max(0, c * e + (P / L) * (1 - e));
    return { c: cn, lost: Math.max(0, c + P * dt - cn) };
  }
  function polyFraction(K, kdt) { return (K / (1 + K)) * Math.min(1, kdt); }
  function relaxPolymer(mono, poly, i, K, k, dt) {
    const total = mono[i] + poly[i];
    if (total <= 0) return;
    const eq = total * K / (1 + K);
    const p = poly[i] + (eq - poly[i]) * (1 - Math.exp(-k * dt));
    poly[i] = PR.clamp(p, 0, total); mono[i] = Math.max(0, total - poly[i]); // float32 rounding can dip below 0
  }
  // Arrhenius lookup tables by whole kelvin (150–649 K): rate constants and decay constants.
  const T0 = 150, NT = 500;
  const tIndex = (T) => { const k = Math.round(T) - T0; return k < 0 ? 0 : k >= NT ? NT - 1 : k; };
  const LUT = { rx: {}, decay: {} };
  for (const rx of C.REACTIONS) { const a = new Float32Array(NT); for (let k = 0; k < NT; k++) a[k] = C.rateConstant(rx, T0 + k); LUT.rx[rx.id] = a; }
  for (const s in DECAY) {
    const [half, Ea] = DECAY[s], a = new Float32Array(NT);
    for (let k = 0; k < NT; k++) a[k] = Math.LN2 / half * Math.exp(-(Ea * 1000) / 8.314 * (1 / (T0 + k) - 1 / 298));
    LUT.decay[s] = a;
  }

  // One abiotic/biotic reaction step in a cell. conc: lookup of effective concentrations (mM).
  // Returns the extent (mM) and applies it through apply(id, delta).
  function stepReaction(rx, k, dt, get, apply, Kc) {
    let lim = Infinity, s = 1;
    for (const id in rx.r) {
      if (id === 'H2O') continue;
      const c = get(id), n = rx.r[id];
      lim = Math.min(lim, c / n);
      s *= sat(c);
    }
    if (!(lim > 0)) return 0;
    let ext;
    if (Kc !== undefined) { // reversible: drive toward equilibrium products/reactants = Kc
      let prod = Infinity;
      for (const id in rx.p) if (id !== 'H2O') prod = Math.min(prod, get(id));
      const total = lim + prod;
      const eq = total * Kc / (1 + Kc); // equilibrium product amount
      ext = (eq - prod) * (1 - Math.exp(-k * dt));
      if (ext < 0) ext = Math.max(ext, -prod); else ext = Math.min(ext, lim * 0.98);
    } else {
      const want = k * dt * s;
      ext = lim * (1 - Math.exp(-want));
    }
    if (ext === 0 || !isFinite(ext)) return 0;
    for (const id in rx.r) if (id !== 'H2O') apply(id, -ext * rx.r[id]);
    for (const id in rx.p) if (id !== 'H2O') apply(id, ext * rx.p[id]);
    return ext;
  }

  function update(world, dt) {
    const atm = world.atm, aq = world.aq;
    const mpb = world.molsPerBar;
    const gasDelta = {}; for (const g of GASES) gasDelta[g] = 0;
    const age = world.age;

    // ---------- Global atmosphere: photochemistry, volcanism, escape, weathering ----------
    const ox = 1 / (1 + (atm.O2 || 0) / 1e-5);
    const lightning = world.lightning || 0.5, uvTop = world.uvTop || 1;
    const pTot = world.pressure || 1;
    // HCN from N2 + CH4 (lightning, UV); formaldehyde from CO2 + H2 (UV)
    // (CH4 is the efficient carbon source; lightning in CO- or CO2-rich air yields far less)
    const cSrc = (atm.CH4 || 0) + 0.2 * (atm.CO || 0) + 0.01 * (atm.CO2 || 0);
    const hcn = C.RX.HCN_SYN.kref * lightning * ((atm.N2 || 0) / pTot) * Math.min(cSrc, atm.N2 || 0) * ox * (0.5 + 0.5 * uvTop) * dt;
    const hcnBar = Math.min(hcn, cSrc * 0.5);
    const fromCH4 = cSrc > 0 ? (atm.CH4 || 0) / cSrc : 0;
    atm.CH4 -= hcnBar * fromCH4; atm.CO2 -= hcnBar * (1 - fromCH4) * 0.5; atm.CO -= Math.min(atm.CO || 0, hcnBar * (1 - fromCH4) * 0.5);
    atm.H2 = (atm.H2 || 0) + hcnBar * 1.5 * fromCH4;
    const hcho = C.RX.HCHO_SYN.kref * uvTop * Math.min(atm.CO2 || 0, (atm.H2 || 0) * 0.5 + (atm.CH4 || 0)) * ox * dt;
    // CO2 + 2 H2 → HCHO + H2O, or CO2 + CH4 → 2 HCHO: the reductant is used up too.
    const want = Math.min(hcho, (atm.CO2 || 0) * 0.1);
    const h2use = Math.min(atm.H2 || 0, 2 * want);
    const ch4use = Math.min(atm.CH4 || 0, Math.max(0, want - h2use / 2) / 2);
    atm.CO2 -= h2use / 2 + ch4use; atm.H2 -= h2use; atm.CH4 -= ch4use;
    const hchoBar = h2use / 2 + 2 * ch4use;
    world.flux.hcho = hchoBar * mpb / dt; world.flux.hcn = hcnBar * mpb / dt;
    // Volcanic outgassing (heat flow falls with age, larger planets stay active longer)
    const heatFlow = (1 + 3 * Math.exp(-age / 1.5e9)) * Math.pow(world.planet.mass, 0.8) * (world.volcanism || 1);
    const outMol = 6e12 * heatFlow * dt; // mol of CO2-equivalent per Earth-like budget
    const red = 0.15 + 0.6 * world.reducing * Math.exp(-age / 3e9); // mantle redox: reduced gases early
    atm.CO2 += outMol * (1 - red * 0.5) / mpb;
    atm.H2 = (atm.H2 || 0) + outMol * red * 0.25 / mpb;
    atm.CO = (atm.CO || 0) + outMol * red * 0.05 / mpb;
    atm.H2S = (atm.H2S || 0) + outMol * 0.02 / mpb;
    atm.SO2 = (atm.SO2 || 0) + outMol * 0.01 / mpb;
    atm.N2 += outMol * 0.002 / mpb;
    atm.CH4 = (atm.CH4 || 0) + outMol * red * 0.03 / mpb; // serpentinisation at vents makes abiotic methane
    world.flux.outgas = outMol / dt;
    // Silicate weathering (Walker–Hays–Kasting thermostat): faster when warm, wet and CO2-rich.
    let landW = 0, runoff = 0, tLand = 0;
    for (let i = 0; i < N; i += 3) if (world.height[i] >= 0) { const w = COSLAT[(i / W) | 0]; landW += w; runoff += world.precip[i] * w; tLand += world.T[i] * w; }
    const landFrac = landW / (N / 3 * 0.64);
    const Tl = landW ? tLand / landW : world.meanT;
    // Kinetics speed up with heat and CO2, but rock can only weather as fast as erosion exposes it:
    // the rate saturates (supply limit) at ~10× today's.
    const kin = Math.exp((Tl - 288) / 13.7) * Math.pow(Math.max(0, atm.CO2) / 2.8e-4, 0.3) * (1 + 1.5 * (world.vegMean || 0));
    const wRate = 6e12 * 1.15 * Math.pow(world.planet.mass, 0.8) * (landFrac / 0.3) *
      Math.min(2, (landW ? runoff / landW : 0) / 0.25) * (10 * kin / (10 + kin));
    // Seafloor weathering: hydrothermal carbonation of fresh basalt, carried down by subduction
    // (Sleep & Zahnle 2001). It needs no land, so it is what cools a young steamy CO2 world.
    let oceanW = 0, tOcean = 0;
    for (let i = 0; i < N; i += 3) if (world.height[i] < 0 && world.ice[i] < 0.9) { const w = COSLAT[(i / W) | 0]; oceanW += w; tOcean += world.T[i] * w; }
    const To = oceanW ? tOcean / oceanW : world.meanT;
    const kSF = Math.pow(Math.max(0, atm.CO2) / 2.8e-4, 0.25) * Math.exp((To - 288) / 30);
    const sfRate = oceanW ? 0.5e12 * heatFlow * (30 * kSF / (30 + kSF)) : 0; // capped by how fast new crust forms
    const wMol = Math.min((wRate + sfRate) * dt, atm.CO2 * mpb * 0.5);
    atm.CO2 -= wMol / mpb;
    world.flux.weather = wMol / dt;
    world.flux.seafloor = sfRate;
    // Escape (Jeans, capped by diffusion-limited escape for light gases)
    for (const g of ['H2', 'He']) {
      const j = world.escape[g];
      const tau = j.retained ? j.tau : Math.min(j.tau, 2e6 * world.planet.g / 9.81);
      atm[g] *= Math.exp(-dt / tau);
    }
    // Photolysis lifetimes in the anoxic sky, oxidation in an oxic one
    atm.NH3 *= Math.exp(-dt / (40 * (1 + 30 * (world.haze || 0))));
    // Methane is photolysed (and oxidised by OH): its carbon returns as CO2, the hydrogen escapes;
    // a little goes into organic haze.
    const ch4Lost = (atm.CH4 || 0) * (1 - Math.exp(-dt / (2e5 * (1 + 1e3 * ox * (1 - ox)))));
    atm.CH4 -= ch4Lost; atm.CO2 += ch4Lost * 0.9;
    atm.SO2 *= Math.exp(-dt / 50); atm.CO *= Math.exp(-dt / 5e4);
    atm.H2S *= Math.exp(-dt / 30); // photolysis and rain-out into the ocean (where it ends up as pyrite)
    const o2 = atm.O2 || 0;
    if (o2 > 1e-8) { // reduced gases titrate oxygen
      for (const [g, n] of [['CH4', 2], ['H2', 0.5], ['CO', 0.5], ['H2S', 2]]) {
        const r = Math.min(atm[g] || 0, (atm.O2 / n) * 0.5) * (1 - Math.exp(-dt * 0.02 * Math.min(1, o2 * 100)));
        atm[g] -= r; atm.O2 -= r * n;
        if (g === 'CH4' || g === 'CO') atm.CO2 += r;
      }
    }
    atm.O3 = 3e-7 * Math.sqrt(Math.max(0, atm.O2) / 0.21) * (atm.O3scale === undefined ? 1 : atm.O3scale);
    if (atm.O3scale !== undefined) { atm.O3scale = Math.min(1, atm.O3scale + dt / 20); if (atm.O3scale >= 1) delete atm.O3scale; }

    // ---------- Distribute rain-out of HCN and formaldehyde ----------
    let precipW = 0;
    for (let i = 0; i < N; i++) precipW += world.precip[i] * world.vol[i];
    const hcnMol = hcnBar * 2 * mpb, hchoMol = hchoBar * mpb;

    // ---------- Per-cell chemistry (one chunk of cells per tick) ----------
    // A source → sink chain solved per species with the exact linear solution over the step,
    // c' = c·e^(−LΔt) + (P/L)(1 − e^(−LΔt)), so short-lived molecules (HCN, ribose) stay right
    // even when a step spans thousands of years. Losses split between channels by their rates.
    const phase = world.chunk++ % CHUNKS, dtc = dt * CHUNKS;
    const invPW = precipW > 0 ? 1 / precipW : 0;
    const hcnRate = hcnMol / dt, hchoRate = hchoMol / dt;
    const O2 = atm.O2 || 0, CO2p = Math.max(0, atm.CO2 || 0), H2p = Math.max(0, atm.H2 || 0);
    const DL = LUT.decay, RL = LUT.rx;
    let promise = 0;
    for (let i = phase; i < N; i += CHUNKS) {
      const ocean = world.height[i] < 0, vol = world.vol[i], toMM = 1000 / vol, molPerMM = vol / 1000;
      const share = world.precip[i] * vol * invPW;
      const wet = ocean || world.precip[i] > 0.04;
      if (!wet) { for (const s of AQ) if (ORGANIC[s]) aq[s][i] *= Math.exp(-dtc / 50); continue; }
      const vent = world.vent[i], Tc = world.T[i];
      const tI = tIndex(Tc + 15 * vent), tV = tIndex(Tc + 80 * vent);
      const frozen = world.ice[i] > 0.9, boiling = Tc > world.Tboil;
      const act = frozen || boiling ? 0 : 1, hot = boiling ? 50 : 1;
      const aw = world.waterAct[i], conc = PR.clamp(1 / aw, 1, 60), dry = 0.1 + 0.9 * (1 - aw);
      const uvk = ocean ? 0.0002 * world.uv[i] * (world.height[i] > -150 ? 1 : 0.05) : 0.002 * world.uv[i]; // water shields UV
      if (vent) {
        aq.H2S[i] += 2e-5 * vent * dtc; aq.PO4[i] += 2e-7 * vent * dtc;
        aq.FEO[i] += 2e-5 * vent * dtc / (1 + O2 * 1e3);
      }
      if (!ocean) aq.PO4[i] += 4e-7 * world.precip[i] * dtc * (1 + world.felsic[i]); // apatite weathering
      const hcn0 = aq.HCN[i], hcho0 = aq.HCHO[i];
      // HCN: Strecker (with HCHO), pentamerisation to adenine, hydrolysis
      const kS = act * RL.STRECKER[tI] * conc, kP = act * RL.HCN_POLY[tI] * conc;
      const kdH = DL.HCN[tI] * hot + uvk, ksH = kS * sat(hcho0 * conc), kpH = kP * sat(hcn0 * conc);
      let r = evolve(hcn0, hcnRate * share * toMM, kdH + ksH + kpH, dtc);
      aq.HCN[i] = r.c;
      const L1 = kdH + ksH + kpH, aaH = r.lost * ksH / L1, ade = r.lost * kpH / L1 / 5;
      aq.NH3[i] += r.lost * kdH / L1;
      // Formaldehyde: Strecker, formose (Ca catalysed, borate-stabilised) to ribose and hexoses
      const kd2 = DL.HCHO[tI] * hot + uvk, ks2 = kS * sat(hcn0 * conc);
      const kf5 = act * RL.FORMOSE[tI] * conc * world.catal.FORMOSE[i] * sat(hcho0 * conc);
      const kf6 = act * RL.FORMOSE6[tI] * conc * world.catal.FORMOSE6[i] * sat(hcho0 * conc);
      const L2 = kd2 + ks2 + kf5 + kf6;
      r = evolve(hcho0, hchoRate * share * toMM, L2, dtc);
      aq.HCHO[i] = r.c;
      const aaF = r.lost * ks2 / L2, rib = r.lost * kf5 / L2 / 5, glu = r.lost * kf6 / L2 / 6;
      const aaNew = Math.min(aaH, aaF);
      // Nucleotides: adenine + ribose + phosphate, favoured by drying
      const po4 = aq.PO4[i], ade0 = aq.ADE[i], rib0 = aq.RIB[i];
      const kN = act * RL.NUC_SYN[tI] * conc * dry;
      const kdA = DL.ADE[tI] * hot + uvk, knA = kN * sat(rib0 * conc) * sat(po4 * conc);
      r = evolve(ade0, ade / dtc, kdA + knA, dtc); aq.ADE[i] = r.c;
      const nA = r.lost * knA / (kdA + knA);
      const kdR = DL.RIB[tI] * hot / world.borate[i] + uvk, knR = kN * sat(ade0 * conc) * sat(po4 * conc);
      r = evolve(rib0, rib / dtc, kdR + knR, dtc); aq.RIB[i] = r.c;
      const nR = r.lost * knR / (kdR + knR);
      const nuc = Math.min(nA, nR, po4 * 0.9);
      aq.PO4[i] = po4 - nuc;
      // Amino acids ⇌ peptides; nucleotides ⇌ RNA (condensation equilibria shifted by water activity and clay)
      // Monomer and polymer interconvert quickly compared with a step, so each pair is evolved as one
      // pool with a loss rate weighted by the equilibrium polymer fraction f = K/(1+K).
      const clay = 1 + 30 * (1 - world.felsic[i]) * (1 - aw), Tp = Tc + 15 * vent;
      const fP = act ? polyFraction(C.equilibrium(C.RX.PEP_POLY, Tp, aw) * clay, RL.PEP_POLY[tI] * dry * conc * dtc) : 0;
      const fR = act ? polyFraction(C.equilibrium(C.RX.RNA_POLY, Tp, aw) * clay, RL.RNA_POLY[tI] * dry * conc * dtc) : 0;
      r = evolve(aq.AA[i] + aq.PEP[i], aaNew / dtc, (DL.AA[tI] * (1 - fP) + DL.PEP[tI] * fP) * hot + uvk, dtc);
      aq.PEP[i] = r.c * fP; aq.AA[i] = r.c * (1 - fP);
      r = evolve(aq.NUC[i] + aq.RNA[i], nuc / dtc, (DL.NUC[tI] * (1 - fR) + DL.RNA[tI] * fR) * hot + uvk, dtc);
      aq.RNA[i] = r.c * fR; aq.NUC[i] = r.c * (1 - fR); aq.PO4[i] += r.lost * 0.5;
      // Fatty acids from Fischer–Tropsch synthesis in hydrothermal vents (Fe/Ni catalysed)
      let lipP = 0;
      if (vent && act) {
        const co2 = CO2p * henry('CO2', Tc), h2 = H2p * henry('H2', Tc) + 0.4 * vent;
        lipP = RL.FT[tV] * world.catal.FT[i] * vent * sat(co2) * sat(h2);
        gasDelta.CO2 -= lipP * dtc * 8 * molPerMM; // the H2 comes from the vent fluid itself
      }
      r = evolve(aq.LIP[i], lipP, DL.LIP[tI] * hot + uvk, dtc); aq.LIP[i] = r.c;
      r = evolve(aq.GLU[i], glu / dtc, DL.GLU[tI] * hot + uvk, dtc); aq.GLU[i] = r.c;
      aq.S[i] *= Math.exp(-DL.S[tI] * dtc);
      aq.FE2O3[i] *= Math.exp(-DL.FE2O3[tI] * dtc); // settles out as banded iron formation
      // Ferrous iron rusts where oxygen is dissolved; this is an oxygen sink
      if (O2 > 1e-7 && ocean) {
        const o2aq = O2 * henry('O2', Tc);
        const k = RL.FE_OX[tI] * sat(o2aq) * 50;
        const fe = aq.FEO[i], lost = fe * (1 - Math.exp(-k * dtc));
        aq.FEO[i] = fe - lost; aq.FE2O3[i] += lost / 2; gasDelta.O2 -= lost / 4 * molPerMM;
      }
      const p = abioticPromise(world, i);
      if (p > promise) promise = p;
    }
    world._promiseAcc = Math.max(world._promiseAcc || 0, promise);
    if (phase === CHUNKS - 1) { world.prebiotic = world._promiseAcc; world._promiseAcc = 0; }

    // ---------- Ocean mixing ----------
    world._mixDt = (world._mixDt || 0) + dt;
    if (phase === CHUNKS - 1) { mixOcean(world, world._mixDt); world._mixDt = 0; }
    if (world.age - world._catAge > 2e7) refreshCatalysts(world);
    // apply dissolved-gas exchange to the atmosphere
    world.flux.ft = -gasDelta.CO2 / dt;
    for (const g of GASES) if (gasDelta[g]) atm[g] = Math.max(0, (atm[g] || 0) + gasDelta[g] / mpb);
    for (const g of GASES) if (!(atm[g] >= 0)) atm[g] = 0;
  }

  // Local promise of a self-replicating protocell: polymers (peptides, RNA), membranes (lipids),
  // a usable temperature window and an energy source. 0..1 (log-scaled).
  function abioticPromise(world, i) {
    const aq = world.aq;
    const T = world.T[i];
    if (T < 250 || T > 395 || T > world.Tboil || world.ice[i] > 0.95) return 0;
    const conc = PR.clamp(1 / world.waterAct[i], 1, 60);
    const f = (c, ref) => PR.clamp(Math.log10(1 + c * conc / ref) / 2, 0, 1);
    const rna = f(aq.RNA[i], 1e-6), pep = f(aq.PEP[i], 1e-4), lip = f(aq.LIP[i] + 0.2 * aq.GLU[i], 1e-4);
    const energy = Math.min(1, world.vent[i] + 0.4 * world.light[i] + 0.3 * (1 - world.waterAct[i]));
    const tw = Math.exp(-(((T - 330) / 45) ** 2));
    return rna * (0.4 + 0.6 * pep) * (0.2 + 0.8 * lip) * energy * tw;
  }

  function mixOcean(world, dt) {
    const aq = world.aq, deep = world.deep, shallow = world.shallow, vol = world.vol;
    const relaxGlobal = 1 - Math.exp(-dt / 2e4), ks = Math.min(0.2, dt / 5e4);
    for (const s of AQ) {
      const a = aq[s];
      let sum = 0, wsum = 0;
      for (let k = 0; k < deep.length; k++) { const i = deep[k], w = vol[i]; sum += a[i] * w; wsum += w; }
      const mean = wsum ? sum / wsum : 0;
      for (let k = 0; k < deep.length; k++) { const i = deep[k]; a[i] = Math.max(0, a[i] + (mean - a[i]) * relaxGlobal); }
      for (let k = 0; k < shallow.length; k++) { // shallow seas exchange slowly with their neighbours
        const [i, list] = shallow[k];
        if (!list.length) continue;
        let m = 0; for (let j = 0; j < list.length; j++) m += a[list[j]];
        a[i] = Math.max(0, a[i] + (m / list.length - a[i]) * ks);
      }
    }
  }

  PR.geochem = { LUT, tIndex, evolve, refreshCatalysts, AQ, GASES, HENRY, DECAY, init, update, availability, henry, abioticPromise, stepReaction };
})(typeof window !== 'undefined' ? window : globalThis);
