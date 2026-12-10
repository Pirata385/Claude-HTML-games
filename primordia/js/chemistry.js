// Chemistry engine.
// 1) An interaction value for every pair of the 118 elements: the single-bond energy D(A–B) in kJ/mol,
//    measured where known, otherwise Pauling's rule D(A–B) = ½(D(A–A)+D(B–B)) + 96.5·(χA − χB)².
// 2) Molecules are lists of bonds, so their atomisation energy and every reaction enthalpy follow
//    from the bond table (Hess's law). Rates follow Arrhenius; reversible reactions use ΔG = ΔH − TΔS.
(function (root) {
  const PR = root.PR = root.PR || {};
  const E = PR.ELEMENTS, EL = PR.EL, N = E.length;
  const R = 8.314; // J/(mol·K)

  // Mean bond enthalpies (kJ/mol) from standard tables. Key "A-B" (alphabetical) + bond order.
  const MEASURED = {
    'C-H1': 413, 'H-N1': 391, 'H-O1': 463, 'H-S1': 363, 'F-H1': 565, 'Cl-H1': 431, 'Br-H1': 366, 'H-I1': 299,
    'H-P1': 322, 'H-Si1': 318, 'C-C1': 348, 'C-N1': 293, 'C-O1': 358, 'C-S1': 259, 'C-F1': 485, 'C-Cl1': 328,
    'C-Si1': 301, 'N-O1': 201, 'N-N1': 163, 'O-O1': 146, 'O-Si1': 452, 'O-P1': 335, 'O-S1': 265, 'Si-Si1': 222,
    'Cl-Na1': 412, 'Fe-O1': 409, 'H-H1': 436, 'O-Ca1': 402, 'Mg-O1': 358, 'Fe-S1': 339, 'Ni-S1': 356,
    'C-C2': 614, 'C-C3': 839, 'C-O2': 745, 'C-O3': 1072, 'C-N2': 615, 'C-N3': 891, 'N-N2': 418, 'N-N3': 945,
    'O-O2': 498, 'N-O2': 607, 'O-S2': 523, 'O-P2': 544, 'C-S2': 573, 'O-Si2': 640,
  };
  const key = (a, b) => (a < b ? a + '-' + b : b + '-' + a);

  function pauling(a, b) {
    const A = EL[a], B = EL[b];
    if (!A.chi || !B.chi) { // noble gases with no Pauling value barely bond at all
      if (A.category === 'noble gas' || B.category === 'noble gas') return 0;
    }
    const d = A.chi && B.chi ? A.chi - B.chi : 0;
    return 0.5 * (A.dHomo + B.dHomo) + 96.5 * d * d;
  }

  // Bond energy for a bond of a given order (1, 2, 3). CO2's C=O is special (799).
  function bondEnergy(a, b, order = 1) {
    const k = key(a, b) + order;
    if (MEASURED[k] !== undefined) return MEASURED[k];
    const single = MEASURED[key(a, b) + 1] !== undefined ? MEASURED[key(a, b) + 1] : pauling(a, b);
    // Multiple bonds where not tabulated: typical ratios (double ≈ 1.7×, triple ≈ 2.4× the single bond).
    return order === 1 ? single : single * (order === 2 ? 1.7 : 2.4);
  }

  // The 118×118 interaction matrix (single-bond energy) and bond character.
  const MATRIX = new Float32Array(N * N);
  const CHAR = new Uint8Array(N * N); // 0 none, 1 covalent, 2 polar, 3 ionic, 4 metallic
  for (let i = 0; i < N; i++) for (let j = i; j < N; j++) {
    const a = E[i], b = E[j];
    const v = bondEnergy(a.sym, b.sym, 1);
    const dchi = a.chi && b.chi ? Math.abs(a.chi - b.chi) : 0;
    let c = 1;
    if (v < 5) c = 0;
    else if (a.metal && b.metal) c = 4;
    else if (dchi > 1.7 && (a.metal || b.metal)) c = 3;
    else if (dchi > 0.4) c = 2;
    MATRIX[i * N + j] = MATRIX[j * N + i] = v;
    CHAR[i * N + j] = CHAR[j * N + i] = c;
  }
  const CHAR_NAMES = ['none', 'covalent', 'polar covalent', 'ionic', 'metallic'];
  function interaction(a, b) { return MATRIX[(EL[a].Z - 1) * N + (EL[b].Z - 1)]; }
  function interactionZ(i, j) { return MATRIX[i * N + j]; }

  // ---------- Molecules ----------
  // bonds: [A, B, order, count]
  const SPECIES = [
    { id: 'H2', name: 'Hydrogen', f: 'H2', bp: 20, phase: 'gas', bonds: [['H', 'H', 1, 1]] },
    { id: 'He', name: 'Helium', f: 'He', bp: 4, phase: 'gas', bonds: [] },
    { id: 'N2', name: 'Nitrogen', f: 'N2', bp: 77, phase: 'gas', bonds: [['N', 'N', 3, 1]] },
    { id: 'O2', name: 'Oxygen', f: 'O2', bp: 90, phase: 'gas', bonds: [['O', 'O', 2, 1]] },
    { id: 'O3', name: 'Ozone', f: 'O3', bp: 161, phase: 'gas', bonds: [['O', 'O', 1, 1], ['O', 'O', 2, 1]] },
    { id: 'CO2', name: 'Carbon dioxide', f: 'CO2', bp: 195, phase: 'gas', bonds: [['C', 'O', 2, 2]], co2: true },
    { id: 'CO', name: 'Carbon monoxide', f: 'CO', bp: 82, phase: 'gas', bonds: [['C', 'O', 3, 1]] },
    { id: 'CH4', name: 'Methane', f: 'CH4', bp: 112, phase: 'gas', bonds: [['C', 'H', 1, 4]] },
    { id: 'NH3', name: 'Ammonia', f: 'NH3', bp: 240, phase: 'gas', bonds: [['N', 'H', 1, 3]] },
    { id: 'H2O', name: 'Water', f: 'H2O', bp: 373, phase: 'liquid', bonds: [['O', 'H', 1, 2]] },
    { id: 'H2S', name: 'Hydrogen sulfide', f: 'H2S', bp: 213, phase: 'gas', bonds: [['H', 'S', 1, 2]] },
    { id: 'SO2', name: 'Sulfur dioxide', f: 'SO2', bp: 263, phase: 'gas', bonds: [['S', 'O', 2, 2]] },
    { id: 'Ar', name: 'Argon', f: 'Ar', bp: 87, phase: 'gas', bonds: [] },
    // dissolved / prebiotic
    { id: 'HCN', name: 'Hydrogen cyanide', f: 'HCN', bp: 299, phase: 'aq', bonds: [['H', 'C', 1, 1], ['C', 'N', 3, 1]] },
    { id: 'HCHO', name: 'Formaldehyde', f: 'CH2O', bp: 254, phase: 'aq', bonds: [['C', 'H', 1, 2], ['C', 'O', 2, 1]] },
    { id: 'AA', name: 'Amino acids (glycine)', f: 'C2H5NO2', bp: 0, phase: 'aq',
      bonds: [['N', 'H', 1, 2], ['N', 'C', 1, 1], ['C', 'H', 1, 2], ['C', 'C', 1, 1], ['C', 'O', 2, 1], ['C', 'O', 1, 1], ['O', 'H', 1, 1]] },
    { id: 'RIB', name: 'Ribose', f: 'C5H10O5', bp: 0, phase: 'aq',
      bonds: [['C', 'C', 1, 4], ['C', 'O', 1, 6], ['C', 'H', 1, 6], ['O', 'H', 1, 4]] },
    { id: 'ADE', name: 'Adenine', f: 'C5H5N5', bp: 0, phase: 'aq',
      bonds: [['C', 'H', 1, 2], ['N', 'H', 1, 3], ['C', 'N', 1, 6], ['C', 'N', 2, 3], ['C', 'C', 1, 1], ['C', 'C', 2, 1]] },
    { id: 'PO4', name: 'Phosphate', f: 'H3PO4', bp: 0, phase: 'aq', bonds: [['P', 'O', 2, 1], ['P', 'O', 1, 3], ['O', 'H', 1, 3]] },
    { id: 'NUC', name: 'Nucleotides (AMP)', f: 'C10H14N5O7P', bp: 0, phase: 'aq',
      bonds: [['C', 'H', 1, 8], ['N', 'H', 1, 2], ['C', 'N', 1, 7], ['C', 'N', 2, 3], ['C', 'C', 1, 5], ['C', 'C', 2, 1],
        ['C', 'O', 1, 5], ['O', 'H', 1, 4], ['P', 'O', 2, 1], ['P', 'O', 1, 3]] },
    { id: 'LIP', name: 'Fatty acids', f: 'C8H16O2', bp: 0, phase: 'aq',
      bonds: [['C', 'C', 1, 7], ['C', 'H', 1, 15], ['C', 'O', 2, 1], ['C', 'O', 1, 1], ['O', 'H', 1, 1]] },
    { id: 'PEP', name: 'Peptides (per residue)', f: 'C2H3NO', bp: 0, phase: 'aq',
      bonds: [['N', 'H', 1, 1], ['C', 'N', 1, 2], ['C', 'H', 1, 2], ['C', 'C', 1, 1], ['C', 'O', 2, 1]] },
    { id: 'RNA', name: 'RNA (per nucleotide)', f: 'C10H12N5O6P', bp: 0, phase: 'aq',
      bonds: [['C', 'H', 1, 8], ['N', 'H', 1, 2], ['C', 'N', 1, 7], ['C', 'N', 2, 3], ['C', 'C', 1, 5], ['C', 'C', 2, 1],
        ['C', 'O', 1, 5], ['O', 'H', 1, 2], ['P', 'O', 2, 1], ['P', 'O', 1, 3]] },
    { id: 'GLU', name: 'Sugars / organic matter', f: 'C6H12O6', bp: 0, phase: 'aq',
      bonds: [['C', 'C', 1, 5], ['C', 'H', 1, 7], ['O', 'H', 1, 5], ['C', 'O', 1, 7]] },
    { id: 'FEO', name: 'Ferrous iron', f: 'FeO', bp: 0, phase: 'aq', bonds: [['Fe', 'O', 1, 2]] },
    { id: 'S', name: 'Sulfur (S8)', f: 'S', bp: 718, phase: 'solid', bonds: [['S', 'S', 1, 1]] },
    { id: 'FE2O3', name: 'Ferric oxide (rust)', f: 'Fe2O3', bp: 0, phase: 'solid', bonds: [['Fe', 'O', 1, 6]] },
  ];
  const SP = {};
  SPECIES.forEach((s, i) => {
    s.index = i;
    s.atoms = parseFormula(s.f);
    s.mass = Object.entries(s.atoms).reduce((m, [el, n]) => m + EL[el].mass * n, 0);
    // CO2's C=O bonds are stronger (799 kJ/mol) than a carbonyl's (745).
    s.atomization = s.bonds.reduce((sum, [a, b, o, n]) => sum + (s.co2 ? 799 : bondEnergy(a, b, o)) * n, 0);
    SP[s.id] = s;
  });

  function parseFormula(f) {
    const out = {};
    const re = /([A-Z][a-z]?)(\d*)/g; let m;
    while ((m = re.exec(f))) { if (!m[1]) continue; out[m[1]] = (out[m[1]] || 0) + (m[2] ? +m[2] : 1); }
    return out;
  }

  // ---------- Reactions ----------
  // Ea: activation energy (kJ/mol, literature-scale estimate for the uncatalysed path).
  // kref: rate constant at 298 K in game units (per year, concentration-normalised).
  // driver: what supplies the energy or conditions: 'uv', 'lightning', 'vent', 'dry', 'light', null.
  // keyAtom / cofactor: the atom an enzyme's metal must bind, and the cofactor life uses on Earth;
  // the optimum binding energy (Sabatier principle) is taken from that real pair.
  const REACTIONS = [
    { id: 'HCN_SYN', name: 'Cyanide synthesis (lightning, UV)', phase: 'atm', r: { N2: 1, CH4: 2 }, p: { HCN: 2, H2: 3 }, Ea: 120, kref: 2e-7, driver: 'lightning' },
    { id: 'HCHO_SYN', name: 'Formaldehyde photochemistry', phase: 'atm', r: { CO2: 1, H2: 2 }, p: { HCHO: 1, H2O: 1 }, Ea: 90, kref: 4e-7, driver: 'uv' },
    { id: 'STRECKER', name: 'Strecker synthesis → amino acids', phase: 'aq', r: { HCHO: 1, HCN: 1, H2O: 1 }, p: { AA: 1 }, Ea: 55, kref: 2e-3, driver: null },
    { id: 'FORMOSE', name: 'Formose reaction → ribose', phase: 'aq', r: { HCHO: 5 }, p: { RIB: 1 }, Ea: 70, kref: 4e-4, driver: null, catalyst: ['Ca', 'B'] },
    { id: 'FORMOSE6', name: 'Formose reaction → hexoses', phase: 'aq', r: { HCHO: 6 }, p: { GLU: 1 }, Ea: 72, kref: 2e-4, driver: null, catalyst: ['Ca'] },
    { id: 'HCN_POLY', name: 'HCN pentamerisation → adenine', phase: 'aq', r: { HCN: 5 }, p: { ADE: 1 }, Ea: 60, kref: 6e-4, driver: null },
    { id: 'NUC_SYN', name: 'Nucleotide assembly', phase: 'aq', r: { ADE: 1, RIB: 1, PO4: 1 }, p: { NUC: 1, H2O: 2 }, Ea: 80, kref: 1.5e-3, driver: 'dry' },
    { id: 'FT', name: 'Fischer–Tropsch at vents → fatty acids', phase: 'aq', r: { CO2: 8, H2: 22 }, p: { LIP: 1, H2O: 14 }, Ea: 100, kref: 1e-9, driver: 'vent', catalyst: ['Fe', 'Ni'] },
    { id: 'PEP_POLY', name: 'Peptide bond formation', phase: 'aq', r: { AA: 1 }, p: { PEP: 1, H2O: 1 }, Ea: 85, kref: 5e-3, driver: 'dry', reversible: true, dS: -80 },
    { id: 'RNA_POLY', name: 'RNA polymerisation', phase: 'aq', r: { NUC: 1 }, p: { RNA: 1, H2O: 1 }, Ea: 85, kref: 5e-3, driver: 'dry', reversible: true, dS: -80 },
    // Metabolism: slow without enzymes; life's enzymes lower Ea.
    { id: 'METHANOGEN', redox: true, name: 'Methanogenesis', phase: 'aq', r: { CO2: 1, H2: 4 }, p: { CH4: 1, H2O: 2 }, Ea: 140, kref: 1e-3, driver: null, keyAtom: 'S', cofactor: 'Ni', bio: true },
    { id: 'PHOTO', name: 'Oxygenic photosynthesis', phase: 'aq', r: { CO2: 6, H2O: 6 }, p: { GLU: 1, O2: 6 }, Ea: 160, kref: 1e-3, driver: 'light', keyAtom: 'N', cofactor: 'Mg', bio: true },
    { id: 'RESP', redox: true, name: 'Aerobic respiration', phase: 'aq', r: { GLU: 1, O2: 6 }, p: { CO2: 6, H2O: 6 }, Ea: 150, kref: 1e-3, driver: null, keyAtom: 'O', cofactor: 'Fe', bio: true },
    { id: 'FERM', name: 'Fermentation (to methane)', phase: 'aq', r: { GLU: 1 }, p: { CH4: 3, CO2: 3 }, Ea: 130, kref: 1e-3, driver: null, keyAtom: 'O', cofactor: 'Zn', bio: true },
    { id: 'NFIX', redox: true, name: 'Nitrogen fixation', phase: 'aq', r: { N2: 1, H2: 3 }, p: { NH3: 2 }, Ea: 230, kref: 1e-3, driver: null, keyAtom: 'S', cofactor: 'Mo', bio: true },
    { id: 'ANOXY', name: 'Anoxygenic photosynthesis (sulfide)', phase: 'aq', r: { H2S: 2, CO2: 1 }, p: { HCHO: 1, H2O: 1, S: 2 }, Ea: 150, kref: 1e-3, driver: 'light', keyAtom: 'N', cofactor: 'Mg', bio: true },
    // Abiotic oxidation sinks
    { id: 'FE_OX', name: 'Iron oxidation (banded iron)', phase: 'aq', r: { FEO: 4, O2: 1 }, p: { FE2O3: 2 }, Ea: 40, kref: 5e-2, driver: null },
    { id: 'CH4_OX', name: 'Methane oxidation', phase: 'atm', r: { CH4: 1, O2: 2 }, p: { CO2: 1, H2O: 2 }, Ea: 60, kref: 5e-4, driver: 'uv' },
    { id: 'H2_OX', name: 'Hydrogen oxidation', phase: 'atm', r: { H2: 2, O2: 1 }, p: { H2O: 2 }, Ea: 60, kref: 5e-4, driver: 'uv' },
  ];
  const RX = {};
  REACTIONS.forEach((rx, i) => {
    rx.index = i;
    const sum = (side) => Object.entries(side).reduce((s, [id, n]) => s + SP[id].atomization * n, 0);
    rx.dH = sum(rx.r) - sum(rx.p); // bonds broken − bonds formed (kJ/mol)
    RX[rx.id] = rx;
  });

  // Arrhenius in its relative form: k(T) = kref·exp(−Ea/R·(1/T − 1/298)). eaFactor < 1 models catalysis.
  function rateConstant(rx, T, eaFactor = 1) {
    return rx.kref * Math.exp(-(rx.Ea * eaFactor * 1000) / R * (1 / T - 1 / 298));
  }
  // Equilibrium constant from ΔG = ΔH − TΔS; waterActivity < 1 (drying) favours condensation.
  function equilibrium(rx, T, waterActivity = 1) {
    const dG = rx.dH * 1000 - T * (rx.dS || 0);
    return Math.exp(-dG / (R * T)) / Math.max(1e-4, waterActivity);
  }
  // Sabatier principle: a catalyst binds the key atom best at an intermediate strength.
  // Efficiency of element `sym` as the metal cofactor for a reaction, from the interaction matrix.
  function cofactorFit(rx, sym) {
    if (!rx.keyAtom) return 0;
    const eopt = interaction(rx.cofactor, rx.keyAtom);
    const e = interaction(sym, rx.keyAtom);
    const el = EL[sym];
    if (el.category === 'noble gas') return 0;
    const w = 0.12 * eopt;
    // Electron-shuttling reactions need a redox-active (transition) metal centre.
    const redox = !rx.redox ? (el.metal ? 1 : 0.35) : (el.category === 'transition metal' ? 1 : 0.15);
    const z = (e - eopt) / w;
    return redox * Math.exp(-z * z);
  }

  // Atom balance of a reaction (for tests): returns {} when balanced.
  function atomBalance(rx) {
    const tally = {};
    for (const [id, n] of Object.entries(rx.r)) for (const [el, k] of Object.entries(SP[id].atoms)) tally[el] = (tally[el] || 0) + n * k;
    for (const [id, n] of Object.entries(rx.p)) for (const [el, k] of Object.entries(SP[id].atoms)) tally[el] = (tally[el] || 0) - n * k;
    for (const k of Object.keys(tally)) if (Math.abs(tally[k]) < 1e-9) delete tally[k];
    return tally;
  }

  PR.chem = { MATRIX, CHAR, CHAR_NAMES, SPECIES, SP, REACTIONS, RX, R, bondEnergy, pauling, interaction, interactionZ,
    rateConstant, equilibrium, cofactorFit, atomBalance, parseFormula };
})(typeof window !== 'undefined' ? window : globalThis);
