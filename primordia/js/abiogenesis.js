// Abiogenesis: the first self-replicating protocell appears as a rare chance event whose rate
// grows with the local "promise" (polymers, membranes, energy, temperature) summed over the planet.
// There is no timer: on a poor planet the expected wait can exceed the star's lifetime.
(function (root) {
  const PR = root.PR = root.PR || {};
  const LAMBDA0 = 1.5e-6; // events per year per unit of summed promise^1.5

  function scan(world) {
    let sum = 0, best = -1, bestP = 0;
    const cells = [];
    for (let i = 0; i < world.N; i++) {
      const p = PR.geochem.abioticPromise(world, i);
      if (p <= 0) continue;
      const w = Math.pow(p, 1.5);
      sum += w; cells.push([i, w]);
      if (p > bestP) { bestP = p; best = i; }
    }
    return { sum, cells, best, bestP };
  }

  function update(world, dt) {
    const L = world.life;
    if (!L || L.demes.length) return;
    world._abioAcc = (world._abioAcc || 0) + dt;
    if (world._abioAcc < 2e5 && !world.forceLife) return; // scan now and then
    const span = world._abioAcc; world._abioAcc = 0;
    const s = scan(world);
    world.abioRate = LAMBDA0 * s.sum; // per year
    world.abioBest = s.best;
    const pEvent = 1 - Math.exp(-world.abioRate * span);
    if (!(world.forceLife || world.rng.chance(pEvent)) || !s.cells.length) { world.forceLife = false; return; }
    world.forceLife = false;
    // pick the cell in proportion to its promise
    let r = world.rng.next() * s.sum, cell = s.cells[0][0];
    for (const [i, w] of s.cells) { r -= w; if (r <= 0) { cell = i; break; } }
    const sp = PR.life.seed(world, cell);
    const first = !world.firstLife;
    world.firstLife = world.firstLife || { age: world.age, cell, species: sp.id };
    const lat = PR.planet.LAT[(cell / world.W) | 0], lon = (cell % world.W + 0.5) * 360 / world.W - 180;
    const where = world.vent[cell] > 0 ? 'at a hydrothermal vent' : world.height[cell] < 0 ? 'in a shallow sea' : 'in a drying pool';
    const fmt = (v, p, n) => `${Math.abs(v).toFixed(0)}°${v >= 0 ? p : n}`;
    PR.world.note(world, `${first ? 'Life!' : 'Life arose again.'} A self-replicating protocell, ${sp.name}, formed ${where} at ${fmt(lat, 'N', 'S')} ${fmt(lon, 'E', 'W')}, ${(world.age / 1e6).toFixed(0)} million years after the planet formed.`, 'life');
  }

  PR.abiogenesis = { update, scan, LAMBDA0 };
})(typeof window !== 'undefined' ? window : globalThis);
