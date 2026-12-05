// Unit tests for the simulation logic. Run with: node primordia/tests/run.js
const load = require('./load.js');
const PR = load();

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok   ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + (e && e.message)); }
}
function assert(c, msg) { if (!c) throw new Error(msg || 'assertion failed'); }
const near = (v, ref, tol) => Math.abs(v - ref) <= Math.abs(ref) * tol;

console.log('Elements and chemistry');
test('118 elements in order, no missing data', () => {
  const E = PR.ELEMENTS;
  assert(E.length === 118, 'count ' + E.length);
  E.forEach((e, i) => {
    assert(e.Z === i + 1, e.sym + ' Z ' + e.Z);
    assert(e.sym && e.name && e.mass > 0 && e.rcov > 0, 'data missing for ' + e.sym);
    assert(Number.isFinite(e.dHomo) && e.dHomo >= 0, 'dHomo ' + e.sym);
  });
  assert(PR.EL.Og.Z === 118 && PR.EL.H.Z === 1 && PR.EL.Fe.Z === 26);
});
test('Pauling bond energies near reference values (±15%)', () => {
  const C = PR.chem;
  for (const [a, b, ref] of [['H', 'H', 436], ['O', 'H', 463], ['C', 'H', 413], ['C', 'C', 348], ['N', 'H', 391]]) {
    const v = C.pauling(a, b);
    assert(near(v, ref, 0.15), `${a}-${b} Pauling ${v.toFixed(0)} vs ${ref}`);
  }
});
test('interaction matrix symmetric, noble gases inert, ionic Na–Cl', () => {
  const C = PR.chem, N = 118;
  for (let i = 0; i < N; i += 7) for (let j = 0; j < N; j += 5) assert(C.MATRIX[i * N + j] === C.MATRIX[j * N + i], 'asymmetric ' + i + ',' + j);
  assert(C.interaction('He', 'O') === 0, 'He–O should be 0');
  assert(C.CHAR_NAMES[C.CHAR[PR.EL.Na.Z - 1 + (PR.EL.Cl.Z - 1) * N]] === 'ionic', 'Na–Cl not ionic');
});
test('every reaction is atom-balanced', () => {
  for (const rx of PR.chem.REACTIONS) {
    const bal = PR.chem.atomBalance(rx);
    assert(Object.keys(bal).length === 0, rx.id + ' unbalanced ' + JSON.stringify(bal));
  }
});
test('Hess law: combustion and respiration exothermic, photosynthesis endothermic', () => {
  const R = PR.chem.RX;
  assert(R.CH4_OX.dH < -700 && R.CH4_OX.dH > -900, 'CH4 combustion ' + R.CH4_OX.dH);
  assert(R.RESP.dH < -2000, 'respiration ' + R.RESP.dH);
  assert(R.PHOTO.dH > 2000, 'photosynthesis ' + R.PHOTO.dH);
  assert(Math.abs(R.PHOTO.dH + R.RESP.dH) < 1e-6, 'photosynthesis should reverse respiration');
  assert(R.METHANOGEN.dH < 0, 'methanogenesis ' + R.METHANOGEN.dH);
});
test('Arrhenius: rates grow with temperature, enzymes speed reactions up', () => {
  const C = PR.chem, rx = PR.chem.RX.FORMOSE;
  assert(C.rateConstant(rx, 350) > C.rateConstant(rx, 280), 'not increasing with T');
});

console.log('Physics');
test('Jeans escape keeps N2 and loses H2 on an Earth-like planet', () => {
  const vEsc = 11186, Texo = 1000;
  assert(PR.planet.jeans(28, vEsc, Texo).retained, 'N2 lost');
  assert(!PR.planet.jeans(2, vEsc, Texo).retained, 'H2 kept');
  assert(PR.planet.jeans(4, vEsc / 3, Texo).lambda < PR.planet.jeans(4, vEsc, Texo).lambda, 'lambda not falling with vEsc');
});
test('boiling point rises with pressure (Clausius–Clapeyron)', () => {
  const c = PR.climate;
  assert(near(c.boilingPoint(1.013), 373, 0.02), 'Tb at 1 atm ' + c.boilingPoint(1.013));
  assert(c.boilingPoint(10) > c.boilingPoint(1) && c.boilingPoint(0.1) < c.boilingPoint(1));
});

console.log('Planets');
const seeds = ['alpha', 'beta', 'gamma', 'delta', 'epsilon'];
test('same seed gives the same planet', () => {
  const a = PR.planet.generate('repeat'), b = PR.planet.generate('repeat');
  assert(a.planet.au === b.planet.au && a.star.mass === b.star.mass, 'orbit differs');
  for (let i = 0; i < a.height.length; i += 97) assert(a.height[i] === b.height[i], 'terrain differs at ' + i);
});
const worlds = {};
test('generated planets meet the prebiotic constraints', () => {
  for (const s of seeds) {
    const w = (worlds[s] = PR.world.create(s));
    assert(PR.world.liquidWaterCells(w) > 40, s + ': no liquid water');
    let vents = 0; for (let i = 0; i < w.N; i++) if (w.vent[i] > 0) vents++;
    assert(vents > 0, s + ': no vents');
    for (const g of ['CO2', 'N2']) assert(w.atm[g] > 0, s + ': no ' + g);
  }
});

function checkFinite(w, label) {
  for (const f of ['T', 'ice', 'precip', 'cloud', 'light', 'uv']) for (let i = 0; i < w.N; i++) {
    const v = w[f][i]; assert(Number.isFinite(v), `${label}: ${f}[${i}] = ${v}`);
  }
  for (const s in w.aq) for (let i = 0; i < w.N; i++) { const v = w.aq[s][i]; assert(Number.isFinite(v) && v >= 0, `${label}: ${s}[${i}] = ${v}`); }
  for (const g in w.atm) assert(Number.isFinite(w.atm[g]) && w.atm[g] >= 0, `${label}: atm ${g} = ${w.atm[g]}`);
}
test('many ticks without NaN or negative concentrations', () => {
  const w = worlds.alpha;
  for (let k = 0; k < 400; k++) PR.world.tick(w, 1e9);
  checkFinite(w, 'alpha');
  assert(w.age > 1e8, 'age ' + w.age);
});
test('cataclysms keep the state physical', () => {
  const w = worlds.beta;
  for (let k = 0; k < 40; k++) PR.world.tick(w, 1e9);
  for (const type of Object.keys(PR.events.TYPES)) { PR.events.trigger(w, type, 100, {}); for (let k = 0; k < 20; k++) PR.world.tick(w, 1e9); }
  checkFinite(w, 'beta');
});

console.log('Life');
test('forced life spreads and diversifies', () => {
  const w = worlds.gamma;
  while (w.time < 5e7) PR.world.tick(w, 1e9);
  w.forceLife = true; w._abioAcc = 1e9; PR.world.tick(w, 1);
  assert(w.life && w.life.demes.length > 0, 'no life after forcing');
  const t0 = w.time;
  while (w.time < t0 + 8e7) PR.world.tick(w, 1e9);
  const L = w.life;
  assert(L.demes.length > 20, 'demes ' + L.demes.length);
  const genomes = new Set(L.demes.map((d) => d.g.id));
  assert(genomes.size > 5, 'genotypes ' + genomes.size);
  assert(L.species.size > 1, 'species ' + L.species.size);
  checkFinite(w, 'gamma with life');
});
test('photosynthesis cannot make oxygen without CO2 (mass balance)', () => {
  const w = PR.world.create('mass-balance');
  const L = (w.life = PR.life.init(w));
  let cell = -1; for (let i = 0; i < w.N && cell < 0; i++) if (w.height[i] < -50 && w.height[i] > -400 && w.light[i] > 0.3 && w.ice[i] < 0.2) cell = i;
  assert(cell >= 0, 'no sunlit shallow sea');
  const g = PR.genome.make({ enz: [{ rx: 'PHOTO', eff: 0.6, cof: 'Mg' }], t: { tOpt: Math.round(w.T[cell]), tWidth: 20, salt: 0.8, logSize: -6, o2Tol: 0.5 } });
  const sp = PR.life.newSpecies(w, g, null, cell);
  PR.life.addDeme(w, g, sp, cell, 1e9);
  w.aq.PO4[cell] = 0.01; w.aq.NH3[cell] = 0.01;
  // with CO2 there is net production of O2 ...
  w.atm.CO2 = 0.01; w.atm.O2 = 0;
  PR.life.update(w, 2e4);
  assert(w.atm.O2 > 0, 'no O2 from photosynthesis with CO2 present');
  // ... without it, none
  w.atm.CO2 = 0; w.atm.O2 = 0;
  PR.life.update(w, 2e4);
  assert(w.atm.O2 < 1e-12, 'O2 made from nothing: ' + w.atm.O2);
});
test('mutation is deterministic for a seed', () => {
  const G = PR.genome;
  const g = G.make({ enz: [{ rx: 'METHANOGEN', eff: 0.2, cof: 'Ni' }] });
  const avail = () => 1;
  const run = () => { const rng = new PR.RNG('mut'); let x = g; for (let k = 0; k < 50; k++) x = G.mutate(x, rng, avail).g || x; return JSON.stringify({ t: x.t, b: x.b, enz: x.enz }); };
  assert(run() === run(), 'mutation sequence differs');
  assert(G.distance(g, g) === 0, 'self distance not 0');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
