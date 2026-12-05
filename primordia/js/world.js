// The world: owns the simulation state and advances it. No DOM here, so tests can run it in Node.
(function (root) {
  const PR = root.PR = root.PR || {};

  function create(seed) {
    let world = null;
    // Re-roll the orbit (same seed family) until liquid water exists somewhere: the planet must
    // start with conditions in which prebiotic chemistry is possible.
    for (let attempt = 0; attempt < 12; attempt++) {
      world = PR.planet.generate(attempt ? seed + '/' + attempt : seed);
      PR.climate.init(world);
      if (liquidWaterCells(world) > 40) break;
      // nudge toward the habitable flux and retry
    }
    if (liquidWaterCells(world) <= 40) forceTemperate(world);
    world.seed = String(seed);
    PR.geochem.init(world);
    world.rng = new PR.RNG('sim:' + seed);
    world.time = 0; world.ticks = 0;
    world.log = [];
    world.history = [];
    world.events = [];
    world.fineUntil = 0;
    world.life = PR.life ? PR.life.init(world) : null;
    world.firstLife = null;
    note(world, `${world.planet.name} has cooled. Oceans cover ${Math.round(world.oceanFrac * 100)}% of its surface. No life.`, 'world');
    return world;
  }

  function liquidWaterCells(world) {
    let n = 0;
    for (let i = 0; i < world.N; i++) if (world.height[i] < 0 && world.ice[i] < 0.5 && world.T[i] < world.Tboil) n++;
    return n;
  }
  function forceTemperate(world) {
    // Move the orbit to the flux that gives ~288 K, then settle the climate again.
    for (let k = 0; k < 30 && liquidWaterCells(world) <= 40; k++) {
      const cold = world.meanT < 280;
      world.planet.au *= cold ? 0.95 : 1.05;
      world.planet.flux0 = world.star.L0 / world.planet.au ** 2;
      world.meanT = 288; world.T.fill(288); world.ice.fill(0);
      if (k > 15) world.atm.CO2 *= 0.6;
      world._Q = null;
      for (let j = 0; j < 10; j++) PR.climate.update(world, 1e5);
    }
  }

  function note(world, text, kind = 'info') {
    world.log.push({ age: world.age, text, kind });
    if (world.log.length > 300) world.log.shift();
    if (world.onNote) world.onNote(world.log[world.log.length - 1]);
  }

  // Largest time step the current state allows (years).
  function maxStep(world) {
    if (world.age < world.fineUntil) return 0.5; // a cataclysm is unfolding: resolve it in detail
    if (world.life && world.life.demes.length) return 20000;
    return 50000;
  }

  function tick(world, dt) {
    dt = Math.min(dt, maxStep(world));
    world.age += dt; world.time += dt; world.ticks++;
    if (PR.events) PR.events.update(world, dt);
    PR.climate.update(world, dt);
    PR.geochem.update(world, dt);
    if (PR.abiogenesis) PR.abiogenesis.update(world, dt);
    if (PR.life && world.life) PR.life.update(world, dt);
    if (!world._lastHist || world.age - world._lastHist >= histInterval(world)) record(world);
    if (world.age > world.star.lifetime && !world._giant) { world._giant = true; note(world, `${world.star.name} has left the main sequence and is swelling into a red giant.`, 'event'); }
    return dt;
  }
  function histInterval(world) { return world.life && world.life.demes.length ? 2e5 : 2e6; }

  function record(world) {
    world._lastHist = world.age;
    const L = world.life;
    world.history.push({
      age: world.age, T: world.meanT, CO2: world.atm.CO2, O2: world.atm.O2, CH4: world.atm.CH4, H2: world.atm.H2,
      species: L ? L.speciesAlive : 0, biomass: L ? L.biomass : 0, prebiotic: world.prebiotic,
    });
    if (world.history.length > 1500) { // thin out old samples
      world.history = world.history.filter((h, k) => k % 2 === 0 || k > world.history.length - 300);
    }
  }

  PR.world = { create, tick, note, maxStep, liquidWaterCells, record };
})(typeof window !== 'undefined' ? window : globalThis);
