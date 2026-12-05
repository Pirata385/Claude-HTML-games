// Genomes: enzymes (each catalyses one reaction of the chemistry engine, with a metal cofactor),
// tolerances, body plan, behaviour and the mutation machinery itself.
(function (root) {
  const PR = root.PR = root.PR || {};
  const C = PR.chem;

  // Continuous traits: [min, max, mutation step, distance scale]
  const TRAITS = {
    tOpt: [235, 400, 3, 10], tWidth: [3, 40, 1.5, 8], salt: [0, 1, 0.06, 0.35], uvTol: [0, 1, 0.05, 0.35],
    o2Tol: [0, 1, 0.05, 0.3], desic: [0, 1, 0.04, 0.3], logSize: [-6.3, 1.3, 0.12, 0.5], motility: [0, 1, 0.06, 0.35],
    aggression: [0, 1, 0.05, 0.3], shell: [0, 1, 0.05, 0.35], mutRate: [-3, -0.3, 0.1, 0.6],
    hue: [0, 360, 12, 400], pattern: [0, 1, 0.08, 3], adhesion: [0, 1, 0.07, 0.3],
  };
  // Body genes. Every visible part of an organism comes from these, and every part has a physical
  // effect (thrust, drag, support, sensing, cost), so natural selection is what shapes the body.
  // Continuous: [min, max, mutation step, distance scale]
  const BODYC = {
    aspect: [1, 6, 0.25, 1.5], curve: [0, 1, 0.1, 0.5], lobes: [0, 1, 0.1, 0.5], flagLen: [0.3, 5, 0.3, 2], cilia: [0, 1, 0.1, 0.4],
    w0: [0.04, 0.5, 0.03, 0.15], w1: [0.04, 0.5, 0.03, 0.15], w2: [0.04, 0.5, 0.03, 0.15], w3: [0.02, 0.5, 0.03, 0.15],
    eyeSize: [0.05, 0.5, 0.04, 0.2], mouth: [0, 1, 0.08, 0.4], antLen: [0.2, 1.5, 0.1, 0.5],
    appLen: [0.1, 1.6, 0.1, 0.5], appThick: [0.03, 0.4, 0.02, 0.1], finSize: [0.1, 1, 0.08, 0.3],
    patScale: [0.1, 1, 0.08, 0.4], counter: [0, 1, 0.1, 0.5],
  };
  // Discrete: [min, max, distance per step]
  const BODYD = {
    flag: [0, 6, 0.3], flagPos: [0, 1, 0.4], eyespot: [0, 1, 0.4], gasVes: [0, 1, 0.4], wall: [0, 3, 0.4], colony: [0, 3, 0.5],
    sym: [0, 1, 1.2], radial: [3, 9, 0.3], seg: [1, 16, 0.25], eyes: [0, 4, 0.3], jaw: [0, 1, 0.5], ant: [0, 2, 0.3],
    app: [0, 4, 0.6], appN: [1, 3, 0.3], joints: [2, 4, 0.2], tailFin: [0, 3, 0.4], skel: [0, 3, 0.6], patKind: [0, 3, 0.3],
  };
  // Which genes matter for single cells; the rest only become active in multicellular bodies.
  const CELL_GENES = ['aspect', 'curve', 'lobes', 'flagLen', 'cilia', 'flag', 'flagPos', 'eyespot', 'gasVes', 'wall', 'colony'];
  const APP = ['none', 'fin', 'leg', 'tentacle', 'spine'];
  const BODY_DEFAULT = {
    euk: 0, plast: 0, aspect: 1.6, curve: 0, lobes: 0, flagLen: 1.5, cilia: 0, flag: 1, flagPos: 0, eyespot: 0, gasVes: 0, wall: 1, colony: 0,
    sym: 1, radial: 5, seg: 3, w0: 0.16, w1: 0.2, w2: 0.15, w3: 0.07, eyes: 0, eyeSize: 0.15, mouth: 0.3, jaw: 0, ant: 0, antLen: 0.6,
    app: 0, appN: 1, appLen: 0.4, appThick: 0.1, joints: 2, tailFin: 0, finSize: 0.3, skel: 0, patKind: 0, patScale: 0.4, counter: 0.3,
  };
  const env = { g: 9.81 }; // surface gravity of the current planet (legs must carry the body)
  function setGravity(g) { env.g = g; }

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
    const g = { id: nextId++, enz: [], t: {}, b: { ...BODY_DEFAULT }, nd: 0 };
    for (const k in TRAITS) g.t[k] = (TRAITS[k][0] + TRAITS[k][1]) / 2;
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

  const envMut = { o2: 0 }; // the environment a mutation happens in (set by the caller)
  function mutate(g0, rng, availFn, env) {
    envMut.o2 = env ? env.o2 : 0;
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
      } else if (r >= 0.895) { // body
        const c = mutateBody(g, rng);
        if (c) changes.push(c);
      }
    }
    return { g, changes };
  }

  // Genetic distance, used to define species.
  function distance(a, b) {
    let d = 0;
    for (const k in TRAITS) {
      if (k === 'hue') { const h = Math.abs(a.t.hue - b.t.hue); d += Math.min(h, 360 - h) / TRAITS.hue[3]; }
      else d += Math.abs(a.t[k] - b.t[k]) / TRAITS[k][3] * 0.5;
    }
    const isMulti = (g) => g.b.euk && g.t.adhesion > 0.35; // same rule as express(), without building a phenotype
    const multi = isMulti(a) || isMulti(b);
    for (const k in BODYC) if (multi || CELL_GENES.includes(k)) d += Math.abs(a.b[k] - b.b[k]) / BODYC[k][3] * 0.3;
    for (const k in BODYD) if (multi || CELL_GENES.includes(k)) d += Math.abs(a.b[k] - b.b[k]) * BODYD[k][2] * 0.4;
    d += 2 * Math.abs(a.b.euk - b.b.euk) + 1.5 * Math.abs(a.b.plast - b.b.plast);
    d += Math.abs((a.nd || 0) - (b.nd || 0)) * ND_SCALE;
    const ra = new Set(a.enz.map((e) => e.rx)), rb = new Set(b.enz.map((e) => e.rx));
    for (const r of ra) if (!rb.has(r)) d += 1;
    for (const r of rb) if (!ra.has(r)) d += 1;
    return d;
  }

  // Gene flow: a migrant's genes mix into the resident population in proportion to its share.
  // Continuous traits blend; discrete genes and enzymes are taken over with that probability.
  function blend(res, mig, share, rng) {
    const g = clone(res); g.id = res.id;
    for (const k in TRAITS) if (k !== 'hue') g.t[k] += (mig.t[k] - g.t[k]) * share;
    for (const k in BODYC) g.b[k] += (mig.b[k] - g.b[k]) * share;
    for (const k in BODYD) if (rng.chance(share)) g.b[k] = mig.b[k];
    // pathways spread with the migrants (and by gene transfer) but are never erased by them;
    // for a pathway both carry, efficiency blends
    for (const e of mig.enz) {
      const mine = g.enz.find((x) => x.rx === e.rx);
      if (mine) mine.eff += (e.eff - mine.eff) * share;
      else if (g.enz.length < 5 && rng.chance(share)) g.enz.push({ ...e, dup: false });
    }
    g.nd = Math.round(res.nd * (1 - share) + mig.nd * share);
    return g;
  }

  // ---------- body mutations ----------
  function mutateBody(g, rng) {
    const b = g.b, ph = express(g);
    // Endosymbiosis: a host cell takes in a respiring bacterium for good (mitochondria), and later
    // a eukaryote may keep a photosynthetic one (a chloroplast), gaining its whole pathway.
    // (needs free oxygen in the water: the guest is an aerobic, respiring bacterium)
    if (!b.euk && (envMut.o2 || 0) > 1e-4 && rng.chance(0.006)) {
      b.euk = 1; b.wall = 0; if (!hasEnz(g, 'RESP')) g.enz.push({ rx: 'RESP', eff: 0.25, cof: 'Fe' });
      // the host was a cell that could engulf another: a larger, amoeboid phagotroph
      b.lobes = Math.max(b.lobes, 0.45); g.t.aggression = Math.max(g.t.aggression, 0.3);
      g.t.logSize = Math.min(TRAITS.logSize[1], g.t.logSize + 0.4);
      return 'endosymbiosis: eukaryote';
    }
    if (b.euk && !b.plast && rng.chance(0.004) && g.t.aggression > 0.25) {
      b.plast = 1; if (!hasEnz(g, 'PHOTO')) g.enz.push({ rx: 'PHOTO', eff: 0.3, cof: C.RX.PHOTO.cofactor });
      return 'endosymbiosis: chloroplast';
    }
    const genes = ph.multicell ? null : CELL_GENES;
    const pool = (genes || Object.keys(BODYC).concat(Object.keys(BODYD)));
    // segment duplication: a whole module copied (Hox-like), the commonest way bodies grow parts
    if (ph.multicell && rng.chance(0.15)) {
      const up = rng.chance(0.6);
      b.seg = PR.clamp(b.seg + (up ? 1 : -1), BODYD.seg[0], BODYD.seg[1]);
      return up ? 'segment duplication' : 'segment loss';
    }
    const key = rng.pick(pool);
    if (BODYC[key]) {
      const [lo, hi, step] = BODYC[key];
      b[key] = PR.clamp(b[key] + rng.normal() * step, lo, hi);
    } else {
      const [lo, hi] = BODYD[key];
      // appendage type swaps jump anywhere; counts move by one
      if (key === 'app' || key === 'patKind' || key === 'skel' || key === 'tailFin') b[key] = rng.int(lo, hi);
      else b[key] = PR.clamp(b[key] + (rng.chance(0.5) ? 1 : -1), lo, hi);
      if (key === 'sym' && !rng.chance(0.15)) b.sym = 1 - b.sym; // symmetry switches are rare
    }
    return key;
  }

  // ---------- phenotype: physics of the body ----------
  // Water: density 1000 kg/m³, viscosity 1e-3 Pa·s. Speeds in m/s.
  function express(g) {
    const t = g.t, b = g.b;
    const euk = !!b.euk;
    // multicellular: eukaryotic cells that stay stuck together after dividing (like the first
    // colonial algae and choanoflagellate-sponges); the body then grows under selection
    const multicell = euk && t.adhesion > 0.35;
    // longest dimension (m): a cell, or for a multicellular body the cells times how well they stick
    // together, so a colony grows smoothly into a body
    const cellSize = Math.pow(10, t.logSize), size = multicell ? cellSize * (1 + 6 * t.adhesion) : cellSize;
    const macro = size > 1e-4;
    const land = t.desic > 0.55;
    let speed = 0, cost = 1, armor = t.shell, support = 1, sense = 0, legReq = 0, mass;
    // how fast one of its cells swims on its own (Stokes drag on an elongated cell)
    const rc = cellSize / (2 * Math.sqrt(b.aspect)), dragC = 6 * Math.PI * 1e-3 * rc * (0.7 + 0.3 * b.aspect);
    const cellSpeed = ((b.flag ? (euk ? 8e-12 : 0.3e-12) * Math.sqrt(b.flag) * Math.sqrt(b.flagLen) * (b.flagPos ? 0.8 : 1) : 0) + (euk ? b.cilia * 4e-6 * 2 * Math.PI * rc * cellSize : 0)) / dragC;
    if (!multicell) {
      // a single cell (or a colony of them): Stokes drag 6πηr on an elongated body
      const r = size / (2 * Math.sqrt(b.aspect)), drag = 6 * Math.PI * 1e-3 * r * (0.7 + 0.3 * b.aspect);
      const fFlag = b.flag ? (euk ? 8e-12 : 0.3e-12) * Math.sqrt(b.flag) * Math.sqrt(b.flagLen) * (b.flagPos ? 0.8 : 1) : 0; // N
      const fCil = euk ? b.cilia * 4e-6 * 2 * Math.PI * r * size : 0; // ciliary thrust grows with surface (N)
      speed = (fFlag + fCil) / drag * (1 - 0.5 * armor) * (b.colony ? 0.6 : 1);
      if (b.lobes > 0.5 && euk) speed += 2e-6 * b.lobes; // amoeboid crawling
      cost *= 1 - 0.012 * b.flag - 0.06 * b.cilia - 0.02 * b.eyespot - 0.015 * b.gasVes - 0.03 * (b.wall >= 2 ? 1 : 0);
      if (!euk && size > 5e-6) cost *= Math.pow(5e-6 / size, 1.5); // prokaryotes cannot power a big cell
      if (euk) cost *= 0.92; // nucleus and organelles have a price
      if (size > 5e-5) cost *= Math.pow(5e-5 / size, 0.8); // a single cell this big starves inside: diffusion limit
      sense = b.eyespot ? 0.3 : 0.1;
      mass = 1000 * Math.PI / 6 * size * size * size / b.aspect;
    } else {
      // a multicellular body: width profile along a length L
      const L = size, ws = [b.w0, b.w1, b.w2, b.w3];
      const wmax = Math.max(...ws), fine = 1 / (2 * wmax);
      let vol = 0; for (let k = 0; k < 4; k++) vol += Math.PI * (ws[k] * L) ** 2 * L / 4;
      if (!b.sym) vol *= 0.6;
      mass = 1000 * vol * (1 + 0.6 * armor + (b.skel >= 2 ? 0.3 : 0));
      // propulsion, in body lengths per second
      const fins = (b.app === 1 ? b.appN * b.appLen * b.seg * 0.25 : 0) + (b.tailFin ? b.finSize * (b.tailFin === 2 ? 1.4 : 1) * 2.5 : 0);
      const undulate = b.sym && b.seg >= 4 && b.skel !== 3 ? 0.4 + 0.05 * b.seg : 0;
      const jet = !b.sym ? 1 : 0; // a bell that pulses
      const streamline = fine / (fine + 2);
      // the cells' own cilia and flagella still beat: early bodies glide like Volvox or comb jellies
      const ciliary = (b.cilia * 1.2 + Math.min(b.flag, 3) * 0.2) * Math.pow(L / 1e-4, -0.5);
      let blps = (fins + undulate + jet + (b.app === 3 ? 0.2 : 0)) * streamline * 4 * Math.pow(L / 0.01, -0.2) + ciliary;
      // legs on land: a leg must carry its share of the weight (stress ∝ m·g / thickness²)
      const legs = b.app === 2 ? b.appN * Math.max(1, b.seg - 1) * 2 : 0;
      if (land) {
        if (legs) {
          // diameter that keeps each leg below a stress of ~1e5 Pa, relative to the leg's length
          legReq = Math.sqrt(4 * mass * env.g / (legs * Math.PI * 1e5)) / (L * b.appLen);
          support = PR.clamp(b.appThick / Math.max(1e-6, legReq), 0, 1.5);
          const froude = Math.sqrt(env.g * L * b.appLen) / L; // natural walking pace
          blps = Math.max(blps * 0.1, froude * 0.6 * Math.min(1, support) * (1 + 0.1 * b.joints));
          cost *= 1 - 0.15 * Math.max(0, support - 1); // over-built legs are heavy
        } else blps *= 0.05; // flopping on the ground
      }
      blps *= 1 - 0.45 * armor * (b.skel === 3 ? 1.5 : 1);
      // a small colony still rows with its cells' flagella and cilia (Volvox)
      speed = Math.max(blps * L, cellSpeed * 0.5 * Math.min(1, 3e-4 / L));
      sense = PR.clamp(b.eyes * b.eyeSize * 1.2 + b.ant * 0.15 * b.antLen, 0, 1);
      armor = PR.clamp(armor * (b.skel === 2 ? 1.3 : b.skel === 3 ? 1.6 : 1), 0, 1);
      cost *= 1 - 0.02 * b.eyes - 0.015 * b.seg - (legs ? 0.01 * legs * b.appThick * 5 : 0) - 0.04 * b.jaw;
    }
    // cells that stick together are too big for a predator to swallow (colonies as a defence)
    const escapeSize = multicell ? size : cellSize * (1 + 6 * t.adhesion * (euk ? 1 : 0.3));
    if (!multicell) cost *= 1 - 0.04 * t.adhesion;
    const blps = speed / size;
    const capability = PR.clamp(Math.log10(1 + blps) / 1.3, 0, 1);
    const motility = t.motility * (0.1 + 0.9 * capability) * Math.min(1, support);
    const autotroph = Math.max(hasEnz(g, 'PHOTO'), hasEnz(g, 'ANOXY'), hasEnz(g, 'METHANOGEN'));
    // only cells that can engulf (eukaryotes) or animals with mouths can eat other organisms
    const canHunt = euk && (multicell ? b.mouth > 0.1 : b.lobes > 0.2 || b.cilia > 0.2 || b.flag > 0);
    const diet = t.aggression > 0.45 && canHunt ? 'predator' : autotroph > 0.02 ? (hasEnz(g, 'PHOTO') || hasEnz(g, 'ANOXY') ? 'photosynthesiser' : 'chemosynthesiser') : 'decomposer';
    // prey size window: a wide mouth or jaws take relatively bigger prey
    const preyPeak = multicell ? Math.log10(0.04 + 0.5 * b.mouth + 0.2 * b.jaw) : -0.8;
    return {
      size, massG: mass * 1000, multicell, macro, land, motility, diet, euk, speed, blps, cost: Math.max(0.2, cost), armor,
      sense, support, legReq, canHunt, preyPeak, escapeSize, cellSize,
      // metabolic size: growth is set by the cells while bodies are small, by the body (Kleiber) later
      metSize: multicell ? Math.sqrt(cellSize * size) : size,
    };
  }

  function bodyPlanText(g) {
    const b = g.b, ph = express(g);
    if (!ph.multicell) {
      const shape = b.lobes > 0.5 && ph.euk ? 'amoeboid' : b.curve > 0.6 ? (b.aspect > 3 ? 'spiral' : 'curved rod') : b.aspect > 2 ? 'rod' : 'round';
      const parts = [ph.euk ? 'eukaryotic cell' : 'prokaryotic cell', shape];
      if (b.flag) parts.push(`${b.flag} flagell${b.flag > 1 ? 'a' : 'um'}`);
      if (ph.euk && b.cilia > 0.2) parts.push('cilia');
      if (b.wall >= 2) parts.push(b.wall === 2 ? 'silica shell' : 'chalk plates');
      if (b.plast) parts.push('chloroplasts');
      if (b.eyespot) parts.push('eyespot');
      if (b.colony) parts.push(['', 'filament colony', 'sphere colony', 'sheet colony'][b.colony]);
      return parts.join(' · ');
    }
    if (hasEnz(g, 'PHOTO') > 0.05 && g.t.aggression < 0.45 && g.t.motility < 0.25) { // an alga or plant
      const depth = Math.max(1, Math.min(3, Math.round(b.seg / 3)));
      return [ph.land ? 'land plant' : 'alga', `${Math.max(3, b.radial)} fronds`, `branching ${depth}×`, b.finSize > 0.5 ? 'broad blades' : 'narrow blades'].join(' · ');
    }
    const parts = [b.sym ? 'bilateral' : `radial (${b.radial}-fold)`, `${b.seg} segment${b.seg > 1 ? 's' : ''}`];
    if (b.app) parts.push(`${b.app === 2 ? b.appN * Math.max(1, b.seg - 1) * 2 + ' legs' : APP[b.app] + 's'}`);
    if (b.tailFin) parts.push('tail fin');
    if (b.eyes) parts.push(`${b.eyes} eye${b.eyes > 1 ? 's' : ''}`);
    if (b.jaw) parts.push('jaws');
    if (b.ant) parts.push('antennae');
    if (b.skel) parts.push(['', 'hydrostatic', 'exoskeleton', 'shell'][b.skel]);
    return parts.join(' · ');
  }

  function describe(g) {
    const p = express(g);
    const parts = [];
    parts.push(p.size < 1e-5 ? (p.euk ? 'protist' : 'microbe') : p.size < 1e-3 ? (p.multicell ? 'tiny multicellular' : p.euk ? 'large protist' : 'large cell') : p.size < 0.05 ? 'small organism' : p.size < 1 ? 'organism' : 'giant');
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

  PR.genome = { TRAITS, BODYC, BODYD, BODY_DEFAULT, APP, BIO, ADJ, METALS, make, clone, mutate, blend, distance, express, describe, bodyPlanText,
    hasEnz, enzyme, bestCofactor, speciesName, setGravity, env, setNextId, get nextId() { return nextId; } };
})(typeof window !== 'undefined' ? window : globalThis);
