const test = require('node:test');
const assert = require('node:assert');
const L = require('./helpers').load('core', 'grid', 'noise', 'atmosphere', 'worldgen', 'climate', 'hydro', 'geology', 'ledger', 'scheduler');

function run(params, years, mode = 'seasonal') {
  const W = L.createWorld(params); L.initSimulation(W);
  const dt = L.modeDt(mode, W.derived), steps = Math.ceil(years * W.derived.yearSec / dt);
  for (let s = 0; s < steps; s++) L.step(W, mode, dt);
  return W;
}

test('calibration: present-day Earth settles near 288 K', () => {
  const W = run(Object.assign({}, L.PRESETS['terra-atual'].params, { level: 4 }), 30);
  const s = L.computeStats(W);
  assert.ok(s.Tmean > 283 && s.Tmean < 294, 'Tmean ' + s.Tmean);
  assert.ok(s.Tmax - s.Tmin > 40, 'pole-equator contrast ' + (s.Tmax - s.Tmin));
});

test('seasonal long run stays finite and bounded for every preset', () => {
  for (const id of Object.keys(L.PRESETS)) {
    const W = run(Object.assign({}, L.PRESETS[id].params, { level: 3 }), 5);
    for (let i = 0; i < W.n; i++) assert.ok(Number.isFinite(W.T[i]) && W.T[i] >= 30 && W.T[i] <= 3000, id + ' T ' + W.T[i]);
  }
});

test('extreme parameters still simulate', () => {
  const ex = [
    { water: { gel: 0 } }, { water: { gel: 10000 } }, { star: { luminosity: 2.4, mass: 1 }, orbit: { distance: 0.3 } },
    { orbit: { distance: 8 } }, { planet: { radius: 1000, gravity: 0.5, dayHours: 2000, obliquity: 90 } },
    { atmosphere: { N2: 0, CO2: 0, CH4: 0, O2: 0, Ar: 0 } }, { atmosphere: { N2: 3, CO2: 90 } },
  ];
  for (const over of ex) {
    const W = run(Object.assign({}, L.PRESETS.primordial.params, { level: 2 }, over), 3);
    for (let i = 0; i < W.n; i++) assert.ok(Number.isFinite(W.T[i]) && W.T[i] >= 20 && W.T[i] <= 4000, JSON.stringify(over) + ' T ' + W.T[i]);
  }
});
