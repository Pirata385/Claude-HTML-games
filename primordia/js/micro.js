// The micro world: individual organisms you can watch, in a small patch around the camera at the
// Life scale. It is sampled from the planet model (the demes of the cell under the camera) and
// never feeds back into it. Everything moves by real physics at real scales:
//  - cells live at low Reynolds number: speed = thrust / Stokes drag, and they are knocked about by
//    Brownian motion (rotational diffusion kT / 8πηr³, so a 1 µm bacterium forgets its heading in
//    about a second); bacteria with flagella run and tumble up food gradients (chemotaxis);
//  - animals have inertia and quadratic drag; legs carry them on land;
//  - cells grow by feeding and divide (binary fission) at doubling times that scale with size;
//    predators chase and engulf or bite prey; the dead burst (lysis) or sink;
//  - before life, lipid vesicles assemble where fatty acids are concentrated, take in RNA, grow,
//    bud and burst.
// Population sizes in view are not the planet's real densities (a microscope field of open sea
// water holds about one bacterium): the patch is a hot spot (a mat, a bloom, a vent plume) where
// each deme's share of biomass sets its share of individuals.
(function (root) {
  const PR = root.PR = root.PR || {};
  const G = PR.genome;
  const KT = 1.380649e-23 * 300, ETA = 1e-3, TAU = Math.PI * 2;
  const MAX_AGENTS = 380, MAX_VESICLES = 24, MAX_FLAKES = 160;
  const YEAR = 3.15576e7;

  function create() {
    return { cell: -1, scale: 0, W: 0, H: 0, agents: [], vesicles: [], flakes: [], nextId: 1, field: null, FN: 24, rng: new PR.RNG('micro'),
      t: 0, syncT: 0, vents: [], track: null, lastDemes: '' };
  }

  // Doubling time (s) of a healthy individual: bacteria ~30 min, protists hours, animals much longer.
  function doublingTime(ph) {
    const s = ph.size;
    if (!ph.multicell) return 1800 * Math.pow(s / 1e-6, ph.euk ? 0.9 : 0.75);
    return 86400 * 3 * Math.pow(s / 1e-4, 0.75);
  }

  // ---------- (re)building the patch ----------
  // view: patch size in metres (covers the screen with margin). Rebuilt when the cell changes or the
  // zoom changes by more than 2×; otherwise kept, so individuals persist while you watch.
  function sync(mw, world, cell, viewW, viewH, mpp, ox, oy) {
    const size = Math.max(viewW, viewH) * 1.5;
    const rebuild = cell !== mw.cell || !mw.scale || size / mw.scale > 2 || size / mw.scale < 0.5;
    if (rebuild) {
      mw.cell = cell; mw.scale = size; mw.W = size; mw.H = size; mw.ox = ox; mw.oy = oy;
      mw.agents = []; mw.vesicles = []; mw.flakes = [];
      mw.rng = new PR.RNG('micro:' + cell + ':' + Math.round(Math.log2(size)));
      mw.FN = 24; mw.field = new Float32Array(mw.FN * mw.FN);
      // vent chimneys in this patch: the same places the background draws them
      mw.vents = [];
      if (world.vent[cell] > 0) for (let k = 0; k < 5; k++) {
        const wx = PR.hash01(k, cell, 21) * 30 - 15, wy = PR.hash01(k, cell, 22) * 30 - 15;
        mw.vents.push({ x: wx, y: wy, r: 0.6 });
      }
      mw.lastDemes = '';
    }
    mw.mpp = mpp; mw.viewW = viewW; mw.viewH = viewH; mw.cx = ox; mw.cy = oy;
    return rebuild;
  }

  // Which demes are worth showing as individuals at this zoom, and how many of each.
  function targets(mw, world) {
    const L = world.life, out = [];
    if (!L) return out;
    const here = L.demes.filter((d) => d.cell === mw.cell && d.B > 1);
    if (!here.length) return out;
    const tot = here.reduce((s, d) => s + d.B, 0);
    const area = mw.W * mw.H;
    for (const d of here) {
      const s = d.ph.size;
      if (s < mw.mpp * 1.2 || s > mw.W * 0.9) continue; // too small to resolve, or bigger than the patch
      const share = d.B / tot;
      // room: how many bodies of this size fit in the patch without crowding it
      const room = area / (s * s * 40);
      const n = Math.round(PR.clamp(MAX_AGENTS * 0.6 * Math.pow(share, 0.6), share > 0.001 ? 1 : 0, Math.min(MAX_AGENTS, room)));
      if (n > 0) out.push({ d, n });
    }
    return out;
  }

  function newAgent(mw, d, x, y, energy, juvenile) {
    const rng = mw.rng;
    return {
      id: mw.nextId++, demeId: d.id, sp: d.sp, g: d.g, ph: d.ph, x, y, vx: 0, vy: 0, head: rng.range(0, TAU), turn: 0,
      energy: energy === undefined ? rng.range(0.9, 1.6) : energy, age: 0, stage: juvenile ? 'born' : 'alive', stageT: 0,
      phase: rng.range(0, TAU), run: rng.range(0, 1), gait: 0, mouth: 0, prey: null, flee: 0, scale: juvenile ? 0.7 : rng.range(0.8, 1),
      lastC: 0, seed: rng.next(),
    };
  }

  // Keep each deme's head-count near its target: newcomers drift in from outside the view, surplus
  // individuals die off. Genotype changes in a deme show up in the next generation.
  function balance(mw, world, dtBio) {
    const T = targets(mw, world);
    const byDeme = new Map();
    for (const a of mw.agents) if (a.stage !== 'dead') { if (!byDeme.has(a.demeId)) byDeme.set(a.demeId, []); byDeme.get(a.demeId).push(a); }
    const wanted = new Set();
    for (const { d, n } of T) {
      wanted.add(d.id);
      const have = byDeme.get(d.id) || [];
      const alive = have.filter((a) => a.stage === 'alive' || a.stage === 'born');
      if (alive.length < n) {
        const add = Math.min(n - alive.length, alive.length ? 3 : n); // start a population whole, then trickle in
        for (let k = 0; k < add; k++) {
          const p = spawnPoint(mw, d.ph, !alive.length);
          mw.agents.push(newAgent(mw, d, p.x, p.y));
        }
      } else if (alive.length > n * 1.4) {
        for (let k = 0; k < Math.min(3, alive.length - n); k++) kill(mw.rng.pick(alive), 'starved');
      }
      // carry genome changes (a substitution swept the deme) to newborns and slowly to adults
      for (const a of have) { a.sp = d.sp; if (a.g !== d.g && (a.stage === 'born' || mw.rng.chance(Math.min(1, dtBio / (doublingTime(d.ph) * 3))))) { a.g = d.g; a.ph = d.ph; } }
    }
    // demes that vanished or are no longer resolvable at this zoom
    for (const a of mw.agents) if (!wanted.has(a.demeId) && a.stage !== 'dead' && a.stage !== 'dying') kill(a, 'gone');
    if (mw.agents.length > MAX_AGENTS * 1.2) mw.agents = mw.agents.filter((a) => a.stage !== 'dead');
  }

  function spawnPoint(mw, ph, anywhere) {
    const rng = mw.rng;
    if (anywhere || !mw.viewW) return { x: rng.range(0, mw.W), y: rng.range(0, mw.H) };
    // just outside the visible part of the patch, so they swim or drift in
    for (let k = 0; k < 6; k++) {
      const x = rng.range(0, mw.W), y = rng.range(0, mw.H);
      const dx = wrapD(x - pos(mw, mw.cx, 'x'), mw.W), dy = wrapD(y - pos(mw, mw.cy, 'y'), mw.H);
      if (Math.abs(dx) > mw.viewW * 0.55 || Math.abs(dy) > mw.viewH * 0.55) return { x, y };
    }
    return { x: rng.range(0, mw.W), y: rng.range(0, mw.H) };
  }
  // camera position (cell metres) to patch coordinates
  function pos(mw, v, axis) { const o = axis === 'x' ? mw.ox : mw.oy, L = axis === 'x' ? mw.W : mw.H; return ((v - o + L / 2) % L + L) % L; }
  const wrapD = (d, L) => (d > L / 2 ? d - L : d < -L / 2 ? d + L : d);

  function kill(a, why) { if (a.stage === 'dead' || a.stage === 'dying' || a.stage === 'eaten') return; a.stage = 'dying'; a.stageT = 0; a.why = why; }

  // ---------- the local food field ----------
  // A coarse grid of "what this organism eats" (dissolved organics and H2 near vents, decaying
  // matter): replenished from the cell's chemistry, depleted by feeders, smoothed by diffusion.
  function fieldAt(mw, x, y) {
    const N = mw.FN, i = Math.floor((x / mw.W) * N) % N, j = Math.floor((y / mw.H) * N) % N;
    return mw.field[(j < 0 ? j + N : j) * N + (i < 0 ? i + N : i)];
  }
  function fieldEat(mw, x, y, amt) {
    const N = mw.FN, i = ((Math.floor((x / mw.W) * N) % N) + N) % N, j = ((Math.floor((y / mw.H) * N) % N) + N) % N;
    const k = j * N + i, take = Math.min(mw.field[k], amt);
    mw.field[k] -= take; return take;
  }
  function updateField(mw, world, dtBio) {
    const N = mw.FN, f = mw.field, cell = mw.cell;
    const base = PR.clamp(0.2 + Math.log10(1 + (world.aq.GLU[cell] + world.aq.AA[cell]) * 1e4) * 0.2, 0.1, 1);
    const relax = 1 - Math.exp(-dtBio / 600);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let src = base;
      const x = (i + 0.5) / N * mw.W, y = (j + 0.5) / N * mw.H;
      for (const v of mw.vents) { // plumes: H2 and sulfide-rich water from the chimneys
        const dx = wrapD(x - pos(mw, v.x, 'x'), mw.W), dy = wrapD(y - pos(mw, v.y, 'y'), mw.H);
        src += 2.5 * Math.exp(-(dx * dx + dy * dy) / (2 * Math.max(v.r * 4, mw.W * 0.08) ** 2));
      }
      const k = j * N + i;
      f[k] += (src - f[k]) * relax;
    }
    // a light blur stands in for diffusion
    const g = Float32Array.from(f);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      f[k] = 0.6 * g[k] + 0.1 * (g[j * N + (i + 1) % N] + g[j * N + (i + N - 1) % N] + g[((j + 1) % N) * N + i] + g[((j + N - 1) % N) * N + i]);
    }
  }

  // ---------- prebiotic vesicles and marine snow ----------
  function updateVesicles(mw, world, dtBio, dtMove) {
    const cell = mw.cell, lip = world.aq.LIP[cell], rna = world.aq.RNA[cell], rng = mw.rng;
    const ocean = world.height[cell] < 0 || world.precip[cell] > 0.04;
    // fatty acids above their critical concentration self-assemble into bilayer vesicles
    // (fewer once living cells are around to eat the fatty acids)
    const lifeHere = mw.agents.some((a) => a.stage === 'alive');
    const want = ocean ? Math.round(PR.clamp(Math.log10(1 + lip * 1e5) * (lifeHere ? 2 : 5), 0, MAX_VESICLES)) : 0;
    const vs = mw.vesicles;
    if (vs.length < want && rng.chance(Math.min(1, dtBio / 60))) {
      const r = PR.clamp(rng.range(0.1, 1.2) * 1e-6, mw.mpp * 2, mw.W * 0.03);
      vs.push({ x: rng.range(0, mw.W), y: rng.range(0, mw.H), r, grow: 0, rna: rng.poisson(Math.min(6, rna * 1e6)), phase: rng.range(0, TAU), stage: 0, t: 0 });
    }
    for (let k = vs.length - 1; k >= 0; k--) {
      const v = vs[k];
      v.t += dtBio;
      const D = KT / (6 * Math.PI * ETA * v.r), step = Math.sqrt(2 * D * dtMove);
      v.x = (v.x + rng.normal() * step + mw.W) % mw.W; v.y = (v.y + rng.normal() * step + mw.H) % mw.H;
      // growth by taking up fatty acids; RNA strands get trapped inside
      // growth by taking up fatty acids (a few tenths of a µm per hour at most)
      v.r = Math.min(2.5e-6, v.r + dtBio * 5e-11 * Math.min(1, lip * 1e4));
      if (rng.chance(Math.min(1, dtBio * 1e-4 * Math.min(1, rna * 1e6)))) v.rna++;
      // big ones bud in two; hot or dry water bursts them
      if (v.r > 1.8e-6 && rng.chance(Math.min(1, dtBio / 1800))) {
        v.r /= Math.SQRT2;
        vs.push({ x: v.x + v.r, y: v.y, r: v.r, grow: 0, rna: Math.floor(v.rna / 2), phase: rng.range(0, TAU), stage: 0, t: 0 });
        v.rna -= Math.floor(v.rna / 2);
      }
      if (v.stage === 0 && (world.T[cell] > 360 || rng.chance(Math.min(1, dtBio / (3 * 86400))))) { v.stage = 1; v.t = 0; }
      if (v.stage === 1 && v.t > 1.5 * Math.max(1, dtBio)) vs.splice(k, 1);
      if (vs.length > MAX_VESICLES) vs.shift();
    }
  }
  function addFlake(mw, x, y, r) { if (mw.flakes.length < MAX_FLAKES) mw.flakes.push({ x, y, r, life: 1 }); }

  // ---------- one step ----------
  // simSeconds: how much simulated time passed this frame. Movement is shown at most at 2× real
  // speed (a time-lapse); growth, division and death use the full simulated time, up to a cap
  // beyond which populations simply follow the planet model.
  function step(mw, world, simSeconds, realSeconds, sun) {
    if (mw.cell < 0) return;
    mw.light = sun === undefined ? 1 : sun; // daylight at this place and hour
    const dtMove = Math.min(simSeconds, realSeconds * 2, 0.1);
    const dtBio = Math.min(simSeconds, 3600 * 6);
    mw.t += dtMove;
    updateField(mw, world, Math.max(dtBio, dtMove));
    updateVesicles(mw, world, Math.max(dtBio, dtMove), dtMove);
    mw.syncT -= realSeconds;
    if (mw.syncT <= 0) {
      balance(mw, world, dtBio); mw.syncT = 0.25;
      const L = world.life; // is there unresolved small prey in this place?
      mw.smallPrey = !!(L && L.demes.some((d) => d.cell === mw.cell && d.B > 1e3 && d.ph.size < mw.mpp * 1.2));
    }
    const rng = mw.rng, A = mw.agents, n = A.length;
    const Tcell = world.T[mw.cell], land = world.height[mw.cell] >= 0;
    // spatial hash for neighbours
    const cellSz = Math.max(mw.W / 16, 1e-9), hash = new Map();
    for (const a of A) { if (a.stage === 'dead') continue; const k = Math.floor(a.x / cellSz) + ',' + Math.floor(a.y / cellSz); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(a); }
    const near = (a, R) => {
      const out = [], r = Math.ceil(R / cellSz), cx = Math.floor(a.x / cellSz), cy = Math.floor(a.y / cellSz), nx = Math.ceil(mw.W / cellSz), ny = Math.ceil(mw.H / cellSz);
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        const l = hash.get((((cx + i) % nx) + nx) % nx + ',' + ((((cy + j) % ny) + ny) % ny));
        if (l) for (const b of l) if (b !== a) out.push(b);
      }
      return out;
    };
    const born = [];
    for (const a of A) {
      a.stageT += dtMove;
      if (a.stage === 'dead') continue;
      if (a.stage === 'dying') { if (a.stageT > 1.2) { a.stage = 'dead'; addFlake(mw, a.x, a.y, a.ph.size * 0.3); } continue; }
      if (a.stage === 'eaten') { if (a.stageT > 0.6) a.stage = 'dead'; continue; }
      if (a.stage === 'born' && a.stageT > 0.8) a.stage = 'alive';
      const ph = a.ph, g = a.g, s = ph.size * a.scale, r = s / 2;
      a.age += dtBio;
      // ----- senses and decisions -----
      let goalX = 0, goalY = 0, want = 0;
      const senseR = s * (3 + 25 * ph.sense) + (ph.multicell ? s * 4 : 0);
      if (ph.diet === 'predator') {
        if (!a.prey || a.prey.stage !== 'alive' && a.prey.stage !== 'born') {
          a.prey = null;
          let best = 0;
          for (const b of near(a, senseR)) {
            if (b.stage !== 'alive' || b.sp === a.sp) continue;
            const ratio = Math.log10(b.ph.size / ph.size);
            const m = Math.exp(-(((ratio - ph.preyPeak) / 0.6) ** 2)) * (1 - 0.6 * b.ph.armor);
            if (m > best && m > 0.15) { best = m; a.prey = b; }
          }
        }
        if (a.prey) { goalX = wrapD(a.prey.x - a.x, mw.W); goalY = wrapD(a.prey.y - a.y, mw.H); want = 1; }
      }
      // prey keep away from hunters they can sense
      if (ph.motility > 0.05) for (const b of near(a, senseR * 0.7)) {
        if (b.ph.diet === 'predator' && b.stage === 'alive' && b.sp !== a.sp && b.ph.size > ph.size * 1.5) {
          goalX -= wrapD(b.x - a.x, mw.W) * 3; goalY -= wrapD(b.y - a.y, mw.H) * 3; want = 1; a.flee = 1;
        }
      }
      // ----- feeding and energy -----
      const T2 = doublingTime(ph) / Math.max(0.05, (world.life && demePerf(world, a.demeId)) || 0.5);
      let gain = 0;
      if (ph.diet === 'photosynthesiser') gain = Math.min(1.5, world.light[mw.cell] * 2) * mw.light;
      else if (ph.diet !== 'predator') { // uptake saturates with concentration and depletes the water around the cell
        const c = fieldAt(mw, a.x, a.y);
        gain = 1.6 * c / (c + 0.4);
        fieldEat(mw, a.x, a.y, gain * dtBio / T2 * 0.02);
      }
      if (ph.diet === 'decomposer') for (const f of mw.flakes) { const dx = wrapD(f.x - a.x, mw.W), dy = wrapD(f.y - a.y, mw.H); if (dx * dx + dy * dy < (r * 3) ** 2) { f.life -= dtBio / 600; gain += 1; } }
      const growth = Math.LN2 / T2;
      a.energy += (gain * growth * 1.3 - growth * 0.35) * dtBio;
      if (ph.diet === 'predator') {
        a.energy -= growth * 0.25 * dtBio;
        // grazing on prey too small to see at this zoom (bacteria for a ciliate)
        if (mw.smallPrey) a.energy += growth * 0.9 * dtBio;
      }
      // ----- reproduction -----
      if (a.energy >= 2 && A.length + born.length < MAX_AGENTS) {
        a.energy = 1; a.scale = 0.8;
        const ang = a.head + Math.PI / 2, d = r * 0.9;
        const child = newAgent(mw, { id: a.demeId, sp: a.sp, g: currentGenome(world, a), ph: currentPhenotype(world, a) }, (a.x + Math.cos(ang) * d + mw.W) % mw.W, (a.y + Math.sin(ang) * d + mw.H) % mw.H, 1, true);
        child.head = a.head; child.scale = 0.8; a.x = (a.x - Math.cos(ang) * d + mw.W) % mw.W; a.y = (a.y - Math.sin(ang) * d + mw.H) % mw.H;
        a.divT = 0; child.divT = 0; born.push(child);
      } else if (a.energy >= 2) a.energy = 1.9;
      a.scale = Math.min(1, a.scale + dtBio / T2 * 0.3);
      if (a.divT !== undefined) { a.divT += dtMove; if (a.divT > 1) a.divT = undefined; }
      if (a.energy <= 0) { kill(a, 'starved'); continue; }
      if (Tcell > g.t.tOpt + g.t.tWidth * 2.5 && rng.chance(Math.min(1, dtBio / 60))) { kill(a, 'heat'); continue; }
      // ----- movement -----
      const activity = g.t.motility;
      const v0 = ph.speed * (0.25 + 0.75 * activity) * (a.stage === 'born' ? 0.6 : 1);
      if (!ph.multicell) {
        // low Reynolds number: no inertia; Brownian rotation; run-and-tumble or steering
        const Dr = KT / (8 * Math.PI * ETA * r * r * r);
        a.head += rng.normal() * Math.sqrt(2 * Dr * dtMove);
        const c = fieldAt(mw, a.x, a.y);
        if (want) a.head = steer(a.head, Math.atan2(goalY, goalX), 3 * dtMove);
        else if (g.b.flag && !ph.euk) {
          // run-and-tumble: runs last longer while the food concentration is rising
          a.run -= dtMove * (c > a.lastC ? 0.4 : 1.5);
          if (a.run <= 0) { a.head += rng.normal() * 1.2; a.run = rng.range(0.3, 1.5); a.tumble = 0.12; }
        } else if (ph.euk && c < a.lastC) a.head += rng.normal() * dtMove * 2; // biased random walk
        a.lastC = c;
        let v = v0; if (a.tumble > 0) { a.tumble -= dtMove; v *= 0.1; }
        const D = KT / (6 * Math.PI * ETA * r);
        const bstep = Math.sqrt(2 * D * dtMove);
        a.vx = Math.cos(a.head) * v; a.vy = Math.sin(a.head) * v;
        a.x += a.vx * dtMove + rng.normal() * bstep; a.y += a.vy * dtMove + rng.normal() * bstep;
      } else {
        // animals: thrust against quadratic drag, turning toward goals, wandering otherwise
        if (want) a.head = steer(a.head, Math.atan2(goalY, goalX), 2.5 * dtMove);
        else { a.turn += rng.normal() * dtMove * 0.8; a.turn *= Math.exp(-dtMove); a.head += a.turn * dtMove; }
        const speedGoal = v0 * (want ? 1 : 0.35 + 0.2 * Math.sin(mw.t * 0.3 + a.seed * 9));
        const tau = 0.3 + s * 2; // larger bodies take longer to speed up
        const vx = Math.cos(a.head) * speedGoal, vy = Math.sin(a.head) * speedGoal;
        a.vx += (vx - a.vx) * Math.min(1, dtMove / tau); a.vy += (vy - a.vy) * Math.min(1, dtMove / tau);
        a.x += a.vx * dtMove; a.y += a.vy * dtMove;
      }
      a.x = ((a.x % mw.W) + mw.W) % mw.W; a.y = ((a.y % mw.H) + mw.H) % mw.H;
      const spd = Math.hypot(a.vx, a.vy);
      a.gait += spd * dtMove / Math.max(1e-12, s) * TAU * 0.5; // legs and fins cycle with distance covered
      a.phase += dtMove * (6 + 30 * Math.min(1, spd / Math.max(1e-12, s)));
      a.mouth = Math.max(0, a.mouth - dtMove * 2);
      // ----- catching prey -----
      if (a.prey) {
        const b = a.prey, dx = wrapD(b.x - a.x, mw.W), dy = wrapD(b.y - a.y, mw.H), d = Math.hypot(dx, dy);
        if (d < (s + b.ph.size * b.scale) * 0.5) {
          a.mouth = 1;
          if (rng.chance(0.6 * (1 - b.ph.armor * 0.6))) { b.stage = 'eaten'; b.stageT = 0; b.eatenBy = a; a.energy += 0.8 * Math.pow(b.ph.size / ph.size, 1.5) * 10 + 0.3; }
          a.prey = null;
        }
      }
      // ----- soft contact: bodies don't overlap much -----
      for (const b of near(a, s)) {
        if (b.stage !== 'alive' && b.stage !== 'born') continue;
        const dx = wrapD(b.x - a.x, mw.W), dy = wrapD(b.y - a.y, mw.H), d = Math.hypot(dx, dy) || 1e-12, min = (s + b.ph.size * b.scale) * 0.4;
        if (d < min) { const push = (min - d) * 0.5 * (b.ph.size >= ph.size ? 1 : 0.3); a.x -= dx / d * push; a.y -= dy / d * push; }
      }
      void land;
    }
    for (const c of born) A.push(c);
    for (let k = mw.flakes.length - 1; k >= 0; k--) {
      const f = mw.flakes[k];
      f.life -= dtBio / (3600 * 12); f.y = (f.y + dtMove * Math.min(5e-5, f.r * 2) + mw.H) % mw.H; // marine snow sinks slowly
      if (f.life <= 0) mw.flakes.splice(k, 1);
    }
    if (rng.chance(0.02)) mw.agents = A.filter((a) => a.stage !== 'dead');
    if (mw.track && mw.track.stage === 'dead') mw.track = null;
  }
  function steer(h, goal, rate) { const d = ((goal - h + Math.PI * 3) % TAU) - Math.PI; return h + PR.clamp(d, -rate, rate); }
  function demePerf(world, id) { const d = world.life.demes.find((e) => e.id === id); return d ? d.perf : 0.3; }
  function currentGenome(world, a) { const d = world.life && world.life.demes.find((e) => e.id === a.demeId); return d ? d.g : a.g; }
  function currentPhenotype(world, a) { const d = world.life && world.life.demes.find((e) => e.id === a.demeId); return d ? d.ph : a.ph; }

  // Patch coordinates of an agent → camera-relative metres (nearest periodic image).
  function rel(mw, a, camX, camY) {
    return [wrapD(a.x - pos(mw, camX, 'x'), mw.W), wrapD(a.y - pos(mw, camY, 'y'), mw.H)];
  }

  PR.micro = { create, sync, step, rel, doublingTime, targets, wrapD, pos };
})(typeof window !== 'undefined' ? window : globalThis);
