// Genomes: enzymes (each catalyses one reaction of the chemistry engine, with a metal cofactor),
// tolerances, body plan, behaviour and the mutation machinery itself.
(function (root) {
  const PR = root.PR = root.PR || {};
  const C = PR.chem;

  // Continuous traits: [min, max, mutation step, distance scale]
  const TRAITS = {
    tOpt: [235, 400, 3, 10], tWidth: [3, 40, 1.5, 8], salt: [0, 1, 0.06, 0.35], uvTol: [0, 1, 0.05, 0.35],
    o2Tol: [0, 1, 0.05, 0.3], desic: [0, 1, 0.04, 0.3], logSize: [-6.3, 1.3, 0.08, 0.5], motility: [0, 1, 0.06, 0.35],
    aggression: [0, 1, 0.05, 0.3], shell: [0, 1, 0.05, 0.35], mutRate: [-3, -0.3, 0.1, 0.6],
    hue: [0, 360, 12, 400], pattern: [0, 1, 0.08, 3], adhesion: [0, 1, 0.04, 0.3],
  };
  // Discrete body genes: [min, max]
  const BODY = { flag: [0, 4], cilia: [0, 1], seg: [1, 12], limbs: [0, 8], fins: [0, 3], tent: [0, 8], eyes: [0, 4], sym: [0, 1] };
  const BIO = C.REACTIONS.filter((r) => r.bio).map((r) => r.id);
  // Which pathway can a duplicated enzyme drift into (shared substrates or machinery).
  const ADJ = {
    METHANOGEN: ['FERM', 'NFIX', 'ANOXY'], FERM: ['METHANOGEN', 'RESP'], ANOXY: ['PHOTO', 'METHANOGEN'],
    PHOTO: ['ANOXY', 'RESP'], RESP: ['FERM', 'PHOTO'], NFIX: ['METHANOGEN'],
  };
  const METALS = PR.ELEMENTS.filter((e) => e.metal && !e.radioactive && e.Z < 84).map((e) => e.sym);

  const ND_SCALE = 0.006; // genetic distance per neutral substitution
  const NEO = 0.001; // chance that a mutation turns a duplicated enzyme to a new reaction
  let nextId = 1;
  function setNextId(n) { nextId = n; }

  function make(o) {
    const g = { id: nextId++, enz: [], t: {}, b: {}, nd: 0 };
    for (const k in TRAITS) g.t[k] = (TRAITS[k][0] + TRAITS[k][1]) / 2;
    for (const k in BODY) g.b[k] = BODY[k][0];
    Object.assign(g.t, o.t || {}); Object.assign(g.b, o.b || {});
    g.enz = (o.enz || []).map((e) => ({ ...e }));
    return g;
  }
  function clone(g) { return { id: nextId++, enz: g.enz.map((e) => ({ ...e })), t: { ...g.t }, b: { ...g.b }, nd: g.nd || 0 }; }

  function hasEnz(g, rx) { let best = 0; for (const e of g.enz) if (e.rx === rx && e.eff > best) best = e.eff; return best; }
  function enzyme(g, rx) { let best = null; for (const e of g.enz) if (e.rx === rx && (!best || e.eff > best.eff)) best = e; return best; }

  // Best cofactor for a reaction among elements, weighed by availability: how first life "chooses"
  // its metals from the periodic table.
  function bestCofactor(rxId, availFn) {
    const rx = C.RX[rxId];
    let best = rx.cofactor, bv = -1;
    for (const sym of METALS) {
      const v = C.cofactorFit(rx, sym) * availFn(sym);
      if (v > bv) { bv = v; best = sym; }
    }
    return best;
  }

  function mutate(g0, rng, availFn) {
    const g = clone(g0);
    const n = 1 + (rng.chance(0.3) ? 1 : 0) + (rng.chance(0.08) ? 1 : 0);
    const changes = [];
    // Neutral substitutions ride along with every mutation event: a molecular clock that lets
    // isolated lineages drift apart even when selection holds their phenotype still.
    g.nd = (g.nd || 0) + n + rng.poisson(2);
    for (let k = 0; k < n; k++) {
      const r = rng.next();
      if (r < 0.66) { // point mutation in a continuous trait
        const keys = Object.keys(TRAITS), key = rng.pick(keys), [lo, hi, step] = TRAITS[key];
        g.t[key] = key === 'hue' ? (g.t[key] + rng.normal() * step + 360) % 360 : PR.clamp(g.t[key] + rng.normal() * step, lo, hi);
        changes.push(key);
      } else if (r < 0.80 && g.enz.length) { // enzyme efficiency
        const e = rng.pick(g.enz); e.eff = PR.clamp(e.eff + rng.normal() * 0.05, 0.01, 1); changes.push('eff');
      } else if (r < 0.84 && g.enz.length) { // cofactor swap: neighbouring element or another metal
        const e = rng.pick(g.enz);
        if (rng.chance(0.5)) {
          const Z = PR.clamp(PR.EL[e.cof].Z + (rng.chance(0.5) ? 1 : -1) * rng.int(1, 2), 1, 83);
          const el = PR.ELEMENTS[Z - 1]; if (el.metal && !el.radioactive) e.cof = el.sym;
        } else e.cof = rng.pick(METALS);
        changes.push('cofactor');
      } else if (r < 0.865 && g.enz.length && g.enz.length < 5) { // gene duplication
        const e = rng.pick(g.enz); g.enz.push({ ...e, eff: e.eff * 0.7, dup: true }); changes.push('duplication');
      } else if (r < 0.865 + NEO && g.enz.some((e) => e.dup)) { // neofunctionalisation of a duplicate: rare
        const dups = g.enz.filter((e) => e.dup), e = rng.pick(dups);
        const to = rng.pick(ADJ[e.rx]);
        e.rx = to; e.eff = 0.04 + 0.08 * rng.next(); e.dup = false;
        e.cof = availFn ? bestCofactor(to, availFn) : C.RX[to].cofactor;
        changes.push('new pathway: ' + C.RX[to].name);
      } else if (r > 0.87 && r < 0.895 && g.enz.length > 1) { // deletion
        g.enz.splice(rng.int(0, g.enz.length - 1), 1); changes.push('loss');
      } else if (r >= 0.895) { // body plan
        const key = rng.pick(Object.keys(BODY)), [lo, hi] = BODY[key];
        g.b[key] = PR.clamp(g.b[key] + (rng.chance(0.5) ? 1 : -1), lo, hi);
        changes.push(key);
      }
    }
    return { g, changes };
  }

  // Genetic distance, used to define species.
  function distance(a, b) {
    let d = 0;
    for (const k in TRAITS) {
      if (k === 'hue') { const h = Math.abs(a.t.hue - b.t.hue); d += Math.min(h, 360 - h) / TRAITS.hue[3]; }
      else d += Math.abs(a.t[k] - b.t[k]) / TRAITS[k][3];
    }
    for (const k in BODY) d += Math.abs(a.b[k] - b.b[k]) * 0.25;
    d += Math.abs((a.nd || 0) - (b.nd || 0)) * ND_SCALE;
    const ra = new Set(a.enz.map((e) => e.rx)), rb = new Set(b.enz.map((e) => e.rx));
    for (const r of ra) if (!rb.has(r)) d += 1;
    for (const r of rb) if (!ra.has(r)) d += 1;
    return d;
  }

  // Phenotype derived from the genome.
  function express(g) {
    const size = Math.pow(10, g.t.logSize); // metres
    const massG = 1e6 * size * size * size * 0.5; // grams (density 1 g/cm³, shape factor)
    const multicell = g.t.logSize > -4.6 && g.t.adhesion > 0.35;
    const macro = size > 1e-4;
    const land = g.t.desic > 0.55;
    // Motility needs organs: flagella/cilia when small, fins or undulation in water, limbs on land.
    let organs = 0;
    if (!macro) organs = Math.min(1, g.b.flag * 0.4 + g.b.cilia * 0.6);
    else organs = Math.min(1, (land ? g.b.limbs * 0.25 : g.b.fins * 0.4 + (g.b.seg > 3 ? 0.3 : 0) + g.b.tent * 0.08) + g.b.cilia * 0.2);
    const motility = g.t.motility * (0.2 + 0.8 * organs);
    const autotroph = Math.max(hasEnz(g, 'PHOTO'), hasEnz(g, 'ANOXY'), hasEnz(g, 'METHANOGEN'), hasEnz(g, 'H2S_OX'));
    const diet = g.t.aggression > 0.45 ? 'predator' : autotroph > 0.02 ? (hasEnz(g, 'PHOTO') || hasEnz(g, 'ANOXY') ? 'photosynthesiser' : 'chemosynthesiser') : 'decomposer';
    return { size, massG, multicell, macro, land, motility, diet };
  }

  function describe(g) {
    const p = express(g);
    const parts = [];
    parts.push(p.size < 1e-5 ? 'microbe' : p.size < 1e-3 ? (p.multicell ? 'tiny multicellular' : 'large cell') : p.size < 0.05 ? 'small organism' : p.size < 1 ? 'organism' : 'giant');
    parts.push(p.land ? 'land' : 'aquatic');
    parts.push(p.diet);
    return parts.join(' · ');
  }

  // Species names: a procedural Latin-ish binomial.
  const G1 = ['Proto', 'Archae', 'Cyano', 'Methano', 'Thermo', 'Halo', 'Eu', 'Myxo', 'Chloro', 'Rhodo', 'Spiro', 'Lito', 'Pelago', 'Cteno', 'Dino', 'Ortho', 'Xeno', 'Ptero', 'Macro', 'Micro', 'Glyco', 'Sidero', 'Nitro', 'Sulfo'];
  const G2 = ['bacter', 'coccus', 'phyta', 'zoon', 'cyst', 'monas', 'derma', 'poda', 'saurus', 'morpha', 'cystis', 'spira', 'lobus', 'gnathus', 'thrix', 'nema', 'phorus', 'opsis'];
  const EP = ['primus', 'vulgaris', 'minor', 'magnus', 'rubra', 'viridis', 'ferrox', 'abyssalis', 'littoralis', 'calidus', 'gelidus', 'velox', 'lenta', 'mirabilis', 'aurea', 'nigra', 'ornata', 'spinosa', 'gracilis', 'robusta'];
  function speciesName(g, rng) {
    const p = express(g);
    let g1 = rng.pick(G1);
    if (hasEnz(g, 'METHANOGEN') > 0.2 && rng.chance(0.5)) g1 = 'Methano';
    if (hasEnz(g, 'PHOTO') > 0.2 && rng.chance(0.5)) g1 = rng.pick(['Cyano', 'Chloro', 'Phyto']);
    if (p.diet === 'predator' && rng.chance(0.5)) g1 = rng.pick(['Dino', 'Cteno', 'Xeno', 'Ptero']);
    let g2 = rng.pick(G2);
    if (p.size < 1e-5 && rng.chance(0.6)) g2 = rng.pick(['bacter', 'coccus', 'monas', 'spira']);
    return g1 + g2 + ' ' + rng.pick(EP);
  }

  PR.genome = { TRAITS, BODY, BIO, ADJ, METALS, make, clone, mutate, distance, express, describe, hasEnz, enzyme, bestCofactor, speciesName,
    setNextId, get nextId() { return nextId; } };
})(typeof window !== 'undefined' ? window : globalThis);
