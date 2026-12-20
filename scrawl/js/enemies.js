// Scrawl — enemies: beasts, entities and the undead. Each is a body from the sprite templates
// driven by the same rig as the player, a small state machine (patrol, hunt, attack, flee)
// and, for some, a generated power. A director keeps the world populated around the player,
// harder with distance from the origin, with depth and at night; champions carry an affix.
(function () {
  'use strict';
  const G = window.G;
  const M = G.M;
  const T = () => G.Templates;
  const P = () => G.PALS;
  const ramp = (h, s, l) => G.ramp(h, s, l);

  const WEAK = {
    beast: { ice: 1.5, acid: 1.5 },
    entity: { lightning: 1.5, resonance: 1.6, holy: 1.3, physical: 0.85 },
    undead: { fire: 1.5, holy: 2, poison: 0 },
  };
  const BLOOD = {
    beast: [G.rgb(150, 22, 26), M.BLOOD],
    entity: [G.rgb(90, 240, 210), M.ECTO],
    undead: [G.rgb(196, 188, 166), M.BONEDUST],
  };

  G.ENEMIES = {
    wolf: { name: 'Ash Wolf', family: 'beast', ai: 'melee', pack: [2, 3], hp: 0.8, dmg: 1, speed: 1.35, shards: 2, sense: 230,
      make: (r, s) => T().quadruped(r, ramp(r.range(18, 40), 0.18, r.range(0.32, 0.46)), { name: 'Ash Wolf', jaw: true, ears: true, scale: 0.85 * s, legScale: 1.1 }) },
    boar: { name: 'Tusk Boar', family: 'beast', ai: 'charger', hp: 1.6, dmg: 1.3, speed: 1.05, shards: 3,
      make: (r, s) => T().quadruped(r, P().fur, { name: 'Tusk Boar', jaw: true, ears: true, scale: s, legScale: 0.75 }) },
    beetle: { name: 'Carrion Beetle', family: 'beast', ai: 'melee', hp: 1.2, dmg: 0.9, speed: 0.9, shards: 2,
      make: (r, s) => T().hexapod(r, ramp(r.range(80, 160), 0.45, 0.3), { name: 'Carrion Beetle', scale: 0.85 * s, stripes: true }) },
    spider: { name: 'Cave Spider', family: 'beast', ai: 'melee', hp: 0.9, dmg: 1, speed: 1.3, shards: 2,
      make: (r, s) => T().quadruped(r, ramp(r.range(0, 30), 0.25, 0.22), { name: 'Cave Spider', legs: 8, thin: true, tail: false, jaw: true, scale: 0.75 * s, legScale: 1.5, iris: 0xffff3030 }) },
    bat: { name: 'Gloom Bat', family: 'beast', ai: 'flyer', float: true, hp: 0.4, dmg: 0.6, speed: 1.3, shards: 1, sense: 240,
      make: (r, s) => T().bat(r, ramp(r.range(250, 300), 0.18, 0.3), { name: 'Gloom Bat', scale: s }) },
    serpent: { name: 'Mire Serpent', family: 'beast', ai: 'melee', hp: 1, dmg: 1.1, speed: 0.9, shards: 2,
      make: (r, s) => T().serpent(r, ramp(r.range(70, 130), 0.4, 0.35), { name: 'Mire Serpent', scale: s }) },
    worm: { name: 'Burrow Worm', family: 'beast', ai: 'burrower', burrow: true, hp: 1.6, dmg: 1.4, speed: 0.8, shards: 4, sense: 260,
      make: (r, s) => T().serpent(r, P().flesh, { name: 'Burrow Worm', scale: 1.3 * s }) },
    wisp: { name: "Will-o'-Wisp", family: 'entity', ai: 'caster', float: true, hp: 0.4, dmg: 1, speed: 0.9, shards: 2, payloads: ['fire', 'lightning', 'ice'],
      make: (r, s) => T().wisp(r, ramp(r.range(150, 210), 0.75, 0.6), { name: "Will-o'-Wisp", scale: s }) },
    eyes: { name: 'Eye Cluster', family: 'entity', ai: 'caster', float: true, hp: 1, dmg: 1, speed: 0.6, shards: 3, payloads: ['lightning', 'resonance', 'acid'],
      make: (r, s) => T().blob(r, P().flesh, { name: 'Eye Cluster', eyes: 5, tentacles: 0, eyeScale: 1.3, scale: 0.9 * s }) },
    tentacles: { name: 'Writhing Mass', family: 'entity', ai: 'melee', float: true, hp: 1.4, dmg: 1.1, speed: 0.7, shards: 3,
      make: (r, s) => T().blob(r, P().void, { name: 'Writhing Mass', eyes: 1, tentacles: 6, scale: s }) },
    shade: { name: 'Shade', family: 'entity', ai: 'ghost', float: true, noclip: true, hp: 0.7, dmg: 1.2, speed: 0.85, shards: 3, sense: 260,
      make: (r, s) => T().biped(r, ramp(270, 0.3, 0.18), { name: 'Shade', thin: true, robe: true, iris: 0xffd0f0ff, scale: s }) },
    zombie: { name: 'Shambler', family: 'undead', ai: 'melee', hp: 1.1, dmg: 1, speed: 0.55, shards: 2, limp: true,
      make: (r, s) => T().biped(r, P().rot, { name: 'Shambler', claws: true, scale: s }) },
    skeleton: { name: 'Bone Archer', family: 'undead', ai: 'archer', hp: 0.7, dmg: 1, speed: 0.8, shards: 2, sense: 260,
      make: (r, s) => T().biped(r, P().bone, { name: 'Bone Archer', ribs: true, skull: true, thin: true, scale: s }) },
    ghoul: { name: 'Ghoul', family: 'undead', ai: 'melee', hp: 0.9, dmg: 1.1, speed: 1.4, shards: 2,
      make: (r, s) => T().quadruped(r, P().rot, { name: 'Ghoul', jaw: true, ribs: true, thin: true, tail: false, scale: 0.8 * s }) },
    knight: { name: 'Grave Knight', family: 'undead', ai: 'melee', hp: 2.6, dmg: 1.6, speed: 0.7, shards: 5,
      make: (r, s) => T().biped(r, P().steel, { name: 'Grave Knight', scale: 1.25 * s, horns: true, hornPal: ramp(0, 0.1, 0.3), iris: 0xff40a0ff }) },
    necromancer: { name: 'Necromancer', family: 'undead', ai: 'summoner', hp: 1.2, dmg: 1, speed: 0.7, shards: 5, payloads: ['blackhole', 'fire', 'acid'], sense: 260,
      make: (r, s) => T().biped(r, ramp(280, 0.35, 0.22), { name: 'Necromancer', robe: true, thin: true, skull: true, headPal: P().bone, scale: s }) },
  };

  const AFFIXES = [
    { id: 'burning', name: 'Burning', col: '#ff7a2a' },
    { id: 'frost', name: 'Frostbound', col: '#a3e4ef' },
    { id: 'vampiric', name: 'Vampiric', col: '#c23a3a' },
    { id: 'swift', name: 'Swift', col: '#e8c66a' },
    { id: 'armored', name: 'Armored', col: '#9aa4b4' },
    { id: 'volatile', name: 'Volatile', col: '#ffb347' },
  ];

  // ---------- where things live ----------
  const SURFACE = [
    { day: { wolf: 3, boar: 2, beetle: 1 }, night: { zombie: 3, skeleton: 2, wolf: 1 } },
    { day: { wolf: 2, beetle: 2, spider: 1 }, night: { zombie: 3, ghoul: 2, bat: 2, wisp: 1 } },
    { day: { serpent: 2, beetle: 2, skeleton: 2, worm: 1 }, night: { ghoul: 2, skeleton: 2, worm: 1 } },
    { day: { serpent: 3, tentacles: 1, wisp: 1 }, night: { zombie: 3, wisp: 2, eyes: 1 } },
    { day: { wolf: 3, boar: 1 }, night: { skeleton: 2, shade: 1, wolf: 2 } },
    { day: { beetle: 2, worm: 1, wisp: 2 }, night: { knight: 1, eyes: 1, wisp: 2 } },
  ];
  const UNDER = [
    { spider: 3, bat: 3, beetle: 2, worm: 1, zombie: 1 },
    { zombie: 3, skeleton: 3, ghoul: 2, knight: 1, necromancer: 1 },
    { tentacles: 2, eyes: 2, spider: 2, wisp: 2 },
    { wisp: 3, eyes: 2, shade: 2, bat: 1 },
    { worm: 2, beetle: 2, wisp: 2, knight: 1 },
    { shade: 3, eyes: 2, tentacles: 2, knight: 2, necromancer: 1 },
  ];
  function depthAt(game, x, y) { return y - game.gen.surfaceAt(Math.round(x)); }
  function tierAt(game, x, y) {
    const g = game.gen, d = Math.max(0, depthAt(game, x, y));
    const abyss = g.abyssTier ? g.abyssTier(Math.round(x), Math.round(y)) : 0;
    return Math.min(12, 1 + Math.abs(x) / 1600 + d / 500 + abyss * 1.5 + (game.tierBonus || 0));
  }
  // A foe from a weighted table; worms that strike from under the ground wait for the second tier.
  function pickFoe(table, tier, rng) {
    const ids = Object.keys(table).filter((k) => tier >= 2 || !G.ENEMIES[k].burrow);
    return rng.weighted((ids.length ? ids : Object.keys(table)).map((k) => [k, table[k]]));
  }
  function tableAt(game, x, y) {
    const g = game.gen;
    if (depthAt(game, x, y) < 40) {
      const b = g.biomeAt ? g.biomeAt(Math.round(x)) : 0;
      const row = SURFACE[b] || SURFACE[0];
      return game.isNight() ? row.night : row.day;
    }
    const L = g.layerIndex ? g.layerIndex(Math.round(x), Math.round(y)) : 0;
    return UNDER[L] || UNDER[0];
  }

  // ---------- creation ----------
  function findGround(game, x, y, h) {
    const w = game.world;
    for (let yy = Math.round(y) - 60; yy < y + 160; yy++) {
      if (!G.STAND[w.get(x, yy)]) continue;
      let ok = true;
      for (let k = 1; k <= h; k++) if (G.STAND[w.get(x, yy - k)] || G.isLiquid(w.get(x, yy - k))) { ok = false; break; }
      if (ok) return yy;
    }
    return null;
  }
  function spawn(game, id, x, y, o) {
    o = o || {};
    const def = G.ENEMIES[id];
    const rng = new G.RNG(o.seed === undefined ? (Math.random() * 1e9) | 0 : o.seed);
    const tier = o.tier || tierAt(game, x, y);
    const affix = o.champion ? (typeof o.champion === 'string' ? AFFIXES.find((a) => a.id === o.champion) : rng.pick(AFFIXES)) : null;
    const scale = (affix ? 1.3 : 1) * rng.range(0.92, 1.08);
    const design = def.make(rng, scale);
    const c = new G.Creature(game, design, {
      team: o.team || 'enemy', kind: id, x, y, float: def.float, noclip: def.noclip, burrow: def.burrow,
      // bodies give hit points by their pixels; foes keep 40% so common ones fall in a few hits
      hpMult: 0.4 * def.hp * (1 + 0.38 * (tier - 1)) * (affix ? 3 : 1) * (o.hpMult || 1),
    });
    c.def = def; c.family = def.family; c.weak = WEAK[def.family]; c.tier = tier;
    [c.blood, c.bloodMat] = BLOOD[def.family];
    c.mods.speed = def.speed * (affix && affix.id === 'swift' ? 1.45 : 1);
    // common foes hit at half weight, so a fight near the start can be learned before it is lost
    c.mods.dmgMult = 0.5 * def.dmg * (1 + 0.25 * (tier - 1)) * (affix ? 1.5 : 1);
    if (affix && affix.id === 'armored') c.mods.armor = 0.4;
    c.champion = affix ? affix.id : null;
    c.affix = affix;
    c.displayName = (affix ? affix.name + ' ' : '') + def.name;
    c.master = o.master || null;
    c.brain = { state: 'patrol', t: rng.range(1, 3), dir: rng.sign(), cd: rng.range(0.5, 2), aggro: 0, home: x, sense: def.sense || 200, jumpT: 0, flee: 0, summon: 4 };
    c.mana = c.maxMana;
    if (def.payloads) {
      const rar = tier >= 7 ? 'epic' : tier >= 3.5 ? 'rare' : 'common';
      const pw = G.Powers.generate(rng, rar, { payload: rng.pick(def.payloads), emission: rng.pick(['single', 'single', 'fan', 'burst']), traj: def.ai === 'summoner' ? 'straight' : undefined });
      pw.stats.dmg = Math.max(2, Math.round(pw.stats.dmg * 0.7 * (1 + 0.18 * (tier - 1))));
      pw.stats.cooldown = Math.max(1.2, pw.stats.cooldown * 3);
      c.powers = [pw];
    }
    if (def.ai === 'archer') {
      const pw = G.Powers.generate(rng, 'common', { payload: 'arrow', emission: 'single', traj: 'parabola' });
      pw.traj.P.g = 320; pw.stats.speed = 270; pw.stats.dmg = Math.round(6 * c.mods.dmgMult); pw.stats.cooldown = 1.7; pw.stats.mana = 4;
      pw.col = '#d8d0b8';
      c.powers = [pw];
    }
    if (!def.float && !def.burrow) {
      const gy = findGround(game, Math.round(x), y, Math.round(c.bb - c.bt + 2));
      if (gy !== null) { c.y = gy - c.bb - 1; for (let i = 0; i < 30 && c.collidesAt(c.X, c.Y); i++) c.y -= 1; }
    }
    game.creatures.push(c);
    game.emit('spawn', { who: c });
    return c;
  }

  // ---------- behaviour ----------
  function sees(game, c, t) {
    return !G.Destroy.raycast(game.world, c.cx, c.cy, t.cx, t.cy, true);
  }
  function edgeDist(c, t) { return Math.max(0, Math.hypot(t.cx - c.cx, t.cy - c.cy) - (c.bw + t.bw) * 0.5); }
  function cliffAhead(game, c, dir) {
    const x = Math.round(c.cx + dir * (c.bw * 0.5 + 3)), y0 = Math.round(c.feet);
    for (let k = 0; k < c.stepH * 3 + 2; k++) if (G.STAND[game.world.get(x, y0 + k)]) return false;
    return true;
  }
  function walkTo(game, c, dx, dt, b) {
    const inp = c.input;
    inp.mx = Math.abs(dx) > 2 ? Math.sign(dx) : 0;
    if (c.def.limp) inp.mx *= 0.6 + 0.4 * Math.max(0, Math.sin(c.age * 5));
    if (c.grounded && c.wallDir && c.wallDir === Math.sign(inp.mx)) { inp.jumpPressed = true; b.jumpT = 0.3; }
    if (b.jumpT > 0) { inp.jump = true; b.jumpT -= dt; }
  }
  function ballistic(dx, dy, v, g) {
    const X = Math.abs(dx), a = (g * X * X) / (2 * v * v), disc = X * X - 4 * a * (a - dy);
    const u = disc < 0 ? -1 : (-X + Math.sqrt(disc)) / (2 * a || 1);
    const th = Math.atan(u);
    return dx >= 0 ? th : Math.PI - th;
  }
  function think(game, c, dt) {
    const b = c.brain, inp = c.input, def = c.def, p = game.player;
    inp.mx = 0; inp.my = 0; inp.jump = false; inp.jumpPressed = false;
    b.t -= dt; b.cd -= dt; b.aggro -= dt;
    // targeting
    if (p && !p.dead) {
      const d = Math.hypot(p.cx - c.cx, p.cy - c.cy);
      const sense = b.sense * (game.isNight() ? 1.2 : 1) * (p.stealth || 1);
      // burrowers feel footsteps through the earth; the rest need a line of sight
      if (d < sense && (d < 50 || b.aggro > 0 || c.burrow || (b.cd < 0.2 && sees(game, c, p)))) { if (!c.target) game.emit('aggro', { who: c }); c.target = p; b.aggro = Math.max(b.aggro, 4); }
      if (c.hurtT < 0.1) { c.target = p; b.aggro = 7; }
    }
    if (b.aggro <= 0 || (c.target && c.target.dead)) c.target = null;
    const tg = c.target;
    if (def.family === 'beast' && c.hp < c.maxHp * 0.25 && !b.fled && !c.champion) { b.flee = 3; b.fled = true; }
    if (b.flee > 0 && tg) {
      b.flee -= dt;
      const away = Math.sign(c.cx - tg.cx) || 1;
      if (c.float || c.burrow) { inp.mx = away; inp.my = -0.5; } else walkTo(game, c, away * 100, dt, b);
      return;
    }
    if (!tg) { patrol(game, c, dt, b); return; }
    const dx = tg.cx - c.cx, dy = tg.cy - c.cy, dist = Math.hypot(dx, dy);
    c.aim = Math.atan2(dy, dx);
    switch (def.ai) {
      case 'melee': case 'charger': {
        if (c.float) { inp.mx = Math.sign(dx) * Math.min(1, Math.abs(dx) / 30); inp.my = Math.sign(dy) * Math.min(1, Math.abs(dy) / 30); }
        else {
          if (def.ai === 'charger') {
            if (!b.charge && b.cd <= 0 && Math.abs(dx) < 200 && Math.abs(dy) < 30) { b.charge = 1.1; b.cd = 3; b.dir = Math.sign(dx); game.emit('charge', { who: c }); }
            if (b.charge > 0) { b.charge -= dt; c.mods.speed = def.speed * 2.3; inp.mx = b.dir; if (b.charge <= 0) { b.charge = 0; c.mods.speed = def.speed; } break; }
          }
          walkTo(game, c, dx, dt, b);
          if (dy < -28 && c.grounded && Math.abs(dx) < 90 && b.cd <= 0) { inp.jumpPressed = true; b.jumpT = 0.35; b.cd = 1; }
        }
        if (edgeDist(c, tg) < 9) c.melee();
        break;
      }
      case 'flyer': {
        const swoop = b.t > 0 && b.state === 'retreat';
        if (swoop) { inp.mx = -Math.sign(dx); inp.my = -0.8; }
        else { inp.mx = Math.sign(dx); inp.my = Math.sign(dy + Math.sin(c.age * 4) * 14); }
        if (!swoop && edgeDist(c, tg) < 7) { c.melee(); b.state = 'retreat'; b.t = 0.7; }
        if (b.state === 'retreat' && b.t <= 0) b.state = 'hunt';
        break;
      }
      case 'caster': case 'summoner': {
        const want = 110;
        const k = dist < want - 25 ? -1 : dist > want + 30 ? 1 : 0;
        if (c.float) { inp.mx = Math.sign(dx) * k; inp.my = Math.sign(dy - 30) * 0.6 + Math.sin(c.age * 1.7) * 0.5; }
        else walkTo(game, c, dx * k, dt, b);
        if (dist < 200 && sees(game, c, tg)) G.Powers.cast(game, c, c.powers[0], { held: true, pressed: true });
        if (def.ai === 'summoner') {
          b.summon -= dt;
          const mine = game.creatures.filter((q) => q.master === c && !q.dead).length;
          if (b.summon <= 0 && mine < 3) { b.summon = 7; raise(game, c); }
        }
        break;
      }
      case 'archer': {
        const k = dist < 80 ? -1 : dist > 170 ? 1 : 0;
        walkTo(game, c, dx * k, dt, b);
        const pw = c.powers[0];
        const o = c.rig.castPoint();
        c.aim = ballistic(tg.cx - o.x, tg.cy - o.y, pw.stats.speed, pw.traj.P.g);
        if (dist < 260 && b.cd <= 0 && sees(game, c, tg)) { if (G.Powers.cast(game, c, pw, { held: true, pressed: true })) b.cd = 0.3; }
        break;
      }
      case 'ghost': {
        inp.mx = Math.sign(dx) * Math.min(1, Math.abs(dx) / 40); inp.my = Math.sign(dy) * Math.min(1, Math.abs(dy) / 40);
        if (edgeDist(c, tg) < 8) c.melee();
        break;
      }
      case 'burrower': {
        const wob = Math.sin(c.age * 3) * 0.4;
        inp.mx = Math.sign(dx); inp.my = Math.sign(dy) * Math.min(1, Math.abs(dy) / 40) + wob;
        if (edgeDist(c, tg) < 10) c.melee();
        break;
      }
    }
  }
  function patrol(game, c, dt, b) {
    const inp = c.input;
    if (c.float || c.burrow) {
      inp.mx = b.dir * 0.4; inp.my = Math.sin(c.age * 0.9 + c.x * 0.01) * 0.4;
      if (Math.abs(c.x - b.home) > 120) b.dir = Math.sign(b.home - c.x) || 1;
      return;
    }
    if (b.t <= 0) { b.t = 1.5 + Math.random() * 3; b.state = Math.random() < 0.35 ? 'idle' : 'walk'; if (Math.random() < 0.5) b.dir = -b.dir; }
    // too far from home: head back, dropping off ledges if needed
    const homing = Math.abs(c.x - b.home) > 200;
    if (homing) { b.dir = Math.sign(b.home - c.x) || 1; b.state = 'walk'; }
    if (b.state === 'idle') return;
    if (c.wallDir === b.dir) { if (c.grounded) { inp.jumpPressed = true; inp.jump = true; } if (b.t < 0.2 && !homing) b.dir = -b.dir; }
    else if (!homing && c.grounded && cliffAhead(game, c, b.dir)) b.dir = -b.dir;
    inp.mx = b.dir * 0.45;
  }
  // A necromancer pulls a skeleton or a shambler out of the ground beside it.
  function raise(game, c) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = Math.round(c.cx + side * (20 + Math.random() * 20));
    const kind = Math.random() < 0.5 ? 'skeleton' : 'zombie';
    const m = spawn(game, kind, x, c.cy, { tier: Math.max(1, c.tier - 1), master: c });
    for (let i = 0; i < 20; i++) game.particles.spawn(m.cx + (Math.random() - 0.5) * 10, m.feet, (Math.random() - 0.5) * 60, -Math.random() * 120, G.rgb(214, 206, 184), M.BONEDUST, 1.5, 1, G.PF.COLLIDE);
    game.emit('raise', { who: c, minion: m });
  }

  // ---------- champions' affixes in combat ----------
  function onMelee(game, c, target) {
    if (!c.affix || !target) return;
    switch (c.affix.id) {
      case 'burning': target.burning = Math.max(target.burning, 2.5); break;
      case 'frost': target.slowed = Math.max(target.slowed, 2.5); if (Math.random() < 0.3) target.frozen = 0.6; break;
      case 'vampiric': c.hp = Math.min(c.maxHp, c.hp + c.stats.meleeDmg * c.mods.dmgMult * 0.6); break;
    }
  }

  // ---------- loot ----------
  function onDeath(game, c) {
    if (c.isPlayer || !c.def) return;
    const killer = c.lastSource && c.lastSource.bonus ? c.lastSource : null;
    const n = Math.round(c.def.shards * (0.8 + c.tier * 0.4) * (c.champion ? 4 : 1) * (0.7 + Math.random() * 0.6) * (c.master ? 0.3 : 1) * (1 + ((killer && killer.bonus.shardMult) || 0)));
    // the Mandelbrot Seed: a slain foe arcs into the nearest others
    if (killer && killer.bonus.burst) {
      const near = game.creatures.filter((q) => !q.dead && q !== c && q.team === c.team && Math.hypot(q.cx - c.cx, q.cy - c.cy) < 90)
        .sort((a, b) => Math.hypot(a.cx - c.cx, a.cy - c.cy) - Math.hypot(b.cx - c.cx, b.cy - c.cy)).slice(0, 3);
      for (const q of near) {
        game.bolts.push({ pts: G.Powers.jagged(c.cx, c.cy, q.cx, q.cy, 0.4, null), life: 0.2, col: '#9fe7ff', thin: true });
        q.hurt(6 + 3 * c.tier, { x: q.cx, y: q.cy, type: 'void', source: killer, noKnock: true });
      }
    }
    if (game.pickups) {
      game.pickups.shards(c.cx, c.cy, n);
      if (c.def.family === 'beast' && Math.random() < 0.12) game.pickups.add('heart', c.cx, c.cy, { value: 10 + c.tier * 3 });
    }
    if (c.affix && c.affix.id === 'volatile') {
      G.Destroy.explode(game.world, game.particles, c.cx, c.cy, 12, 50);
      for (const q of game.creatures) if (!q.dead && q.team !== c.team && Math.hypot(q.cx - c.cx, q.cy - c.cy) < 26) q.hurt(18 * c.mods.dmgMult, { x: c.cx, y: c.cy, kx: Math.sign(q.cx - c.cx) * 200, ky: -150, type: 'fire' });
      game.shake(6);
    }
    if (game.onKill) game.onKill(c);
  }

  // ---------- director ----------
  // The pace of the world: a calm first minute, altars as sanctuaries, and foes that come
  // a few at a time, more by night, deeper down and farther from the origin.
  const CALM_START = 60, SANCTUARY = 320;
  class Director {
    constructor(game) { this.game = game; this.t = 4; }
    calm() {
      const game = this.game, p = game.player;
      if ((game.played || 0) + game.time < CALM_START) return true;
      for (const [, a] of game.altars || []) if (Math.hypot(a.x - p.cx, a.y - p.cy) < SANCTUARY) return true;
      return false;
    }
    update(dt) {
      const game = this.game, p = game.player;
      if (!p) return;
      // forget the far away (also while the player lies dead)
      for (const c of game.creatures) {
        if (c.team === 'enemy' && !c.dead && c.boss === undefined && !(c.master && c.master.boss !== undefined) && (Math.abs(c.cx - p.cx) > 820 || Math.abs(c.cy - p.cy) > 600)) c.despawn = true;
      }
      game.creatures = game.creatures.filter((c) => !c.despawn);
      if (p.dead || game.calm) return;
      this.t -= dt;
      if (this.t > 0) return;
      const tier = tierAt(game, p.cx, p.cy);
      const under = depthAt(game, p.cx, p.cy) > 40;
      const night = game.isNight() && !under;
      this.t = (under ? 4 : night ? 4 : 6) + Math.random() * 5;
      if (this.calm()) return;
      const near = game.creatures.filter((c) => c.team === 'enemy' && !c.dead && Math.abs(c.cx - p.cx) < 600).length;
      const cap = (under ? 3 : 2) + Math.min(4, Math.floor((tier - 1) * 0.5)) + (night ? 1 : 0);
      if (near >= cap) return;
      const R = game.R;
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = Math.round(p.cx + side * (R.vw / 2 + 30 + Math.random() * 140));
      const table = tableAt(game, x, p.cy);
      const id = pickFoe(table, tier, new G.RNG((Math.random() * 1e9) | 0));
      const def = G.ENEMIES[id];
      let y;
      if (under) {
        y = null;
        for (let k = 0; k < 8 && y === null; k++) {
          const yy = Math.round(p.cy + (Math.random() - 0.5) * 200);
          if (def.float || def.burrow) { if (def.burrow || game.world.get(x, yy) === 0) y = yy; }
          else { const g = findGround(game, x, yy, 18); if (g !== null && Math.abs(g - p.cy) < 220) y = g - 2; }
        }
        if (y === null) return;
      } else {
        const s = Math.round(game.gen.surfaceAt(x));
        y = def.float ? s - 30 - Math.random() * 60 : def.burrow ? s + 20 : s - 4;
      }
      const champ = Math.random() < 0.05 + tier * 0.01;
      // a pack counts toward the cap: only as many as there is room for
      const n = Math.min(cap - near, def.pack ? def.pack[0] + Math.floor(Math.random() * (def.pack[1] - def.pack[0] + 1)) : 1);
      for (let i = 0; i < n; i++) {
        const c = spawn(game, id, x + i * 14 * side, y, { tier, champion: champ && i === 0 });
        c.brain.home = p.cx + side * 40; // wander in from the edge of the screen
      }
    }
  }

  G.Enemies = { spawn, think, onDeath, onMelee, tierAt, tableAt, pickFoe, findGround, ballistic, AFFIXES, WEAK };
  G.Director = Director;
})();
