// specials.js — the moves of moves.js, run in a bout. fight.js keeps its own blows (peck, kick,
// shove, punch, wing buffet, the waders' flying kick) and calls in here for the rest: a bird picks
// one when it sees fit (thinkSpecial), or when its corner calls it and it trusts its corner enough
// (order); a move under way drives the body (runSpecial) instead of the bird's own brain. A move
// may leave the foe bleeding, blinded with sand (it hits less and will not listen to its owner),
// afraid, held, or dropped from on high (statuses). Rolls come from the bout's own stream for
// moves (fight.mr), so a bird with no move of its own fights exactly as before. No DOM.
(function () {
  'use strict';
  const RB = globalThis.RB;
  const { clamp } = RB.core;
  const FT = RB.fight, Fight = FT.Fight, DT = FT.DT, MOVES = RB.moves.MOVES;

  // the moves run here (the others are fight.js's own)
  const SPECIAL = { stoop: 1, sand: 1, backkick: 1, bite: 1, plunge: 1, skydrop: 1, fan: 1, lance: 1, scythe: 1 };
  // how much harder than the ordinary blow it rides on a move lands (fight.js: onHit)
  const HIT_MUL = { bite: 1.1, scythe: 1.15, backkick: 1.3, spur: 0.5, talon: 0.55 };
  // A spur or talon strike (moves.js) lands as if the spurs or talons were 0.75 sharp at most (a gamecock's: about half
  // as hard), and never at less than HIT_MUL of the kick; the foe sidesteps one 60% as often as a move.
  const STRIKE = { dodge: 0.6, sharp: 0.75 };
  const strikeMul = (P, id) => clamp(STRIKE.sharp / Math.max(0.01, P.kickSharp), HIT_MUL[id] || 1, 1);
  // how hard the moves of their own land, against the blow of that weapon (blow)
  const DMG = { stoop: 3, plunge: 0.55, plungeTick: 0.3, lance: 2.2, holdTick: 0.45 };
  const BLEED = { teeth: [0.015, 6], scythe: [0.012, 5] }; // a share of the foe's health a second, for so many seconds (one wound of each at a time)
  const COST = { stoop: 14, plunge: 10, lance: 10, skydrop: 14, fan: 0, sand: 5, backkick: 10, bite: 5, scythe: 5 };
  // how keen a bird is on each move when it is ready to strike and the move is there to be used (the
  // chance it picks the move over an ordinary blow; the cooldowns keep it from doing nothing else)
  const KEEN = { stoop: 0.12, plunge: 0.12, lance: 0.1, skydrop: 0.3, fan: 0.12, sand: 0.2, backkick: 0.3, bite: 0.35, scythe: 0.3 };
  const SAND = { deaf: 4, blind: 8, accuracy: 0.7 }, FEAR = 5, FAN_SHOW = 2.5, PLUNGE_HOLD = 3, STUCK = 4, LANCE_BACK = 0.25;
  const ORDER_TRUST = 0.7, ORDER_WAIT = 2.5, ORDER_CD = 1;

  const P_ = Fight.prototype;
  const other = (f, me) => f.fighters[1 - me.side];
  const downed = (r) => r.state === 'down' || r.state === 'rise' || r.state === 'ko';

  // ---- the numbers a move reads
  // A blow of weapon w at an ordinary landing speed, times mult: as fight.js weighs one, for the pace,
  // the bird's day and the foe's hide.
  P_.blow = function (att, def, w, mult) {
    const A = att.P, sharp = w === 'beak' ? A.peckSharp : w === 'foot' ? A.kickSharp : w === 'wing' ? A.wingSharp : 0.18;
    return FT.BASE[w] * Math.max(0.2, sharp) * Math.pow(A.massRel, 0.38) / Math.pow(def.P.hide, 0.6) * this.pace * att.form * mult * this.mr.range(0.9, 1.1);
  };
  // The chance that def sees a move coming and gets out of the way (a dummy, a bird that is down,
  // busy or held, never does).
  P_.dodgeChance = function (def) {
    if (def.dummy || def.rag.state !== 'stand' || def.held !== null || def.sp) return 0;
    return clamp(0.08 + 0.5 * def.P.cunning * Math.min(1, def.P.reflex), 0, 0.7) * (def.blind > 0 ? 0.5 : 1);
  };
  P_.accuracy = (me) => (me.blind > 0 ? SAND.accuracy : 1);
  P_.regenMul = (me) => (me.sp && me.sp.id === 'fan' ? 1.15 : 1);
  // hesitating: afraid, backing off, or falling back (the flying kick's moment)
  P_.hesitant = (f) => f.fear > 0 || f.backoff > 0 || f.want < -0.2 || f.flee;
  // does the move miss, by a dodge or by sand in the user's own eyes? (k: how hard it is to dodge)
  P_.missRoll = function (me, foe, k) {
    if (this.mr.chance(this.dodgeChance(foe) * k)) { if (!foe.dummy) this.events.push({ type: 'dodge', side: foe.side }); return true; }
    return me.blind > 0 && this.mr.chance(1 - this.accuracy(me));
  };
  // damage from a move of its own (not an ordinary blow): o { x, y, move, weapon, impact, down (s), push: [vx, vy] }
  P_.strike = function (att, def, dmg, o) {
    if (this.over) return;
    // the stoop alone is not held back (fight.js: capBlow): a dodged one costs the diver the blow it would have struck
    if (o.move !== 'stoop') dmg = this.capBlow(att, def, dmg);
    def.hp -= dmg; att.dmg += dmg; att.hits++; def.lastHurt = this.t;
    if (this.roundDmg) this.roundDmg[att.side] += dmg / def.hpMax * 100;
    const frac = dmg / def.hpMax * 100;
    def.morale -= frac * (1.5 - 1.1 * def.P.courage); att.morale = Math.min(100, att.morale + frac * 0.35);
    const x = o.x === undefined ? def.rag.midX() : o.x, y = o.y === undefined ? def.rag.midY() : o.y;
    this.events.push({ type: 'hit', x, y, dmg, weapon: o.weapon || 'foot', part: 'body', crit: false, side: att.side, move: o.move, impact: !!o.impact, dv: o.push ? Math.hypot(o.push[0], o.push[1]) : 0, tick: !!o.tick });
    if (!o.tick) this.hitStop = clamp(dmg / def.hpMax * 0.6, 0.02, 0.12);
    if (o.push && def.held === null) def.rag.push(o.push[0], o.push[1], 'body');
    if (o.down && def.hp > 0 && !downed(def.rag) && def.held === null) { def.downs++; def.rag.knockdown(o.down); this.events.push({ type: 'down', side: def.side }); }
    if (def.hp <= 0) { def.hp = 0; def.rag.ko(); if (this.roundsWon) this.endRound(att.side, 'ko'); else this.finish(att.side, 'ko'); }
  };

  // ---- starting a move
  P_.canSpecial = function (me, foe, id) {
    const m = MOVES[id];
    if (this.over || !SPECIAL[id] || !me.specials.includes(id) || me.sp || me.held !== null || me.rag.state !== 'stand' || me.rag.act) return false;
    if ((me.mv.cd[id] || 0) > 0 || (m.once && me.mv.used[id])) return false;
    if ((downed(foe.rag) || foe.held !== null) && me.frenzy <= 0) return false; // a bird that is down is given room
    if (id === 'skydrop' && (foe.rag.state !== 'stand' || foe.sp || foe.P.weightClass >= 7 || foe.P.massRel > 3 * me.P.massRel)) return false;
    return true;
  };
  // how close the foe has to be (gap: the space between them, as fight.js measures it)
  P_.inReach = function (me, foe, id, gap) {
    const P = me.P;
    if (id === 'sand') return gap < this.L * 0.9 + P.LL * 0.5;
    if (id === 'backkick') return gap < P.LL * 0.95 + foe.P.TD * 0.2;
    if (id === 'bite' || id === 'scythe') return gap < me.peckR * 0.85;
    if (id === 'skydrop') return gap < Math.max(me.peckR, P.TD) * 0.9;
    return true; // stoop, plunge, lance, fan: from anywhere in the pit
  };
  // Start a move for side (a test, the codex, or the bird itself). Returns false if it cannot now.
  P_.special = function (side, id) { const me = this.fighters[side]; return this.startSpecial(me, other(this, me), id); };
  P_.startSpecial = function (me, foe, id) {
    if (!this.canSpecial(me, foe, id)) return false;
    const rag = me.rag, fr = foe.rag, P = me.P, dir = Math.sign(fr.midX() - rag.midX()) || rag.f;
    const toward = () => { if (rag.f !== dir) rag.flip(); }, away = () => { if (rag.f === dir) rag.flip(); };
    const sp = { id, t: 0, phase: '', dir };
    if (id === 'bite' || id === 'scythe') {
      toward();
      const dHead = Math.hypot(fr.head.x - rag.C.x, fr.head.y - rag.C.y), aim = dHead < me.peckR ? me.tg.head : me.tg.body;
      // a scythe bill sweeps down through the foe, a bite goes straight in
      const tgt = id === 'scythe' ? () => { const q = aim(), a = rag.act, u = a ? clamp((a.t - (a.wind || 0)) / 0.17, 0, 1) : 0; return { x: q.x, y: q.y + (u - 0.6) * foe.P.TD * 1.4 }; } : aim;
      if (!rag.startPeck(tgt)) return false;
      rag.act.move = id; rag.beakOpen = 0.5; sp.phase = 'act';
    } else if (id === 'backkick') { away(); sp.phase = 'turn'; }
    else if (id === 'sand') { away(); sp.phase = 'turn'; }
    else if (id === 'fan') { toward(); sp.phase = 'show'; foe.fear = FEAR; foe.morale = Math.max(0, foe.morale - 10); }
    else if (id === 'stoop' || id === 'plunge') {
      toward(); sp.phase = 'climb';
      sp.top = -clamp(this.L * (id === 'stoop' ? 2.5 : 1.9), P.LL + P.TD * 2, this.L * 8);
      sp.x = clamp(rag.midX() - dir * this.L * 0.4, -this.edge + P.TL, this.edge - P.TL);
      rag.hop(-dir * 60, -Math.max(250, P.flapV)); rag.wingV = 18;
    } else if (id === 'lance') { toward(); sp.phase = 'crouch'; rag.crouchT = 0.7; }
    else if (id === 'skydrop') { toward(); sp.phase = 'reach'; }
    me.sp = sp;
    me.mv.cd[id] = MOVES[id].cd; if (MOVES[id].once) me.mv.used[id] = true;
    me.stam = Math.max(0, me.stam - (COST[id] || 0) / Math.pow(P.muscle, 0.3));
    me.cd = Math.max(me.cd, 0.6);
    this.events.push({ type: 'move', side: me.side, id });
    if (id === 'fan') this.events.push({ type: 'moveHit', side: me.side, id, x: fr.head.x, y: fr.head.y }); // it takes at once
    return true;
  };

  // ---- a move under way: the body does what the move says (called from fight.js's brain, every step)
  // fly the body to (tx, ty), no faster than v: both ends of the torso move as one, against gravity
  P_.steer = function (rag, tx, ty, v) {
    const dx = tx - rag.midX(), dy = ty - rag.midY(), d = Math.hypot(dx, dy) || 1, s = Math.min(v, d / 0.1);
    const vx = dx / d * s, vy = dy / d * s - this.world.g * DT;
    rag.H.vx = vx; rag.C.vx = vx; rag.H.vy = vy; rag.C.vy = vy;
  };
  const airborne = (rag) => { if (rag.state !== 'air') { if (rag.act) rag.endAct(); rag.hop(rag.vx(), rag.vy()); } };
  P_.runSpecial = function (me, foe) {
    const sp = me.sp, rag = me.rag, fr = foe.rag, P = me.P, L = this.L, id = sp.id, dir = sp.dir;
    sp.t += DT; rag.vxDes = 0;
    if (rag.state === 'ko') { this.clearMoves(me); return; }
    const flying = sp.phase === 'climb' || sp.phase === 'hover' || sp.phase === 'dive' || sp.phase === 'grab' || sp.phase === 'fly' || sp.phase === 'stuck' || sp.phase === 'lift';
    if (rag.state === 'down' && !flying) { this.endSpecial(me, foe); return; } // knocked over: the move is lost
    const flapEvery = (k) => { if (Math.floor(sp.t / k) !== Math.floor((sp.t - DT) / k)) rag.wingV = 18; };
    const next = (ph) => { sp.phase = ph; sp.t = 0; };

    if (sp.phase === 'act') { // a bite or a scythe bill: the peck itself (fight.js lands it: moveLanded)
      if (!rag.act) { if (!sp.hit) this.events.push({ type: 'moveMiss', side: me.side, id }); this.endSpecial(me, foe); }
    } else if (sp.phase === 'hold') { // a serrated bill holds on and beats its wings
      const q = { x: fr.C.x * 0.5 + fr.H.x * 0.5, y: fr.C.y * 0.5 + fr.H.y * 0.5 - foe.P.TD * 0.3 };
      rag.head.vx += ((q.x - rag.head.x) / 0.05 - rag.head.vx) * 0.5; rag.head.vy += ((q.y - rag.head.y) / 0.05 - rag.head.vy) * 0.5;
      rag.headAngT = Math.atan2(q.y - rag.head.y, q.x - rag.head.x); rag.beakOpen = 0.1;
      flapEvery(0.2);
      if (this.tick(me, foe, 0.4, 'wing', DMG.holdTick)) return;
      if (sp.t >= sp.dur || downed(fr)) this.endSpecial(me, foe);
    } else if (sp.phase === 'turn') { // back kick and sand scratch: its back to the foe, then the foot
      if (sp.t < 0.12) return;
      if (id === 'backkick') {
        if (!rag.startRearKick(me.tg.body)) { this.endSpecial(me, foe); return; }
        rag.act.move = 'backkick'; next('kick');
      } else {
        if (!rag.startRearKick(() => ({ x: fr.midX(), y: -2 }))) { this.endSpecial(me, foe); return; }
        rag.act.harmless = true; next('scratch');
      }
    } else if (sp.phase === 'kick') {
      if (!rag.act) { if (!sp.hit) this.events.push({ type: 'moveMiss', side: me.side, id }); if (rag.f !== dir) rag.flip(); this.endSpecial(me, foe); }
    } else if (sp.phase === 'scratch') {
      if (sp.t >= 0.1 && !sp.done) { // the sand flies: did it get in the foe's eyes?
        sp.done = true;
        const F = rag.legs[(P.legPairs - 1) * 2].foot;
        this.events.push({ type: 'sand', side: me.side, x: F.x, y: -2, dir });
        const gap = Math.abs(fr.C.x - rag.C.x) - foe.P.TD / 2;
        if (this.inReach(me, foe, 'sand', gap * 0.9) && !this.missRoll(me, foe, 0.5)) {
          foe.deaf = SAND.deaf; foe.blind = SAND.blind;
          this.events.push({ type: 'moveHit', side: me.side, id, x: fr.head.x, y: fr.head.y });
        } else this.events.push({ type: 'moveMiss', side: me.side, id });
      }
      if (sp.t >= 0.1 && !rag.act && sp.t < 0.5 && !sp.again) { sp.again = true; if (rag.startRearKick(() => ({ x: fr.midX(), y: -2 }))) rag.act.harmless = true; } // and again
      if (sp.t >= 0.75 && !rag.act) { if (rag.f !== dir) rag.flip(); this.endSpecial(me, foe); }
    } else if (sp.phase === 'show') { // the fan display
      rag.fan += (1 - rag.fan) * Math.min(1, DT * 5); rag.crouchT = 0.85;
      if (sp.t >= FAN_SHOW) this.endSpecial(me, foe);
    } else if (sp.phase === 'climb') { // stoop and plunge: up
      airborne(rag); flapEvery(0.12);
      this.steer(rag, sp.x, sp.top, L * 6);
      if (sp.t >= 0.8 || Math.abs(rag.midY() - sp.top) < L * 0.08) next('hover');
    } else if (sp.phase === 'hover') {
      airborne(rag); flapEvery(0.15);
      this.steer(rag, sp.x, sp.top, L * 2);
      const d = Math.sign(fr.midX() - rag.midX()) || dir; if (d !== rag.f) rag.flip();
      if (sp.t >= 0.25) {
        sp.miss = this.missRoll(me, foe, id === 'plunge' ? 0.5 : 1);
        const b = me.tg.body();
        sp.aim = { x: b.x + fr.vx() * 0.15 + (sp.miss ? (Math.sign(b.x - rag.midX()) || dir) * (foe.P.TL * 1.3 + P.TL) : 0), y: sp.miss ? -P.TD * 0.2 : b.y };
        if (sp.miss && !foe.dummy && fr.state === 'stand' && !fr.act) fr.hop((Math.sign(b.x - rag.midX()) || dir) * foe.P.jumpV * 0.45, -foe.P.jumpV * 0.3); // it sidesteps
        next('dive');
      }
    } else if (sp.phase === 'dive') {
      airborne(rag);
      const aim = sp.miss ? sp.aim : (() => { const b = me.tg.body(); return { x: b.x, y: b.y }; })();
      this.steer(rag, aim.x, aim.y, L * 7);
      rag.wing = 0.2; rag.wingV = 0;
      if (id === 'stoop') { // chest first down the line of the dive, the head leading, not sat upright in the air
        const lx = aim.x - rag.midX(), ly = aim.y - rag.midY();
        if (sp.slant === undefined || Math.hypot(lx, ly) > P.TD) sp.slant = Math.atan2(ly, lx); // held once it is all but there
        rag.leanT = clamp(Math.atan2(-Math.sin(sp.slant), rag.f * Math.cos(sp.slant)), -1.3, -0.25) - P.pitch;
        rag.neckFollow = 1; rag.headAngT = sp.slant;
      }
      if (!sp.miss) {
        const h = this.hitTest(fr, rag.C.x + rag.f * P.TD * 0.3, rag.C.y + P.TD * 0.3, P.TD * 0.5 + P.FL * 0.5) || this.hitTest(fr, rag.head.x, rag.head.y, P.HR);
        if (h) {
          const away = Math.sign(fr.midX() - rag.midX()) || dir, x = h.p.x, y = h.p.y;
          if (id === 'stoop') {
            this.strike(me, foe, this.blow(me, foe, 'foot', DMG.stoop), { x, y, move: id, impact: true, down: 0.9, push: [away * 260, -120] });
            if (!me.sp) return;
            rag.H.vx = rag.C.vx = -away * L * 1.2; rag.H.vy = rag.C.vy = -L * 2.5;
            this.endSpecial(me, foe);
          } else {
            this.strike(me, foe, this.blow(me, foe, 'foot', DMG.plunge), { x, y, move: id });
            if (!me.sp) return;
            this.events.push({ type: 'moveHit', side: me.side, id, x, y });
            foe.held = me.side; if (fr.act) fr.endAct(); next('grab');
          }
          return;
        }
      }
      if (rag.state !== 'air' || sp.t > 1.4) { // down on the ground and nothing there
        if (id === 'stoop') {
          const would = this.blow(me, foe, 'foot', DMG.stoop), self = Math.min(would, 0.35 * me.hpMax, me.hp - 1);
          if (self > 0) { me.hp -= self; foe.dmg += self; }
          this.events.push({ type: 'moveMiss', side: me.side, id, would, x: rag.midX(), y: -2, crash: true });
          if (rag.state !== 'down') rag.knockdown(0.9);
        } else this.events.push({ type: 'moveMiss', side: me.side, id });
        this.endSpecial(me, foe);
      }
    } else if (sp.phase === 'grab') { // plunge: on the foe's back, wings and bill going
      airborne(rag); flapEvery(0.18); rag.beakOpen = 0.6;
      this.steer(rag, fr.midX(), fr.midY() - foe.P.TD * 0.5 - P.TD * 0.55, L * 8);
      rag.H.vx += fr.vx(); rag.C.vx += fr.vx();
      if (this.tick(me, foe, 0.45, 'beak', DMG.plungeTick)) return;
      if (sp.t >= PLUNGE_HOLD || fr.state === 'ko') { this.endSpecial(me, foe); rag.hop(-dir * 140, -220); }
    } else if (sp.phase === 'crouch') { // lance: gathering
      if (sp.t >= 0.2) {
        sp.miss = this.missRoll(me, foe, 1);
        if (sp.miss && !foe.dummy && fr.state === 'stand' && !fr.act) fr.startDuck(0.6);
        // level with the foe's body, the bill out in front; dodged, it sails right over
        sp.by = sp.miss ? Math.min(fr.head.y, fr.midY() - foe.P.TD) - foe.P.HR * 2 - P.TD * 0.8 : Math.min(rag.midY(), -P.TD * 0.6) - L * 0.05;
        sp.v = clamp(L * 5.5, 250, 1600);
        rag.hop(dir * sp.v, -sp.v * 0.25); rag.wingV = 18; next('fly');
      }
    } else if (sp.phase === 'fly') { // lance: bill first, level with the foe's body
      airborne(rag); flapEvery(0.1);
      const vy = clamp((sp.by - rag.midY()) * 8, -sp.v, sp.v) - this.world.g * DT;
      rag.H.vx = rag.C.vx = dir * sp.v; rag.H.vy = rag.C.vy = vy;
      rag.neckBend = 0; rag.beakOpen = 0; rag.neckK = rag.neckK0 * 0.05;
      if (sp.miss) { rag.head.vx = dir * sp.v * 1.1; rag.headAngT = dir > 0 ? 0 : Math.PI; }
      else { // the bill goes for the foe's body, as a peck does
        const q = me.tg.body(), dx = q.x - rag.head.x, dy = q.y - rag.head.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, DT * 40), v = sp.v * 1.2;
        rag.head.vx += (dx / d * v - rag.head.vx) * k; rag.head.vy += (dy / d * v - rag.head.vy) * k; rag.headAngT = Math.atan2(dy, dx);
      }
      const tip = rag.beakTip();
      if (!sp.miss) {
        const h = this.hitTest(fr, tip.x, tip.y, Math.max(1.5, P.BD * 0.6));
        if (h) {
          this.strike(me, foe, this.blow(me, foe, 'beak', DMG.lance), { x: tip.x, y: tip.y, move: id, weapon: 'beak', push: [dir * 220, -60] });
          if (!me.sp) return;
          rag.H.vx = rag.C.vx = -dir * 80; this.endSpecial(me, foe); return;
        }
      }
      if (tip.x * dir >= this.edge - 3 || sp.t > 2.5) { // the wall: the bill goes in and sticks
        const would = this.blow(me, foe, 'beak', DMG.lance), self = Math.min(would * LANCE_BACK, me.hp - 1);
        if (self > 0) { me.hp -= self; foe.dmg += self; }
        this.events.push({ type: 'moveMiss', side: me.side, id, would, stuck: true, x: dir * this.edge, y: tip.y });
        sp.hx = rag.midX(); sp.hy = rag.midY(); next('stuck');
      }
    } else if (sp.phase === 'stuck') {
      if (rag.state !== 'air') rag.hop(0, 0);
      this.steer(rag, sp.hx, sp.hy, L * 2); rag.headAngT = dir > 0 ? 0 : Math.PI;
      if (Math.floor(sp.t / 0.6) !== Math.floor((sp.t - DT) / 0.6)) rag.wingV = 20; // it struggles
      me.stuckT = STUCK - sp.t;
      if (sp.t >= STUCK) { me.stuckT = 0; this.endSpecial(me, foe); rag.hop(-dir * 90, -60); }
    } else if (sp.phase === 'reach') { // sky drop: the grab
      const gap = Math.abs(fr.C.x - rag.C.x) - foe.P.TD / 2;
      if (!this.inReach(me, foe, id, gap) || fr.state !== 'stand' || this.missRoll(me, foe, 0.6)) { this.events.push({ type: 'moveMiss', side: me.side, id }); this.endSpecial(me, foe); return; }
      foe.held = me.side; if (fr.act) fr.endAct(); foe.fly = null;
      airborne(rag); airborne(fr); rag.wingV = 20;
      sp.top = -clamp(L * 3, P.LL + P.TD * 3 + foe.P.LL + foe.P.TD, L * 9); sp.x = rag.midX();
      next('lift');
    } else if (sp.phase === 'lift') {
      airborne(rag); airborne(fr); flapEvery(0.13);
      this.steer(rag, sp.x, sp.top, L * 3.5);
      this.steer(fr, rag.midX() + rag.f * P.TD * 0.1, rag.midY() + P.rest * 0.85 + foe.P.TD * 0.5, L * 12);
      if (sp.t >= 1.3) { // let go
        foe.held = null;
        foe.drop = { by: me.side, hurt: !foe.P.canFly };
        if (foe.P.canFly) fr.flap(1);
        this.events.push({ type: 'moveHit', side: me.side, id, x: fr.midX(), y: fr.midY() });
        this.endSpecial(me, foe);
      }
    }
  };
  // a blow every `every` seconds while a move holds on (plunge, a serrated bite): true if it ended the bout
  P_.tick = function (me, foe, every, w, mult) {
    const sp = me.sp;
    if (Math.floor(sp.t / every) === Math.floor((sp.t - DT) / every)) return false;
    me.rag.beakOpen = w === 'beak' ? 0.7 : 0.2;
    this.strike(me, foe, this.blow(me, foe, w, mult), { move: sp.id, weapon: w, tick: true, x: foe.rag.midX(), y: foe.rag.midY() - foe.P.TD * 0.4 });
    if (!me.sp) return true;
    // it may shake the other off: the heavier it is, the likelier
    if (!foe.dummy && this.mr.chance(0.08 * clamp(foe.P.massRel / me.P.massRel, 0.3, 3))) { this.events.push({ type: 'shake', side: foe.side }); this.endSpecial(me, foe); me.rag.hop(-me.rag.f * 120, -160); return true; }
    return false;
  };
  // a move done (or broken off): the foe let go of, the tail down
  P_.endSpecial = function (me, foe) {
    if (foe.held === me.side) foe.held = null;
    me.sp = null; me.cd = Math.max(me.cd, 0.3); me.stuckT = 0;
    const r = me.rag; if (r.neckFollow) { r.neckFollow = 0; r.leanT = 0; } // out of a stoop's dive: upright again
    if (!r.act) { r.neckK = r.neckK0; r.headAngT = null; r.neckBend = 0; r.beakOpen = 0; }
  };
  // A move that rode on an ordinary blow has landed (fight.js: onHit).
  P_.moveLanded = function (att, def, id, dmg, x, y) {
    if (att.sp && att.sp.id === id) att.sp.hit = true;
    this.events.push({ type: 'moveHit', side: att.side, id, x, y });
    if (id === 'scythe' || (id === 'bite' && RB.moves.biteKind(att.P) === 'teeth')) {
      const b = id === 'scythe' ? BLEED.scythe : BLEED.teeth, kind = id === 'scythe' ? 'scythe' : 'teeth';
      const old = def.bleed.find((w) => w.kind === kind); // the same wound again: it starts over, it does not add up
      if (old) { old.t = b[1]; old.by = att.side; } else def.bleed.push({ rate: b[0], t: b[1], by: att.side, kind });
    } else if (id === 'bite' && att.sp && att.sp.id === 'bite' && def.hp > 0) { // a serrated bill holds on
      att.sp.phase = 'hold'; att.sp.t = 0; att.sp.dur = 2 + 2 * this.mr.next();
      def.held = att.side; if (def.rag.act) def.rag.endAct(); def.fly = null;
      if (att.rag.act) att.rag.endAct();
    }
  };

  // ---- what the moves leave behind, every step (fight.js: upkeep)
  P_.statuses = function (me) {
    me.blind = Math.max(0, me.blind - DT); me.deaf = Math.max(0, me.deaf - DT); me.fear = Math.max(0, me.fear - DT);
    me.orderCd = Math.max(0, (me.orderCd || 0) - DT);
    for (const k in me.mv.cd) me.mv.cd[k] = Math.max(0, me.mv.cd[k] - DT);
    if (!(me.sp && me.sp.id === 'fan')) me.rag.fan += (0 - me.rag.fan) * Math.min(1, DT * 4);
    if (me.order) { me.order.t -= DT; if (me.order.t <= 0) { this.events.push({ type: 'orderLapse', side: me.side, id: me.order.id }); me.order = null; } }
    if (this.over) return;
    if (me.bleed.length) {
      for (const b of me.bleed) {
        const d = Math.min(b.rate * me.hpMax * DT, me.hp), by = this.fighters[b.by];
        me.hp -= d; by.dmg += d; b.t -= DT;
        if (this.roundDmg) this.roundDmg[b.by] += d / me.hpMax * 100;
        if (me.hp <= 0) { me.hp = 0; me.rag.ko(); this.events.push({ type: 'bleedout', side: me.side }); if (this.roundsWon) this.endRound(b.by, 'ko'); else this.finish(b.by, 'ko'); return; }
      }
      me.bleed = me.bleed.filter((b) => b.t > 1e-9);
    }
    if (me.drop && me.held === null && me.rag.state !== 'air') { // dropped from on high: down at last
      const by = this.fighters[me.drop.by], hurt = me.drop.hurt;
      me.drop = null;
      if (hurt) {
        const frac = clamp(0.07 * Math.pow(me.P.weightKg, 0.33), 0.05, 0.45); // the heavier it is, the harder it falls
        this.strike(by, me, frac * me.hpMax, { move: 'skydrop', down: 1.2, x: me.rag.midX(), y: -2 });
      }
    }
  };
  // a round's breather or the end of the bout: every move and what it left behind is over
  P_.clearMoves = function (me) {
    const foe = this.fighters[1 - me.side];
    if (foe && foe.held === me.side) foe.held = null;
    me.sp = null; me.order = null; me.bleed = []; me.blind = 0; me.deaf = 0; me.fear = 0; me.held = null; me.drop = null; me.stuckT = 0;
    if (me.rag && me.rag.neckFollow) { me.rag.neckFollow = 0; me.rag.leanT = 0; }
  };

  // ---- the bird's own choice, or its corner's call (fight.js: brain, at each thought). True if it started something.
  P_.thinkSpecial = function (me, foe, gap, dir) {
    const rag = me.rag;
    if (rag.state !== 'stand' || rag.act || me.flee || me.sp) return false;
    if (me.order) {
      const id = me.order.id;
      if (id === 'flykick') {
        if (this.hesitant(foe) && !me.fly && me.flyCd <= 0 && gap > me.standR * 1.2 && gap < me.kickR * 0.9 && rag.f === dir) {
          me.fly = { t: 0.2 }; me.order = null; this.events.push({ type: 'flyready', side: me.side });
        }
        return false;
      }
      if (id === 'peck' || id === 'buffet' || id === 'spur' || id === 'talon') { // (a strike is the bird's kick)
        if (me.cd <= 0 && rag.f === dir && this.attack(me, foe, gap, dir, id === 'spur' || id === 'talon' ? 'kick' : id)) { me.order = null; return true; }
        return false;
      }
      if (this.inReach(me, foe, id, gap) && this.startSpecial(me, foe, id)) { me.order = null; return true; }
      return false;
    }
    if (me.resting || me.backoff > 0 || me.cd > 0 || rag.f !== dir) return false;
    for (const id of me.specials) {
      if (me.stam < (COST[id] || 0) * 1.5 || !this.inReach(me, foe, id, gap) || !this.canSpecial(me, foe, id)) continue;
      let k = KEEN[id] * (me.frenzy > 0 ? 1.5 : 1);
      if ((id === 'stoop' || id === 'plunge' || id === 'lance') && gap < this.L * 0.4) k *= 0.3; // better from a little way off
      if (id === 'fan' && me.stam > 0.7 * me.stamMax && foe.morale < 50) k *= 0.3;
      if ((id === 'sand' && foe.blind > 1) || (id === 'fan' && foe.fear > 0)) continue; // it has not got over the last one yet
      if (this.mr.chance(k) && this.startSpecial(me, foe, id)) return true;
    }
    return false;
  };

  // The corner calls a move (the ring's move buttons). Only a bird that trusts its corner enough
  // (ORDER_TRUST) takes calls, and even then not always; the move's own cooldown holds, and a flying
  // kick only when the foe hesitates. Returns false if the call could not be made.
  P_.canOrder = function (side, id) {
    const me = this.fighters[side], foe = other(this, me), m = MOVES[id];
    if (this.over || !m || me.bond < ORDER_TRUST || (me.orderCd || 0) > 0 || me.sp) return false;
    if (!RB.moves.has(me.P, id)) return false;
    if ((me.mv.cd[id] || 0) > 0 || (m.once && me.mv.used[id])) return false;
    if (id === 'flykick' && (!this.hesitant(foe) || me.flyCd > 0)) return false;
    return true;
  };
  P_.order = function (side, id) {
    if (!this.canOrder(side, id)) return false;
    const me = this.fighters[side];
    me.orderCd = ORDER_CD;
    const obey = me.deaf <= 0 && this.mr.chance(Math.min(0.97, 0.55 + 0.35 * me.P.focus + 0.3 * me.bond));
    this.events.push({ type: 'order', side, id, obey, deaf: me.deaf > 0 });
    if (obey) me.order = { id, t: ORDER_WAIT };
    return true;
  };

  RB.specials = { SPECIAL, HIT_MUL, STRIKE, strikeMul, DMG, BLEED, SAND, FEAR, FAN_SHOW, PLUNGE_HOLD, STUCK, LANCE_BACK, ORDER_TRUST, ORDER_WAIT };
})();
