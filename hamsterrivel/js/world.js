// Hamsterrível — the authoritative world: steps hamsters, obstacles, items and projectiles,
// resolves hazards into damage, credits kills and emits events for gore, audio, UI and the network.
(function (root) {
  'use strict';
  const HR = root.HR;
  const C = HR.C;
  const D = HR.Damage;
  const Ham = HR.Ham;
  const Phys = HR.Phys;

  const EMPTY_INPUT = { mx: 0, my: 0, jump: false, bite: false, grab: false, up: false, down: false, nJump: 0, nBite: 0, nGrab: 0, nUp: 0, cx: 0, cy: 0, nClick: 0, nRot: 0, seq: 0 };
  HR.EMPTY_INPUT = EMPTY_INPUT;

  class World {
    constructor(level, opts) {
      opts = opts || {};
      this.level = level;
      this.hams = [];
      this.obs = [];
      this.items = [];
      this.proj = [];
      this.players = [];
      this.t = 0;
      this.tick = 0;
      this.seed = opts.seed || 1;
      this.rng = HR.rng(this.seed ^ 0x5eed);
      this.events = [];
      this.safe = !!opts.safe;
      this.mode = null;
      this.env = { solids: [], lines: [] };
      this.inputs = {};
      this.lastInputs = {};
      this.isHost = opts.isHost !== false;
      this.regen = !!opts.regen;
      this.pvp = opts.pvp !== false;   // biting, shoving and pulling other hamsters (a host option)   // passive regeneration (a host option; main.js sets it from the lobby config)
      this.statics = [];      // extra static solids (level pieces placed by mode code)
      this.nextItemId = 1;
    }

    event(e) { this.events.push(e); }
    drainEvents() { const e = this.events; this.events = []; return e; }

    hamById(id) { for (const h of this.hams) if (h.id === id) return h; return null; }
    hamOf(pid) { for (const h of this.hams) if (h.pid === pid) return h; return null; }
    playerById(pid) { for (const p of this.players) if (p.id === pid) return p; return null; }

    addPlayer(p) {
      if (!this.playerById(p.id)) this.players.push(p);
      return p;
    }
    removePlayer(pid) {
      const h = this.hamOf(pid);
      if (h) { Ham.releaseAll(h, this); this.hams.splice(this.hams.indexOf(h), 1); }
      this.players = this.players.filter((p) => p.id !== pid);
    }
    spawnHam(p, x, y) {
      let h = this.hamOf(p.id);
      if (!h) { h = Ham.create(p.id, p, x, y); this.hams.push(h); }
      else Ham.reset(h, x, y);
      h.name = p.name; h.look = p.look; h.bot = !!p.bot;
      return h;
    }

    addObstacle(type, x, y, rot, owner, extra) {
      const o = HR.OB.create(type, x, y, rot || 0, owner || 0, extra);
      this.obs.push(o);
      return o;
    }

    rebuildEnv() {
      const solids = this.statics.slice();
      const lines = [];
      for (const o of this.obs) {
        const def = HR.OB && HR.OB.defs[o.type];
        if (def && def.solids) for (const s of def.solids(o, this)) solids.push(s);
        if (def && def.lines) for (const l of def.lines(o, this)) lines.push(l);
      }
      if (this.lobby && HR.Lobby) HR.Lobby.envInto(this, solids, lines);
      this.env = { solids, lines };
    }

    inputFor(p) {
      if (p.bot && HR.Bot) return HR.Bot.think(this, this.hamOf(p.id), p);
      return this.inputs[p.id] || this.lastInputs[p.id] || EMPTY_INPUT;
    }

    step() {
      const dt = C.DT;
      this.tick++;
      if (this.mode && this.mode.preUpdate) this.mode.preUpdate(this, dt);
      // obstacles first so their solids are current for movement
      for (const o of this.obs) {
        const def = HR.OB && HR.OB.defs[o.type];
        o.t += dt;
        if (def && def.update) def.update(o, this, dt);
      }
      this.obs = this.obs.filter((o) => !o.dead);
      if (this.lobby && HR.Lobby) HR.Lobby.update(this, dt);
      this.rebuildEnv();

      for (const p of this.players) {
        const h = this.hamOf(p.id);
        if (!h) continue;
        const inp = (p.spectator || h.frozen) ? EMPTY_INPUT : this.inputFor(p);
        this.lastInputs[p.id] = inp;
        Ham.step(this, h, inp, dt);
      }
      // hamsters with no player (left the room mid-run) still fall and rot
      for (const h of this.hams) if (!this.playerById(h.pid)) Ham.step(this, h, EMPTY_INPUT, dt);

      this.applyObstacles(dt);
      this.stepProjectiles(dt);
      this.stepItems(dt);
      if (this.mode && this.mode.update) this.mode.update(this, dt);
      this.t += dt;
    }

    applyObstacles(dt) {
      for (const o of this.obs) {
        const def = HR.OB && HR.OB.defs[o.type];
        if (!def) continue;
        if (def.forces) {
          for (const f of def.forces(o, this)) {
            for (const h of this.hams) {
              if (h.carriedBy || h.station) continue;
              if (HR.rectsOverlap(f, Ham.box(h))) {
                h.vx += f.fx * dt; h.vy += f.fy * dt;
                if (f.fy < 0 && f.maxUp && h.vy < -f.maxUp) h.vy = -f.maxUp;
                if (!h.dead) h.lastHit = { owner: o.owner, t: this.t, src: o.type, obs: o.id };
              }
            }
          }
        }
        if (def.hazards) {
          const hz = def.hazards(o, this);
          for (const z of hz) this.applyHazard(o, z);
        }
      }
    }

    applyHazard(o, z) {
      for (const h of this.hams) {
        if (h.inside || (h.station && h.station.type === 'tube')) continue;
        if (z.alive && h.dead) continue;
        if ((h.hitCd[o.id + ':free'] || 0) > this.t) continue;   // just shoved off this obstacle
        const hits = Ham.partsInShape(h, z);
        if (!hits.length) continue;
        const list = z.all ? hits : [hits[0]];
        let any = false;
        for (const hit of list) {
          const key = o.id + ':' + (z.key || '') + ':' + (z.cdAll ? '*' : hit.part);   // cdAll: one cooldown for the whole hamster (no stun-locks)
          if ((h.hitCd[key] || 0) > this.t) continue;
          h.hitCd[key] = this.t + (z.cd || 0.25);
          const amt = z.dmg * (0.8 + this.rng() * 0.4) * (z.all ? Math.max(0.35, 1 - hit.depth * 0 - (list.indexOf(hit) * 0.12)) : 1);
          const g = Ham.GEO[hit.part];
          const lx = HR.clamp(((z.shape === 'circle' ? z.x : z.x + z.w / 2) - hit.p.x) / (g.rx * 1.2) * h.face, -0.9, 0.9);
          const ly = HR.clamp(((z.shape === 'circle' ? z.y : z.y + z.h / 2) - hit.p.y) / (g.ry * 1.2), -0.9, 0.9);
          const dir = z.dir || { x: h.x < (z.x + (z.w || 0) / 2) ? -1 : 1, y: -0.5 };
          this.damage(h, { part: hit.part, type: z.type, amount: amt, dir, x: hit.p.x, y: hit.p.y, lx, ly, cauterize: z.cauterize }, { kind: 'obstacle', owner: o.owner, obs: o.id, otype: o.type, cause: z.cause });
          any = true;
          if (h.dead && !z.all) break;
        }
        if (any && z.knock && !h.dead) {
          const kx = z.knockDir === 'face' ? h.face : z.knockAway ? Math.sign(h.x - (z.x + (z.w || 0) / 2)) || 1 : 1;
          Ham.impulse(h, z.knock.x * kx, z.knock.y); h.onGround = false; h.lockT = Math.max(h.lockT, z.lock || 0.15);
          h.pinT = 0;   // being flung off frees you
        }
        if (any && !h.dead && !z.trap) this.escapeLoop(h, o, z);
        if (any && z.onHit) z.onHit(h, this);
      }
    }

    // Hit by the same obstacle again and again (bouncing on tacks, flung back onto a stove): the third hit
    // in a row shoves you off it and leaves you alone for a moment. Traps (the blender pit) are exempt.
    escapeLoop(h, o, z) {
      const s = h.hazStreak;
      if (s && s.id === o.id && this.t - s.t < 1.6) { s.n++; s.t = this.t; } else h.hazStreak = { id: o.id, n: 1, t: this.t };
      if (h.hazStreak.n < 3) return;
      h.hazStreak = null;
      const cx = z.shape === 'circle' ? z.x : z.x + (z.w || 0) / 2, half = z.shape === 'circle' ? z.r : (z.w || 0) / 2;
      const dir = Math.abs(h.x - cx) < half * 0.5 ? h.face : Math.sign(h.x - cx) || h.face;
      h.vx = dir * 190; h.vy = Math.min(h.vy, -180); h.onGround = false;
      h.lockT = Math.max(h.lockT, 0.2); h.pinT = 0;
      h.hitCd[o.id + ':free'] = this.t + 1.2;
    }

    // Apply a hit through the damage model and broadcast its outcomes.
    damage(h, hit, src) {
      src = src || {};
      const wasDead = h.dead;
      const outs = D.apply(h.body, hit, { safe: this.safe, rng: this.rng });
      if (!outs.length) return outs;
      h.lastDmgT = this.t;   // regeneration waits for a quiet moment
      if (src.kind === 'obstacle') h.lastHit = { owner: src.owner, t: this.t, src: src.otype, obs: src.obs };
      Ham.onOutcomes(this, h, outs);
      this.event({ e: 'hit', id: h.id, outs: outs.map(slimOut), body: D.pack(h.body), seed: (this.rng() * 1e9) | 0, src: src.otype || src.kind || '', t: hit.type });
      if (!wasDead && outs.some((o) => o.k === 'death')) {
        const cause = src.cause || (hit.type === 'bite' ? 'bite' : hit.type);
        this.kill(h, cause, src);
      }
      return outs;
    }

    kill(h, cause, src) {
      if (h.dead) return;
      src = src || {};
      h.dead = true; h.cause = cause; h.deathT = this.t;
      Ham.releaseAll(h, this);
      h.station = null; h.inside = false;
      h.ghost = { x: h.x, y: h.y - 14, vx: 0, vy: -30, face: h.face };
      let killer = 0, killerObs = '';
      if (src.kind === 'obstacle') { killer = src.owner || 0; killerObs = src.otype; }
      else if (cause === 'void' && h.lastHit && this.t - h.lastHit.t <= 3) { killer = h.lastHit.owner || 0; killerObs = h.lastHit.src; }
      const touch = h.lastTouch && this.t - h.lastTouch.t <= 3 ? h.lastTouch.pid : 0;
      if (cause === 'void') h.vy = Math.max(h.vy, 200);
      const info = { e: 'death', id: h.id, pid: h.pid, cause, killer, obs: killerObs, touch, x: h.x, y: h.y };
      this.event(info);
      if (this.mode && this.mode.onDeath) this.mode.onDeath(this, h, info);
    }

    stepProjectiles(dt) {
      for (const p of this.proj) {
        p.t += dt;
        const def = HR.OB && HR.OB.proj[p.kind];
        if (def && def.update) def.update(p, this, dt);
        else { p.x += p.vx * dt; p.y += p.vy * dt; }
        if (def && def.hazard && !p.dead) {
          const z = def.hazard(p, this);
          if (z) {
            for (const h of this.hams) {
              if (h.pid === p.ownerPid && p.t < 0.3) continue;
              if (h.inside || h.station) continue;
              const hits = Ham.partsInShape(h, z);
              if (hits.length) {
                const hit = hits[0];
                this.damage(h, { part: hit.part, type: z.type, amount: z.dmg * (0.85 + this.rng() * 0.3), dir: { x: Math.sign(p.vx) || 1, y: 0 }, x: hit.p.x, y: hit.p.y }, { kind: p.owner !== undefined ? 'obstacle' : 'proj', owner: p.owner, obs: p.src, otype: p.srcType });
                if (z.knock && !h.dead) Ham.impulse(h, z.knock.x * (Math.sign(p.vx) || 1), z.knock.y);
                if (!z.pierceThrough) { p.dead = true; break; }
              }
            }
          }
        }
        if (p.t > (p.life || 4) || p.y > this.level.killY + 100) p.dead = true;
      }
      this.proj = this.proj.filter((p) => !p.dead);
    }

    spawnItem(kind, x, y, vx, vy, extra) {
      const it = Object.assign({ id: this.nextItemId++, kind, x, y, vx: vx || 0, vy: vy || 0, w: 7, h: 5, onGround: false, t: 0, noPick: 0.5 }, extra || {});
      this.items.push(it);
      return it;
    }

    stepItems(dt) {
      for (const it of this.items) {
        it.t += dt;
        if (it.noPick > 0) it.noPick -= dt;
        if (!it.fixed) {
          it.vy = Math.min(C.MAX_FALL, it.vy + C.G * dt);
          it.vx = HR.approach(it.vx, 0, (it.onGround ? 300 : 20) * dt);
          Phys.moveBody(it, this.level, this.env, dt);
          if (it.y > this.level.killY + 50) it.dead = true;
        }
        if (it.kind === 'almond' && it.noPick <= 0) {
          for (const h of this.hams) {
            if (h.dead || h.inside || h.station || h.body.parts.cheeks.gone || h.body.parts.head.gone) continue;
            if (h.cheeks >= Ham.MAX_CHEEKS) continue;
            const k = Ham.K, mx = h.x + h.face * (Ham.MOUTH.x - 3 * k + Ham.offset(h));
            if (Math.abs(mx - it.x) < 10 * k && Math.abs(h.y - 6 * k - it.y) < 12 * k) {
              h.cheeks++; it.dead = true;
              this.event({ e: 'sfx', s: 'plim', x: it.x, y: it.y });
              if (this.mode && this.mode.onPickup) this.mode.onPickup(this, h, it);
              break;
            }
          }
        }
      }
      this.items = this.items.filter((it) => !it.dead);
    }

    // Almonds fly out of the cheeks when bitten, burst or hit hard.
    spillAlmonds(h, n) {
      n = Math.min(n, h.cheeks);
      for (let i = 0; i < n; i++) {
        h.cheeks--;
        const hx = h.x + h.face * (12 * Ham.K + Ham.offset(h));
        this.spawnItem('almond', hx, h.y - 8 * Ham.K, (this.rng() - 0.5) * 220, -160 - this.rng() * 120, { noPick: 0.6 });
      }
      if (n > 0) this.event({ e: 'sfx', s: 'spill', x: h.x, y: h.y });
    }

    // With full cheeks, the bite button spits one almond as a little projectile.
    spitAlmond(h) {
      if (h.cheeks <= 0) return;
      h.cheeks--;
      const x = h.x + h.face * (Ham.MOUTH.x + Ham.offset(h)), y = h.y + Ham.MOUTH.y;
      this.proj.push({ id: this.nextItemId++, kind: 'spit', x, y, vx: h.face * 330 + h.vx * 0.5, vy: -60, t: 0, life: 2, ownerPid: h.pid });
      this.event({ e: 'sfx', s: 'spit', x, y });
      this.event({ e: 'pop', text: 'PTU!', x, y: y - 6, c: 0 });
    }
  }

  function slimOut(o) {
    const r = { k: o.k, part: o.part, type: o.type, x: Math.round(o.x || 0), y: Math.round(o.y || 0), dx: +(o.dir ? o.dir.x : 0).toFixed(2), dy: +(o.dir ? o.dir.y : 0).toFixed(2) };
    if (o.removed) r.removed = o.removed;
    if (o.crumble) r.crumble = 1;
    if (o.cauterize) r.cauterize = 1;
    if (o.burst) r.burst = 1;
    if (o.big) r.big = 1;
    if (o.gone) r.gone = 1;
    if (o.dur) r.dur = o.dur;
    return r;
  }

  HR.World = World;
})(typeof window !== 'undefined' ? window : globalThis);
