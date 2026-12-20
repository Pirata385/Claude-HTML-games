// Scrawl — the seven guardians of the keys. Each is a drawn body on the same rig as everything
// else (so it bleeds pixels and loses parts), wakes when the player enters its lair, changes
// phase as it weakens, and leaves a key of Heaven's Gate. The Calling points to the nearest one.
(function () {
  'use strict';
  const G = window.G, M = G.M;
  const SG = () => G.SpriteGen, T = () => G.Templates, P = () => G.PALS;
  const ramp = (h, s, l) => G.SpriteGen.ramp(h, s, l);
  const BLOOD = { beast: [G.rgb(150, 20, 24), M.BLOOD], entity: [G.rgb(150, 240, 210), M.ECTO], undead: [G.rgb(214, 206, 184), M.BONEDUST] };

  // ---------- the Geometer's body: a Sierpiński triangle with three watching corners ----------
  function geometerDesign(rng, s) {
    const b = SG().builder('The Geometer');
    const n = Math.max(12, Math.round(52 * s)), h = Math.round(n * 0.87);
    const px = new Uint32Array(n * h);
    const lo = G.hexPx('#c9a43a'), hi = G.hexPx('#fff2b0'), te = G.hexPx('#3fd0c8'), dk = G.hexPx('#2a2140');
    const k = n / 64;
    for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) {
      const half = (y / h) * (n / 2);
      if (Math.abs(x + 0.5 - n / 2) > half) continue;
      const u = Math.floor((x - (n / 2 - half)) / k), v = Math.floor(y / k);
      const on = ((u >> 1) & (63 - v)) === 0 || y === h - 1 || Math.abs(Math.abs(x + 0.5 - n / 2) - half) < 1;
      px[y * n + x] = on ? (y < h * 0.3 ? hi : (x + y) % 9 === 0 ? te : lo) : (x + y) % 2 ? dk : 0;
    }
    const torso = b.add('torso', { w: n, h, px, pivot: [n / 2, h * 0.62] });
    const er = Math.max(1, Math.round(2.4 * s));
    for (const [ax, ay] of [[n / 2, 3], [3, h - 3], [n - 4, h - 3]]) b.add('eye', SG().eyePart(er, 0xff3fd0c8, 0xfffff2b0), torso, [ax, ay], 1);
    b.add('ornament', SG().vertChain(Math.round(10 * s) + 4, 1.2, 0.6, ramp(48, 0.7, 0.6), {}), torso, [n / 2, h - 1], 0);
    return b.done();
  }

  const DEFS = (G.GUARDIANS = [
    { id: 'worm', key: 'Key of Sand', name: 'The Mother Worm', title: 'She who hollows the desert', family: 'beast', hp: 460, burrow: true, speed: 1.3,
      make: (r) => T().serpent(r, ramp(28, 0.38, 0.52), { name: 'The Mother Worm', scale: 2.6 }),
      powers: (r) => [G.Powers.generate(r, 'rare', { traj: 'parabola', emission: 'fan', payload: 'acid' })] },
    { id: 'ossuary', key: 'Key of Bone', name: 'The Ossuary King', title: 'Crowned with the bones of his court', family: 'undead', hp: 620, speed: 0.9,
      make: (r) => T().biped(r, P().bone, { name: 'The Ossuary King', ribs: true, skull: true, horns: true, hornPal: ramp(45, 0.8, 0.55), scale: 2.1, iris: 0xffffd040 }),
      powers: (r) => [G.Powers.generate(r, 'rare', { traj: 'straight', emission: 'rain', payload: 'explode' })] },
    { id: 'eyes', key: 'Key of Sight', name: 'The Eye Hive', title: 'It has seen every path you might take', family: 'entity', hp: 700, float: true, speed: 0.8,
      make: (r) => T().blob(r, P().void, { name: 'The Eye Hive', eyes: 9, tentacles: 4, eyeScale: 1.4, scale: 2.4, iris: 0xffff4060 }),
      powers: (r) => [G.Powers.generate(r, 'epic', { traj: 'lissajous', emission: 'beam', payload: 'lightning' }), G.Powers.generate(r, 'rare', { traj: 'lissajous', emission: 'fan', payload: 'resonance' })] },
    { id: 'magma', key: 'Key of Embers', name: 'The Magma Behemoth', title: 'The mountain that learned to walk', family: 'beast', hp: 900, speed: 0.85,
      make: (r) => T().quadruped(r, ramp(14, 0.75, 0.32), { name: 'The Magma Behemoth', jaw: true, scale: 2.3, legScale: 0.9, stripes: true, iris: 0xffffc040 }),
      powers: (r) => [G.Powers.generate(r, 'epic', { traj: 'straight', emission: 'rain', payload: 'lava' })] },
    { id: 'bride', key: 'Key of Tides', name: 'The Drowned Bride', title: 'Still waiting at the flooded altar', family: 'undead', hp: 1000, float: true, speed: 0.9,
      make: (r) => T().biped(r, ramp(190, 0.22, 0.64), { name: 'The Drowned Bride', robe: true, thin: true, scale: 1.9, iris: 0xffa0f0ff }),
      powers: (r) => [G.Powers.generate(r, 'epic', { traj: 'sine', emission: 'fan', payload: 'water' }), G.Powers.generate(r, 'epic', { traj: 'straight', emission: 'single', payload: 'gravity' })] },
    { id: 'geometer', key: 'Key of Proof', name: 'The Geometer', title: 'A proof that refuses to end', family: 'entity', hp: 1150, float: true, speed: 0.9,
      make: (r, s) => geometerDesign(r, s || 1),
      powers: (r) => [G.Powers.generate(r, 'legendary', { traj: 'rose', emission: 'ring', payload: 'resonance' }), G.Powers.generate(r, 'epic', { traj: 'phyllotaxis', emission: 'fan', payload: 'lightning' }), G.Powers.generate(r, 'epic', { traj: 'lissajous', emission: 'burst', payload: 'explode' })] },
    { id: 'dragon', key: 'Key of Ash', name: 'The Ash Dragon', title: 'Its fire outlived its flesh', family: 'undead', hp: 1500, float: true, speed: 1.2,
      make: (r) => T().quadruped(r, P().bone, { name: 'The Ash Dragon', jaw: true, ribs: true, wings: true, wingPal: ramp(10, 0.2, 0.28), scale: 2.2, iris: 0xffff6020 }),
      powers: (r) => [G.Powers.generate(r, 'legendary', { traj: 'straight', emission: 'beam', payload: 'fire' }), G.Powers.generate(r, 'epic', { traj: 'parabola', emission: 'rain', payload: 'fire' })] },
  ]);

  // ---------- spawning ----------
  function spawn(game, i, lair, o) {
    o = o || {};
    const def = DEFS[i];
    const rng = new G.RNG(((game.seed || 1) ^ (i * 7919 + 11) ^ ((o.gen || 0) * 131)) >>> 0);
    const design = def.make(rng, o.scale || 1);
    const x = lair.x + (o.dx === undefined ? 60 : o.dx);
    const y = o.y !== undefined ? o.y : def.float ? lair.floorY - 70 : def.burrow ? lair.floorY + 34 : lair.floorY - 4;
    const c = new G.Creature(game, design, { team: 'enemy', kind: 'guardian', x, y, float: def.float, burrow: def.burrow });
    if (!def.float && !def.burrow) game.placeOnGround(c, x, lair.floorY);
    c.boss = i; c.bossDef = def; c.family = def.family; c.weak = G.Enemies ? G.Enemies.WEAK[def.family] : null;
    [c.blood, c.bloodMat] = BLOOD[def.family];
    c.gen = o.gen || 0;
    c.mods.hpMult = (def.hp * (o.hpK || 1)) / c.baseStats.maxHp;
    c.mods.speed = def.speed;
    c.mods.dmgMult = 1.3 + 0.22 * i;
    c.bonus.mana = 2000;
    if (def.id === 'magma') c.bonus.res = { fire: 0.9 };
    if (def.id === 'dragon') c.bonus.res = { fire: 0.8 };
    if (def.id === 'bride') c.bonus.res = { ice: 0.4 };
    c.refreshStats(true);
    c.displayName = def.name;
    c.powers = def.powers(rng);
    c.ai = { lair, state: 'open', t: 1.2, cd: 1.5, touch: 0, phase: o.phase || 0, tier: 2 + i, minions: [], eyesLost: 0 };
    game.creatures.push(c);
    game.emit('spawn', { who: c });
    return c;
  }

  // ---------- fights ----------
  function update(game, dt) {
    if (!game.defeated) game.defeated = new Set();
    const p = game.player;
    if (!p) return;
    const F = game.bossFight;
    if (F) {
      F.t += dt;
      const alive = F.bodies.filter((c) => !c.dead);
      if (!alive.length) return F.angel ? G.Angel.next(game, F) : win(game, F);
      const L = F.lair;
      const away = F.angel ? !(G.Heaven && G.Heaven.inside(p)) : Math.abs(p.cx - L.x) > L.r + 420 || Math.abs(p.cy - L.floorY) > 520;
      if ((p.dead && game.deadT > 1) || away) return sleep(game, F);
      const hp = alive.reduce((s, c) => s + Math.max(0, c.hp), 0) + (F.pending || 0);
      F.frac = G.clamp(hp / F.maxHp, 0, 1);
      const ph = F.frac < 0.34 ? 2 : F.frac < 0.67 ? 1 : 0;
      if (ph > F.phase) {
        F.phase = ph;
        for (const c of alive) c.ai.phase = ph;
        game.emit('bossPhase', { i: F.i, phase: ph, name: F.def.name });
        game.shake(10);
      }
      return;
    }
    if (p.dead) return;
    for (const o of game.objects.values()) {
      if (o.type !== 'lair' || game.defeated.has(o.boss)) continue;
      // a guardian wakes when you enter its chamber, not when you walk over the ground above it
      if (Math.abs(p.cx - o.x) < o.r && p.cy > Math.max(o.floorY - o.r - 40, o.y - 90) && p.cy < o.floorY + 90) { start(game, o); return; }
    }
  }
  function start(game, lair) {
    const c = spawn(game, lair.boss, lair, { dx: lair.boss === 0 ? 0 : Math.sign(lair.x - game.player.cx || 1) * Math.min(90, lair.r * 0.5) });
    game.bossFight = { i: lair.boss, lair, def: DEFS[lair.boss], bodies: [c], phase: 0, maxHp: c.maxHp, frac: 1, t: 0 };
    game.calm = true;
    game.emit('bossStart', { i: lair.boss, name: DEFS[lair.boss].name, title: DEFS[lair.boss].title });
  }
  function sleep(game, F) {
    const gone = new Set(F.bodies);
    for (const c of F.bodies) for (const m of c.ai.minions) gone.add(m);
    game.creatures = game.creatures.filter((c) => !gone.has(c));
    game.bossFight = null;
    game.calm = false;
    game.emit('bossSleep', { i: F.i });
  }
  function win(game, F) {
    // the spoils rise at the heart of the arena, never inside the rock where a body may have fallen
    const i = F.i, x = F.lair.x, y = F.lair.floorY - 24;
    game.defeated.add(i);
    game.bossFight = null;
    game.calm = false;
    const r = new G.RNG(((game.seed || 1) ^ (i * 104729)) >>> 0);
    const key = game.pickups.add('key', x, y, { boss: i, col: '#fff2b0', still: false });
    key.vy = -150;
    const pw = G.Powers.generate(r, r.weighted([['rare', 6], ['epic', 3], ['legendary', 1.2]]), {});
    const tome = game.pickups.add('tome', x - 12, y, { power: pw, col: pw.col });
    tome.vy = -120;
    const it = G.Items.loot(r, 3 + i, { relic: 0.75, luck: 0.5, owned: (game.player.artifacts || []).map((a) => a.id) });
    G.Places.drop(game, x + 12, y, it);
    game.pickups.shards(x, y, 120 + 60 * i);
    for (let k = 0; k < 80; k++) game.particles.spawn(x + (Math.random() - 0.5) * 30, y - Math.random() * 30, (Math.random() - 0.5) * 160, -Math.random() * 200, G.rgb(255, 236, 170), 0, 1.6, 0.2, G.PF.GLOW);
    game.shake(14);
    game.emit('bossDefeated', { i, name: DEFS[i].name });
  }
  function onDeath(game, c) {
    const F = game.bossFight;
    if (F && F.bodies.includes(c)) { F.lastX = c.cx; F.lastY = c.cy; }
    for (const m of c.ai.minions) if (!m.dead) m.hurt(1e6, { type: 'holy', env: true });
  }

  // ---------- shared moves ----------
  const edge = (a, b) => Math.max(0, Math.hypot(b.cx - a.cx, b.cy - a.cy) - (a.bw + b.bw) * 0.5);
  function aimAt(c, x, y) { const o = c.rig.castPoint(); c.aim = Math.atan2(y - o.y, x - o.x); }
  function castAt(game, c, pw, x, y, held) { if (!pw) return false; aimAt(c, x, y); return G.Powers.cast(game, c, pw, { pressed: !held, held: true }); }
  function steer(c, tx, ty, k) { c.input.mx = G.clamp((tx - c.cx) / 40, -1, 1) * (k || 1); c.input.my = G.clamp((ty - c.cy) / 40, -1, 1) * (k || 1); }
  function walk(c, dx, k) { c.input.mx = Math.abs(dx) > 6 ? Math.sign(dx) * (k || 1) : 0; if (c.grounded && c.wallDir && c.wallDir === Math.sign(c.input.mx)) { c.input.jumpPressed = true; c.input.jump = true; } }
  function summon(game, c, id, n) {
    const A = c.ai;
    A.minions = A.minions.filter((m) => !m.dead && game.creatures.includes(m));
    for (let k = 0; k < n && A.minions.length < 3 + A.phase; k++) {
      const x = Math.round(G.clamp(c.cx + (Math.random() - 0.5) * 120, A.lair.x - A.lair.r + 20, A.lair.x + A.lair.r - 20));
      const def = G.ENEMIES[id];
      let y = A.lair.floorY - 6;
      if (!def.float && !def.burrow) { const g = G.Enemies.findGround(game, x, A.lair.floorY - 30, 16); if (g !== null) y = g - 2; }
      const m = G.Enemies.spawn(game, id, x, def.float ? y - 30 : y, { tier: A.tier, master: c });
      m.target = game.player; m.brain.aggro = 30;
      A.minions.push(m);
      for (let q = 0; q < 14; q++) game.particles.spawn(x + (Math.random() - 0.5) * 8, y, (Math.random() - 0.5) * 50, -Math.random() * 110, c.blood, 0, 0.9, 0.6, 0);
    }
  }
  function warn(game, x, y, col) { if (Math.random() < 0.7) game.particles.spawn(x + (Math.random() - 0.5) * 14, y, (Math.random() - 0.5) * 30, -40 - Math.random() * 90, col, 0, 0.5, 0.5, G.PF.GLOW); }
  // Bodies this size hurt to touch.
  function contact(game, c, tg, dt) {
    const A = c.ai;
    A.touch -= dt;
    if (A.touch > 0 || c.hidden || edge(c, tg) > 3) return;
    const dir = Math.sign(tg.cx - c.cx) || 1;
    tg.hurt(7 * c.mods.dmgMult, { x: tg.cx, y: tg.cy, kx: dir * 240, ky: -170, type: 'physical', source: c });
    A.touch = 0.9;
  }

  function think(game, c, dt) {
    const A = c.ai, tg = game.player;
    const inp = c.input;
    inp.mx = 0; inp.my = 0; inp.jump = false; inp.jumpPressed = false;
    A.t -= dt; A.cd -= dt;
    if (!tg || tg.dead) return;
    c.target = tg;
    if (!c.hidden) c.face(Math.sign(tg.cx - c.cx) || c.f);
    contact(game, c, tg, dt);
    AI[c.bossDef.id](game, c, dt, A, tg);
  }

  const AI = {
    // Swims under the sand and breaches where the player stands.
    worm(game, c, dt, A, tg) {
      const floor = A.lair.floorY, ph = A.phase;
      if (A.state === 'open') A.state = 'hunt';
      if (A.state === 'hunt') {
        c.mods.speed = 1.3 + 0.35 * ph;
        steer(c, tg.cx, floor + 34, 1);
        if (A.t <= 0 && Math.abs(tg.cx - c.cx) < 50) { A.state = 'warn'; A.t = 0.8 - 0.15 * ph; A.wx = tg.cx; }
      } else if (A.state === 'warn') {
        steer(c, A.wx, floor + 42, 0.8);
        warn(game, A.wx, floor - 1, G.rgb(214, 186, 120));
        if (A.t <= 0) {
          A.state = 'breach'; A.t = 1.7;
          c.mods.speed = 5; c.vy = -380 - 40 * ph; c.vx = Math.sign(tg.cx - c.cx) * 50;
          game.shake(8);
          if (ph >= 1) game.later(0.35, () => { if (!c.dead) castAt(game, c, c.powers[0], tg.cx, tg.cy - 20); });
          if (ph >= 2) summon(game, c, 'worm', 1);
        }
      } else if (A.state === 'breach') {
        c.input.my = c.vy > 0 ? 1 : -1;
        if (A.t <= 0) { A.state = 'hunt'; A.t = 1.3 - 0.3 * ph; }
      }
    },
    // Fights with his fists and his court; once, he falls apart and gathers himself elsewhere.
    ossuary(game, c, dt, A, tg) {
      const ph = A.phase, dx = tg.cx - c.cx;
      if (A.state === 'pile') {
        c.invuln = 0.5;
        if (A.t <= 0) {
          const nx = A.lair.x + (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 60);
          game.placeOnGround(c, nx, null);
          c.hidden = false; c.regrow();
          for (let k = 0; k < 40; k++) game.particles.spawn(c.cx + (Math.random() - 0.5) * c.bw, c.feet - Math.random() * 30, (Math.random() - 0.5) * 60, -Math.random() * 60, G.rgb(230, 222, 200), 0, 0.8, 0.4, 0);
          summon(game, c, 'skeleton', 3);
          A.state = 'walk'; A.cd = 1.2;
        }
        return;
      }
      if (ph >= 1 && !A.collapsed) {
        A.collapsed = true; A.state = 'pile'; A.t = 3; c.hidden = true;
        for (let k = 0; k < 160; k++) {
          const x = Math.round(c.cx + (Math.random() - 0.5) * c.bw * 1.4), y = Math.round(c.feet - 1 - Math.random() * Math.random() * 14);
          if (game.world.get(x, y) === 0) game.world.set(x, y, M.BONE);
        }
        for (let k = 0; k < 60; k++) game.particles.spawn(c.cx + (Math.random() - 0.5) * c.bw, c.cy + (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 120, -Math.random() * 80, G.rgb(214, 206, 184), M.BONEDUST, 1.2, 1, G.PF.COLLIDE);
        game.shake(10);
        game.emit('bossMove', { who: c, text: 'The king falls apart…' });
        return;
      }
      walk(c, dx, 0.8 + 0.2 * ph);
      if (edge(c, tg) < 14 && A.cd <= 0.6) { c.melee(); }
      if (A.cd <= 0) {
        const r = Math.random();
        if (r < 0.35) summon(game, c, Math.random() < 0.6 ? 'skeleton' : 'zombie', 2);
        else if (ph >= 2 && r < 0.7) castAt(game, c, c.powers[0], tg.cx, tg.cy);
        else if (c.grounded) { c.input.jumpPressed = true; c.input.jump = true; c.vx += Math.sign(dx) * 140; }
        A.cd = 2.6 - 0.5 * ph;
      }
    },
    // Hangs above the arena; sweeps Lissajous beams; each eye lost weakens its shield.
    eyes(game, c, dt, A, tg) {
      const eyes = c.rig.parts.filter((q) => q.type === 'eye');
      const lost = eyes.filter((q) => q.lost).length;
      if (lost > A.eyesLost) {
        c.hp -= c.maxHp * 0.05 * (lost - A.eyesLost);
        A.eyesLost = lost;
        game.emit('bossMove', { who: c, text: 'An eye bursts' });
        if (c.hp <= 0) { c.die({}); return; }
      }
      c.dmgTaken = 0.35 + 0.65 * (eyes.length ? lost / eyes.length : 1);
      const ph = A.phase, floor = A.lair.floorY;
      steer(c, G.clamp(tg.cx + Math.sin(game.time * 0.6) * 90, A.lair.x - A.lair.r + 40, A.lair.x + A.lair.r - 40), floor - 95 + Math.sin(game.time * 1.3) * 14, 0.7);
      if (A.state === 'beam') {
        castAt(game, c, c.powers[0], tg.cx + Math.sin(game.time * 2) * 30, tg.cy, true);
        if (A.t <= 0) { A.state = 'open'; A.cd = 2.2 - 0.4 * ph; }
      } else if (A.cd <= 0) {
        if (Math.random() < 0.45 + 0.1 * ph) { A.state = 'beam'; A.t = 1.6 + 0.4 * ph; }
        else { const n = Math.max(1, Math.ceil((eyes.length - lost) / 3)); for (let k = 0; k < n; k++) game.later(k * 0.25, () => { if (!c.dead) castAt(game, c, c.powers[1], tg.cx, tg.cy); }); A.cd = 1.8 - 0.3 * ph; }
      }
    },
    // Charges, raises magma geysers under the player, and bleeds lava as it walks.
    magma(game, c, dt, A, tg) {
      const ph = A.phase, dx = tg.cx - c.cx, floor = A.lair.floorY;
      if (ph >= 1) { A.trail = (A.trail || 0) - dt; if (A.trail <= 0 && c.grounded) { A.trail = 0.3; const x = Math.round(c.cx - c.f * c.bw * 0.4); if (game.world.get(x, Math.round(c.feet) - 1) === 0) game.world.set(x, Math.round(c.feet) - 1, M.LAVA); } }
      if (A.state === 'charge') {
        c.mods.speed = 2.6; c.input.mx = A.dir;
        if (A.t <= 0 || c.wallDir === A.dir) { A.state = 'open'; c.mods.speed = c.bossDef.speed; A.cd = 1.4; if (c.wallDir === A.dir) game.shake(9); }
        return;
      }
      if (A.state === 'geyser') {
        for (const gx of A.spots) warn(game, gx, floor - 1, G.rgb(255, 140, 40));
        if (A.t <= 0) {
          for (const gx of A.spots) {
            for (let k = 0; k < 26 + ph * 8; k++) for (let w = -1; w <= 1; w++) { const x = gx + w, y = floor - 1 - k; if (game.world.get(x, y) === 0) game.world.set(x, y, M.LAVA); }
            for (let k = 0; k < 24; k++) game.particles.spawn(gx, floor - 4, (Math.random() - 0.5) * 60, -150 - Math.random() * 160, G.rgb(255, 160, 50), M.LAVA, 1.2, 1, G.PF.GLOW | G.PF.COLLIDE);
            for (const q of [tg, ...A.minions]) if (q === tg && Math.abs(q.cx - gx) < 8 + q.bw / 2 && q.feet > floor - 50) q.hurt(13 * c.mods.dmgMult, { x: gx, y: q.cy, kx: 0, ky: -320, type: 'fire', source: c });
          }
          game.shake(8);
          A.state = 'open'; A.cd = 2 - 0.4 * ph;
        }
        return;
      }
      walk(c, dx, 0.7);
      if (edge(c, tg) < 16 && A.cd <= 0.8) c.melee();
      if (A.cd <= 0) {
        const r = Math.random();
        if (r < 0.4) { A.state = 'charge'; A.t = 1.3; A.dir = Math.sign(dx) || 1; game.emit('bossMove', { who: c, text: 'The Behemoth lowers its head' }); }
        else if (r < 0.8 || ph < 2) { A.state = 'geyser'; A.t = 0.9; A.spots = []; for (let k = 0; k <= ph; k++) A.spots.push(Math.round(tg.cx + (k ? (Math.random() - 0.5) * 80 : 0))); }
        else { castAt(game, c, c.powers[0], tg.cx, tg.cy); A.cd = 2.5; }
        if (A.state === 'open') A.cd = Math.max(A.cd, 1.5);
      }
    },
    // Raises walls of water that sweep the arena, sings the drowned up, opens a whirlpool.
    bride(game, c, dt, A, tg) {
      const ph = A.phase, floor = A.lair.floorY;
      steer(c, G.clamp(tg.cx - Math.sign(tg.cx - A.lair.x || 1) * 70, A.lair.x - A.lair.r + 30, A.lair.x + A.lair.r - 30), floor - 64 + Math.sin(game.time * 1.7) * 10, 0.7);
      if (A.wave) {
        const W = A.wave;
        W.x += W.dir * (130 + 30 * ph) * dt; W.t -= dt;
        for (let k = 0; k < 3; k++) game.particles.spawn(W.x + (Math.random() - 0.5) * 6, floor - Math.random() * 34, W.dir * (60 + Math.random() * 60), -Math.random() * 70, G.rgb(70, 130, 220), Math.random() < 0.25 ? M.WATER : 0, 0.7, 1, G.PF.COLLIDE);
        if (!W.hit && Math.abs(tg.cx - W.x) < 10 + tg.bw / 2 && tg.cy > floor - 50) { W.hit = true; tg.hurt(9 * c.mods.dmgMult, { x: tg.cx, y: tg.cy, kx: W.dir * 420, ky: -200, type: 'physical', source: c }); }
        if (W.t <= 0 || Math.abs(W.x - A.lair.x) > A.lair.r + 20) A.wave = null;
      }
      if (A.cd <= 0) {
        const r = Math.random();
        if (r < 0.4 && !A.wave) { const dir = Math.sign(tg.cx - c.cx) || 1; A.wave = { x: c.cx, dir, t: 4, hit: false }; game.emit('bossMove', { who: c, text: 'The water rises' }); }
        else if (ph >= 1 && r < 0.6) summon(game, c, 'zombie', 2);
        else if (ph >= 2 && r < 0.8) castAt(game, c, c.powers[1], tg.cx, tg.cy);
        else castAt(game, c, c.powers[0], tg.cx, tg.cy);
        A.cd = 2 - 0.35 * ph;
      }
    },
    // Circles and casts curves; a wounded figure divides into three smaller proofs.
    geometer(game, c, dt, A, tg) {
      const F = game.bossFight;
      if (c.gen < 1 && c.hp < c.maxHp * 0.5 && !c.split) {
        c.split = true;
        const parts = [], share = Math.max(0.04, c.hp / DEFS[5].hp / 3); // the copies split what is left
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * G.TAU;
          const q = spawn(game, 5, A.lair, { gen: c.gen + 1, scale: 0.6, hpK: share, dx: c.cx - A.lair.x + Math.cos(a) * 26, y: c.cy + Math.sin(a) * 20, phase: A.phase });
          q.vx = Math.cos(a) * 160; q.vy = Math.sin(a) * 120;
          parts.push(q);
        }
        for (let k = 0; k < 50; k++) game.particles.spawn(c.cx, c.cy, (Math.random() - 0.5) * 220, (Math.random() - 0.5) * 220, G.rgb(255, 230, 140), 0, 0.8, 0, G.PF.GLOW);
        c.dead = true; c.despawn = true;
        if (F) { F.bodies = F.bodies.filter((b) => b !== c).concat(parts); }
        game.creatures = game.creatures.filter((b) => b !== c);
        game.emit('bossMove', { who: c, text: 'The Geometer divides' });
        return;
      }
      const k = game.time * (0.6 + 0.2 * c.gen) + (c.gen ? c.x * 0.01 : 0);
      const R = 70 + 20 * c.gen;
      steer(c, A.lair.x + Math.cos(k) * R, A.lair.floorY - 80 + Math.sin(k * 2) * 26, 0.8);
      if (A.cd <= 0) {
        castAt(game, c, c.powers[(Math.random() * c.powers.length) | 0], tg.cx, tg.cy);
        A.cd = (2.4 - 0.4 * A.phase) * (c.gen ? 1.6 : 1) + Math.random();
      }
    },
    // Wheels above the peak, breathes fire, dives, and calls its dead riders.
    dragon(game, c, dt, A, tg) {
      const ph = A.phase, floor = A.lair.floorY;
      if (A.state === 'dive') {
        c.mods.speed = 3; steer(c, A.tx, A.ty, 1);
        if (A.t <= 0 || Math.hypot(A.tx - c.cx, A.ty - c.cy) < 10) { A.state = 'open'; c.mods.speed = c.bossDef.speed; A.cd = 1.2; }
        return;
      }
      const side = Math.sign(c.cx - tg.cx) || 1;
      steer(c, tg.cx + side * 80, floor - 105 + Math.sin(game.time) * 16, 0.8);
      if (A.state === 'breath') {
        castAt(game, c, c.powers[0], tg.cx, tg.cy, true);
        if (A.t <= 0) { A.state = 'open'; A.cd = 1.8 - 0.3 * ph; }
        return;
      }
      if (A.cd <= 0) {
        const r = Math.random();
        if (r < 0.45) { A.state = 'breath'; A.t = 1.6 + 0.4 * ph; game.emit('bossMove', { who: c, text: 'The Ash Dragon draws breath' }); }
        else if (r < 0.75) { A.state = 'dive'; A.t = 1.2; A.tx = tg.cx; A.ty = tg.cy; }
        else if (ph >= 1) { castAt(game, c, c.powers[1], tg.cx, tg.cy); if (ph >= 2) summon(game, c, 'skeleton', 2); A.cd = 2; }
        else { A.state = 'breath'; A.t = 1.4; }
      }
    },
  };

  // ---------- The Calling ----------
  function calling(game) {
    const p = game.player, L = game.gen && game.gen.lairs;
    if (!p || !L) return null;
    // with every key in hand, the needle turns to the beam of light
    const b = G.Heaven && !game.angelSlain && !game.inHeaven && G.Heaven.beam(game);
    if (b) return { i: -1, ang: Math.atan2(b.y - p.cy, b.x - p.cx), dist: Math.hypot(b.x - p.cx, b.y - p.cy), dx: b.x - p.cx, dy: b.y - p.cy, name: 'The beam of light' };
    let best = null, bd = Infinity;
    for (const l of L) {
      if (game.defeated && game.defeated.has(l.boss)) continue;
      const ty = l.cy !== undefined ? l.cy : l.surf;
      const d = Math.hypot(l.x - p.cx, ty - p.cy);
      if (d < bd) { bd = d; best = { i: l.boss, ang: Math.atan2(ty - p.cy, l.x - p.cx), dist: d, dx: l.x - p.cx, dy: ty - p.cy, name: DEFS[l.boss].name }; }
    }
    return best;
  }

  // ---------- braziers that light each lair ----------
  function braziers(game, o) {
    if (o._br) return o._br;
    const out = [];
    for (const f of [-0.72, -0.3, 0.3, 0.72]) {
      const x = Math.round(o.x + f * o.r);
      let y = null;
      const clear = (yy) => { for (let k = 0; k <= 12; k++) if (game.world.standable(x, yy - k)) return false; return true; };
      for (let yy = Math.round(o.floorY) - 60; yy < o.floorY + 60; yy++) if (clear(yy) && game.world.standable(x, yy + 1)) { y = yy + 1; break; }
      if (y !== null) out.push([x, y]);
    }
    return (o._br = out);
  }
  function draw(ctx, game, camX, camY, light, time) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    for (const o of game.objects.values()) {
      if (o.type !== 'lair') continue;
      if (o.x + o.r < camX - 40 || o.x - o.r > camX + W + 40 || o.y < camY - 300 || o.y > camY + H + 300) continue;
      const done = game.defeated && game.defeated.has(o.boss);
      const live = game.bossFight && game.bossFight.lair === o;
      for (const [bx, by] of braziers(game, o)) {
        const x = bx - camX, y = by - camY;
        const fl = 0.8 + Math.sin(time * 11 + bx) * 0.12 + Math.sin(time * 27 + by) * 0.08;
        ctx.fillStyle = '#120e14'; ctx.fillRect(x - 4, y - 9, 9, 3); ctx.fillRect(x - 1, y - 7, 3, 7); ctx.fillRect(x - 3, y - 1, 7, 1);
        ctx.fillStyle = '#4a4048'; ctx.fillRect(x - 3, y - 9, 7, 2); ctx.fillRect(x, y - 7, 1, 6);
        const h = Math.round(2 + fl * 4);
        ctx.fillStyle = done ? '#ffb347' : '#c2402a'; ctx.fillRect(x - 2, y - 9 - h, 5, h);
        ctx.fillStyle = done ? '#ffe9a8' : '#ff9a4a'; ctx.fillRect(x - 1, y - 9 - h + 1, 3, h - 1);
        if (light) {
          light.addPoint(x, y - 12, done ? G.rgb(255, 210, 140) : G.rgb(255, 120, 70), 1.4 * fl);
          light.addRadial(x, y - 12, 90, done ? G.rgb(255, 200, 130) : G.rgb(230, 110, 70), 0.55 * fl);
        }
      }
      if (live && light) light.addRadial(o.x - camX, o.floorY - 50 - camY, o.r * 1.3, G.rgb(200, 150, 130), 0.4);
    }
  }

  // ---------- drawing the fight's banner bar ----------
  function hud(ctx, game, W, H, s) {
    const F = game.bossFight;
    if (!F) return false;
    const w = Math.min(W * 0.5, 560 * s), x = (W - w) / 2, y = 26 * s;
    ctx.font = `${Math.round(17 * s)}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,6,14,0.85)'; ctx.lineJoin = 'round';
    ctx.strokeText(F.def.name, W / 2, y - 3);
    ctx.fillStyle = '#f1e6c8'; ctx.fillText(F.def.name, W / 2, y - 3);
    ctx.fillStyle = 'rgba(8,6,14,0.8)'; ctx.fillRect(x - 2, y, w + 4, 12 * s + 4);
    ctx.fillStyle = '#5a1420'; ctx.fillRect(x, y + 2, w, 12 * s);
    ctx.fillStyle = F.phase >= 2 ? '#ff5a3a' : F.phase === 1 ? '#e0703a' : '#c23a3a';
    ctx.fillRect(x, y + 2, w * F.frac, 12 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (const t of [0.34, 0.67]) ctx.fillRect(x + w * t, y + 2, 1, 12 * s);
    ctx.textAlign = 'left';
    return true;
  }

  G.Bosses = { spawn, update, think, onDeath, calling, hud, draw, DEFS, AI, util: { castAt, aimAt, steer, walk, warn, contact, edge, summon } };
})();
