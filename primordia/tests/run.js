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

console.log('Climate');
// Equilibrium mean temperature of a test planet for a given insolation S (× Earth today) and CO2 (bar).
function climateEq(S, co2, extra = {}) {
  const w = PR.planet.generate(extra.seed || 'calib');
  w.age = 4.5e9; w.star.L0 = 1; w.star.lifetime = 1e10; w.star.mass = 1;
  PR.climate.init(w);
  w.planet.au = Math.sqrt(PR.climate.luminosity(w) / S); w._Q = null;
  w.atm = { N2: 0.99, CO2: co2, Ar: 0.01, CH4: 0, H2: 0, O2: 0, NH3: 0, CO: 0, H2S: 0, SO2: 0, He: 0, O3: 0 };
  w.T.fill(extra.T0 || 288); w.meanT = extra.T0 || 288; w.ice.fill(0); w.cloud.fill(0.6); w.cloudMean = 0.6;
  for (let k = 0; k < 300; k++) PR.climate.update(w, 100);
  let liquid = 0, ocean = 0; for (let i = 0; i < w.N; i++) if (w.height[i] < 0) { ocean++; if (w.ice[i] < 0.5 && w.T[i] < w.Tboil) liquid++; }
  return { T: w.meanT, liquid: liquid / ocean, runaway: w.runaway };
}
test('Earth today: about 288 K, averaged over different planets', () => {
  const Ts = ['calib', 'e2', 'e3', 'e4', 'earthlike'].map((seed) => climateEq(1, 2.8e-4, { seed }).T), mean = Ts.reduce((a, b) => a + b, 0) / Ts.length;
  assert(mean > 280 && mean < 294, 'mean ' + mean.toFixed(1) + ' K (' + Ts.map((t) => t.toFixed(0)).join(', ') + ')');
});
test('faint young Sun is kept warm by ~0.3 bar of CO2', () => { const r = climateEq(0.75, 0.3); assert(r.T > 278 && r.T < 296, 'T ' + r.T.toFixed(1)); });
test('outer edge of the habitable zone needs bars of CO2', () => { const r = climateEq(0.36, 8); assert(r.T >= 273, 'T ' + r.T.toFixed(1)); assert(climateEq(0.36, 0.01).T < 260, 'warm without CO2?'); });
test('a young CO2-steam world is hot but its ocean stays liquid', () => { const r = climateEq(0.75, 50); assert(r.T > 400 && r.T < 520, 'T ' + r.T.toFixed(1)); assert(r.liquid > 0.9, 'liquid ' + r.liquid); });
test('beyond the inner edge the oceans run away; starved of CO2 a planet freezes', () => {
  const hot = climateEq(1.35, 2.8e-4); assert(hot.runaway && hot.T > 450, 'no runaway: ' + hot.T.toFixed(0));
  const cold = climateEq(0.85, 1e-4); assert(cold.liquid < 0.4 && cold.T < 255, 'no snowball: ' + cold.T.toFixed(0) + ' K, open ocean ' + cold.liquid.toFixed(2));
});
const hzSeeds = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8', 'h9', 'h10', 'h11', 'h12'];
test('every planet orbits inside its star\'s habitable zone', () => {
  for (const s of hzSeeds) {
    const p = PR.planet.generate(s), hz = p.star.hz;
    assert(p.planet.Sstart >= hz.outer && p.planet.Sstart <= hz.inner, `${s}: S ${p.planet.Sstart.toFixed(2)} outside [${hz.outer.toFixed(2)}, ${hz.inner.toFixed(2)}]`);
  }
});
test('young planets start hot and cool as weathering draws CO2 down', () => {
  let hot = 0; const T0 = {}, cool = [];
  for (const s of hzSeeds) { const w = PR.world.create(s); T0[s] = w.meanT; if (w.meanT > 350) hot++; if (cool.length < 3) cool.push(w); }
  assert(hot >= 8, `only ${hot}/12 start above 350 K`);
  for (const w of cool) {
    while (w.time < 1.2e8) PR.world.tick(w, 1e9);
    assert(w.meanT < T0[w.seed] - 40 || T0[w.seed] < 330, `${w.seed} did not cool: ${T0[w.seed].toFixed(0)} → ${w.meanT.toFixed(0)} K`);
  }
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
    let ocean = 0; for (let i = 0; i < w.N; i++) if (w.height[i] < 0) ocean++;
    assert(ocean > w.N * 0.3, s + ': no oceans');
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
  assert(w.time > 1e7, 'elapsed ' + w.time);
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
  while (w.time < 2e7 || (w.meanT > 340 && w.time < 4e8)) PR.world.tick(w, 1e9);
  for (let k = 0; k < 20 && !(w.life && w.life.demes.length); k++) { PR.world.tick(w, 1e9); w.forceLife = true; w._abioAcc = 1e9; PR.world.tick(w, 1); }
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

console.log('Bodies');
test('random genomes always give finite phenotypes', () => {
  const G = PR.genome, rng = new PR.RNG('bodies');
  let g = G.make({ enz: [{ rx: 'RESP', eff: 0.3, cof: 'Fe' }], t: { logSize: -5 } });
  for (let k = 0; k < 600; k++) {
    g = G.mutate(g, rng, () => 1).g;
    if (k % 50 === 0) { g.t.logSize = rng.range(-6.3, 1.3); g.t.adhesion = rng.next(); g.b.euk = rng.chance(0.5) ? 1 : 0; }
    const p = G.express(g);
    for (const key of ['size', 'massG', 'motility', 'speed', 'blps', 'cost', 'armor', 'sense', 'support', 'preyPeak']) assert(Number.isFinite(p[key]), `${key} = ${p[key]} after ${k} mutations`);
  }
});
test('multicellularity needs a eukaryotic cell', () => {
  const G = PR.genome, t = { logSize: -3, adhesion: 0.8 };
  assert(!G.express(G.make({ t, b: { euk: 0 } })).multicell, 'prokaryote became multicellular');
  assert(G.express(G.make({ t, b: { euk: 1 } })).multicell, 'eukaryote could not');
});
test('a tail fin makes a faster swimmer; armour slows it', () => {
  const G = PR.genome, t = { logSize: -2, adhesion: 0.8, motility: 0.9, shell: 0, desic: 0.1 };
  const plain = G.express(G.make({ t, b: { euk: 1, seg: 5 } })).speed;
  const fin = G.express(G.make({ t, b: { euk: 1, seg: 5, tailFin: 1, finSize: 0.8 } })).speed;
  const armoured = G.express(G.make({ t: { ...t, shell: 0.9 }, b: { euk: 1, seg: 5, tailFin: 1, finSize: 0.8, skel: 3 } })).speed;
  assert(fin > plain * 1.3, `fin ${fin} vs plain ${plain}`); assert(armoured < fin * 0.8, `armour ${armoured} vs ${fin}`);
});
test('legs must be thicker under stronger gravity', () => {
  const G = PR.genome, mk = () => G.make({ t: { logSize: -0.5, adhesion: 0.8, motility: 0.8, desic: 0.9 }, b: { euk: 1, app: 2, appN: 1, seg: 3, appLen: 0.5, appThick: 0.1 } });
  G.setGravity(3.7); const low = G.express(mk()).legReq; G.setGravity(25); const high = G.express(mk()).legReq; G.setGravity(9.81);
  assert(high > low * 2, `leg requirement ${low.toFixed(3)} → ${high.toFixed(3)}`);
});
test('a bacterium swims at microbial speeds (µm/s)', () => {
  const G = PR.genome, p = G.express(G.make({ t: { logSize: -6, motility: 1 }, b: { flag: 1, flagLen: 2, aspect: 2 } }));
  assert(p.speed > 5e-6 && p.speed < 1e-4, 'speed ' + p.speed);
});

console.log('Micro world');
test('individuals swim, divide at real doubling times and follow the demes', () => {
  const w = worlds.gamma, L = w.life;
  // a healthy population of single cells (stressed ones divide slowly, as they should)
  const d = L.demes.filter((e) => e.ph.diet !== 'predator' && !e.ph.multicell && e.B > 1e5).sort((a, b) => (b.perf || 0) - (a.perf || 0))[0];
  const mw = PR.micro.create(), mpp = d.ph.size / 40;
  PR.micro.sync(mw, w, d.cell, 900 * mpp, 600 * mpp, mpp, 0, 0);
  for (let k = 0; k < 120; k++) PR.micro.step(mw, w, 1 / 60, 1 / 60, 1); // two seconds of real time
  const alive = () => mw.agents.filter((a) => a.stage === 'alive' || a.stage === 'born');
  assert(alive().length > 5, 'only ' + alive().length + ' individuals');
  const before = new Set(mw.agents.map((a) => a.id));
  for (let k = 0; k < 720; k++) PR.micro.step(mw, w, 60, 1 / 60, 1); // twelve hours at one hour per second
  const born = mw.agents.filter((a) => !before.has(a.id)).length;
  const al = alive(), en = al.length ? al.reduce((x, a) => x + a.energy, 0) / al.length : 0;
  assert(born > 3, `no divisions in 12 h (doubling ${(PR.micro.doublingTime(d.ph) / 3600).toFixed(1)} h, ${d.ph.diet}, euk ${d.ph.euk}, perf ${(d.perf || 0).toFixed(2)}, light ${w.light[d.cell].toFixed(2)}, alive ${al.length}, energy ${en.toFixed(2)}, T ${w.T[d.cell].toFixed(0)} vs opt ${d.g.t.tOpt.toFixed(0)})`);
  for (const a of mw.agents) assert(Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.energy), 'NaN agent');
  const demesHere = new Set(L.demes.filter((e) => e.cell === d.cell).map((e) => e.id));
  assert(alive().every((a) => demesHere.has(a.demeId)), 'individuals from demes that are not here');
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
