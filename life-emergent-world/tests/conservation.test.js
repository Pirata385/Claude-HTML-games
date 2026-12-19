const test = require('node:test');
const assert = require('node:assert');
const L = require('./helpers').load('core', 'grid', 'noise', 'atmosphere', 'worldgen', 'climate', 'hydro', 'geology', 'ledger', 'scheduler');

const sumTerms = (o) => Object.values(o).reduce((s, v) => s + v, 0);
const absTerms = (o) => Object.values(o).reduce((s, v) => s + Math.abs(v), 0);
const diff = (a, b) => { const o = {}; for (const k in a) o[k] = a[k] - (b[k] || 0); return o; };

for (const mode of ['diurnal', 'daily', 'seasonal']) {
  test(`budgets close in ${mode} mode`, () => {
    const W = L.createWorld(Object.assign({}, L.PRESETS.primordial.params, { level: 3, seed: 'cons' }));
    L.initSimulation(W);
    const dt = L.modeDt(mode, W.derived);
    for (let s = 0; s < 20; s++) L.step(W, mode, dt); // let transients start
    const t0 = L.totals(W), l0 = JSON.parse(JSON.stringify(W.ledger));
    for (let s = 0; s < 150; s++) L.step(W, mode, dt);
    const t1 = L.totals(W);
    const dw = diff(W.ledger.water, l0.water), de = diff(W.ledger.energy, l0.energy), dc = diff(W.ledger.co2, l0.co2);
    assert.ok(Math.abs(t1.water - t0.water - sumTerms(dw)) / t0.water < 1e-10, 'water ' + (t1.water - t0.water - sumTerms(dw)));
    assert.ok(Math.abs(t1.energy - t0.energy - sumTerms(de)) / absTerms(de) < 1e-8, 'energy ' + (t1.energy - t0.energy - sumTerms(de)) / absTerms(de));
    assert.ok(Math.abs(t1.co2 - t0.co2 - sumTerms(dc)) <= 1e-6 * t0.co2, 'co2');
    for (const f of ['T', 'water', 'ice', 'vapor', 'windU', 'windV', 'C']) for (let i = 0; i < W.n; i++) assert.ok(Number.isFinite(W[f][i]), f + ' finite');
    for (let i = 0; i < W.n; i++) assert.ok(W.water[i] >= 0 && W.ice[i] >= 0 && W.vapor[i] >= 0, 'non-negative');
  });
}
