// Wildmire — creatures and the population simulation. The world runs the same with or without the player.
(function (WM) {
  'use strict';
  const U = WM.U, TILE = WM.TILE;
  let NEXT_ID = 1;

  function Creature(sp, x, y, opts) {
    opts = opts || {};
    const rnd = opts.rng || Math.random;
    this.id = NEXT_ID++;
    this.sp = sp;
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.gene = opts.gene || { sz: 1 + (rnd() - 0.5) * 0.12, hue: (rnd() - 0.5) * 16, light: (rnd() - 0.5) * 0.1 };
    this.age = opts.juvenile ? 0 : sp.mature * (1 + rnd() * 2.5);
    this.scale = 1;
    this.sex = rnd() < 0.5 ? 0 : 1;
    this.facing = rnd() < 0.5 ? -1 : 1;
    this.ctl = { mx: 0, my: 0, jump: false, jumpHeld: false, run: false, fly: false };
    this.onGround = false; this.onGroundPrev = false; this.coyote = 0; this.dropT = 0; this.climbCd = 0;
    this.climbing = false; this.cling = 0; this.flying = false; this.inWater = false; this.submerged = false;
    this.speedMul = 1; this.stepUp = 0;
    this.updateScale(true);
    this.hp = this.maxHp;
    this.full = 0.55 + rnd() * 0.35;
    this.energy = 0.6 + rnd() * 0.4;
    this.libido = rnd() * 0.6;
    this.breedT = rnd() * sp.breedCd * 0.6;
    this.breath = 1; this.dry = 0; this.hurtT = 0; this.poison = 0; this.biteCd = 0;
    this.state = 'wander'; this.target = null; this.tx = x; this.ty = y; this.food = null;
    this.thinkT = rnd() * 0.5; this.stateT = 0; this.courtT = 0;
    this.prog = { x, y, t: 0 }; this.stuck = 0;
    this.home = opts.den || null;
    this.parent = opts.parent || null;
    this.dead = false; this.meat = 0; this.decay = 0; this.remove = false; this.cause = null;
    this.sleeping = false; this.inDen = false; this.curled = false; this.hidden = false;
    this.controlled = false; this.body = null; this.calledT = 0; this.wantMate = 0; this.followT = 0; this.leader = null;
    this.born = opts.born || 0;
  }
  const CP = Creature.prototype;

  CP.updateScale = function (init) {
    const sp = this.sp;
    const sc = 0.55 + 0.45 * Math.min(1, this.age / sp.mature);
    if (!init && Math.abs(sc - this.scale) < 0.02) return;
    this.scale = sc;
    const s = sp.size * this.gene.sz * sc;
    const oldH = this.h || 0;
    this.w = U.clamp(s * 2.2, 4, 18);
    if (sp.legPairs > 0 && !sp.fly) this.h = U.clamp(s * 1.3 + sp.legLen * this.gene.sz * sc * 0.85, 4, 28);
    else if (sp.fly) this.h = U.clamp(s * 1.6 + sp.legLen * sc * 0.5, 4, 16);
    else this.h = U.clamp(s * 1.8, 3, 14);
    if (!init && oldH) this.y -= (this.h - oldH) / 2;
    this.maxHp = sp.hp * (0.4 + 0.6 * sc);
    this.sz = s;
  };
  CP.isAdult = function () { return this.age >= this.sp.mature; };
  CP.reach = function () { return this.w * 0.6 + 5; };

  CP.takeHit = function (dmg, from, sim) {
    if (this.dead || this.safe) return;
    let d = dmg;
    if (this.curled) {
      d *= this.sp.shell ? 0.15 : 0.35;
      if (this.sp.spikes && from) from.takeHit(Math.max(0.6, this.sp.size * 0.35), null, sim);
    }
    if (this.sp.defense === 'poison' && from && !this.dead) from.poison = Math.max(from.poison, 6);
    this.hp -= d; this.hurtT = 1.2;
    if (this.sleeping) { this.sleeping = false; this.state = 'wander'; this.thinkT = 0; }
    if (from) this.lastAttacker = from;
    sim.noise(this.x, this.y, 110, this);
    if (this.hp <= 0) this.die(from ? 'killed' : 'wounds', from, sim);
  };

  CP.die = function (cause, killer, sim) {
    if (this.dead) return;
    this.dead = true; this.cause = cause; this.killer = killer || null;
    this.meat = Math.round(this.sp.size * this.gene.sz * this.scale * 3) + 1;
    this.state = 'dead'; this.sleeping = false; this.flying = false; this.climbing = false; this.cling = 0;
    this.ctl.mx = this.ctl.my = 0; this.ctl.jump = false;
    sim.event({ type: 'death', c: this, cause, killer });
  };

  CP.update = function (dt, sim) {
    const sp = this.sp, world = sim.world;
    if (this.dead) {
      this.decay += dt;
      if (this.decay > 150 || this.meat <= 0) this.remove = true;
      if (sp.aquatic && this.inWater) { this.vy = -8; this.vx *= 0.95; }
      WM.locomote(this, world, dt);
      return;
    }
    this.age += dt;
    if (this.age - (this._lastGrow || 0) > 3) { this._lastGrow = this.age; this.updateScale(false); }
    const active = !this.sleeping;
    this.full -= sp.hunger * dt * (this.sleeping ? 0.18 : this.ctl.run ? 1.5 : 1);
    if (this.sleeping) this.energy = Math.min(1, this.energy + dt / 50);
    else this.energy -= dt / (WM.CYCLE_LEN * (this.flying ? 0.22 : 0.6));
    if (this.flying) this.energy -= dt * 0.002;
    this.energy = U.clamp(this.energy, 0, 1);
    if (this.isAdult() && this.full > 0.5 && active) this.libido = Math.min(1.5, this.libido + dt / (sp.breedCd * 0.5));
    if (this.breedT > 0) this.breedT -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.biteCd > 0) this.biteCd -= dt;
    if (this.wantMate > 0) this.wantMate -= dt;
    if (this.calledT > 0) this.calledT -= dt;
    // damage over time
    let hurt = 0;
    if (this.full <= 0) { this.full = 0; hurt += this.maxHp * 0.025; }
    if (this.age > sp.lifespan) hurt += this.maxHp * 0.03;
    if (this.poison > 0) { this.poison -= dt; hurt += 0.25; }
    if (!sp.aquatic && this.submerged) { this.breath -= dt / (7 + sp.size * (sp.swim ? 3 : 1)); if (this.breath <= 0) { this.breath = 0; hurt += this.maxHp * 0.15; } }
    else this.breath = Math.min(1, this.breath + dt / 2);
    if (sp.aquatic && !this.inWater) { this.dry += dt; if (this.dry > 5) hurt += this.maxHp * 0.12; } else this.dry = 0;
    if (hurt) {
      this.hp -= hurt * dt;
      if (this.hp <= 0) {
        const cause = this.full <= 0 ? 'starved' : this.poison > 0 ? 'poisoned' : (!sp.aquatic && this.breath <= 0) ? 'drowned' : sp.aquatic && this.dry > 5 ? 'dried out' : 'old age';
        this.die(cause, null, sim);
        return;
      }
    } else if (this.full > 0.35) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.012 * dt * (this.sleeping ? 3 : 1));
    this.speedMul = (0.75 + 0.25 * this.scale) * (this.hp < this.maxHp * 0.3 ? 0.8 : 1) * (this.energy < 0.1 ? 0.8 : 1) * (this.boost || 1);

    if (!this.controlled) {
      this.thinkT -= dt;
      if (this.thinkT <= 0) WM.AI.think(this, sim);
      WM.AI.act(this, sim, dt);
    }
    if (this.sleeping) { this.ctl.mx = 0; this.ctl.my = 0; this.ctl.jump = false; this.ctl.fly = false; }
    WM.locomote(this, world, dt);
    if (this.ctl.jump && !this.controlled) this.ctl.jump = false;
  };

  // ---------------- the simulation ----------------
  function Sim(world, species, seed) {
    this.world = world; this.species = species; this.seed = seed;
    this.cycle = new WM.Cycle(seed);
    this.creatures = [];
    this.events = []; this.noises = [];
    this.grid = new Map();
    this.rng = WM.RNG(seed + 55);
    this.time = 0;
    this.counts = new Array(species.length).fill(0);
    this.cam = null; // {x, y, w, h} in px for level-of-detail
    this.migrateT = 0; this.plantT = 0;
    this.stats = { births: 0, deaths: 0, kills: 0, starved: 0 };
    this.player = null;
    this.denUse = new Map();
  }
  const SP = Sim.prototype;

  SP.denType = function (sp) { return sp.aquatic ? 'water' : sp.fly ? 'roost' : 'land'; };
  SP.cap = function (sp) { return Math.round(sp.basePop * 1.5); };
  // Ruins are cramped and full of ladders and cables: big animals and those that cannot climb never start there.
  SP.denAllowed = function (sp, d) {
    // a walker must be able to get out of the den (no sealed pockets or ledges it cannot jump)
    if (d.type === 'land' && !sp.fly && d.reach !== undefined && !(d.reach & WM.reachBit(sp))) return false;
    if (d.ruin === undefined) d.ruin = this.world.regionAt(d.x, d.y - 4) === 'ruin';
    if (!d.ruin) return true;
    return sp.size < 4.5 && (sp.climb || sp.fly);
  };
  // how many creatures live around a den (used to spread the population out)
  SP.denLoad = function (d) {
    let n = 0;
    this.near(d.x, d.y - 8, 90, (o) => { if (!o.dead) n++; });
    return n + (this.denUse.get(d.id) || 0);
  };

  SP.spawn = function (sp, x, y, opts) {
    const c = new Creature(sp, x, y, Object.assign({ rng: this.rng, born: this.time }, opts));
    // nudge out of solid tiles
    for (let k = 0; k < 12 && WM.boxSolid(this.world, c.x, c.y, c.w, c.h); k++) c.y -= TILE / 2;
    this.creatures.push(c);
    this.counts[sp.id]++;
    return c;
  };
  SP.spawnAtDen = function (sp, opts) {
    const type = this.denType(sp);
    let dens = this.world.dens.filter((d) => d.type === type && sp.biomes.indexOf(d.biome) >= 0 && this.denAllowed(sp, d));
    if (!dens.length) dens = this.world.dens.filter((d) => sp.biomes.indexOf(d.biome) >= 0 && (sp.aquatic ? d.type === 'water' : d.type !== 'water') && this.denAllowed(sp, d));
    if (!dens.length) dens = this.world.dens.filter((d) => sp.biomes.indexOf(d.biome) >= 0 && (sp.aquatic ? d.type === 'water' : d.type !== 'water'));
    if (!dens.length) return null;
    // of a few random candidates, take the least crowded one
    let d = null, best = Infinity;
    for (let k = 0; k < 5; k++) {
      const cand = dens[Math.floor(this.rng() * dens.length)], load = this.denLoad(cand);
      if (load < best) { best = load; d = cand; }
    }
    this.denUse.set(d.id, (this.denUse.get(d.id) || 0) + 1);
    const c = this.spawn(sp, d.x + this.rng.range(-6, 6), d.y - 10, Object.assign({ den: d }, opts));
    c.y = d.y - c.h / 2 - 0.5;
    return c;
  };
  SP.populate = function () {
    this.denUse.clear();
    for (const sp of this.species) {
      const n = sp.basePop;
      let den = null;
      const group = sp.size >= 5 ? 2 : 4, spread = 40 + sp.size * 10; // giants roam in small, loose herds
      for (let i = 0; i < n; i++) {
        // social species start in groups
        if (!den || sp.social === 'solo' || (sp.social === 'pair' && i % 2 === 0) || (sp.social !== 'pair' && i % group === 0)) {
          const c = this.spawnAtDen(sp, {});
          den = c && c.home;
        } else {
          const c = this.spawn(sp, den.x + this.rng.range(-spread, spread), den.y - 10, { den });
          c.y = den.y - c.h / 2 - 0.5;
          this.denUse.set(den.id, (this.denUse.get(den.id) || 0) + 1);
        }
      }
    }
  };

  SP.event = function (e) { e.t = this.time; this.events.push(e); if (this.events.length > 200) this.events.shift(); };
  SP.noise = function (x, y, r, src) { this.noises.push({ x, y, r, src, t: 0.6 }); };

  SP.rebuildGrid = function () {
    this.grid.clear();
    for (const c of this.creatures) {
      const k = Math.floor(c.x / 64) * 4096 + Math.floor((c.y + 400) / 64);
      let a = this.grid.get(k);
      if (!a) { a = []; this.grid.set(k, a); }
      a.push(c);
    }
  };
  // call fn(c, d2) for creatures within r of (x,y)
  SP.near = function (x, y, r, fn) {
    const x0 = Math.floor((x - r) / 64), x1 = Math.floor((x + r) / 64);
    const y0 = Math.floor((y + 400 - r) / 64), y1 = Math.floor((y + 400 + r) / 64);
    const r2 = r * r;
    for (let gx = x0; gx <= x1; gx++) for (let gy = y0; gy <= y1; gy++) {
      const a = this.grid.get(gx * 4096 + gy);
      if (!a) continue;
      for (const c of a) {
        const dx = c.x - x, dy = c.y - y, d2 = dx * dx + dy * dy;
        if (d2 <= r2) fn(c, d2);
      }
    }
  };
  SP.nearCam = function (c, margin) {
    const m = this.cam;
    if (!m) return false;
    margin = margin || 0;
    return c.x > m.x - margin && c.x < m.x + m.w + margin && c.y > m.y - margin && c.y < m.y + m.h + margin;
  };

  SP.birth = function (mother, father) {
    const sp = mother.sp;
    const n = Math.min(this.rng.int(sp.litter[0], sp.litter[1]), this.cap(sp) - this.counts[sp.id]);
    const kids = [];
    for (let i = 0; i < n; i++) {
      const g = {
        sz: U.clamp((mother.gene.sz + father.gene.sz) / 2 + (this.rng() - 0.5) * 0.08, 0.8, 1.25),
        hue: U.clamp((mother.gene.hue + father.gene.hue) / 2 + (this.rng() - 0.5) * 10, -40, 40),
        light: U.clamp((mother.gene.light + father.gene.light) / 2 + (this.rng() - 0.5) * 0.06, -0.2, 0.2),
      };
      const k = this.spawn(sp, mother.x + this.rng.range(-4, 4), mother.y, { juvenile: true, gene: g, parent: mother, den: mother.home });
      kids.push(k);
    }
    mother.libido = 0; father.libido = 0;
    mother.breedT = sp.breedCd; father.breedT = sp.breedCd * 0.5;
    mother.full -= 0.15;
    this.stats.births += n;
    this.event({ type: 'birth', c: mother, father, kids });
    return kids;
  };

  SP.step = function (dt) {
    this.time += dt;
    this.cycle.step(dt);
    const world = this.world;
    // plants regrow (a little faster in the rain)
    this.plantT += dt;
    if (this.plantT >= 1) {
      const k = this.plantT * (1 + this.cycle.rain() * 0.6);
      this.plantT = 0;
      for (const p of world.plants) {
        if (p.food < p.max) { p.t += k; if (p.t >= p.def.regrow / p.max) { p.t = 0; p.food++; } }
      }
    }
    this.rebuildGrid();
    for (const n of this.noises) n.t -= dt;
    this.noises = this.noises.filter((n) => n.t > 0);
    const cs = this.creatures;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      c.update(dt, this);
      if (c.body || (WM.Body && this.nearCam(c, 120))) {
        if (!c.body && WM.Body) c.body = new WM.Body(c, world);
        if (this.nearCam(c, 200)) c.body.update(c, world, dt, this.time);
        else c.body = null;
      }
    }
    // remove decayed corpses
    let j = 0;
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (c.remove) continue;
      cs[j++] = c;
    }
    cs.length = j;
    this.counts.fill(0);
    for (const c of cs) if (!c.dead) this.counts[c.sp.id]++;
    // migration keeps the web from collapsing: a few newcomers wander in to replace lost species
    this.migrateT += dt;
    if (this.migrateT > 25) {
      this.migrateT = 0;
      for (const sp of this.species) {
        if (this.counts[sp.id] < Math.max(2, Math.floor(sp.basePop * 0.25))) {
          for (let i = 0; i < 2; i++) this.spawnAtDen(sp, {});
          this.event({ type: 'migrate', sp });
        }
      }
    }
  };

  SP.alive = function () { return this.creatures.filter((c) => !c.dead); };

  WM.Creature = Creature;
  WM.Sim = Sim;
})(globalThis.WM = globalThis.WM || {});
