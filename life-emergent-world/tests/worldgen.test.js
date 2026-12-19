const test = require('node:test');
const assert = require('node:assert');
const L = require('./helpers').load('core', 'grid', 'noise', 'atmosphere', 'worldgen');

const P = (over = {}) => Object.assign({}, L.PRESETS.primordial.params, { level: 3 }, over);
const areaFrac = (W, pred) => { let a = 0, t = 0; for (let i = 0; i < W.n; i++) { t += W.grid.area[i]; if (pred(i)) a += W.grid.area[i]; } return a / t; };

test('derived parameters follow from base parameters', () => {
  const d = L.deriveParams(L.normalizeParams(L.PRESETS['terra-atual'].params));
  assert.ok(Math.abs(d.S0 - 1361) < 1e-6);
  assert.ok(Math.abs(d.yearSec / 86400 - 365.25) / 365.25 < 0.005, 'year ' + d.yearSec / 86400);
  assert.ok(Math.abs(d.P0 - 101325) / 101325 < 0.02, 'P0 ' + d.P0);
  assert.ok(d.mu > 0.028 && d.mu < 0.0292, 'mu ' + d.mu);
});

test('normalizeParams keeps planet density physically plausible', () => {
  const p = L.normalizeParams(P({ planet: { radius: 1000, gravity: 50, dayHours: 20, obliquity: 10 } }));
  const d = L.deriveParams(p);
  assert.ok(d.density <= 12000 && d.density >= 900, 'density ' + d.density);
});

test('water vapour saturation and boiling point', () => {
  const w = L.atmo.satColumn(288, 9.81);
  assert.ok(w > 20 && w < 35, 'sat column ' + w);
  assert.ok(L.atmo.satColumn(250, 9.81) < L.atmo.satColumn(260, 9.81));
  assert.ok(Math.abs(L.atmo.boilingPoint(101325) - 373.15) < 1.5);
  assert.ok(L.atmo.boilingPoint(5000) < 320);
});

test('same seed gives identical world, other seed differs', () => {
  const a = L.createWorld(P({ seed: 'abc' })), b = L.createWorld(P({ seed: 'abc' })), c = L.createWorld(P({ seed: 'xyz' }));
  assert.deepStrictEqual(a.elev, b.elev);
  assert.deepStrictEqual(a.water, b.water);
  assert.notDeepStrictEqual(a.elev, c.elev);
});

test('initial water mass equals the requested global layer', () => {
  const p = P({ seed: 'w', water: { gel: 1800 } }), W = L.createWorld(p);
  let m = 0; for (let i = 0; i < W.n; i++) m += (W.water[i] + W.ice[i] + W.vapor[i]) * W.grid.area[i] * W.derived.R * W.derived.R;
  const want = 1800 * 1000 * W.derived.areaTotal;
  assert.ok(Math.abs(m - want) / want < 1e-9, m + ' vs ' + want);
});

test('continental crust fraction follows the parameter', () => {
  const W = L.createWorld(P({ seed: 'c', geology: { continents: 0.3, activity: 1, plates: 8 } }));
  const f = areaFrac(W, (i) => W.crust[i] === 1);
  assert.ok(Math.abs(f - 0.3) < 0.05, 'continental fraction ' + f);
});

test('ocean world preset has almost no dry land', () => {
  const W = L.createWorld(Object.assign({}, L.PRESETS.oceanico.params, { level: 3 }));
  assert.ok(areaFrac(W, (i) => W.water[i] <= 0) < 0.05);
});

test('every preset generates finite fields', () => {
  for (const id of Object.keys(L.PRESETS)) {
    const W = L.createWorld(Object.assign({}, L.PRESETS[id].params, { level: 2 }));
    for (const f of ['elev', 'water', 'ice', 'vapor', 'T', 'C', 'geo']) for (let i = 0; i < W.n; i++) assert.ok(Number.isFinite(W[f][i]) && (f === 'elev' || W[f][i] >= 0), id + ' ' + f);
  }
});
