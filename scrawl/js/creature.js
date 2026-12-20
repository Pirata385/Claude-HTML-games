// Scrawl — creatures: a drawn body (rig) moving through the pixel world.
// Movement comes from the body: legs give speed, jump and step height, wings give flight
// or gliding, tentacles swim and cling, and every part lost to damage takes its ability
// with it. Collision is an axis-aligned box tested against standable cells one pixel at a
// time. The same class drives the player, every enemy and the guardians.
(function () {
  'use strict';
  const G = window.G;
  const M = G.M, S = G.S;
  const STAND = G.STAND, STATE = G.STATE;

  const DMG_LAVA = 9, DMG_FIRE = 3, DMG_ACID = 5, DMG_POISON = 2;

  class Creature {
    constructor(game, design, o) {
      o = o || {};
      this.game = game;
      this.world = game.world;
      this.team = o.team || 'enemy';
      this.isPlayer = !!o.isPlayer;
      this.kind = o.kind || null;
      this.x = o.x || 0; this.y = o.y || 0;
      this.vx = 0; this.vy = 0;
      this.f = 1; this.aim = 0;
      this.input = { mx: 0, my: 0, jump: false, jumpPressed: false, down: false };
      this.bonus = {};
      this.mods = { speed: 1, jump: 1, armor: 0, hpMult: o.hpMult || 1, dmgMult: 1, fallImmune: false, swim: 1, flight: 1 };
      this.grounded = false; this.flying = false; this.gliding = false; this.swimming = false; this.clinging = 0;
      this.inLiquid = 0; this.liquid = 0;
      this.casting = 0; this.attack = 0; this.bite = 0; this.attackCd = 0;
      this.flash = 0; this.invuln = 0; this.dead = false; this.hurtT = 99;
      this.burning = 0; this.poisoned = 0; this.slowed = 0; this.frozen = 0;
      this.coyote = 0; this.jumpBuf = 0; this.jumpHeld = 0; this.cut = false; this.pushed = 0;
      this.fallV = 0; this.envT = 0; this.age = 0;
      this.wallDir = 0; this.ceiling = false;
      // movement modes for other creatures: hovering, passing through walls, burrowing
      this.float = !!o.float; this.noclip = !!o.noclip; this.burrow = !!o.burrow;
      this.setDesign(design, true);
    }
    setDesign(design, full) {
      this.design = design;
      this.rig = new G.Rig(design);
      this.baseStats = G.bodyStats(this.rig);
      this.refreshStats(full);
      this.layoutBox();
    }
    // Abilities come from the parts still attached; max health from the drawn body.
    refreshStats(full) {
      const b = this.bonus, m = this.mods;
      this.stats = G.bodyStats(this.rig);
      this.maxHp = Math.round(this.baseStats.maxHp * m.hpMult + (b.hp || 0));
      this.maxMana = Math.round(100 + (b.mana || 0));
      this.maxStamina = Math.round(this.baseStats.stamina + (b.stamina || 0));
      if (full || this.hp === undefined) { this.hp = this.maxHp; this.mana = this.maxMana; this.stamina = this.maxStamina; }
      this.hp = Math.min(this.hp, this.maxHp);
      this.mana = Math.min(this.mana, this.maxMana);
      this.stamina = Math.min(this.stamina, this.maxStamina);
      const st = this.stats;
      this.stepH = st.legs ? G.clamp(Math.round((st.legLen / st.legs) * 0.32), 2, 7) : 3;
    }
    // Integer collision box relative to the root, mirrored with the facing.
    layoutBox() {
      const b = this.rig.box;
      const w = Math.max(4, Math.round(b.hw * 2));
      this.bw = w;
      this.bl = Math.round(this.f * b.cx - w / 2);
      this.br = this.bl + w - 1;
      this.bt = Math.round(b.y0);
      this.bb = Math.round(b.y1) - 1;
      if (this.bb - this.bt < 4) this.bt = this.bb - 4;
    }
    get X() { return Math.round(this.x); }
    get Y() { return Math.round(this.y); }
    get cx() { return this.x + (this.bl + this.br + 1) / 2; }
    get cy() { return this.y + (this.bt + this.bb + 1) / 2; }
    get feet() { return this.y + this.bb + 1; }

    // ---------- collision ----------
    rectSolid(x0, y0, x1, y1) {
      const w = this.world;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (STAND[w.get(x, y)]) return true;
      return false;
    }
    collidesAt(X, Y) { return this.rectSolid(X + this.bl, Y + this.bt, X + this.br, Y + this.bb); }
    colSolid(x, Y) { return this.rectSolid(x, Y + this.bt, x, Y + this.bb); }
    rowSolid(y, X) { return this.rectSolid(X + this.bl, y, X + this.br, y); }
    // Ground probe for the legs: top of the first standable cell at x between y0 and y1.
    groundFn() {
      if (!this._ground) {
        const w = this.world;
        this._ground = (x, y0, y1) => {
          let prev = STAND[w.get(x, y0 - 1)];
          for (let y = y0; y <= y1; y++) {
            const s = STAND[w.get(x, y)];
            if (s && !prev) return y;
            prev = s;
          }
          return null;
        };
      }
      return this._ground;
    }
    face(f) {
      if (f === this.f) return;
      const oldF = this.f, oldX = this.x;
      this.f = f;
      this.layoutBox();
      if (!this.collidesAt(this.X, this.Y)) return;
      for (let d = 1; d <= this.bw; d++) {
        for (const s of [-f, f]) if (!this.collidesAt(this.X + s * d, this.Y)) { this.x += s * d; return; }
      }
      this.f = oldF; this.x = oldX; this.layoutBox();
    }

    // ---------- update ----------
    update(dt) {
      if (this.dead) return;
      this.age += dt;
      const st = this.stats, inp = this.input, mods = this.mods;
      const frozen = this.frozen > 0;
      this.timers(dt);
      // facing: aim decides while casting, else the direction of travel
      if (!frozen) {
        if (this.casting > 0 || this.attack > 0) this.face(Math.cos(this.aim) >= 0 ? 1 : -1);
        else if (inp.mx > 0.2) this.face(1);
        else if (inp.mx < -0.2) this.face(-1);
      }
      this.senseLiquid();
      const slow = (this.slowed > 0 ? 0.55 : 1) * (frozen ? 0 : 1);
      const speed = st.speed * mods.speed * slow;
      const mx = frozen ? 0 : inp.mx;
      this.flying = false; this.gliding = false; this.clinging = 0;
      // hovering and burrowing do not depend on legs: give them a floor speed
      if (this.float || this.burrow) { this.hover(dt, Math.max(speed, 70 * mods.speed * slow), mx, frozen); return; }
      if (inp.jumpPressed) this.jumpBuf = 0.14;
      if (this.grounded) this.coyote = 0.1;
      if (this.swimming) {
        const sw = speed * 0.85 * st.swim * mods.swim;
        this.vx = G.approach(this.vx, mx * sw, sw * 5 * dt);
        let my = inp.my;
        if (inp.jump) my = -1;
        this.vy = G.approach(this.vy, my * sw * 0.9 + 14, sw * 4 * dt);
        this.stamina = Math.min(this.maxStamina, this.stamina + 20 * dt);
        if (this.jumpBuf > 0 && this.liquidTop()) { this.vy = -st.jump * 0.75; this.jumpBuf = 0; }
      } else {
        // knockback and force fields briefly overpower the creature's own footing
        const grip = this.pushed > 0 ? 0.08 : 1;
        const acc = (this.grounded ? speed * 11 : speed * 4.5) * grip;
        if (Math.abs(this.vx) <= speed * 1.05 || Math.sign(mx) !== Math.sign(this.vx) || this.grounded) this.vx = G.approach(this.vx, mx * speed, acc * dt);
        if (this.grounded && Math.abs(mx) < 0.1) this.vx = G.approach(this.vx, 0, speed * 14 * dt * grip);
        let grav = G.GRAVITY;
        // jumping
        if (this.jumpBuf > 0 && this.coyote > 0 && !frozen) {
          this.vy = -st.jump * mods.jump;
          this.jumpBuf = 0; this.coyote = 0; this.grounded = false; this.cut = false; this.jumpHeld = 0;
          this.emit('jump');
        }
        if (inp.jump) this.jumpHeld += dt; else if (this.vy < 0 && !this.cut && this.jumpHeld < 0.3) { this.vy *= 0.5; this.cut = true; }
        // climbing walls and hanging from ceilings
        if (st.cling && !this.grounded && !frozen) {
          if (this.wallDir && Math.sign(mx) === this.wallDir) {
            this.clinging = this.wallDir;
            this.vy = inp.jump || inp.my < -0.3 ? -speed * 0.75 : inp.my > 0.3 || inp.down ? speed * 0.6 : Math.min(this.vy, 10);
            grav = 0;
          } else if (this.ceiling && (inp.my < -0.3 || inp.jump) && this.vy <= 20) {
            this.clinging = 2; this.vy = -20; grav = 0;
            this.vx = G.approach(this.vx, mx * speed * 0.6, speed * 8 * dt);
          }
        }
        // wings
        if (!this.grounded && !this.clinging && inp.jump && !frozen) {
          const canFly = st.flight === 'fly' && this.stamina > 0 && this.jumpHeld > 0.12;
          if (canFly) {
            this.flying = true;
            const lift = 1500 * mods.flight;
            this.vy = Math.max(this.vy - lift * dt, -150 * mods.flight);
            this.stamina = Math.max(0, this.stamina - 16 * dt);
          } else if (st.flight !== 'none' && this.vy > 0) {
            this.gliding = true;
            this.vy = Math.min(this.vy, 48);
            this.vx = G.approach(this.vx, mx * speed * 1.35, speed * 3 * dt);
          }
        }
        if (this.grounded) this.stamina = Math.min(this.maxStamina, this.stamina + 35 * dt);
        this.vy += grav * dt;
        if (this.vy > 700) this.vy = 700;
        if (!this.grounded && !this.flying && !this.gliding && this.vy > this.fallV) this.fallV = this.vy;
        if (this.flying || this.gliding || this.clinging) this.fallV = 0;
      }
      this.move(dt);
      this.unstick();
      this.probe();
      this.environment(dt);
      // animation
      const ground = this.groundFn();
      if (!this._solid) { const w = this.world; this._solid = (x, y) => STAND[w.get(x, y)] === 1; }
      this.rig.update(dt, {
        solid: this._solid,
        x: this.x, y: this.y, vx: this.grounded || this.swimming ? this.vx : this.vx * 0.6, vy: this.vy, f: this.f, aim: this.aim,
        grounded: this.grounded, flying: this.flying || (this.clinging === 2), gliding: this.gliding, swimming: this.swimming,
        casting: this.casting, attack: this.attack, bite: this.bite, ground,
      });
    }
    // Hovering, ghostly and burrowing bodies steer in two dimensions.
    hover(dt, speed, mx, frozen) {
      const inp = this.input, grip = this.pushed > 0 ? 0.1 : 1;
      const my = frozen ? 0 : inp.my;
      let airborne = false;
      if (this.burrow) {
        const X = this.X, Y = this.Y;
        const inside = this.rectSolid(X + this.bl - 2, Y + this.bt - 2, X + this.br + 2, Y + this.bb + 6);
        airborne = !inside;
        if (!airborne && !frozen) {
          const r = Math.max(4, (this.br - this.bl) * 0.45);
          const hx = this.cx + Math.sign(this.vx || this.f) * r * 0.6, hy = this.cy + Math.sign(this.vy) * r * 0.4;
          G.Destroy.carve(this.world, this.game.particles, hx, hy, r, 45, { debris: 0.25, speed: 60 });
        }
      }
      if (airborne) { this.vy += G.GRAVITY * 0.8 * dt; this.vx = G.approach(this.vx, mx * speed * 0.5, speed * dt); }
      else {
        // earth is thick: a burrower that drops in from the air stops quickly
        const acc = (this.burrow ? Math.max(speed * 4, 500) : speed * 4) * dt * grip;
        this.vx = G.approach(this.vx, mx * speed, acc);
        this.vy = G.approach(this.vy, my * speed, acc);
      }
      this.flying = this.float && !this.burrow;
      if (this.noclip || this.burrow) { this.x += this.vx * dt; this.y += this.vy * dt; this.grounded = false; this.wallDir = 0; }
      else { this.move(dt); this.unstick(); this.probe(); this.grounded = false; }
      this.senseLiquid();
      this.swimming = false;
      this.environment(dt);
      this.rig.update(dt, {
        solid: this.noclip ? null : this._solid || (this._solid = ((w) => (x, y) => STAND[w.get(x, y)] === 1)(this.world)),
        x: this.x, y: this.y, vx: this.vx, vy: this.vy, f: this.f, aim: this.aim,
        grounded: false, flying: this.flying, gliding: false, swimming: this.burrow, casting: this.casting, attack: this.attack, bite: this.bite, ground: this.groundFn(),
      });
    }
    timers(dt) {
      this.coyote -= dt; this.jumpBuf -= dt;
      this.casting = Math.max(0, this.casting - dt);
      this.attack = Math.max(0, this.attack - dt * 4);
      this.bite = Math.max(0, this.bite - dt * 5);
      this.attackCd -= dt;
      this.flash = Math.max(0, this.flash - dt * 5);
      this.invuln = Math.max(0, this.invuln - dt);
      this.slowed = Math.max(0, this.slowed - dt);
      this.pushed = Math.max(0, this.pushed - dt);
      this.frozen = Math.max(0, this.frozen - dt);
      this.hurtT += dt;
      this.mana = Math.min(this.maxMana, this.mana + (9 + (this.bonus.manaRegen || 0)) * dt);
      // Leibniz's Monad: lost parts grow back on their own
      if (this.bonus.regrow && this.rig.parts.some((q) => q.lost)) { this.regrowT = (this.regrowT || 0) + dt; if (this.regrowT > this.bonus.regrow) { this.regrowT = 0; this.regrow(); this.emit('regrow', {}); } }
      if (this.isPlayer && this.hurtT > 6 && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.012 * dt);
    }
    // Moves one pixel at a time; blocked horizontal moves try to step up first.
    move(dt) {
      let dx = this.vx * dt, dy = this.vy * dt;
      const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), 1e-6));
      const sx = dx / n, sy = dy / n;
      let landed = false;
      this.wallDir = 0;
      for (let i = 0; i < n; i++) {
        if (sx) {
          const nx = this.x + sx, NX = Math.round(nx), X = this.X;
          if (NX === X) this.x = nx;
          else {
            const dir = NX > X ? 1 : -1;
            const col = dir > 0 ? NX + this.br : NX + this.bl;
            if (!this.colSolid(col, this.Y)) this.x = nx;
            else {
              let stepped = false;
              if (this.grounded || this.swimming || this.clinging) {
                for (let up = 1; up <= this.stepH; up++) {
                  if (!this.collidesAt(NX, this.Y - up)) { this.x = nx; this.y -= up; stepped = true; break; }
                }
              }
              if (!stepped) { this.wallDir = dir; this.vx = 0; }
            }
          }
        }
        if (sy) {
          const ny = this.y + sy, NY = Math.round(ny), Y = this.Y;
          if (NY === Y) this.y = ny;
          else {
            const row = NY > Y ? NY + this.bb : NY + this.bt;
            if (!this.rowSolid(row, this.X)) this.y = ny;
            else {
              if (sy > 0) landed = true;
              this.y = Y;
              this.vy = 0;
              break;
            }
          }
        }
      }
      if (landed) this.land();
    }
    land() {
      const v = this.fallV;
      this.fallV = 0;
      if (v > 430 && !this.mods.fallImmune) {
        const dmg = (v - 430) * 0.11 * Math.pow(this.stats.mass, 0.3);
        this.hurt(dmg, { x: this.x, y: this.feet - 2, type: 'fall', radius: 2, noKnock: true });
        if (this.game.shake && this.isPlayer) this.game.shake(Math.min(8, dmg * 0.3));
      }
      if (v > 200) this.emit('land', { v });
    }
    // Sand or water poured into the body pushes it up, a pixel per frame.
    unstick() {
      if (!this.collidesAt(this.X, this.Y)) return;
      for (let up = 1; up <= 3; up++) if (!this.collidesAt(this.X, this.Y - up)) { this.y -= up; return; }
      for (let s = 1; s <= 3; s++) {
        if (!this.collidesAt(this.X - s, this.Y)) { this.x -= s; return; }
        if (!this.collidesAt(this.X + s, this.Y)) { this.x += s; return; }
      }
      this.y -= 1;
    }
    probe() {
      const X = this.X, Y = this.Y;
      const was = this.grounded;
      this.grounded = !this.swimming && this.vy >= 0 && this.rowSolid(Y + this.bb + 1, X);
      if (this.grounded) this.fallV = 0;
      this.ceiling = this.rowSolid(Y + this.bt - 1, X);
      if (!this.wallDir && this.stats.cling) {
        if (this.colSolid(X + this.br + 1, Y)) this.wallDir = 1;
        else if (this.colSolid(X + this.bl - 1, Y)) this.wallDir = -1;
      }
      if (!was && this.grounded) this.cut = true;
    }
    senseLiquid() {
      const w = this.world, X = this.X, Y = this.Y;
      const cx = X + ((this.bl + this.br) >> 1);
      const mid = Y + ((this.bt + this.bb) >> 1), low = Y + this.bb;
      const a = w.get(cx, mid), b = w.get(cx, low);
      this.liquid = STATE[a] === S.LIQUID ? a : STATE[b] === S.LIQUID ? b : 0;
      this.swimming = STATE[a] === S.LIQUID;
      this.inLiquid = this.liquid ? 1 : 0;
    }
    liquidTop() {
      const w = this.world;
      const cx = this.X + ((this.bl + this.br) >> 1);
      return STATE[w.get(cx, this.Y + this.bt - 2)] !== S.LIQUID;
    }
    // Hazards touching the body, checked four times a second on a sparse grid.
    environment(dt) {
      if (this.burning > 0) {
        this.burning -= dt;
        if (this.swimming && this.liquid === M.WATER) this.burning = 0;
        if (Math.random() < dt * 12) this.spark(0xff2a8cff, -40);
      }
      this.envT -= dt;
      if (this.envT > 0) return;
      this.envT = 0.25;
      const w = this.world, X = this.X, Y = this.Y;
      let lava = 0, fire = 0, acid = 0, poison = 0, holy = 0, slime = 0;
      for (let gy = 0; gy <= 3; gy++) for (let gx = 0; gx <= 3; gx++) {
        const x = X + Math.round(G.lerp(this.bl, this.br, gx / 3)), y = Y + Math.round(G.lerp(this.bt, this.bb + 1, gy / 3));
        const m = w.get(x, y);
        if (m === M.LAVA) lava++;
        else if (m === M.FIRE) fire++;
        else if (m === M.ACID) acid++;
        else if (m === M.POISON) poison++;
        else if (m === M.HOLY) holy++;
        else if (m === M.SLIME || m === M.MUD) slime++;
      }
      const res = this.bonus.res || {};
      if (lava) { this.hurt(DMG_LAVA * (1 - (res.fire || 0)), { type: 'fire', env: true }); this.burning = Math.max(this.burning, 3); }
      if (fire) { this.burning = Math.max(this.burning, 2); }
      if (this.burning > 0) this.hurt(DMG_FIRE * (1 - (res.fire || 0)), { type: 'fire', env: true, noFlash: true });
      if (acid) this.hurt(DMG_ACID * (1 - (res.acid || 0)), { type: 'acid', env: true });
      if (poison) { this.poisoned = 2; }
      if (this.poisoned > 0) { this.poisoned -= 0.25; this.hurt(DMG_POISON * (1 - (res.poison || 0)), { type: 'poison', env: true, noFlash: true }); }
      if (slime) this.slowed = 0.4;
      if (holy && this.isPlayer) this.hp = Math.min(this.maxHp, this.hp + 2);
      else if (holy && this.family === 'undead') this.hurt(6, { type: 'holy', env: true });
    }

    // ---------- actions ----------
    // Melee with the best part: a bite, a tail whip, a claw swipe or a ram. Soft terrain is dug.
    melee() {
      if (this.attackCd > 0 || this.dead || this.frozen > 0) return null;
      const st = this.stats;
      const kind = st.melee;
      this.attackCd = kind === 'bite' ? 0.5 : 0.4;
      this.attack = 1;
      if (kind === 'bite') this.bite = 1;
      const reach = G.clamp(this.bw * 0.5 + 8, 10, 22);
      const ox = this.cx + Math.cos(this.aim) * reach, oy = this.cy + Math.sin(this.aim) * reach * 0.8;
      const dmg = st.meleeDmg * this.mods.dmgMult * (1 + (this.bonus.melee || 0));
      const r = kind === 'bite' ? 6 : kind === 'whip' ? 8 : 6;
      const parts = this.game.particles;
      G.Destroy.carve(this.world, parts, ox, oy, r * 0.8, 14 + st.mass * 4, { debris: 0.5, speed: 90 });
      const hit = { x: ox, y: oy, r, dmg, kind, kx: Math.cos(this.aim) * (120 + st.mass * 40), ky: -60 };
      this.emit('melee', hit);
      if (this.game.meleeHit) this.game.meleeHit(this, hit);
      return hit;
    }

    // ---------- damage ----------
    // o: { x, y, kx, ky, type, radius, part, source, env, noKnock, noFlash, sever }
    hurt(amount, o) {
      o = o || {};
      if (this.dead || amount <= 0) return 0;
      if (this.invuln > 0 && !o.env) return 0;
      // what the attacker carries: damage bonuses, critical strikes, knockback, life drain
      const src = o.source && o.source !== this ? o.source : null, sb = (src && src.bonus) || null;
      let crit = false;
      if (sb) {
        amount *= 1 + (sb.dmg || 0) + ((sb.pay && sb.pay[o.type]) || 0);
        if (sb.crit && Math.random() < sb.crit) { amount *= sb.critMult || 1.5; crit = true; }
        if (sb.knock) { o = Object.assign({}, o, { kx: (o.kx || 0) * (1 + sb.knock), ky: (o.ky || 0) * (1 + sb.knock * 0.5) }); }
      }
      if (!o.env && this.bonus.dodge && Math.random() < this.bonus.dodge) { this.emit('dodge', {}); this.invuln = Math.max(this.invuln, 0.15); return 0; }
      const armor = G.clamp(this.mods.armor + (this.bonus.armor || 0), 0, 0.75);
      const res = (this.bonus.res && this.bonus.res[o.type]) || 0;
      const weak = this.weak && this.weak[o.type] !== undefined ? this.weak[o.type] : 1;
      const dmg = amount * (1 - armor) * (1 - res) * weak * (this.dmgTaken || 1);
      this.hp -= dmg;
      if (src) this.lastSource = src;
      if (crit) this.emit('crit', { dmg });
      if (sb && sb.leech && !src.dead) src.hp = Math.min(src.maxHp, src.hp + dmg * sb.leech);
      // Gödel's Knot: one killing blow between rests does not kill
      if (this.hp <= 0 && this.bonus.godel && !this.godelUsed) { this.godelUsed = true; this.hp = this.maxHp * 0.3; this.invuln = 1; this.emit('godel', {}); }
      this.hurtT = 0;
      if (!o.noFlash) this.flash = 1;
      if (!o.env && this.isPlayer) this.invuln = 0.3;
      if (!o.noKnock && (o.kx || o.ky)) {
        const k = 1 - this.stats.knockResist;
        this.vx += (o.kx || 0) * k / Math.max(0.6, Math.sqrt(this.stats.mass));
        this.vy += (o.ky || 0) * k / Math.max(0.6, Math.sqrt(this.stats.mass));
        this.pushed = 0.2;
      }
      if (!o.env || Math.random() < 0.35) this.chip(dmg * (1 + ((sb && sb.chip) || 0)), o);
      this.emit('hurt', { dmg, o });
      if (this.hp <= 0) this.die(o);
      return dmg;
    }
    // Knocks pixels off the body where it was hit; a limb that loses most of them falls off.
    chip(dmg, o) {
      const rig = this.rig;
      let hit = null;
      if (o.part && !o.part.lost) {
        const p = o.part, s = p.segs[(Math.random() * p.segs.length) | 0];
        const l = G.worldToSeg(s, rig.f, o.x === undefined ? s.wx : o.x, o.y === undefined ? s.wy : o.y);
        hit = { part: p, seg: s, lx: l.x, ly: l.y };
      }
      if (!hit && o.x !== undefined) hit = rig.hit(o.x, o.y, (o.radius || 2) + 2);
      if (!hit) {
        const alive = rig.parts.filter((p) => !p.lost && p.alive > 0);
        if (!alive.length) return;
        const p = alive[(Math.random() * alive.length) | 0];
        const idx = [];
        for (let i = 0; i < p.px.length; i++) if (p.px[i]) idx.push(i);
        const i = idx[(Math.random() * idx.length) | 0];
        hit = { part: p, seg: p.segs[0], lx: (i % p.w) + 0.5, ly: ((i / p.w) | 0) + 0.5 };
      }
      const n = Math.round(G.clamp(dmg * 0.5, 1, 40));
      const radius = Math.max(1.5, o.radius || Math.sqrt(n));
      let lost = rig.damage(hit, radius, n);
      if (!lost.length && hit.part.alive > 0) {
        // the spot is already bare: the blow lands on the nearest remaining pixels of that part
        const p = hit.part;
        let best = -1, bd = 1e9;
        for (let i = 0; i < p.px.length; i++) {
          if (!p.px[i]) continue;
          const d = ((i % p.w) + 0.5 - hit.lx) ** 2 + (((i / p.w) | 0) + 0.5 - hit.ly) ** 2;
          if (d < bd) { bd = d; best = i; }
        }
        if (best >= 0) { hit.lx = (best % p.w) + 0.5; hit.ly = ((best / p.w) | 0) + 0.5; lost = rig.damage(hit, radius, n); }
      }
      const P = this.game.particles;
      const blood = this.blood || 0xff2020a0;
      if (P) {
        for (const q of lost) {
          const a = Math.random() * G.TAU, sp = 30 + Math.random() * 90;
          const col = G.px2u32(q.col);
          P.spawn(q.x, q.y, Math.cos(a) * sp + (o.kx || 0) * 0.2, Math.sin(a) * sp - 40, col, 0, 0.6 + Math.random() * 0.8, 1, G.PF.COLLIDE);
          if (Math.random() < 0.35) P.spawn(q.x, q.y, Math.cos(a) * sp * 0.6, -Math.random() * 60, blood, this.bloodMat === undefined ? M.BLOOD : this.bloodMat, 2, 1, G.PF.COLLIDE);
        }
      }
      const sev = rig.checkSever(hit.part, o.sever && hit.part.alive < hit.part.total * 0.75);
      if (sev) {
        if (this.game.gibs) this.game.gibs.add(sev, this.vx + (o.kx || 0) * 0.5, -120 + (o.ky || 0) * 0.3, this.blood, this.bloodMat);
        this.refreshStats(false);
        this.emit('sever', { part: hit.part });
      }
    }
    die(o) {
      if (this.dead) return;
      this.dead = true;
      this.hp = 0;
      const rig = this.rig, pieces = [];
      for (const p of rig.order) {
        if (p.lost) continue;
        const sev = p === rig.root ? null : rig.checkSever(p, true);
        if (sev) pieces.push(...sev);
      }
      for (const s of rig.root.segs) {
        if (s.dirty) rig.rebuild(rig.root, s);
        if (s.n) pieces.push({ canvas: s.canvas, ox: s.cx - s.start[0], oy: s.cy - s.start[1], wx: s.wx, wy: s.wy, rho: s.rho, f: rig.f, n: s.n, crop: s.crop, cw: s.cw, ch: s.ch });
      }
      rig.root.lost = true;
      if (this.game.gibs) this.game.gibs.add(pieces, this.vx + ((o && o.kx) || 0) * 0.4, -160, this.blood, this.bloodMat, true);
      this.emit('death', o);
    }
    // Lost parts grow back (at altars, or when a guardian is reborn).
    regrow() {
      this.rig.restore();
      this.refreshStats(false);
      this.layoutBox();
    }
    heal(full) {
      this.hp = full ? this.maxHp : Math.min(this.maxHp, this.hp + full);
      this.mana = this.maxMana; this.stamina = this.maxStamina;
      this.burning = 0; this.poisoned = 0; this.frozen = 0; this.slowed = 0;
    }
    spark(col, vy) {
      const P = this.game.particles;
      if (!P) return;
      P.spawn(this.cx + (Math.random() - 0.5) * this.bw, this.cy + (Math.random() - 0.5) * (this.bb - this.bt), (Math.random() - 0.5) * 20, vy || -30, col, 0, 0.5, -0.2, G.PF.GLOW);
    }
    emit(type, data) { if (this.game.emit) this.game.emit(type, Object.assign({ who: this }, data || {})); }

    // ---------- drawing ----------
    draw(ctx, camX, camY) {
      if (this.dead) return;
      const b = this.rig.bounds;
      if (b && (b.x1 < camX || b.y1 < camY || b.x0 > camX + ctx.canvas.width || b.y0 > camY + ctx.canvas.height)) return;
      if (this.hidden) return;
      if (this.frozen > 0) ctx.filter = 'saturate(0.3) brightness(1.3) hue-rotate(160deg)';
      if (this.alpha !== undefined) ctx.globalAlpha = this.alpha;
      else if (this.noclip) ctx.globalAlpha = 0.55 + Math.sin(this.age * 3) * 0.15;
      this.rig.draw(ctx, camX, camY, this.flash * (this.invuln > 0 ? 0.6 : 1));
      if (this.equip && G.Items) G.Items.drawWorn(ctx, this, camX, camY);
      ctx.globalAlpha = 1;
      if (this.frozen > 0) ctx.filter = 'none';
    }
  }
  G.Creature = Creature;

  // ---------- severed parts ----------
  class Gibs {
    constructor() { this.list = []; }
    add(pieces, vx, vy, blood, bloodMat, death) {
      for (const p of pieces) {
        if (!p.crop) continue;
        this.list.push({
          canvas: p.canvas, ox: p.ox, oy: p.oy, x: p.wx, y: p.wy, rho: p.rho, f: p.f, cw: p.cw, ch: p.ch,
          vx: vx * (0.6 + Math.random() * 0.6) + (Math.random() - 0.5) * (death ? 160 : 60), vy: vy * (0.6 + Math.random() * 0.6),
          va: (Math.random() - 0.5) * 14, life: 14 + Math.random() * 6, rest: 0, blood: blood || 0xff2020a0, bloodMat: bloodMat === undefined ? M.BLOOD : bloodMat, drip: 2.5,
        });
      }
      while (this.list.length > 90) this.list.shift();
    }
    update(dt, world, particles) {
      for (let i = this.list.length - 1; i >= 0; i--) {
        const g = this.list[i];
        g.life -= dt;
        if (g.life <= 0) { this.list.splice(i, 1); continue; }
        g.vy += G.GRAVITY * dt;
        if (g.vy > 600) g.vy = 600;
        const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt;
        const m = world.get(Math.round(nx), Math.round(ny + 2));
        if (STAND[m]) {
          if (Math.abs(g.vy) > 60 && particles) for (let k = 0; k < 3; k++) particles.spawn(g.x, g.y, (Math.random() - 0.5) * 60, -Math.random() * 50, g.blood, g.bloodMat, 2, 1, G.PF.COLLIDE);
          g.vy = -g.vy * 0.25; g.vx *= 0.6; g.va *= 0.5;
          if (Math.abs(g.vy) < 20) { g.vy = 0; g.rest += dt; }
          if (STAND[world.get(Math.round(g.x), Math.round(g.y))]) g.y -= 1;
        } else { g.y = ny; }
        if (!STAND[world.get(Math.round(nx), Math.round(g.y))]) g.x = nx; else g.vx = -g.vx * 0.3;
        if (STATE[world.get(Math.round(g.x), Math.round(g.y))] === S.LIQUID) { g.vx *= 0.9; g.vy *= 0.85; g.va *= 0.9; }
        g.rho += g.va * dt;
        if (g.drip > 0 && particles && Math.random() < dt * 8) { g.drip -= 0.2; particles.spawn(g.x, g.y, (Math.random() - 0.5) * 20, 10, g.blood, g.bloodMat, 2, 1, G.PF.COLLIDE); }
      }
    }
    draw(ctx, camX, camY) {
      for (const g of this.list) {
        if (!g.canvas) continue;
        const c = Math.cos(g.rho), s = Math.sin(g.rho);
        ctx.globalAlpha = Math.min(1, g.life / 2);
        ctx.setTransform(c * g.f, s * g.f, -s, c, Math.round(g.x - camX), Math.round(g.y - camY));
        ctx.drawImage(g.canvas, g.ox, g.oy);
      }
      ctx.globalAlpha = 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
  }
  G.Gibs = Gibs;
})();
