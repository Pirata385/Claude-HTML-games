// Scrawl — powers. Every power is Emission × Trajectory × Payload × Modifiers, rolled from a
// seed within a rarity budget. Trajectories are real curves (spirals, roses, lemniscates,
// Lissajous figures, cycloids, attractors...) or physical laws (gravity, pursuit, Brownian
// motion, Lévy flights); payloads change the world (craters, gravity wells, black holes,
// heat, frost, current, acid, transmutation, resonance, slowed time...). The formula shown to
// the player is the one that moves the projectile.
(function () {
  'use strict';
  const G = window.G;
  const M = G.M, S = G.S;
  const PF = G.PF;
  const D = () => G.Destroy;
  const f1 = (v) => (Math.round(v * 10) / 10).toString();
  const f2 = (v) => (Math.round(v * 100) / 100).toString();
  const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // 137.5°

  G.RARITY = [
    { id: 'common', name: 'Common', budget: 1, weight: 55, col: '#d6d0c4', mods: 0 },
    { id: 'rare', name: 'Rare', budget: 1.55, weight: 28, col: '#6fb4ff', mods: 1 },
    { id: 'epic', name: 'Epic', budget: 2.3, weight: 12, col: '#c27cff', mods: 1 },
    { id: 'legendary', name: 'Legendary', budget: 3.3, weight: 4.5, col: '#ffb340', mods: 2 },
    { id: 'holy', name: 'Holy', budget: 4.6, weight: 0.5, col: '#fff2b0', mods: 3 },
  ];
  const RAR = {};
  for (const r of G.RARITY) RAR[r.id] = r;

  // ---------- trajectories ----------
  // param: pos(t, P, s, v) -> [u, v] in the aim frame (u forward, v sideways).
  // phys: init(pr) / step(pr, dt, game) integrate world-space position.
  const T = (G.TRAJ = {
    straight: {
      name: 'Ray', kind: 'param', speed: [210, 300],
      params: () => ({}),
      pos: (t, P, s, v) => [v * t, 0],
      formula: (P, v) => `x(t) = ${Math.round(v)}·t`,
    },
    sine: {
      name: 'Sine Wave', kind: 'param', speed: [170, 250],
      params: (r) => ({ A: r.range(5, 14), w: r.range(9, 17) }),
      pos: (t, P, s, v) => [v * t, P.A * Math.sin(P.w * t + s.phase) * s.sign],
      formula: (P) => `y = ${f1(P.A)}·sin(${f1(P.w)}t)`,
    },
    archimedes: {
      name: 'Archimedean Spiral', kind: 'param', speed: [150, 220],
      params: (r) => ({ a: r.range(2, 5), b: r.range(2.6, 5.5), w: r.range(7, 11), drift: r.range(0.4, 0.7) }),
      pos: (t, P, s, v) => { const th = P.w * t, rr = P.a + P.b * th; return [P.drift * v * t + rr * Math.cos(th + s.phase), rr * Math.sin(th + s.phase) * s.sign]; },
      formula: (P) => `r(θ) = ${f1(P.a)} + ${f1(P.b)}θ`,
    },
    logspiral: {
      name: 'Logarithmic Spiral', kind: 'param', speed: [150, 220],
      params: (r) => ({ a: r.range(2, 4), b: r.range(0.12, 0.2), w: r.range(5.5, 8), drift: r.range(0.35, 0.6) }),
      pos: (t, P, s, v) => { const th = Math.min(P.w * t, 16), rr = Math.min(P.a * Math.exp(P.b * th), 140); return [P.drift * v * t + rr * Math.cos(th + s.phase), rr * Math.sin(th + s.phase) * s.sign]; },
      formula: (P) => `r(θ) = ${f1(P.a)}·e^(${f2(P.b)}θ)`,
    },
    rose: {
      name: 'Rose', kind: 'param', speed: [140, 210],
      params: (r) => ({ R: r.range(14, 26), k: r.pick([2, 3, 4, 5, 6]), w: r.range(2.6, 4.6), drift: r.range(0.4, 0.7) }),
      pos: (t, P, s, v) => { const th = P.w * t + s.phase, rr = P.R * Math.cos(P.k * th); return [P.drift * v * t + rr * Math.cos(th), rr * Math.sin(th) * s.sign]; },
      formula: (P) => `r(θ) = ${f1(P.R)}·cos(${P.k}θ)`,
    },
    lemniscate: {
      name: 'Lemniscate', kind: 'param', speed: [150, 220],
      params: (r) => ({ a: r.range(16, 28), w: r.range(4, 7), drift: r.range(0.45, 0.75) }),
      pos: (t, P, s, v) => {
        const q = P.w * t + s.phase, d = 1 + Math.sin(q) * Math.sin(q);
        return [P.drift * v * t + (P.a * Math.cos(q)) / d - P.a * Math.cos(s.phase) / (1 + Math.sin(s.phase) ** 2), ((P.a * Math.sin(q) * Math.cos(q)) / d) * s.sign];
      },
      formula: (P) => `(x²+y²)² = ${Math.round(P.a)}²(x²−y²)`,
    },
    lissajous: {
      name: 'Lissajous Figure', kind: 'param', speed: [150, 220],
      params: (r) => { const a = r.int(1, 4); let b = r.int(1, 5); if (b === a) b = a + 1; return { A: r.range(10, 22), B: r.range(10, 22), a, b, w: r.range(2.6, 4.2), d: r.pick([0, Math.PI / 4, Math.PI / 2]), drift: r.range(0.45, 0.75) }; },
      pos: (t, P, s, v) => [P.drift * v * t + P.A * (Math.sin(P.a * P.w * t + P.d + s.phase) - Math.sin(P.d + s.phase)), P.B * Math.sin(P.b * P.w * t) * s.sign],
      formula: (P) => `x = ${Math.round(P.A)}·sin(${P.a}t+δ), y = ${Math.round(P.B)}·sin(${P.b}t)`,
    },
    cycloid: {
      name: 'Cycloid', kind: 'param', speed: [160, 230],
      params: (r) => ({ r: r.range(5, 11) }),
      pos: (t, P, s, v) => { const th = (v / P.r) * t; return [P.r * (th - Math.sin(th)), -P.r * (1 - Math.cos(th)) * s.sign]; },
      formula: (P) => `x = ${f1(P.r)}(θ − sin θ), y = ${f1(P.r)}(1 − cos θ)`,
    },
    parabola: {
      name: 'Parabola', kind: 'phys', speed: [230, 330],
      params: (r) => ({ g: r.range(220, 480) }),
      init: (pr, P) => { pr.vx = Math.cos(pr.ang) * pr.v; pr.vy = Math.sin(pr.ang) * pr.v; },
      step: (pr, dt, game, P) => { pr.vy += P.g * dt; pr.x += pr.vx * dt; pr.y += pr.vy * dt; },
      sample: (t, P, v) => [v * t, 0.5 * P.g * t * t],
      formula: (P) => `y = v₀t − ½·${Math.round(P.g)}t²`,
    },
    boomerang: {
      name: 'Boomerang', kind: 'param', speed: [220, 300],
      params: (r) => ({ A: r.range(10, 26), T: r.range(0.9, 1.4) }),
      pos: (t, P, s, v) => { const a = (2 * v) / P.T; return [v * t - 0.5 * a * t * t, P.A * Math.sin((Math.PI * t) / P.T) * s.sign]; },
      formula: (P, v) => `x(t) = v·t − ½·${Math.round((2 * v) / P.T)}·t²`,
      lifeFix: (P) => P.T * 1.9,
    },
    helix: {
      name: 'Double Helix', kind: 'param', speed: [170, 240], pairs: true,
      params: (r) => ({ A: r.range(6, 13), w: r.range(9, 16) }),
      pos: (t, P, s, v) => [v * t, P.A * Math.sin(P.w * t) * s.sign],
      formula: (P) => `y = ±${f1(P.A)}·sin(${f1(P.w)}t)`,
    },
    brownian: {
      name: 'Brownian Swarm', kind: 'phys', speed: [140, 210],
      params: (r) => ({ sigma: r.range(5, 9) }),
      init: (pr) => { pr.vx = Math.cos(pr.ang) * pr.v; pr.vy = Math.sin(pr.ang) * pr.v; },
      step: (pr, dt, game, P) => {
        const g = (pr.rng.next() + pr.rng.next() + pr.rng.next() - 1.5) * 2;
        const a = Math.atan2(pr.vy, pr.vx) + g * P.sigma * Math.sqrt(dt) * 0.35;
        pr.vx = Math.cos(a) * pr.v; pr.vy = Math.sin(a) * pr.v;
        pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      },
      formula: (P) => `dX = μ·dt + ${f1(P.sigma)}·dW`,
    },
    pursuit: {
      name: 'Pursuit Curve', kind: 'phys', speed: [170, 240],
      params: (r) => ({ k: r.range(3.5, 7) }),
      init: (pr) => { pr.vx = Math.cos(pr.ang) * pr.v; pr.vy = Math.sin(pr.ang) * pr.v; },
      step: (pr, dt, game, P) => {
        let th = Math.atan2(pr.vy, pr.vx);
        const tg = game ? G.Powers.nearestFoe(game, pr.x, pr.y, pr.team, 220) : null;
        if (tg) th += P.k * Math.sin(Math.atan2(tg.cy - pr.y, tg.cx - pr.x) - th) * dt;
        pr.vx = Math.cos(th) * pr.v; pr.vy = Math.sin(th) * pr.v;
        pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      },
      formula: (P) => `dθ/dt = ${f1(P.k)}·sin(φ − θ)`,
    },
    levy: {
      name: 'Lévy Flight', kind: 'phys', speed: [200, 280],
      params: (r) => ({ alpha: r.range(1.3, 2.1), turn: r.range(0.5, 1.3) }),
      init: (pr) => { pr.vx = Math.cos(pr.ang) * pr.v; pr.vy = Math.sin(pr.ang) * pr.v; pr.seg = 12; },
      step: (pr, dt, game, P) => {
        pr.seg -= pr.v * dt;
        if (pr.seg <= 0) {
          pr.seg = Math.min(160, 8 * Math.pow(1 - pr.rng.next() * 0.999, -1 / P.alpha));
          const a = Math.atan2(pr.vy, pr.vx) + (pr.rng.next() - 0.5) * 2 * P.turn;
          pr.vx = Math.cos(a) * pr.v; pr.vy = Math.sin(a) * pr.v;
        }
        pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      },
      formula: (P) => `P(ℓ) ∝ ℓ^−${f1(P.alpha)}`,
    },
    lorenz: {
      name: 'Lorenz Attractor', kind: 'param', speed: [120, 180],
      params: (r) => ({ k: r.range(0.7, 1.2), rho: r.pick([28, 28, 24, 32]), drift: r.range(0.35, 0.6) }),
      pos: (t, P, s, v) => {
        if (!s.lz) { s.lz = [1 + s.phase * 0.1, 1, 1]; s.lt = 0; }
        const h = 0.004;
        while (s.lt < t * 1.6) {
          const [x, y, z] = s.lz;
          s.lz = [x + 10 * (y - x) * h, y + (x * (P.rho - z) - y) * h, z + (x * y - (8 / 3) * z) * h];
          s.lt += h;
        }
        return [P.drift * v * t + s.lz[0] * P.k * 1.6, (s.lz[2] - P.rho + 1) * P.k * 1.1 * s.sign];
      },
      formula: (P) => `ẋ = 10(y − x), ẏ = x(${P.rho} − z) − y, ż = xy − 8z/3`,
    },
    phyllotaxis: {
      name: 'Phyllotaxis', kind: 'param', speed: [120, 180], fan: true,
      params: (r) => ({ c: r.range(0.8, 1.2) }),
      pos: (t, P, s, v) => { const a = s.n * GOLDEN, k = P.c * Math.sqrt((s.n + 1) / Math.max(1, s.N)); return [Math.cos(a) * v * t * k + v * t * 0.35, Math.sin(a) * v * t * k]; },
      formula: () => 'θₙ = n·137.5°, r = c·√n',
    },
    lightning: {
      name: 'Fulgurite', kind: 'bolt', speed: [300, 300],
      params: (r) => ({ jag: r.range(0.35, 0.6), branches: r.int(2, 5) }),
      formula: () => 'F → F[+F]F[−F]F',
    },
  });

  // ---------- emissions ----------
  const E = (G.EMISSIONS = {
    single: { name: '', count: () => 1, cd: 0.32, mana: 1 },
    fan: { name: 'Fan', count: (r) => r.int(3, 6), cd: 0.55, mana: 1.1, spread: (r) => r.range(0.3, 0.8) },
    ring: { name: 'Ring', count: (r) => r.int(6, 14), cd: 0.9, mana: 1.25 },
    beam: { name: 'Beam', count: () => 1, cd: 0.05, mana: 1.3, beam: true },
    burst: { name: 'Salvo', count: (r) => r.int(3, 6), cd: 0.75, mana: 1.1 },
    rain: { name: 'Rain', count: (r) => r.int(4, 9), cd: 1.0, mana: 1.2 },
    wave: { name: 'Wave', count: (r) => r.int(7, 11), cd: 0.8, mana: 1.2, spread: () => 1.1 },
    fractal: { name: 'Fractal', count: () => 1, cd: 0.6, mana: 1.15 },
    orbit: { name: 'Orbit', count: (r) => r.int(2, 5), cd: 1.6, mana: 1.4 },
    mine: { name: 'Mine', count: (r) => r.int(1, 3), cd: 0.8, mana: 1.1 },
    construct: { name: 'Engine', count: () => 1, cd: 2.2, mana: 1.8 },
  });

  // ---------- payloads ----------
  // apply(game, x, y, c): c = { P, src, team, dmg, k (intensity), ang, target }
  function hurtArea(game, x, y, r, c, type, knock, opts) {
    for (const cr of game.creatures) {
      if (cr.dead || (cr.team === c.team && cr !== c.src)) continue;
      const self = cr === c.src;
      if (self && !(opts && opts.self)) continue;
      const d = Math.hypot(cr.cx - x, cr.cy - y);
      const rr = r + Math.max(cr.bw, cr.bb - cr.bt) * 0.5;
      if (d > rr) continue;
      const fall = 1 - (d / rr) * 0.6;
      const kx = ((cr.cx - x) / (d || 1)) * knock * fall, ky = ((cr.cy - y) / (d || 1)) * knock * fall - knock * 0.25;
      cr.hurt(c.dmg * c.k * fall * (self ? 0.25 : 1), { x: cr.cx + (x - cr.cx) * 0.5, y: cr.cy + (y - cr.cy) * 0.5, kx, ky, type, radius: Math.min(5, 1 + r * 0.15), source: c.src, noKnock: knock <= 0 });
    }
  }
  function sparks(game, x, y, col, n, sp) {
    const P = game.particles;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * G.TAU, s = (0.3 + Math.random()) * (sp || 90);
      P.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, col, 0, 0.2 + Math.random() * 0.4, 0.2, PF.GLOW | PF.DRAG);
    }
  }
  const MAT_EMIT = { water: M.WATER, lava: M.LAVA, sand: M.SAND, oil: M.OIL, slime: M.SLIME };
  const TRANSMUTE_TO = [['Sand', M.SAND], ['Water', M.WATER], ['Gold', M.GOLD], ['Crystal', M.CRYSTAL], ['Ice', M.ICE], ['Slime', M.SLIME], ['Ash', M.ASH], ['Glass', M.GLASS], ['Bone', M.BONE]];
  const PAY = (G.PAYLOADS = {
    explode: {
      adj: 'Explosive', col: '#ffb347', type: 'physical', radius: 7, mana: 1.15, weight: 3,
      formula: () => 'E = ½mv²',
      apply(game, x, y, c) {
        const r = c.P.stats.radius * (c.k < 1 ? 0.45 + 0.55 * c.k : 1);
        D().explode(game.world, game.particles, x, y, r, 26 + 16 * c.P.budget);
        hurtArea(game, x, y, r * 1.5, c, 'physical', 160 + r * 12, { self: c.k >= 1 });
        if (c.k >= 0.5) { game.shake(Math.min(9, r * 0.6)); game.emit('boom', { x, y, r }); }
      },
    },
    fire: {
      adj: 'Incandescent', col: '#ff7a2a', type: 'fire', radius: 6, mana: 1, weight: 3,
      formula: () => 'Q = mcΔT',
      apply(game, x, y, c) {
        const r = c.P.stats.radius * (0.5 + 0.5 * Math.min(1, c.k));
        D().heat(game.world, x, y, r, 1 + c.P.budget * 0.7);
        hurtArea(game, x, y, r, c, 'fire', 40);
        for (const cr of game.creatures) if (!cr.dead && cr.team !== c.team && Math.hypot(cr.cx - x, cr.cy - y) < r + cr.bw * 0.5) cr.burning = Math.max(cr.burning, 1 + 2.5 * c.k);
        sparks(game, x, y, G.rgb(255, 140, 40), 6 + 10 * c.k, 80);
      },
    },
    ice: {
      adj: 'Glacial', col: '#a3e4ef', type: 'ice', radius: 7, mana: 1, weight: 2.5,
      formula: () => 'dT/dt = −k(T − T₀)',
      apply(game, x, y, c) {
        const r = c.P.stats.radius * (0.5 + 0.5 * Math.min(1, c.k)) * 1.2;
        D().freeze(game.world, x, y, r);
        hurtArea(game, x, y, r, c, 'ice', 30);
        for (const cr of game.creatures) if (!cr.dead && cr.team !== c.team && Math.hypot(cr.cx - x, cr.cy - y) < r + cr.bw * 0.5) { cr.frozen = Math.max(cr.frozen, (cr.boss ? 0.3 : 1.1) * Math.min(1.5, c.k)); cr.slowed = Math.max(cr.slowed, 3); }
        sparks(game, x, y, G.rgb(200, 240, 255), 8 * c.k + 4, 60);
      },
    },
    lightning: {
      adj: 'Galvanic', col: '#c9b8ff', type: 'lightning', radius: 5, mana: 1.1, weight: 2.5,
      formula: () => 'V = I·R',
      apply(game, x, y, c) {
        hurtArea(game, x, y, c.P.stats.radius, c, 'lightning', 60);
        if (c.k >= 0.5) {
          // chain to nearby foes
          let from = { x, y };
          const hit = new Set(c.target ? [c.target] : []);
          for (let n = 0; n < 2 + Math.round(c.P.budget); n++) {
            const tg = G.Powers.nearestFoe(game, from.x, from.y, c.team, 80, hit);
            if (!tg) break;
            hit.add(tg);
            game.bolts.push({ pts: G.Powers.jagged(from.x, from.y, tg.cx, tg.cy, 0.4, null), life: 0.18, col: c.P.col });
            tg.hurt(c.dmg * 0.6 * c.k, { x: tg.cx, y: tg.cy, type: 'lightning', radius: 2, source: c.src });
            from = { x: tg.cx, y: tg.cy };
          }
          // current runs through water and metal
          const cells = D().conduct(game.world, x, y, 500);
          if (cells.length) {
            for (let i = 0; i < Math.min(cells.length, 30); i++) { const p = cells[(Math.random() * cells.length) | 0]; game.particles.spawn(p[0], p[1], 0, -20, G.rgb(220, 210, 255), 0, 0.15, 0, PF.GLOW); }
            const xs = cells.map((p) => p[0]), ys = cells.map((p) => p[1]);
            const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
            for (const cr of game.creatures) if (!cr.dead && cr.liquid && cr.cx >= x0 - 4 && cr.cx <= x1 + 4 && cr.cy >= y0 - 8 && cr.cy <= y1 + 8) cr.hurt(c.dmg * 0.8 * c.k, { type: 'lightning', env: true });
          }
        }
        sparks(game, x, y, G.rgb(220, 210, 255), 8, 140);
      },
    },
    acid: {
      adj: 'Corrosive', col: '#9cff60', type: 'acid', radius: 6, mana: 1, weight: 2,
      formula: () => 'pH = −log[H⁺]',
      apply(game, x, y, c) {
        const r = c.P.stats.radius;
        D().spray(game.world, x, y, r * 0.7, M.ACID, Math.round((8 + 8 * c.P.budget) * c.k));
        hurtArea(game, x, y, r, c, 'acid', 30);
      },
    },
    water: {
      adj: 'Tidal', col: '#4fa0ff', type: 'physical', radius: 6, mana: 0.8, weight: 1.5, mat: 'water',
      formula: () => 'ρ = 1000 kg/m³',
      apply(game, x, y, c) { D().spray(game.world, x, y, c.P.stats.radius, M.WATER, Math.round((25 + 20 * c.P.budget) * c.k)); hurtArea(game, x, y, c.P.stats.radius, c, 'physical', 120); },
    },
    lava: {
      adj: 'Molten', col: '#ff5a1a', type: 'fire', radius: 5, mana: 1.3, weight: 1.2, mat: 'lava',
      formula: () => 'T = 1200 °C',
      apply(game, x, y, c) {
        D().spray(game.world, x, y, c.P.stats.radius * 0.8, M.LAVA, Math.round((10 + 10 * c.P.budget) * c.k));
        hurtArea(game, x, y, c.P.stats.radius, c, 'fire', 40);
        for (const cr of game.creatures) if (!cr.dead && cr.team !== c.team && Math.hypot(cr.cx - x, cr.cy - y) < c.P.stats.radius + cr.bw * 0.5) cr.burning = Math.max(cr.burning, 3);
      },
    },
    sand: {
      adj: 'Arenaceous', col: '#e8c66a', type: 'physical', radius: 7, mana: 0.7, weight: 1.2, mat: 'sand',
      formula: () => 'θ_repose ≈ 34°',
      apply(game, x, y, c) { D().spray(game.world, x, y, c.P.stats.radius, M.SAND, Math.round((25 + 20 * c.P.budget) * c.k)); hurtArea(game, x, y, c.P.stats.radius, c, 'physical', 80); },
    },
    oil: {
      adj: 'Oleaginous', col: '#7a5a3a', type: 'physical', radius: 6, mana: 0.7, weight: 1, mat: 'oil',
      formula: () => 'ρ_oil < ρ_water',
      apply(game, x, y, c) { D().spray(game.world, x, y, c.P.stats.radius, M.OIL, Math.round((20 + 18 * c.P.budget) * c.k)); hurtArea(game, x, y, c.P.stats.radius, c, 'physical', 40); for (const cr of game.creatures) if (!cr.dead && cr.team !== c.team && Math.hypot(cr.cx - x, cr.cy - y) < c.P.stats.radius + 8) cr.slowed = Math.max(cr.slowed, 2); },
    },
    slime: {
      adj: 'Viscous', col: '#5aa84a', type: 'acid', radius: 6, mana: 0.8, weight: 1, mat: 'slime',
      formula: () => 'τ = η·(du/dy)',
      apply(game, x, y, c) { D().spray(game.world, x, y, c.P.stats.radius, M.SLIME, Math.round((18 + 16 * c.P.budget) * c.k)); hurtArea(game, x, y, c.P.stats.radius, c, 'acid', 20); for (const cr of game.creatures) if (!cr.dead && cr.team !== c.team && Math.hypot(cr.cx - x, cr.cy - y) < c.P.stats.radius + 8) cr.slowed = Math.max(cr.slowed, 3); },
    },
    transmute: {
      adj: 'Alchemical', col: '#ffd95a', type: 'physical', radius: 8, mana: 1.2, weight: 1.5,
      formula: (P) => `matter → ${P.payload.toName}`,
      apply(game, x, y, c) {
        const to = c.P.payload.to;
        D().transmute(game.world, x, y, c.P.stats.radius * (0.6 + 0.4 * Math.min(1, c.k)) * 1.3, (m) => (m && m !== to && G.STATE[m] !== S.GAS && G.STATE[m] !== S.FIRE && G.HARD[m] < 200 ? to : -1), 0.85);
        hurtArea(game, x, y, c.P.stats.radius, c, 'physical', 40);
        sparks(game, x, y, G.rgb(255, 220, 90), 10, 70);
      },
    },
    resonance: {
      adj: 'Resonant', col: '#ff9ad5', type: 'resonance', radius: 9, mana: 1.1, weight: 1.6,
      formula: (P) => `f = n·v/2L  (hardness ${P.payload.hmin}–${P.payload.hmax})`,
      apply(game, x, y, c) {
        D().resonance(game.world, game.particles, x, y, c.P.stats.radius * (0.5 + 0.7 * Math.min(1, c.k)), c.P.payload.hmin, c.P.payload.hmax);
        hurtArea(game, x, y, c.P.stats.radius, c, 'resonance', 50);
        if (c.k >= 0.5) game.rings.push({ x, y, r: 2, max: c.P.stats.radius * 1.6, life: 0.35, col: c.P.col });
      },
    },
    gravity: {
      adj: 'Gravitational', col: '#9a7cff', type: 'physical', radius: 8, mana: 1.3, weight: 2, field: true,
      formula: () => 'F = G·m₁m₂ / r²',
      apply(game, x, y, c) {
        hurtArea(game, x, y, c.P.stats.radius * 0.6, c, 'physical', 0);
        if (c.k >= 0.5) game.fields.push(G.Powers.makeField('gravity', x, y, c.P, c));
        else D().pull(game.world, game.particles, x, y, c.P.stats.radius * 2, 120, 4, false);
      },
    },
    repulse: {
      adj: 'Repulsive', col: '#7fe0ff', type: 'physical', radius: 8, mana: 1.1, weight: 1.8,
      formula: () => 'F = −k / r²',
      apply(game, x, y, c) {
        const r = c.P.stats.radius * 2.6;
        hurtArea(game, x, y, r, c, 'physical', 380 * Math.min(1.5, c.k + 0.3));
        D().pull(game.world, game.particles, x, y, r, -260, Math.round(30 * c.k), false);
        D().carve(game.world, game.particles, x, y, c.P.stats.radius * 0.6 * Math.min(1, c.k), 18, { debris: 0.8, speed: 220 });
        if (c.k >= 0.5) game.rings.push({ x, y, r: 3, max: r, life: 0.3, col: c.P.col });
      },
    },
    blackhole: {
      adj: 'Abyssal', col: '#5a2a8a', type: 'void', radius: 7, mana: 1.6, weight: 1.2, field: true,
      formula: () => 'r_s = 2GM / c²',
      apply(game, x, y, c) {
        if (c.k >= 0.5) game.fields.push(G.Powers.makeField('blackhole', x, y, c.P, c));
        else D().pull(game.world, game.particles, x, y, c.P.stats.radius * 1.5, 160, 6, true);
        hurtArea(game, x, y, c.P.stats.radius * 0.5, c, 'void', 0);
      },
    },
    timeslow: {
      adj: 'Chronal', col: '#8fd0ff', type: 'time', radius: 9, mana: 1.3, weight: 1.2, field: true,
      formula: () => "Δt′ = Δt·√(1 − v²/c²)",
      apply(game, x, y, c) {
        hurtArea(game, x, y, c.P.stats.radius * 0.6, c, 'time', 0);
        if (c.k >= 0.5) game.fields.push(G.Powers.makeField('timeslow', x, y, c.P, c));
      },
    },
    magnet: {
      adj: 'Magnetic', col: '#ff5a6a', type: 'lightning', radius: 8, mana: 1.2, weight: 1.2, field: true,
      formula: () => 'F = q·v × B',
      apply(game, x, y, c) {
        hurtArea(game, x, y, c.P.stats.radius * 0.6, c, 'lightning', 0);
        if (c.k >= 0.5) game.fields.push(G.Powers.makeField('magnet', x, y, c.P, c));
      },
    },
    teleport: {
      adj: 'Translocating', col: '#d8b0ff', type: 'void', radius: 6, mana: 1.4, weight: 0.8,
      formula: () => 'ψ(x) → ψ(x + Δx)',
      apply(game, x, y, c) {
        hurtArea(game, x, y, c.P.stats.radius, c, 'void', 120);
        const s = c.src;
        if (!s || s.dead || c.k < 1) return;
        const ox = s.cx, oy = s.cy;
        const tx = Math.round(x - (s.bl + s.br + 1) / 2), ty0 = Math.round(y - (s.bt + s.bb + 1) / 2);
        for (let up = 0; up < 40; up++) {
          for (const dx of [0, -4, 4, -8, 8]) {
            if (!s.collidesAt(tx + dx, ty0 - up)) {
              s.x = tx + dx; s.y = ty0 - up; s.vx *= 0.3; s.vy = Math.min(0, s.vy); s.fallV = 0;
              sparks(game, ox, oy, G.rgb(216, 176, 255), 24, 120);
              sparks(game, s.cx, s.cy, G.rgb(216, 176, 255), 24, 120);
              game.emit('teleport', { who: s });
              return;
            }
          }
        }
      },
    },
    arrow: {
      adj: 'Fletched', col: '#d8d0b8', type: 'physical', radius: 2, mana: 0.6, weight: 0,
      formula: () => 'p = m·v',
      apply(game, x, y, c) { sparks(game, x, y, G.rgb(216, 208, 184), 3, 40); },
    },
    holy: {
      adj: 'Hallowed', col: '#fff2b0', type: 'holy', radius: 7, mana: 1.3, weight: 0.8,
      formula: () => 'E = h·ν',
      apply(game, x, y, c) {
        hurtArea(game, x, y, c.P.stats.radius * 1.3, c, 'holy', 80);
        sparks(game, x, y, G.rgb(255, 246, 200), 14 + 10 * c.k, 110);
        D().transmute(game.world, x, y, c.P.stats.radius, (m) => (m === M.BONE ? M.BONEDUST : m === M.POISON || m === M.SMOKE ? 0 : m === M.ECTO ? M.WATER : -1));
        if (c.src && c.src.isPlayer) c.src.hp = Math.min(c.src.maxHp, c.src.hp + 1.5 * c.k);
      },
    },
  });

  // ---------- modifiers ----------
  const MODS = (G.MODS = {
    pierce: { name: 'Piercing', roll: (r) => ({ n: r.int(1, 3) }), text: (m) => `pierce ${m.n}`, mana: 1.15 },
    bounce: { name: 'Elastic', roll: (r) => ({ n: r.int(2, 4), e: Math.round(r.range(0.55, 0.92) * 100) / 100 }), text: (m) => `bounce ×${m.n}, e = ${m.e}`, mana: 1.1 },
    split: { name: 'Splitting', roll: (r) => ({ n: r.int(2, 3) }), text: (m) => `splits into ${m.n} on impact`, mana: 1.2 },
    grow: { name: 'Swelling', roll: (r) => ({ r: Math.round(r.range(0.7, 1.5) * 100) / 100 }), text: (m) => `size = s₀·e^(${m.r}t)`, mana: 1.15 },
    drag: { name: 'Damped', roll: (r) => ({ k: Math.round(r.range(0.5, 1.2) * 100) / 100 }), text: (m) => `v = v₀·e^(−${m.k}t)`, mana: 0.95 },
    fuse: { name: 'Delayed', roll: (r) => ({ d: Math.round(r.range(0.4, 1.1) * 10) / 10 }), text: (m) => `detonates after ${m.d}s`, mana: 0.95 },
    multicast: { name: 'Echoing', roll: (r) => ({ n: r.int(2, 3) }), text: (m) => `casts ×${m.n}`, mana: 1.6 },
  });

  // ---------- generation ----------
  function weighted(rng, table) {
    const keys = Object.keys(table);
    return rng.weighted(keys.map((k) => [k, table[k].weight || 1]));
  }
  function rollRarity(rng, luck) {
    const w = G.RARITY.map((r, i) => r.weight * (i ? 1 + (luck || 0) * i : 1));
    return rng.weighted(G.RARITY.map((r, i) => [r.id, w[i]]));
  }
  function generate(rng, rarity, opts) {
    opts = opts || {};
    rarity = rarity || rollRarity(rng, opts.luck);
    const R = RAR[rarity] || RAR.common;
    const seed = rng.int(1, 2 ** 30);
    const r = new G.RNG(seed);
    const trajK = opts.traj || r.pick(Object.keys(T));
    let emK = opts.emission || r.weighted(Object.keys(E).map((k) => [k, k === 'single' ? 3 : k === 'construct' || k === 'orbit' ? 0.7 : 1]));
    const payK = opts.payload || weighted(r, PAY);
    const tr = T[trajK], em = E[emK], pay = PAY[payK];
    const level = opts.level || 1;
    const budget = R.budget * (1 + 0.15 * (level - 1));
    const P = tr.params(r);
    const payload = { kind: payK };
    if (payK === 'transmute') { const [n, m] = r.pick(TRANSMUTE_TO); payload.to = m; payload.toName = n; }
    if (payK === 'resonance') { const lo = r.pick([0, 10, 20, 25]); payload.hmin = lo; payload.hmax = lo + r.pick([15, 25, 40]); }
    // spend the budget: damage, size, reach
    const wd = r.range(0.7, 1.3), wr = r.range(0.7, 1.3), wl = r.range(0.75, 1.25);
    let count = em.count(r);
    if (tr.pairs) count = Math.max(2, count + (count % 2));
    if (tr.fan && count < 5 && emK !== 'beam' && emK !== 'construct') count = Math.max(count, r.int(5, 9));
    count = Math.min(count, 24);
    const speed = r.range(tr.speed[0], tr.speed[1]);
    const dmg = Math.max(2, Math.round((9 + 3 * r.next()) * Math.pow(budget, 0.95) * wd / Math.pow(count, 0.55)));
    const radius = Math.round(pay.radius * (0.75 + 0.35 * wr) * (0.85 + 0.22 * budget) * 10) / 10;
    let life = (tr.lifeFix ? tr.lifeFix(P) : 1.25 * wl) * (emK === 'orbit' ? 6 : emK === 'mine' ? 10 : 1);
    if (emK === 'construct') life = 0.6;
    const cooldown = Math.round(G.clamp(em.cd * r.range(0.85, 1.15) * (emK === 'beam' ? 1 : 1 / Math.pow(budget, 0.12)), 0.05, 3) * 100) / 100;
    const mods = [];
    const nm = R.mods + (r.chance(0.25) ? 1 : 0) - (rarity === 'common' && r.chance(0.7) ? 1 : 0);
    const banned = emK === 'beam' || trajK === 'lightning' ? ['pierce', 'bounce', 'split', 'fuse', 'grow', 'drag'] : emK === 'orbit' ? ['bounce', 'fuse', 'drag', 'split'] : [];
    const pool = Object.keys(MODS).filter((k) => !banned.includes(k));
    for (let i = 0; i < nm && pool.length; i++) {
      const k = pool.splice(r.int(0, pool.length - 1), 1)[0];
      mods.push(Object.assign({ kind: k }, MODS[k].roll(r)));
    }
    let manaMul = em.mana * (pay.mana || 1);
    for (const m of mods) manaMul *= MODS[m.kind].mana;
    const mana = Math.round(G.clamp((4 + dmg * Math.pow(count, 0.75) * 0.32 * (1 + radius / 18)) * manaMul * (emK === 'beam' ? 1.3 : 1), 3, 90));
    const power = {
      id: 'pw' + seed.toString(36), seed, rarity, level, budget: Math.round(budget * 100) / 100,
      traj: { kind: trajK, P }, emission: emK, payload, mods,
      stats: { dmg, count, speed: Math.round(speed), life: Math.round(life * 100) / 100, radius, cooldown, mana, spread: em.spread ? Math.round(em.spread(r) * 100) / 100 : 0 },
      col: pay.col,
    };
    power.name = nameOf(power);
    power.formula = formulaOf(power);
    return power;
  }
  function nameOf(p) {
    const tr = T[p.traj.kind], em = E[p.emission], pay = PAY[p.payload.kind];
    const mod = p.mods.find((m) => m.kind === 'multicast' || m.kind === 'split');
    const parts = [mod && p.rarity !== 'common' ? MODS[mod.kind].name : null, pay.adj, tr.name, em.name].filter(Boolean);
    return parts.join(' ');
  }
  function formulaOf(p) {
    const tr = T[p.traj.kind], pay = PAY[p.payload.kind];
    return `${tr.formula(p.traj.P, p.stats.speed)}\n${pay.formula(p)}`;
  }
  function describe(p) {
    const s = p.stats;
    const lines = [`${G.RARITY.find((r) => r.id === p.rarity).name} · level ${p.level}`, `${s.dmg} damage${s.count > 1 ? ' × ' + s.count : ''} · radius ${s.radius}`, `${p.emission === 'beam' ? s.mana + ' mana/s' : s.mana + ' mana'} · ${s.cooldown}s cooldown`];
    if (p.mods.length) lines.push(p.mods.map((m) => MODS[m.kind].text(m)).join(' · '));
    return lines;
  }

  // Points of the path in empty space, in the aim frame (aim = 0): for tests and icons.
  function sampleTrajectory(p, n) {
    const tr = T[p.traj.kind], P = p.traj.P, v = p.stats.speed;
    const life = Math.min(p.stats.life, 3);
    const out = [];
    if (tr.kind === 'bolt') {
      const pts = jagged(0, 0, v * 0.6, 0, P.jag, new G.RNG(p.seed));
      for (let i = 0; i < pts.length; i += 2) out.push([pts[i], pts[i + 1]]);
      return out;
    }
    if (tr.kind === 'param') {
      const s = { sign: 1, phase: 0, n: 3, N: 8 };
      for (let i = 0; i <= n; i++) out.push(tr.pos((i / n) * life, P, s, v));
      return out;
    }
    if (tr.sample) { for (let i = 0; i <= n; i++) out.push(tr.sample((i / n) * life, P, v)); return out; }
    const pr = { x: 0, y: 0, ang: 0, v, rng: new G.RNG(p.seed), team: 'none' };
    tr.init(pr, P);
    const dt = life / n;
    out.push([0, 0]);
    for (let i = 0; i < n; i++) { tr.step(pr, dt, null, P); out.push([pr.x, pr.y]); }
    return out;
  }

  // Midpoint-displaced lightning path with branches (flat [x0,y0,x1,y1,...]).
  function jagged(x0, y0, x1, y1, jag, rng) {
    const rnd = rng ? () => rng.next() : Math.random;
    let pts = [x0, y0, x1, y1];
    let amp = Math.hypot(x1 - x0, y1 - y0) * jag * 0.5;
    for (let it = 0; it < 5; it++) {
      const np = [];
      for (let i = 0; i < pts.length - 2; i += 2) {
        const ax = pts[i], ay = pts[i + 1], bx = pts[i + 2], by = pts[i + 3];
        const mx = (ax + bx) / 2, my = (ay + by) / 2, l = Math.hypot(bx - ax, by - ay) || 1;
        const o = (rnd() - 0.5) * amp;
        np.push(ax, ay, mx - ((by - ay) / l) * o, my + ((bx - ax) / l) * o);
      }
      np.push(pts[pts.length - 2], pts[pts.length - 1]);
      pts = np;
      amp *= 0.55;
    }
    return pts;
  }

  // ---------- icons ----------
  const iconCache = new Map();
  function icon(p, size) {
    size = size || 40;
    const key = p.id + ':' + p.level + ':' + size;
    if (iconCache.has(key)) return iconCache.get(key);
    const c = G.makeCanvas(size, size);
    if (!c) return null;
    const x = c.getContext('2d');
    const rc = RAR[p.rarity].col;
    x.fillStyle = '#0b0a12'; x.fillRect(0, 0, size, size);
    x.strokeStyle = rc; x.lineWidth = Math.max(1, size / 20);
    x.strokeRect(0.5, 0.5, size - 1, size - 1);
    const pts = sampleTrajectory(p, 60);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [a, b] of pts) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
    const k = (size * 0.74) / Math.max(w, h, 20);
    const ox = size / 2 - ((x0 + x1) / 2) * k, oy = size / 2 - ((y0 + y1) / 2) * k;
    x.strokeStyle = p.col; x.lineWidth = Math.max(1, size / 22); x.lineJoin = 'round';
    x.shadowColor = p.col; x.shadowBlur = size / 8;
    const em = p.emission;
    const copies = em === 'ring' ? 6 : em === 'fan' || em === 'wave' ? 3 : 1;
    for (let cpy = 0; cpy < copies; cpy++) {
      const a = em === 'ring' ? (cpy / copies) * G.TAU : (cpy - (copies - 1) / 2) * 0.35;
      const ca = Math.cos(a), sa = Math.sin(a);
      x.beginPath();
      pts.forEach(([u, v], i) => {
        const px = size / 2 + ((u * ca - v * sa) * k) * (copies > 1 ? 0.5 : 1) + (copies > 1 ? 0 : ox - size / 2), py = size / 2 + ((u * sa + v * ca) * k) * (copies > 1 ? 0.5 : 1) + (copies > 1 ? 0 : oy - size / 2);
        if (i) x.lineTo(px, py); else x.moveTo(px, py);
      });
      x.stroke();
    }
    x.shadowBlur = 0;
    x.fillStyle = '#fff';
    const end = pts[pts.length - 1];
    if (copies === 1) x.fillRect(ox + end[0] * k - 1.5, oy + end[1] * k - 1.5, 3, 3);
    iconCache.set(key, c);
    return c;
  }

  // ---------- casting ----------
  function nearestFoe(game, x, y, team, range, skip) {
    let best = null, bd = range * range;
    for (const c of game.creatures) {
      if (c.dead || c.team === team || (skip && skip.has(c)) || c.hidden) continue;
      const d = (c.cx - x) ** 2 + (c.cy - y) ** 2;
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  function hasMod(p, k) { return p.mods.find((m) => m.kind === k) || null; }
  function aimPoint(game, caster, o, ang) {
    if (caster.isPlayer && game.aimWorld) return game.aimWorld;
    const tg = caster.target;
    if (tg && !tg.dead) return { x: tg.cx, y: tg.cy };
    return { x: o.x + Math.cos(ang) * 120, y: o.y + Math.sin(ang) * 120 };
  }

  // Returns true when the power fired (or keeps a beam going).
  function cast(game, caster, p, input) {
    if (!p || caster.dead || caster.frozen > 0) return false;
    caster.cd = caster.cd || {};
    const em = p.emission;
    const mult = (caster.stats.manaMult || 1) * (caster.manaCostMult || 1);
    if (em === 'beam') {
      if (!input.held) return false;
      const cost = p.stats.mana * mult * (1 / 60);
      if (caster.mana < cost) return false;
      caster.mana -= cost;
      caster.casting = 0.2;
      game.beamReq.push({ caster, p });
      return true;
    }
    if ((caster.cd[p.id] || 0) > game.time) return false;
    if (!input.pressed && !input.held) return false;
    const b = caster.bonus || {};
    const nth = (caster.castCount || 0) + 1;
    const cost = b.fib && nth % 5 === 0 ? 0 : p.stats.mana * mult;
    if (caster.mana < cost) { if (input.pressed && caster.isPlayer) game.emit('nomana', { who: caster }); return false; }
    caster.mana -= cost;
    caster.castCount = nth;
    caster.cd[p.id] = game.time + p.stats.cooldown * (caster.cooldownMult || 1);
    caster.casting = 0.35;
    const mc = hasMod(p, 'multicast');
    const reps = (mc ? mc.n : 1) + (b.pascal && nth % 3 === 0 ? 1 : 0);
    for (let k = 0; k < reps; k++) game.later(k * 0.12, () => emit(game, caster, p));
    game.emit('cast', { who: caster, p });
    return true;
  }
  // Spawns the projectiles of one emission.
  function emit(game, caster, p) {
    if (caster.dead) return;
    const o = caster.rig.castPoint();
    const cb = caster.bonus || {};
    const ang = caster.aim + (cb.wobble ? (Math.random() - 0.5) * 2 * cb.wobble : 0);
    const st = p.stats, em = p.emission, n = st.count + (em === 'orbit' ? cb.orbitals || 0 : 0);
    const tr = T[p.traj.kind];
    const base = { p, team: caster.team, src: caster };
    if (tr.kind === 'bolt' && (em === 'single' || em === 'fan' || em === 'ring' || em === 'burst' || em === 'wave' || em === 'fractal' || em === 'rain')) {
      const angs = [];
      if (em === 'ring') for (let i = 0; i < n; i++) angs.push(ang + (i / n) * G.TAU);
      else if (em === 'fan' || em === 'wave') for (let i = 0; i < n; i++) angs.push(ang + (n > 1 ? (i / (n - 1) - 0.5) * (st.spread || 0.6) : 0));
      else for (let i = 0; i < n; i++) angs.push(ang + (Math.random() - 0.5) * 0.15 * i);
      angs.forEach((a, i) => game.later(em === 'burst' ? i * 0.07 : 0, () => bolt(game, caster, p, o.x, o.y, a, 1)));
      return;
    }
    const mk = (a, i, extra) => spawn(game, Object.assign({}, base, { x: o.x, y: o.y, ang: a, s: { sign: tr.pairs ? (i % 2 ? -1 : 1) : 1, phase: tr.pairs ? 0 : (i * 0.7) % G.TAU, n: i, N: n } }, extra || {}));
    switch (em) {
      case 'single': case 'fractal': mk(ang, 0, em === 'fractal' ? { gen: 0 } : null); break;
      case 'fan': case 'wave':
        for (let i = 0; i < n; i++) mk(ang + (n > 1 ? (i / (n - 1) - 0.5) * st.spread : 0), i, em === 'wave' ? { pierce: 1 } : null);
        break;
      case 'ring': for (let i = 0; i < n; i++) mk(ang + (i / n) * G.TAU, i); break;
      case 'burst': for (let i = 0; i < n; i++) game.later(i * 0.07, () => { const q = caster.rig.castPoint(); spawn(game, Object.assign({}, base, { x: q.x, y: q.y, ang: caster.aim + (Math.random() - 0.5) * 0.08, s: { sign: i % 2 ? -1 : 1, phase: i, n: i, N: n } })); }); break;
      case 'rain': {
        const tp = aimPoint(game, caster, o, ang);
        for (let i = 0; i < n; i++) game.later(i * 0.06, () => {
          const x = tp.x + (Math.random() - 0.5) * 70, y = Math.min(tp.y, caster.cy) - 130 - Math.random() * 30;
          spawn(game, Object.assign({}, base, { x, y, ang: Math.PI / 2 + (Math.random() - 0.5) * 0.2, s: { sign: 1, phase: i, n: i, N: n }, noTerrainStart: true }));
        });
        break;
      }
      case 'orbit': for (let i = 0; i < n; i++) spawn(game, Object.assign({}, base, { x: o.x, y: o.y, ang, kind: 'orbit', orbitA: (i / n) * G.TAU, s: { sign: 1, phase: 0, n: i, N: n } })); break;
      case 'mine': for (let i = 0; i < n; i++) mk(ang + (i - (n - 1) / 2) * 0.18, i, { kind: 'mine' }); break;
      case 'construct': mk(ang, 0, { kind: 'carrier' }); break;
      default: mk(ang, 0);
    }
  }
  function spawn(game, o) {
    const p = o.p, st = p.stats, tr = T[p.traj.kind];
    const pr = {
      x: o.x, y: o.y, px: o.x, py: o.y, ox: o.x, oy: o.y, ang: o.ang, t: 0, life: o.life || st.life, p, team: o.team, src: o.src,
      s: o.s || { sign: 1, phase: 0, n: 0, N: 1 }, v: st.speed * (1 + ((o.src && o.src.bonus && o.src.bonus.projSpeed) || 0)), kind: o.kind || 'shot',
      mode: tr.kind === 'phys' && o.kind !== 'orbit' ? 'phys' : 'param', vx: 0, vy: 0,
      pierce: (hasMod(p, 'pierce') ? hasMod(p, 'pierce').n : 0) + (o.pierce || 0),
      bounce: (hasMod(p, 'bounce') ? hasMod(p, 'bounce').n : 0) + (o.child ? 0 : (o.src && o.src.bonus && o.src.bonus.bounce) || 0),
      phase: (o.src && o.src.bonus && o.src.bonus.phase) || 0,
      r: 1.5 + Math.min(3, st.radius * 0.15), dmg: o.dmg || st.dmg * (1 + ((o.src && o.src.bonus && o.src.bonus.powerDmg) || 0)), gen: o.gen, hits: new Set(), dead: false,
      rng: new G.RNG((p.seed + (o.s ? o.s.n : 0) * 7919 + ((Math.random() * 1e6) | 0)) | 0), orbitA: o.orbitA || 0,
      stuck: false, armed: 0, noTerrain: !!o.noTerrainStart, cdHit: 0,
      tk: tr.kind === 'bolt' ? 'straight' : p.traj.kind,
    };
    if (pr.mode === 'phys') tr.init(pr, p.traj.P);
    game.projectiles.push(pr);
    return pr;
  }
  // Instant branching lightning along the aim: hits the first wall or creature.
  function bolt(game, caster, p, x0, y0, ang, k) {
    const range = p.stats.speed * 0.6 * Math.min(1.6, p.stats.life);
    const ex = x0 + Math.cos(ang) * range, ey = y0 + Math.sin(ang) * range;
    const pts = jagged(x0, y0, ex, ey, p.traj.P.jag || 0.45, null);
    let hitX = ex, hitY = ey, target = null, cut = pts.length;
    outer: for (let i = 0; i < pts.length - 2; i += 2) {
      const ax = pts[i], ay = pts[i + 1], bx = pts[i + 2], by = pts[i + 3];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
      for (let s = 1; s <= steps; s++) {
        const x = ax + ((bx - ax) * s) / steps, y = ay + ((by - ay) * s) / steps;
        if (G.STAND[game.world.get(Math.floor(x), Math.floor(y))]) { hitX = x; hitY = y; cut = i + 2; break outer; }
        const c = creatureAt(game, x, y, 2, caster.team, null);
        if (c) { hitX = x; hitY = y; target = c.c; cut = i + 2; c.h && (target._hitPart = c.h.part); break outer; }
      }
    }
    const main = pts.slice(0, cut).concat([hitX, hitY]);
    game.bolts.push({ pts: main, life: 0.2, col: p.col });
    const br = p.traj.P.branches || 3;
    for (let b = 0; b < br; b++) {
      const i = 2 * Math.floor(Math.random() * Math.max(1, main.length / 2 - 1));
      const a = ang + (Math.random() - 0.5) * 1.8, l = range * (0.12 + Math.random() * 0.2);
      game.bolts.push({ pts: jagged(main[i], main[i + 1], main[i] + Math.cos(a) * l, main[i + 1] + Math.sin(a) * l, 0.5, null), life: 0.14, col: p.col, thin: true });
    }
    impact(game, { p, team: caster.team, src: caster, dmg: p.stats.dmg * (1 + ((caster.bonus && caster.bonus.powerDmg) || 0)), ang, s: { n: 0 } }, hitX, hitY, target, k);
  }
  function creatureAt(game, x, y, r, team, skip) {
    for (const c of game.creatures) {
      if (c.dead || c.team === team || (skip && skip.has(c))) continue;
      const b = c.rig.bounds;
      if (!b || x < b.x0 - r || x > b.x1 + r || y < b.y0 - r || y > b.y1 + r) continue;
      const h = c.rig.hit(x, y, r);
      if (h) return { c, h };
    }
    return null;
  }
  function impact(game, pr, x, y, target, k) {
    const p = pr.p;
    k = k === undefined ? 1 : k;
    const pay = PAY[p.payload.kind];
    if (target) {
      const kx = Math.cos(pr.ang) * 90, ky = -50;
      target.hurt(pr.dmg * k, { x, y, kx, ky, type: pay.type, radius: Math.max(1.5, p.stats.radius * 0.3), part: target._hitPart, source: pr.src });
      target._hitPart = null;
    }
    pay.apply(game, x, y, { P: p, src: pr.src, team: pr.team, dmg: pr.dmg * (target ? 0.5 : 1), k, ang: pr.ang, target });
    const sb = (pr.src && pr.src.bonus) || {};
    if (sb.arc && pay.type === 'lightning' && k >= 1) arcFrom(game, pr.src, x, y, target, pr.dmg * 0.6, sb.arc, p.col);
    const sp = hasMod(p, 'split');
    const nSplit = (sp ? sp.n : 0) + (sb.split || 0);
    if (nSplit > 0 && !pr.child && k >= 1 && pr.kind !== 'orbit') {
      for (let i = 0; i < nSplit; i++) {
        const a = pr.ang + Math.PI + (Math.random() - 0.5) * 2.4;
        const c = spawn(game, { p, team: pr.team, src: pr.src, child: true, x: x - Math.cos(pr.ang) * 3, y: y - Math.sin(pr.ang) * 3, ang: a, life: p.stats.life * 0.5, dmg: Math.max(1, Math.round(pr.dmg * 0.45)), s: { sign: 1, phase: i, n: i, N: nSplit } });
        c.child = true; c.mode = 'phys'; c.vx = Math.cos(a) * p.stats.speed * 0.7; c.vy = Math.sin(a) * p.stats.speed * 0.7 - 40; c.straight = true;
      }
    }
  }

  // ---------- fields ----------
  function makeField(kind, x, y, p, c) {
    const st = p.stats;
    const f = { kind, x, y, p, team: c ? c.team : 'player', src: c ? c.src : null, t: 0 };
    // inverse square, softened near the centre: a = GM / (r² + ε²)
    if (kind === 'gravity') { f.r = st.radius * 7; f.life = 2 + p.budget * 0.5; f.gm = 320 * f.r * f.r * (0.8 + p.budget * 0.2); }
    if (kind === 'blackhole') { f.r = st.radius * 5.5; f.life = 2 + p.budget * 0.4; f.gm = 450 * f.r * f.r * (0.8 + p.budget * 0.2); f.dps = st.dmg * 2.2; }
    if (kind === 'timeslow') { f.r = st.radius * 4.2; f.life = 3.5 + p.budget * 0.6; f.scale = 0.25; }
    if (kind === 'magnet') { f.r = st.radius * 4; f.life = 2.6 + p.budget * 0.4; f.w = 5 + p.budget; }
    if (kind === 'construct') { f.r = 170; f.life = 7 + p.budget; f.every = Math.max(0.3, st.cooldown * 0.9); f.next = 0.2; }
    if (kind !== 'construct' && f.src && f.src.bonus && f.src.bonus.fieldLife) f.life *= 1 + f.src.bonus.fieldLife;
    return f;
  }
  // The Tesla Coil: lightning leaps on from where it struck.
  function arcFrom(game, src, x, y, skip, dmg, n, col) {
    const done = new Set([skip]);
    let ax = x, ay = y;
    for (let i = 0; i < n + 1; i++) {
      let best = null, bd = 70;
      for (const c of game.creatures) {
        if (c.dead || c.team === src.team || done.has(c)) continue;
        const d = Math.hypot(c.cx - ax, c.cy - ay);
        if (d < bd) { bd = d; best = c; }
      }
      if (!best) return;
      done.add(best);
      game.bolts.push({ pts: jagged(ax, ay, best.cx, best.cy, 0.5, null), life: 0.16, col, thin: true });
      best.hurt(dmg, { x: best.cx, y: best.cy, type: 'lightning', source: src, noKnock: true });
      ax = best.cx; ay = best.cy;
      if (i >= n - 1) return;
    }
  }
  // Empowering: one level up, the same shape a little stronger.
  function empower(p) {
    const k = (1 + 0.15 * p.level) / (1 + 0.15 * (p.level - 1));
    p.level++;
    p.budget = Math.round(p.budget * k * 100) / 100;
    const s = p.stats;
    s.dmg = Math.max(s.dmg + 1, Math.round(s.dmg * k));
    s.radius = Math.round(s.radius * Math.pow(k, 0.4) * 10) / 10;
    s.cooldown = Math.max(0.05, Math.round(s.cooldown * 0.97 * 100) / 100);
    s.mana = Math.max(3, Math.round(s.mana * 0.98));
    return p;
  }
  // Reforging: roll one component again (never the same one), keep the rest.
  function reforge(rng, p, part) {
    const o = { traj: p.traj.kind, emission: p.emission, payload: p.payload.kind, level: p.level };
    const pool = part === 'traj' ? Object.keys(T) : part === 'emission' ? Object.keys(E) : Object.keys(PAY).filter((k) => (PAY[k].weight === undefined ? 1 : PAY[k].weight) > 0);
    o[part] = rng.pick(pool.filter((k) => k !== o[part]));
    return generate(rng, p.rarity, o);
  }
  function updateFields(game, dt) {
    const fs = game.fields;
    for (let i = fs.length - 1; i >= 0; i--) {
      const f = fs[i];
      f.t += dt;
      if (f.t >= f.life) { fs.splice(i, 1); continue; }
      if (f.kind === 'gravity' || f.kind === 'blackhole') {
        const bh = f.kind === 'blackhole';
        for (const c of game.creatures) {
          if (c.dead || c === f.src) continue;
          const dx = f.x - c.cx, dy = f.y - c.cy, d2 = dx * dx + dy * dy, d = Math.sqrt(d2);
          if (d > f.r) continue;
          const a = Math.min(1500, f.gm / (d2 + 100)) * (c.boss ? 0.3 : 1) / Math.sqrt(c.stats.mass);
          c.vx += (dx / (d || 1)) * a * dt; c.vy += (dy / (d || 1)) * a * dt - (c.grounded ? 30 : 0);
          c.pushed = 0.15;
          if (bh && d < f.r * 0.3 && c.team !== f.team) c.hurt(f.dps * dt, { x: f.x, y: f.y, type: 'void', env: true, noFlash: true });
        }
        for (const pr of game.projectiles) {
          if (pr.mode !== 'phys' || pr.kind === 'orbit') continue;
          const dx = f.x - pr.x, dy = f.y - pr.y, d2 = dx * dx + dy * dy;
          if (d2 > f.r * f.r) continue;
          const a = Math.min(2500, f.gm / (d2 + 100));
          const d = Math.sqrt(d2) || 1;
          pr.vx += (dx / d) * a * dt; pr.vy += (dy / d) * a * dt;
        }
        D().pull(game.world, game.particles, f.x, f.y, f.r * (bh ? 0.8 : 0.7), bh ? 170 : 110, bh ? 12 : 5, bh);
        if (Math.random() < dt * 30) {
          const a = Math.random() * G.TAU, rr = f.r * (0.5 + Math.random() * 0.5);
          game.particles.spawn(f.x + Math.cos(a) * rr, f.y + Math.sin(a) * rr, -Math.cos(a) * rr * 1.5 - Math.sin(a) * 40, -Math.sin(a) * rr * 1.5 + Math.cos(a) * 40, bh ? G.rgb(150, 90, 220) : G.rgb(170, 140, 255), 0, 0.6, 0, PF.GLOW);
        }
      } else if (f.kind === 'magnet') {
        for (const c of game.creatures) {
          if (c.dead || c === f.src || c.team === f.team) continue;
          const dx = c.cx - f.x, dy = c.cy - f.y, d = Math.hypot(dx, dy);
          if (d > f.r) continue;
          // Lorentz: velocity turns perpendicular, and a weak pull keeps them circling
          const w = f.w * dt * (c.boss ? 0.3 : 1);
          const vx = c.vx * Math.cos(w) - c.vy * Math.sin(w), vy = c.vx * Math.sin(w) + c.vy * Math.cos(w);
          c.vx = vx - (dx / (d || 1)) * 260 * dt; c.vy = vy - (dy / (d || 1)) * 260 * dt - 200 * dt;
          c.pushed = 0.15;
          if (Math.random() < dt * 2) c.hurt(f.p.stats.dmg * 0.3, { type: 'lightning', env: true });
        }
        for (const pr of game.projectiles) {
          if (pr.team === f.team || pr.mode !== 'phys') continue;
          const dx = pr.x - f.x, dy = pr.y - f.y;
          if (dx * dx + dy * dy > f.r * f.r) continue;
          const w = 6 * dt, vx = pr.vx * Math.cos(w) - pr.vy * Math.sin(w), vy = pr.vx * Math.sin(w) + pr.vy * Math.cos(w);
          pr.vx = vx; pr.vy = vy;
        }
      } else if (f.kind === 'construct') {
        f.next -= dt;
        if (f.next <= 0) {
          const tg = nearestFoe(game, f.x, f.y, f.team, f.r);
          if (tg) {
            f.next = f.every;
            const a = Math.atan2(tg.cy - f.y, tg.cx - f.x);
            if (T[f.p.traj.kind].kind === 'bolt') bolt(game, { team: f.team, aim: a, rig: null, cx: f.x, cy: f.y }, f.p, f.x, f.y, a, 0.7);
            else spawn(game, { p: f.p, team: f.team, src: f.src, x: f.x, y: f.y, ang: a, dmg: Math.max(1, Math.round(f.p.stats.dmg * 0.6)), s: { sign: 1, phase: f.t, n: 0, N: 1 } });
          } else f.next = 0.25;
        }
      }
    }
  }
  function timeScaleAt(game, x, y, team) {
    let k = 1;
    for (const f of game.fields) if (f.kind === 'timeslow' && f.team !== team && (x - f.x) ** 2 + (y - f.y) ** 2 < f.r * f.r) k = Math.min(k, f.scale);
    return k;
  }

  // ---------- projectiles ----------
  function update(game, dt) {
    updateFields(game, dt);
    // beams requested this frame
    game.beams = [];
    for (const b of game.beamReq) beam(game, b.caster, b.p, dt);
    game.beamReq = [];
    const list = game.projectiles, W = game.world;
    for (let i = list.length - 1; i >= 0; i--) {
      const pr = list[i];
      if (pr.dead) { list.splice(i, 1); continue; }
      const ts = game.fields.length ? timeScaleAt(game, pr.x, pr.y, pr.team) : 1;
      step(game, pr, dt * ts, W);
      if (pr.dead) list.splice(i, 1);
    }
    for (let i = game.bolts.length - 1; i >= 0; i--) { game.bolts[i].life -= dt; if (game.bolts[i].life <= 0) game.bolts.splice(i, 1); }
    for (let i = game.rings.length - 1; i >= 0; i--) { const r = game.rings[i]; r.life -= dt; r.r += (r.max - r.r) * Math.min(1, dt * 12); if (r.life <= 0) game.rings.splice(i, 1); }
  }
  function step(game, pr, dt, W) {
    const p = pr.p, st = p.stats, tr = T[pr.tk];
    pr.t += dt;
    pr.px = pr.x; pr.py = pr.y;
    const fuse = hasMod(p, 'fuse');
    const grow = hasMod(p, 'grow');
    if (grow) pr.r = Math.min(10, (1.5 + Math.min(3, st.radius * 0.15)) * Math.exp(grow.r * pr.t));
    if (pr.kind === 'orbit') {
      const src = pr.src;
      if (!src || src.dead || pr.t > pr.life) { pr.dead = true; return; }
      const R = 13 + st.count * 2.5 + Math.sin(pr.t * 2 + pr.orbitA) * 3;
      const th = pr.orbitA + pr.t * (st.speed / 60) * (1 + ((src.bonus && src.bonus.orbitSpeed) || 0));
      pr.x = src.cx + Math.cos(th) * R; pr.y = src.cy + Math.sin(th) * R * 0.85;
      pr.cdHit -= dt;
      if (pr.cdHit <= 0) {
        const hit = creatureAt(game, pr.x, pr.y, pr.r + 1, pr.team, null);
        if (hit) { hit.c._hitPart = hit.h.part; impact(game, pr, pr.x, pr.y, hit.c, 0.6); pr.cdHit = 0.35; }
        else if (G.STAND[W.get(Math.round(pr.x), Math.round(pr.y))]) { D().carve(W, game.particles, pr.x, pr.y, 2.5, 30 + 10 * p.budget, { debris: 0.4 }); pr.cdHit = 0.12; }
        // orbitals swat enemy projectiles
        for (const q of game.projectiles) if (q.team !== pr.team && !q.dead && Math.abs(q.x - pr.x) < 4 && Math.abs(q.y - pr.y) < 4) q.dead = true;
      }
      trail(game, pr);
      return;
    }
    if (pr.kind === 'mine' && pr.stuck) {
      pr.armed += dt;
      const near = pr.armed > 0.5 && nearestFoe(game, pr.x, pr.y, pr.team, 22);
      if (near || pr.t > pr.life) { pr.dead = true; impact(game, pr, pr.x, pr.y, null, 1.4); }
      if (Math.random() < dt * 4) game.particles.spawn(pr.x, pr.y, 0, -10, G.hex32(p.col), 0, 0.3, 0, PF.GLOW);
      return;
    }
    // move
    if (pr.mode === 'phys') {
      if (pr.straight) { pr.vy += 300 * dt; pr.x += pr.vx * dt; pr.y += pr.vy * dt; }
      else tr.step(pr, dt, game, p.traj.P);
      const drag = hasMod(p, 'drag');
      if (drag) { const k = Math.exp(-drag.k * dt); pr.vx *= k; pr.vy *= k; }
    } else {
      const drag = hasMod(p, 'drag');
      const tt = drag ? (1 - Math.exp(-drag.k * pr.t)) / drag.k : pr.t;
      const [u, v] = tr.pos(tt, p.traj.P, pr.s, pr.v);
      const c = Math.cos(pr.ang), s = Math.sin(pr.ang);
      pr.x = pr.ox + c * u - s * v; pr.y = pr.oy + s * u + c * v;
    }
    // collide along the path
    const dx = pr.x - pr.px, dy = pr.y - pr.py;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    for (let k = 1; k <= n; k++) {
      const x = pr.px + (dx * k) / n, y = pr.py + (dy * k) / n;
      const m = W.get(Math.floor(x), Math.floor(y));
      if (G.STAND[m]) {
        if (pr.noTerrain) continue;
        if (pr.phase > 0 && pr.kind === 'shot') { pr.phase--; pr.noTerrain = true; continue; }
        if (pr.bounce > 0 && pr.kind !== 'mine') { bounceOff(pr, x, y, W, p); return; }
        if (pr.kind === 'mine') { pr.stuck = true; pr.x = pr.px + (dx * (k - 1)) / n; pr.y = pr.py + (dy * (k - 1)) / n; return; }
        if (pr.kind === 'carrier') { pr.dead = true; game.fields.push(makeField('construct', pr.px + (dx * (k - 1)) / n, pr.py + (dy * (k - 1)) / n - 4, p, pr)); return; }
        if (fuse && pr.t < fuse.d) { pr.x = pr.px + (dx * (k - 1)) / n; pr.y = pr.py + (dy * (k - 1)) / n; pr.mode = 'phys'; pr.straight = true; pr.vx *= -0.2; pr.vy = Math.min(0, -Math.abs(pr.vy) * 0.2); pr.noTerrainUntil = 0; return; }
        pr.dead = true;
        impact(game, pr, x - Math.sign(dx) * 0.5, y - Math.sign(dy) * 0.5, null, 1);
        return;
      } else if (pr.noTerrain && m === 0 && pr.t > 0.05) pr.noTerrain = false;
      if (pr.kind === 'shot' || pr.kind === 'carrier') {
        const hit = creatureAt(game, x, y, pr.r, pr.team, pr.hits);
        if (hit) {
          if (pr.kind === 'carrier') { pr.dead = true; game.fields.push(makeField('construct', x, y - 6, p, pr)); return; }
          pr.hits.add(hit.c);
          hit.c._hitPart = hit.h.part;
          impact(game, pr, x, y, hit.c, 1);
          if (pr.pierce-- <= 0) { pr.dead = true; return; }
        }
      }
    }
    // fractal: split in two at thirds of its life
    if (pr.gen !== undefined && pr.gen < 2 && pr.t > pr.life * (pr.gen + 1) / 3.2) {
      pr.dead = true;
      const dir = Math.atan2(pr.y - pr.py, pr.x - pr.px);
      for (const s of [-1, 1]) {
        const c = spawn(game, { p, team: pr.team, src: pr.src, x: pr.x, y: pr.y, ang: dir + s * 0.42, life: pr.life, dmg: Math.max(1, Math.round(pr.dmg * 0.75)), gen: pr.gen + 1, s: { sign: s, phase: pr.s.phase, n: pr.s.n, N: pr.s.N } });
        c.t = pr.t;
        c.ox = pr.x - (Math.cos(c.ang) * 0); c.oy = pr.y;
        if (c.mode === 'param') { c.t = 0; c.life = pr.life - pr.t; }
      }
      return;
    }
    if (pr.t > pr.life) {
      pr.dead = true;
      if (pr.kind === 'carrier') game.fields.push(makeField('construct', pr.x, pr.y, p, pr));
      else if (PAY[p.payload.kind].field || fuse || p.payload.kind === 'explode' || pr.kind === 'mine') impact(game, pr, pr.x, pr.y, null, fuse ? 1 : 0.7);
      return;
    }
    if (pr.mode === 'phys' && (Math.abs(pr.x - pr.ox) > 4000 || Math.abs(pr.y - pr.oy) > 4000)) pr.dead = true;
    trail(game, pr);
  }
  function bounceOff(pr, x, y, W, p) {
    const b = hasMod(p, 'bounce') || { e: 0.75 };
    let vx = pr.mode === 'phys' ? pr.vx : (pr.x - pr.px) / (1 / 60);
    let vy = pr.mode === 'phys' ? pr.vy : (pr.y - pr.py) / (1 / 60);
    const sx = G.STAND[W.get(Math.floor(x - Math.sign(vx)), Math.floor(y))] ? 0 : 1;
    const sy = G.STAND[W.get(Math.floor(x), Math.floor(y - Math.sign(vy)))] ? 0 : 1;
    if (sx && !sy) vy = -vy; else if (sy && !sx) vx = -vx; else { vx = -vx; vy = -vy; }
    pr.vx = vx * b.e; pr.vy = vy * b.e;
    pr.x = pr.px; pr.y = pr.py;
    pr.mode = 'phys'; pr.straight = true;
    pr.bounce--;
    pr.dmg = Math.round(pr.dmg * (pr.src && pr.src.hookes ? 1.25 : 1));
  }
  function trail(game, pr) {
    if (Math.random() < 0.7) game.particles.spawn(pr.x, pr.y, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, G.hex32(pr.p.col), 0, 0.18 + Math.random() * 0.15, 0, PF.GLOW);
  }
  // A continuous beam that follows the trajectory curve; damage and payload per second.
  function beam(game, caster, p, dt) {
    const o = caster.rig.castPoint();
    const ang = caster.aim;
    const tr = T[p.traj.kind];
    let pts;
    if (tr.kind === 'bolt') {
      pts = jagged(o.x, o.y, o.x + Math.cos(ang) * 150, o.y + Math.sin(ang) * 150, p.traj.P.jag || 0.45, null);
    } else {
      const loc = sampleTrajectory(p, 48);
      const c = Math.cos(ang), s = Math.sin(ang);
      pts = [];
      let len = 0, lx = 0, ly = 0;
      for (const [u, v] of loc) {
        len += Math.hypot(u - lx, v - ly); lx = u; ly = v;
        pts.push(o.x + c * u - s * v, o.y + s * u + c * v);
        if (len > 170) break;
      }
    }
    let hx = pts[pts.length - 2], hy = pts[pts.length - 1], target = null, cut = pts.length;
    outer: for (let i = 0; i < pts.length - 2; i += 2) {
      const ax = pts[i], ay = pts[i + 1], bx = pts[i + 2], by = pts[i + 3];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
      for (let k = 1; k <= steps; k++) {
        const x = ax + ((bx - ax) * k) / steps, y = ay + ((by - ay) * k) / steps;
        if (G.STAND[game.world.get(Math.floor(x), Math.floor(y))]) { hx = x; hy = y; cut = i + 2; break outer; }
        const h = creatureAt(game, x, y, 1.5, caster.team, null);
        if (h) { hx = x; hy = y; target = h.c; h.c._hitPart = h.h.part; cut = i + 2; break outer; }
      }
    }
    const path = pts.slice(0, cut).concat([hx, hy]);
    game.beams.push({ pts: path, col: p.col, team: caster.team });
    caster._beamAcc = (caster._beamAcc || 0) + dt;
    if (caster._beamAcc >= 0.1) {
      const k = caster._beamAcc * 2.2;
      caster._beamAcc = 0;
      impact(game, { p, team: caster.team, src: caster, dmg: p.stats.dmg * 2.2, ang, s: { n: 0 } }, hx, hy, target, Math.min(1, k) * 0.45);
    }
  }

  // ---------- drawing ----------
  function draw(game, ctx, camX, camY, light) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const f of game.fields) {
      const x = f.x - camX, y = f.y - camY;
      const fade = Math.min(1, (f.life - f.t) * 2, f.t * 4);
      if (f.kind === 'blackhole') {
        const rr = 3 + Math.min(1, f.t) * f.r * 0.12;
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), rr, 0, G.TAU); ctx.fill();
        ctx.strokeStyle = '#b48cff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), rr + 1.5 + Math.sin(f.t * 20) * 0.5, 0, G.TAU); ctx.stroke();
        if (light) light.addPoint(x, y, G.hex32('#7a3aff'), 2);
      } else if (f.kind === 'gravity') {
        ctx.globalAlpha = 0.5 * fade;
        ctx.strokeStyle = f.p.col; ctx.lineWidth = 1;
        for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), ((f.t * 30 + k * f.r / 3) % f.r) * 0.5 + 2, 0, G.TAU); ctx.stroke(); }
        if (light) light.addPoint(x, y, G.hex32(f.p.col), 1.2);
      } else if (f.kind === 'timeslow') {
        ctx.globalAlpha = 0.35 * fade;
        ctx.strokeStyle = '#8fd0ff'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), f.r, 0, G.TAU); ctx.stroke();
        for (let k = 0; k < 12; k++) { const a = (k / 12) * G.TAU + f.t * 0.3; ctx.fillStyle = '#cfeaff'; ctx.fillRect(Math.round(x + Math.cos(a) * f.r), Math.round(y + Math.sin(a) * f.r), 1, 1); }
        ctx.globalAlpha = 0.08 * fade; ctx.fillStyle = '#8fd0ff'; ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), f.r, 0, G.TAU); ctx.fill();
      } else if (f.kind === 'magnet') {
        ctx.globalAlpha = 0.5 * fade;
        ctx.strokeStyle = '#ff5a6a'; ctx.lineWidth = 1;
        for (let k = 0; k < 4; k++) { const a = f.t * 4 + (k * Math.PI) / 2; ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), f.r * 0.5, a, a + 0.8); ctx.stroke(); }
      } else if (f.kind === 'construct') {
        ctx.globalAlpha = fade;
        const a = f.t * 3;
        ctx.fillStyle = f.p.col;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) { const b = a + (k * Math.PI) / 2; ctx.lineTo(Math.round(x + Math.cos(b) * 4), Math.round(y + Math.sin(b) * 6)); }
        ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
        if (light) light.addPoint(x, y, G.hex32(f.p.col), 1.5);
      }
    }
    ctx.globalAlpha = 1;
    for (const pr of game.projectiles) {
      const x = Math.round(pr.x - camX), y = Math.round(pr.y - camY);
      const s = Math.max(1, Math.round(pr.r * 0.8));
      ctx.fillStyle = pr.p.col;
      ctx.fillRect(x - s, y - s, s * 2, s * 2);
      ctx.fillStyle = '#fff';
      ctx.fillRect(x - (s > 1 ? 1 : 0), y - (s > 1 ? 1 : 0), s > 1 ? 2 : 1, s > 1 ? 2 : 1);
      if (pr.kind === 'mine' && pr.stuck && (game.time * 4 | 0) % 2) { ctx.fillStyle = '#ff3030'; ctx.fillRect(x, y - 2, 1, 1); }
      if (light) light.addPoint(x, y, G.hex32(pr.p.col), 0.9);
    }
    const line = (pts, col, w) => {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) { const x = Math.round(pts[i] - camX) + 0.5, y = Math.round(pts[i + 1] - camY) + 0.5; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    };
    for (const b of game.bolts) {
      ctx.globalAlpha = Math.min(1, b.life * 8);
      line(b.pts, b.col, b.thin ? 1 : 2);
      if (!b.thin) line(b.pts, '#ffffff', 1);
      if (light) for (let i = 0; i < b.pts.length; i += 8) light.addPoint(b.pts[i] - camX, b.pts[i + 1] - camY, G.hex32(b.col), 0.8);
    }
    ctx.globalAlpha = 1;
    for (const b of game.beams) {
      line(b.pts, b.col, 3);
      line(b.pts, '#ffffff', 1);
      if (light) for (let i = 0; i < b.pts.length; i += 6) light.addPoint(b.pts[i] - camX, b.pts[i + 1] - camY, G.hex32(b.col), 0.7);
    }
    for (const r of game.rings) {
      ctx.globalAlpha = Math.min(1, r.life * 4);
      ctx.strokeStyle = r.col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(Math.round(r.x - camX), Math.round(r.y - camY), r.r, 0, G.TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  G.Powers = { generate, rollRarity, nameOf, formulaOf, describe, sampleTrajectory, jagged, icon, cast, emit, update, draw, makeField, nearestFoe, timeScaleAt, impact, bolt, empower, reforge };
})();
