// Scrawl — a running game: the world and its simulation, the player and other creatures,
// the camera, the day and night cycle, and the order everything is drawn in.
(function () {
  'use strict';
  const G = window.G;
  const DAY = 540; // seconds for a full day
  const NIGHT_TOP = G.hex32('#070914'), NIGHT_BOT = G.hex32('#1a1733');
  const DUSK = G.hex32('#c0643a');
  // what the player keeps through death: everything but the shards they carried
  const CARRY = ['bonus', 'mods', 'powers', 'grimoire', 'slot', 'equip', 'bag', 'artifacts', 'keys', 'cooldownMult', 'manaCostMult', 'magnetMult', 'hookes', 'castCount'];

  class Game {
    constructor(R, o) {
      this.R = R;
      this.seed = o.seed >>> 0;
      this.gen = o.gen || new G.Overworld(this.seed);
      this.world = new G.World(this.seed, this.gen);
      this.world.onObjects = (objs, chunk) => this.onObjects(objs, chunk);
      this.particles = new G.Particles(9000);
      this.gibs = new G.Gibs();
      this.creatures = [];
      this.projectiles = []; this.fields = []; this.bolts = []; this.beams = []; this.beamReq = []; this.rings = [];
      this.queue = [];
      this.pickups = G.Pickups ? new G.Pickups() : null;
      this.director = !o.noDirector && G.Director ? new G.Director(this) : null;
      this.listeners = [];
      this.time = 0;
      this.clock = o.clock === undefined ? 0.32 : o.clock;
      this.paused = false;
      this.simMargin = 64;
      this.frameMs = 16;
      this.objects = new Map();
      this.spawnPoint = o.spawn || { x: 14, y: null }; // beside the Altar of Beginnings
      this.deadT = 0;
      this.player = null;
      this.cam = { x: 0, y: 0 };
      if (G.Places) G.Places.init(this);
      this.defeated = new Set();
      this.bossFight = null;
      this.explored = new Set();
      this.codex = null;
      if (o.design) this.spawnPlayer(o.design, o.player);
    }
    // ---------- events ----------
    on(fn) { this.listeners.push(fn); }
    emit(type, data) {
      if (type === 'land' && data.who) this.dust(data.who.cx, data.who.feet, Math.min(14, data.v / 40));
      if (type === 'death' && data.who) this.onDeath(data.who);
      if (G.Codex) G.Codex.onEvent(type, data, this);
      for (const fn of this.listeners) fn(type, data, this);
    }
    shake(a) { const k = this.R.shakeMult === undefined ? 1 : this.R.shakeMult; this.R.shake = Math.max(this.R.shake, a * k); }
    // Runs fn after `delay` seconds of game time (immediately when delay is 0).
    later(delay, fn) { if (delay <= 0) fn(); else this.queue.push({ t: this.time + delay, fn }); }
    onDeath(c) {
      if (c === this.player) {
        // the shards stay where you fell; only the latest cache survives
        if (this.pickups) {
          this.pickups.list = this.pickups.list.filter((k) => k.kind !== 'cache');
          if (c.shards > 0) this.pickups.add('cache', c.cx, c.cy, { value: c.shards, still: true });
        }
        c.shards = 0;
      } else if (c.boss !== undefined && G.Bosses) G.Bosses.onDeath(this, c);
      if (c !== this.player && G.Codex) G.Codex.kill(this, c);
      else if (G.Enemies) G.Enemies.onDeath(this, c);
    }
    onObjects(objs) { for (const ob of objs) this.objects.set(ob.type + ':' + ob.x + ':' + ob.y, ob); }

    // ---------- the player ----------
    groundY(x) {
      const w = this.world;
      let y = Math.round(this.gen.surfaceAt(x)) - 80;
      for (let i = 0; i < 400; i++, y++) if (G.STAND[w.get(x, y)] || G.isLiquid(w.get(x, y))) return y;
      return y;
    }
    spawnPlayer(design, saved) {
      const sx = this.spawnPoint.x;
      const p = new G.Creature(this, design, { team: 'player', isPlayer: true, x: sx, y: 0 });
      this.placeOnGround(p, sx, this.spawnPoint.y);
      if (saved) Object.assign(p, saved);
      if (!p.powers) p.powers = this.starterPowers();
      if (!p.grimoire) p.grimoire = [];
      if (!p.shards) p.shards = 0;
      if (!p.keys) p.keys = [];
      if (p.slot === undefined) p.slot = 0;
      if (G.Items) { const hp = p.hp; G.Items.init(p); if (saved && saved.hp) p.hp = Math.min(p.maxHp, hp); }
      this.player = p;
      this.creatures.push(p);
      this.cam.x = p.cx; this.cam.y = p.cy;
      return p;
    }
    starterPowers() {
      const r = new G.RNG(this.seed ^ 0x5eed);
      const P = G.Powers;
      // the first power flies straight: an easy aim to learn on
      const a = P.generate(r, 'common', { emission: 'single', payload: 'explode', traj: 'straight' });
      const b = P.generate(r, 'common', { payload: r.pick(['fire', 'ice', 'lightning', 'water', 'acid']) });
      const c = P.generate(r, 'common', { payload: r.pick(['gravity', 'repulse', 'sand', 'resonance', 'transmute']) });
      return [a, b, c, null];
    }
    placeOnGround(c, x, y) {
      const gy = y === null || y === undefined ? this.groundY(Math.round(x)) : y;
      c.x = x; c.y = gy - c.bb - 2; c.vx = c.vy = 0;
      for (let i = 0; i < 60 && c.collidesAt(c.X, c.Y); i++) c.y -= 1;
    }
    setPlayerDesign(design) {
      const p = this.player;
      const keep = { hp: p.hp / p.maxHp, mana: p.mana };
      p.setDesign(design, false);
      p.hp = Math.max(1, keep.hp * p.maxHp);
      for (let i = 0; i < 60 && p.collidesAt(p.X, p.Y); i++) p.y -= 1;
    }
    respawn() {
      const p = this.player;
      const idx = this.creatures.indexOf(p);
      const np = new G.Creature(this, p.design, { team: 'player', isPlayer: true });
      for (const k of CARRY) np[k] = p[k];
      np.shards = 0;
      if (G.Items) G.Items.recompute(np);
      np.refreshStats(true);
      this.placeOnGround(np, this.spawnPoint.x, this.spawnPoint.y);
      if (idx >= 0) this.creatures[idx] = np; else this.creatures.push(np);
      this.player = np;
      this.deadT = 0;
      this.emit('respawn', { who: np });
    }

    // ---------- time of day ----------
    env() {
      if (this.inHeaven && G.Heaven) return G.Heaven.env();
      const sun = Math.sin(G.TAU * (this.clock - 0.25));
      const daylight = G.clamp((sun + 0.2) / 0.55, 0, 1);
      const night = 1 - daylight;
      const B = G.BIOMES[this.gen.biomeAt(Math.round(this.cam.x))];
      let top = G.hex32(B.sky[0]), bot = G.hex32(B.sky[1]);
      const dusk = Math.max(0, 1 - Math.abs(sun) / 0.3) * 0.55;
      bot = G.mixCol(bot, DUSK, dusk);
      top = G.mixCol(top, NIGHT_TOP, night);
      bot = G.mixCol(bot, NIGHT_BOT, night);
      const amb = [G.lerp(0.42, 1, daylight), G.lerp(0.46, 0.97, daylight), G.lerp(0.7, 0.92, daylight)];
      return { skyTop: top, skyBot: bot, night, daylight: 0.3 + 0.7 * daylight, ambient: amb, heaven: false, sun };
    }
    isNight() { return Math.sin(G.TAU * (this.clock - 0.25)) < -0.1; }

    // ---------- update ----------
    update(dt, inp) {
      if (this.paused) return;
      this.time += dt;
      this.clock = (this.clock + dt / DAY) % 1;
      for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].t <= this.time) { const q = this.queue[i]; this.queue.splice(i, 1); q.fn(); }
      const p = this.player;
      if (p && !p.dead) this.control(p, dt, inp);
      const slowed = this.fields.length > 0;
      if (G.Enemies) for (const c of this.creatures) if (c.brain && !c.dead) G.Enemies.think(this, c, dt);
      if (G.Bosses) for (const c of this.creatures) if (c.ai && !c.dead) G.Bosses.think(this, c, dt);
      // the Cracked Hourglass slows everything else while the player is near death
      const glass = p && !p.dead && p.bonus && p.bonus.hourglass && p.hp < p.maxHp * 0.3 ? 0.55 : 1;
      this.hourglass = glass < 1;
      for (const c of this.creatures) c.update((slowed ? dt * G.Powers.timeScaleAt(this, c.cx, c.cy, c.team) : dt) * (c === p ? 1 : glass));
      if (this.director) this.director.update(dt);
      if (G.Bosses) G.Bosses.update(this, dt);
      if (G.Heaven) G.Heaven.update(this, dt);
      if (G.Angel) G.Angel.update(this, dt);
      if (this.pickups) this.pickups.update(dt, this);
      if (G.Places) G.Places.update(this, dt);
      if (G.Codex) G.Codex.update(this, dt);
      if (G.Atlas) G.Atlas.mark(this, dt);
      if (p) p.input.jumpPressed = false;
      if (p && p.dead) {
        this.deadT += dt;
        if (this.deadT > 3) this.respawn();
      }
      this.creatures = this.creatures.filter((c) => !c.dead || c === this.player);
      // camera, with a look-ahead towards the aim
      if (p) {
        const look = p.dead ? 0 : 26;
        let tx = p.cx + Math.cos(p.aim) * look, ty = p.cy + Math.sin(p.aim) * look * 0.6;
        // in a great fight, frame both fighters
        const F = this.bossFight;
        if (F && !p.dead) {
          const f = F.wheel || F.bodies.find((c) => !c.dead && !c.hidden);
          const fx = f ? (f.cx !== undefined ? f.cx : f.x) : p.cx, fy = f ? (f.cy !== undefined ? f.cy : f.y) : p.cy;
          tx = p.cx + G.clamp((fx - p.cx) * 0.4, -this.R.vw * 0.28, this.R.vw * 0.28);
          ty = p.cy + G.clamp((fy - p.cy) * 0.4, -this.R.vh * 0.26, this.R.vh * 0.26);
        }
        const k = 1 - Math.pow(0.0005, dt);
        this.cam.x += (tx - this.cam.x) * k;
        this.cam.y += (ty - this.cam.y) * k;
      }
      const R = this.R;
      const camX = Math.floor(this.cam.x - R.vw / 2), camY = Math.floor(this.cam.y - R.vh / 2);
      const m = this.simMargin;
      const t0 = performance.now();
      G.Sim.step(this.world, camX - m, camY - m, camX + R.vw + m, camY + R.vh + m);
      this.simMs = performance.now() - t0;
      if (G.Powers) G.Powers.update(this, dt);
      this.particles.update(dt, this.world, slowed ? (x, y) => G.Powers.timeScaleAt(this, x, y, null) : null);
      this.gibs.update(dt, this.world, this.particles);
      if ((this.time * 60 | 0) % 90 === 0) this.world.unloadFar(this.cam.x, this.cam.y, 14);
      R.decay(dt);
    }
    // Player input -> the creature.
    control(p, dt, a) {
      p.input.mx = a.mx; p.input.my = a.my; p.input.jump = a.jump; p.input.down = a.down;
      if (a.jumpPressed) p.input.jumpPressed = true;
      const I = G.Input, R = this.R;
      if (I.aimMode === 'mouse') {
        const camX = Math.floor(this.cam.x - R.vw / 2), camY = Math.floor(this.cam.y - R.vh / 2);
        const wx = camX + I.mouse.x / R.scale, wy = camY + I.mouse.y / R.scale;
        const o = p.rig.castPoint();
        p.aim = Math.atan2(wy - o.y, wx - o.x);
        this.aimWorld = { x: wx, y: wy };
      } else {
        p.aim = I.padAim;
        this.aimWorld = null;
      }
      if (a.meleePressed || a.melee) p.melee();
      // powers: 1-4, Q, wheel or bumpers switch; casting follows the held button
      for (let i = 0; i < 4; i++) if (I.pressed && I.pressed('slot' + (i + 1)) && p.powers[i]) this.selectSlot(i);
      let wh = I.takeWheel ? I.takeWheel() : 0;
      if (I.pressed && I.pressed('next')) wh += 1;
      if (G.Places && ((I.pressed && I.pressed('interact')) || a.interactPressed)) G.Places.use(this);
      if (wh) {
        const n = p.powers.length;
        for (let k = 1; k <= n; k++) { const j = (((p.slot + Math.sign(wh) * k) % n) + n) % n; if (p.powers[j]) { this.selectSlot(j); break; } }
      }
      const pw = p.powers[p.slot];
      if (pw && (a.cast || a.castPressed)) G.Powers.cast(this, p, pw, { held: a.cast, pressed: a.castPressed });
    }
    selectSlot(i) {
      const p = this.player;
      if (p.slot !== i) { p.slot = i; this.emit('slot', { who: p, i }); }
    }
    meleeHit(attacker, hit) {
      for (const c of this.creatures) {
        if (c === attacker || c.dead || c.team === attacker.team) continue;
        const b = c.rig.bounds;
        if (!b || hit.x < b.x0 - hit.r || hit.x > b.x1 + hit.r || hit.y < b.y0 - hit.r || hit.y > b.y1 + hit.r) continue;
        const h = c.rig.hit(hit.x, hit.y, hit.r);
        if (h) {
          c.hurt(hit.dmg, { x: hit.x, y: hit.y, kx: hit.kx, ky: hit.ky, type: 'physical', radius: 3, part: h.part, source: attacker, sever: hit.kind === 'bite' });
          if (G.Enemies) G.Enemies.onMelee(this, attacker, c);
        }
      }
    }
    dust(x, y, n) {
      const w = this.world;
      const m = w.get(Math.round(x), Math.round(y) + 1);
      if (!G.STAND[m]) return;
      const col = G.Destroy.cellColor(w, Math.round(x), Math.round(y) + 1, m);
      for (let i = 0; i < n; i++) this.particles.spawn(x + (Math.random() - 0.5) * 10, y - 1, (Math.random() - 0.5) * 80, -Math.random() * 50, col, 0, 0.4 + Math.random() * 0.4, 0.6, G.PF.COLLIDE | G.PF.DRAG);
    }

    // ---------- draw ----------
    draw() {
      const R = this.R;
      const env = this.env();
      this.lastEnv = env;
      const fx = this.cam.x - R.vw / 2, fy = this.cam.y - R.vh / 2;
      const camX = Math.floor(fx), camY = Math.floor(fy);
      R.drawWorld(this.world, camX, camY, env);
      R.buildAmbient(this.gen, camX, camY, env);
      this.particles.draw(R.buf, R.vw, R.vh, camX, camY, R.light);
      R.putWorld();
      const ctx = R.lctx;
      ctx.imageSmoothingEnabled = false;
      if (G.Places) G.Places.draw(ctx, this, camX, camY, R.light, this.time);
      if (G.Bosses) G.Bosses.draw(ctx, this, camX, camY, R.light, this.time);
      if (G.Heaven) G.Heaven.draw(ctx, this, camX, camY, R.light, this.time);
      if (G.Angel) G.Angel.draw(ctx, this, camX, camY, R.light, this.time);
      this.gibs.draw(ctx, camX, camY);
      if (this.pickups) this.pickups.draw(ctx, camX, camY, R.light, this.time);
      for (const c of this.creatures) if (c !== this.player) c.draw(ctx, camX, camY);
      if (this.player) this.player.draw(ctx, camX, camY);
      if (G.Powers) G.Powers.draw(this, ctx, camX, camY, R.light);
      const p = this.player;
      if (p && !p.dead) {
        // the creature's eyes light its way; below ground they reach farther and burn brighter
        const under = !env.heaven && this.gen.surfaceAt && p.cy > this.gen.surfaceAt(Math.round(p.cx)) + 40;
        const k = under ? 1 : 0.55 + env.night * 0.35;
        R.light.addRadial(p.cx - camX, p.cy - camY, p.stats.light * (under ? 1.7 : 1) * (1 + ((p.bonus && p.bonus.light) || 0)), 0xffd8e8ff, k);
        if (p.burning > 0) R.light.addRadial(p.cx - camX, p.cy - camY, 40, 0xff3090ff, 0.6);
      }
      R.applyLighting();
      R.present(fx - camX, fy - camY);
      this.camX = camX; this.camY = camY;
    }
    // Screen (CSS pixels) of a world point.
    toScreen(x, y) {
      const R = this.R;
      return { x: (x - (this.cam.x - R.vw / 2)) * R.scale, y: (y - (this.cam.y - R.vh / 2)) * R.scale };
    }
  }
  G.Game = Game;
})();
