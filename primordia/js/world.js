// The world: owns the simulation state and advances it. No DOM here, so tests can run it in Node.
(function (root) {
  const PR = root.PR = root.PR || {};

  function create(seed) {
    // The orbit always lies in the habitable zone; how warm the planet is depends on its air.
    const world = PR.planet.generate(seed);
    if (PR.genome) PR.genome.setGravity(world.planet.g);
    PR.climate.init(world);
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
    note(world, openingNote(world), 'world');
    return world;
  }

  function openingNote(world) {
    const p = world.planet, T = world.meanT, C = T - 273.15, ocean = Math.round(world.oceanFrac * 100);
    const age = Math.round(world.age / 1e6), P = world.pressure;
    let state;
    if (world.runaway) state = 'Its oceans are boiling away in a runaway greenhouse.';
    else if (T > 330) state = `A thick CO₂ sky (${P.toFixed(0)} bar) keeps its young oceans at ${C.toFixed(0)} °C, liquid only under the pressure.`;
    else if (liquidWaterCells(world) < 40) state = `Its oceans are frozen over (${C.toFixed(0)} °C on average).`;
    else state = `Its oceans are open, at ${C.toFixed(0)} °C on average.`;
    return `${p.name}, ${age} million years old: the magma ocean has solidified and water covers ${ocean}% of the surface. ${state} No life.`;
  }

  function liquidWaterCells(world) {
    let n = 0;
    for (let i = 0; i < world.N; i++) if (world.height[i] < 0 && world.ice[i] < 0.5 && world.T[i] < world.Tboil) n++;
    return n;
  }
  function note(world, text, kind = 'info') {
    world.log.push({ age: world.age, text, kind });
    if (world.log.length > 300) world.log.shift();
    if (world.onNote) world.onNote(world.log[world.log.length - 1]);
  }

  // Largest time step the current state allows (years).
  // stepCap: set by the caller from the chosen speed (20 kyr by default, up to 1 Myr when the
  // player asks for millions of years per second). Every model integrates its step exactly or
  // counts events per step, so long steps keep the same rates.
  function maxStep(world) {
    if (world.age < world.fineUntil) return 0.5; // a cataclysm is unfolding: resolve it in detail
    const cap = world.stepCap || 20000;
    if (world.life && world.life.demes.length) return cap;
    return Math.max(50000, cap);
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
