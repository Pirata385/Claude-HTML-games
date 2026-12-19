// Simulation benchmark (Node): milliseconds per step and the fastest sustainable speed per resolution and
// time mode, on this machine. Run: node tests/bench.js [níveis…]   (default: 4 5 6)
const L = require('./helpers').load();

const levels = process.argv.slice(2).map(Number).filter(Boolean);
const LEVELS = levels.length ? levels : [4, 5, 6];
const rows = [];
for (const level of LEVELS) {
  const W = L.createWorld(Object.assign({}, L.PRESETS['terra-atual'].params, { level }));
  L.initSimulation(W);
  for (const mode of ['diurnal', 'daily', 'seasonal']) {
    const dt = L.modeDt(mode, W.derived);
    for (let s = 0; s < 15; s++) L.step(W, mode, dt); // warm-up
    const n = level >= 6 ? 40 : 120, t0 = process.hrtime.bigint();
    for (let s = 0; s < n; s++) L.step(W, mode, dt);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6 / n;
    // a worker spends ~14 ms of every ~15 ms on steps; simulated seconds per real second:
    const simPerSec = (1000 / ms) * dt;
    rows.push({ level, n: W.n, mode, ms, steps: 1000 / ms, simPerSec, d: W.derived });
  }
}
const fmtRate = (r, d) => (r >= d.yearSec ? (r / d.yearSec).toFixed(1) + ' anos/s' : r >= d.yearSec / 12 ? (r / (d.yearSec / 12)).toFixed(1) + ' meses/s' : (r / d.daySec).toFixed(1) + ' dias/s');
console.log('| Resolução | Regiões | Modo | ms/passo | passos/s | Máximo sustentável |');
console.log('| --- | --- | --- | --- | --- | --- |');
for (const r of rows) console.log(`| ${r.level} | ${r.n} | ${r.mode} | ${r.ms.toFixed(2)} | ${r.steps.toFixed(0)} | ${fmtRate(r.simPerSec, r.d)} |`);
