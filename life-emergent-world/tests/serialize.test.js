const test = require('node:test');
const assert = require('node:assert');
const L = require('./helpers').load();

test('save → load → continue is bit-identical to continuing directly', () => {
  const W = L.createWorld(Object.assign({}, L.PRESETS.primordial.params, { level: 3, seed: 'save' }));
  L.initSimulation(W);
  for (let s = 0; s < 30; s++) L.step(W, 'diurnal', L.modeDt('diurnal', W.derived));
  L.applyTool(W, { tool: 'erupcao', cell: 3, amount: 1 });
  const buf = L.saveState(W);
  assert.ok(buf instanceof ArrayBuffer && buf.byteLength > 1000);
  const B = L.loadState(buf);
  for (const X of [W, B]) for (let s = 0; s < 60; s++) L.step(X, s % 2 ? 'daily' : 'seasonal', L.modeDt(s % 2 ? 'daily' : 'seasonal', X.derived));
  for (const f of ['T', 'water', 'vapor', 'ice', 'elev', 'windU']) assert.deepStrictEqual(B[f], W[f], f);
  assert.deepStrictEqual(B.clock, W.clock);
  assert.deepStrictEqual(B.rng.getState(), W.rng.getState());
  assert.deepStrictEqual(B.ledger, W.ledger);
  assert.strictEqual(B.events.length, W.events.length);
  assert.deepStrictEqual(B.history.toJSON(), W.history.toJSON());
});

test('loadState rejects foreign data', () => {
  assert.throws(() => L.loadState(new ArrayBuffer(64)));
});

test('runtime answers init, inspect, tool and save messages', async () => {
  const out = [];
  const rt = new L.Runtime((m) => out.push(m));
  rt.handle({ type: 'init', params: Object.assign({}, L.PRESETS.primordial.params, { level: 2 }), spinupYears: 0 });
  const ready = out.find((m) => m.type === 'ready');
  assert.ok(ready && ready.grid.n === 162 && ready.grid.pos.length === 3 * 162);
  rt.handle({ type: 'inspect', cell: 7 });
  const ins = out.find((m) => m.type === 'inspect');
  assert.ok(ins && Number.isFinite(ins.data.T) && ins.data.cell === 7);
  rt.handle({ type: 'speed', level: 3 });
  rt.lastTick -= 200; rt.tick(50);
  const snap = out.filter((m) => m.type === 'snap').pop();
  assert.ok(snap && snap.t > 0 && snap.fields.length >= 12 * 162);
  rt.handle({ type: 'tool', action: { tool: 'aquecer', cell: 7, radius: 1000, amount: 5 } });
  assert.ok(out.find((m) => m.type === 'toolResult' && m.ok));
  rt.handle({ type: 'save' });
  const saved = out.find((m) => m.type === 'saved');
  assert.ok(saved && saved.buffer.byteLength > 1000);
  rt.handle({ type: 'report' });
  const rep = out.find((m) => m.type === 'report');
  assert.ok(rep && rep.text.includes('LIFE') && rep.text.includes('Ano'));
});
