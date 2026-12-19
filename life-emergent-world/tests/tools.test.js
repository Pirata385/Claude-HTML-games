const test = require('node:test');
const assert = require('node:assert');
const L = require('./helpers').load();

const sum = (o) => Object.values(o).reduce((s, v) => s + v, 0);
function world() { const W = L.createWorld(Object.assign({}, L.PRESETS.primordial.params, { level: 3, seed: 'tools' })); L.initSimulation(W); for (let s = 0; s < 5; s++) L.step(W, 'daily', W.derived.daySec); return W; }
function closes(W, fn) {
  const t0 = L.totals(W), l0 = JSON.parse(JSON.stringify(W.ledger));
  const r = fn();
  const t1 = L.totals(W);
  const dw = sum(W.ledger.water) - sum(l0.water), de = sum(W.ledger.energy) - sum(l0.energy), dc = sum(W.ledger.co2) - sum(l0.co2);
  assert.ok(Math.abs(t1.water - t0.water - dw) <= 1e-9 * t0.water, 'water ledger');
  assert.ok(Math.abs(t1.energy - t0.energy - de) <= 1e-9 * Math.abs(t0.energy) + 1, 'energy ledger');
  assert.ok(Math.abs(t1.co2 - t0.co2 - dc) <= 1e-9 * t0.co2 + 1, 'co2 ledger');
  return r;
}

test('every tool is booked in the ledger and reports a message', () => {
  const W = world(), c = 5;
  const calls = [
    { tool: 'aquecer', cell: c, radius: 1500, amount: 10 }, { tool: 'resfriar', cell: c, radius: 1500, amount: 10 },
    { tool: 'agua+', cell: c, radius: 1000, amount: 50 }, { tool: 'agua-', cell: c, radius: 1000, amount: 50 },
    { tool: 'elevar', cell: c, radius: 800, amount: 1500 }, { tool: 'rebaixar', cell: c, radius: 800, amount: 1500 },
    { tool: 'erupcao', cell: c, amount: 2 }, { tool: 'gas', gas: 'CO2', value: 0.5 }, { tool: 'gas', gas: 'N2', value: 2 },
    { tool: 'estrela', value: 1.1 },
  ];
  for (const a of calls) {
    const r = closes(W, () => L.applyTool(W, a));
    assert.strictEqual(r.ok, true, a.tool + ' ' + r.msg);
    assert.ok(typeof r.msg === 'string' && r.msg.length > 20, a.tool);
  }
  for (let s = 0; s < 10; s++) L.step(W, 'daily', W.derived.daySec);
  for (let i = 0; i < W.n; i++) assert.ok(Number.isFinite(W.T[i]));
});

test('removing water from a dry cell never goes negative', () => {
  const W = world();
  let dry = 0; for (let i = 0; i < W.n; i++) if (W.water[i] < W.water[dry]) dry = i;
  for (let k = 0; k < 5; k++) closes(W, () => L.applyTool(W, { tool: 'agua-', cell: dry, radius: 2000, amount: 5000 }));
  for (let i = 0; i < W.n; i++) assert.ok(W.water[i] >= 0);
});

test('star luminosity changes the stellar flux and stays within physical bounds', () => {
  const W = world();
  const r = L.applyTool(W, { tool: 'estrela', value: 50 });
  assert.ok(r.ok);
  assert.ok(W.params.star.luminosity <= 2.5 * 1.0 + 1e-9);
  assert.ok(Math.abs(W.derived.S0 - 1361 * W.params.star.luminosity) < 1e-6);
});

test('unknown tool is rejected', () => {
  const W = world();
  assert.strictEqual(L.applyTool(W, { tool: 'criar-especie' }).ok, false);
});
