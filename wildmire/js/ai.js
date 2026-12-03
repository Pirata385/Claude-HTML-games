// Wildmire — creature minds. Utility-style decisions over needs (hunger, energy, fear, libido, company)
// plus steering heuristics for walkers, climbers, flyers and swimmers.
(function (WM) {
  'use strict';
  const U = WM.U, TILE = WM.TILE, T = WM.T;
  const R = Math.random;

  // How well c can see right now.
  function visionK(c, sim) {
    const L = sim.cycle.light();
    let k = 1;
    if (c.sp.activity === 'day') k *= 0.45 + 0.55 * L;
    else if (c.sp.activity === 'night') k *= 0.75 + 0.25 * (1 - L);
    else k *= 0.7 + 0.3 * (1 - Math.abs(L - 0.5));
    if (!c.sp.glow && sim.world.depthAt(c.x, c.y) > 0.5) k *= 0.7;
    if (c.sleeping) k *= 0.15;
    return k;
  }
  function noticeable(q, d, range) {
    let r = range;
    if (q.hidden) r *= 0.25;
    if (q.sleeping && q.inDen) r *= 0.2;
    if (q.sp.glow) r *= 1.3;
    return d < r;
  }

  function findThreat(c, sim) {
    const sp = c.sp, range = sp.sight * visionK(c, sim);
    let best = null, bd = 1e9;
    sim.near(c.x, c.y, Math.max(range, 60), (q, d2) => {
      if (q === c || q.dead || q.sleeping) return;
      const hunting = q.target === c && (q.state === 'hunt');
      if (!hunting && !q.sp.preySet.has(sp.id)) return;
      if (q.controlled && !q.sp.preySet.has(sp.id)) return;
      const d = Math.sqrt(d2);
      // a sated predator that is not stalking is watched, not fled from
      const hungry = q.full < 0.6 || q.state === 'investigate' || q.controlled;
      if (!hunting && (d > range * (hungry ? 0.75 : 0.3))) return;
      const score = d * (hunting ? 0.5 : hungry ? 1 : 2.2);
      if (score < bd) { bd = score; best = q; }
    });
    if (!best && c.alarm && !c.alarm.dead && U.dist(c.x, c.y, c.alarm.x, c.alarm.y) < range * 1.4) best = c.alarm;
    if (!best && c.lastAttacker && !c.lastAttacker.dead && c.hurtT > 0) best = c.lastAttacker;
    return best;
  }

  function isBad(c, f, sim) {
    if (!c.bad) return false;
    for (const b of c.bad) if (b.f === f && b.t > sim.time) return true;
    return false;
  }
  function markBad(c, f, sim) {
    c.bad = (c.bad || []).filter((b) => b.t > sim.time);
    c.bad.push({ f, t: sim.time + 50 });
    if (c.bad.length > 8) c.bad.shift();
  }
  function findFood(c, sim) {
    const sp = c.sp, world = sim.world;
    const jumpPx = sp.jump * TILE * (sp.climb ? 2.5 : 1) + c.h;
    let best = null, bs = -1e9, kind = null;
    if (sp.eats.plant || sp.eats.insect) {
      const R0 = c.full < 0.3 ? 460 : 300;
      const list = world.plantsNear(c.x, R0);
      for (const p of list) {
        if (p.food < 1) continue;
        if (p.diet === 'plant' && !sp.eats.plant) continue;
        if (p.diet === 'insect' && !sp.eats.insect) continue;
        if (sp.aquatic !== p.inWater && !(p.inWater && sp.swim && !sp.aquatic && p.ty - world.top[p.tx] < 3)) continue;
        if (!sp.aquatic && p.inWater && !sp.swim) continue;
        if (p.def.hang && !(sp.fly || sp.jump >= 3.4 || (sp.climb && sp.wall))) continue;
        if (isBad(c, p, sim)) continue;
        if (p.swarm && !p.inWater && !(sp.fly || sp.jump >= 2.4 || sp.plan === 'slither')) continue;
        const dy = p.y - c.y;
        let d = Math.abs(p.x - c.x) + Math.abs(dy) * 1.2;
        if (!sp.fly && !sp.aquatic && dy < -jumpPx) d += (-dy - jumpPx) * 5;
        if (d > R0) continue;
        const s = -d + (p.food / p.max) * 30;
        if (s > bs) { bs = s; best = p; kind = 'plant'; }
      }
    }
    const range = sp.sight * visionK(c, sim);
    if (sp.eats.meat || sp.eats.carrion) {
      sim.near(c.x, c.y, range, (q, d2) => {
        if (q === c) return;
        const d = Math.sqrt(d2);
        if (q.dead) {
          if (!sp.eats.carrion || q.meat <= 0 || q.sp === sp) return;
          const s = -d + (sp.diet === 'scav' ? 120 : 40);
          if (s > bs) { bs = s; best = q; kind = 'carrion'; }
        } else if (sp.eats.meat && sp.preySet.has(q.sp.id) && noticeable(q, d, range)) {
          if (q.sp.aquatic && !q.inWater) { /* stranded fish: easy */ }
          else if (q.sp.aquatic && !sp.aquatic && !sp.swim) return;
          if (isBad(c, q, sim)) return;
          const up = q.y - c.y < -jumpPx && !sp.fly && !sp.aquatic ? (c.y - q.y - jumpPx) * 4 : 0;
          const s = -d * 1.2 - up + (q.scale < 0.9 ? 50 : 0) + (q.sleeping ? 40 : 0) - (q.curled ? 300 : 0) + (q.hp < q.maxHp * 0.5 ? 30 : 0);
          if (s > bs) { bs = s; best = q; kind = 'prey'; }
        }
      });
    }
    return best ? { kind, obj: best } : null;
  }

  function findMate(c, sim) {
    let best = null, bd = 1e9;
    sim.near(c.x, c.y, 260, (q, d2) => {
      if (q === c || q.dead || q.sp !== c.sp || q.sex === c.sex || !q.isAdult() || q.sleeping) return;
      const willing = q.controlled ? q.wantMate > 0 : (q.libido >= 1 && q.full > 0.45 && q.breedT <= 0 && q.state !== 'flee');
      if (!willing) return;
      if (d2 < bd) { bd = d2; best = q; }
    });
    return best;
  }

  function wanderTarget(c, sim, far) {
    const sp = c.sp, world = sim.world;
    // stay in the species' biomes
    const b = world.biomeAtPx(c.x);
    let dir = c.facing;
    if (sp.biomes.indexOf(b) < 0) {
      let bestB = sp.biomes[0];
      for (const bb of sp.biomes) if (Math.abs(bb - b) < Math.abs(bestB - b)) bestB = bb;
      dir = bestB > b ? 1 : -1;
    } else if (c.home && Math.abs(c.home.x - c.x) > 500) dir = Math.sign(c.home.x - c.x);
    else if (far) { if (!c.exploreDir || c.stuck > 1 || R() < 0.1) c.exploreDir = c.exploreDir ? (c.stuck > 1 ? -c.exploreDir : c.exploreDir) : (R() < 0.5 ? -1 : 1); dir = c.exploreDir; }
    else if (R() < 0.45) dir = -dir;
    // flocks drift toward their friends
    if (!far && (sp.social === 'flock' || sp.social === 'pack' || sp.social === 'pair')) {
      let n = 0, sx = 0, sy = 0;
      sim.near(c.x, c.y, 170, (q) => { if (q !== c && !q.dead && q.sp === sp) { n++; sx += q.x; sy += q.y; } });
      if (n > 0) {
        const cx = sx / n, cy = sy / n;
        if (Math.abs(cx - c.x) > 30) { c.tx = cx + (R() - 0.5) * 50; c.ty = cy; return; }
      } else if (R() < 0.25) call(c, sim);
    }
    const dist = far ? 160 + R() * 200 : 40 + R() * 160;
    let tx = c.x + dir * dist, ty = c.y;
    if (sp.aquatic) {
      for (let i = 0; i < 10; i++) {
        const x = c.x + (R() - 0.5) * 300, y = c.y + (R() - 0.5) * 160;
        if (world.waterPx(x, y) && world.waterPx(x, y - 10)) { tx = x; ty = y; break; }
      }
    } else if (sp.fly && R() < 0.7) {
      const g = world.groundBelow(tx, Math.max(16, c.y - 120), 400);
      ty = (g !== null ? g : c.y) - 20 - R() * 90;
      if (world.solidPx(tx, ty)) ty = c.y;
    } else {
      const g = world.groundBelow(tx, c.y - 40, 160);
      if (g !== null) ty = g - c.h / 2;
    }
    c.tx = tx; c.ty = ty;
  }

  function call(c, sim) {
    if (c.calledT > 0) return;
    c.calledT = 4 + R() * 6;
    sim.event({ type: 'call', c });
    sim.noise(c.x, c.y, 160, c);
  }

  function setState(c, s, t) { if (c.state !== s) { c.state = s; c.stateT = t || 0; c.stuck = 0; c.chaseT = 0; c.prog.t = 0; c.prog.x = c.x; c.prog.y = c.y; } }

  function think(c, sim) {
    const sp = c.sp, cyc = sim.cycle, world = sim.world;
    const far = !sim.nearCam(c, 900);
    c.thinkT = (0.25 + R() * 0.3) * (far ? 2.5 : 1);
    if (c.state === 'eat' && c.food && (c.full < 0.97)) {
      const f = c.food;
      if ((f.def && f.food >= 1) || (f.meat > 0)) { if (!findThreatQuick(c, sim)) return; }
    }
    if (c.state === 'court' && c.target && !c.target.dead) return;
    if (c.state === 'curl' && c.stateT > 0) return;

    // ---- danger ----
    const threat = findThreat(c, sim);
    if (c.sleeping) {
      if (threat && U.dist(c.x, c.y, threat.x, threat.y) < 40 + threat.w) { c.sleeping = false; }
      else if ((!cyc.isRest(sp.activity) && c.energy > 0.45) || (cyc.stormy() === false && c.energy > 0.98 && !cyc.isRest(sp.activity))) { c.sleeping = false; setState(c, 'wander'); }
      else return;
    }
    c.curled = false; c.hidden = false;
    if (threat) {
      const d = U.dist(c.x, c.y, threat.x, threat.y);
      c.target = threat;
      if ((sp.defense === 'spikes' || sp.defense === 'shell') && d < 34 + threat.w) { setState(c, 'curl', 2.2); c.curled = true; return; }
      if (sp.defense === 'camo' && threat.target !== c && d > 28) { setState(c, 'hide'); c.hidden = true; return; }
      if (sp.defense === 'mob' || (sp.defense === 'fight' && sp.size > threat.sp.size * 0.8)) {
        let allies = 0;
        sim.near(c.x, c.y, 120, (q) => { if (q !== c && !q.dead && q.sp === sp) allies++; });
        if (allies >= 2 || sp.defense === 'fight') { setState(c, 'mob'); alarm(c, sim, threat); return; }
      }
      if (c.state !== 'flee') { alarm(c, sim, threat); if (R() < 0.6) call(c, sim); }
      setState(c, 'flee');
      return;
    }
    c.alarm = null;
    if (c.state === 'flee' || c.state === 'mob' || c.state === 'hide') setState(c, 'wander');

    // ---- shelter from storms ----
    const storm = cyc.stormy() && !sp.aquatic && world.regionAt(c.x, c.y) === 'surface';
    // ---- sleep ----
    const tired = c.energy < 0.12;
    if ((cyc.isRest(sp.activity) || tired || storm) && !(c.full < 0.2 && !storm)) {
      if (c.state !== 'tosleep' || !c.den) {
        const type = sim.denType(sp);
        c.den = world.densNear(c.x, c.y, type, null, storm ? 900 : 500, (d) => sim.denAllowed(sp, d)) || null;
        if (c.den) c.home = c.den;
        setState(c, 'tosleep');
      }
      if (!c.den || U.dist(c.x, c.y, c.den.x, c.den.y - c.h / 2) < 12 || c.stuck > 3) {
        setState(c, 'sleep'); c.sleeping = true; c.inDen = !!(c.den && c.den.sheltered && U.dist(c.x, c.y, c.den.x, c.den.y) < 20);
        c.flying = false;
      }
      return;
    }

    // ---- hunger ----
    if (c.full < 0.6 || (c.state === 'forage' || c.state === 'hunt' || c.state === 'scavenge' || c.state === 'explore') && c.full < 0.9) {
      const keep = c.target && !c.target.dead && c.state === 'hunt' && U.dist(c.x, c.y, c.target.x, c.target.y) < sp.sight * 1.3 && (c.chaseT || 0) < 14;
      if (!keep) {
        const f = findFood(c, sim);
        if (f) {
          c.food = f.obj;
          if (f.kind === 'prey') { c.target = f.obj; setState(c, 'hunt'); }
          else { c.target = null; setState(c, f.kind === 'carrion' ? 'scavenge' : 'forage'); }
          return;
        }
        // nothing in reach: roam further afield
        if (c.state !== 'explore' || U.dist(c.x, c.y, c.tx, c.ty) < 14 || c.stuck > 2) { setState(c, 'explore'); wanderTarget(c, sim, true); }
        return;
      } else return;
    }
    // ---- reproduction ----
    if (c.isAdult() && c.full > 0.5 && c.libido >= 1 && c.breedT <= 0 && sim.counts[sp.id] < sim.cap(sp)) {
      const m = findMate(c, sim);
      if (m) { c.target = m; setState(c, 'court'); if (R() < 0.5) call(c, sim); return; }
    }
    // ---- youngsters stay close to their parent / followers stay with a caller ----
    const lead = (c.parent && !c.parent.dead && !c.isAdult()) ? c.parent : (c.leader && !c.leader.dead && c.followT > sim.time) ? c.leader : null;
    if (lead && U.dist(c.x, c.y, lead.x, lead.y) > 36) { c.target = lead; setState(c, 'follow'); return; }

    // ---- investigate noises (hungry hunters) ----
    if (sp.eats.meat && c.full < 0.8) {
      for (const n of sim.noises) if (n.src !== c && U.dist(c.x, c.y, n.x, n.y) < n.r * 1.5) { c.tx = n.x; c.ty = n.y; setState(c, 'investigate', 6); return; }
    }
    if (c.state === 'investigate' && c.stateT > 0) return;
    if (c.state !== 'wander' || U.dist(c.x, c.y, c.tx, c.ty) < 10 || c.stuck > 2 || R() < 0.08) {
      setState(c, 'wander');
      if (R() < 0.35 && !sp.fly) { c.tx = c.x; c.ty = c.y; c.idleT = 1 + R() * 3; } // pause, look around
      else wanderTarget(c, sim);
    }
  }
  function findThreatQuick(c, sim) { return c.hurtT > 0 && c.lastAttacker && !c.lastAttacker.dead ? c.lastAttacker : null; }

  function alarm(c, sim, threat) {
    sim.near(c.x, c.y, 110, (q) => { if (q !== c && !q.dead && q.sp === c.sp && !q.controlled) { q.alarm = threat; q.thinkT = Math.min(q.thinkT, 0.1 + R() * 0.2); } });
  }

  // ---------------- per-tick action ----------------
  function act(c, sim, dt) {
    const sp = c.sp, ctl = c.ctl, world = sim.world;
    ctl.jump = false; ctl.fly = false; ctl.run = false;
    if (c.stateT > 0) c.stateT -= dt;
    switch (c.state) {
      case 'sleep': case 'curl': case 'hide':
        ctl.mx = 0; ctl.my = c.flying ? 0.6 : 0;
        if (c.state === 'curl' && c.stateT <= 0) { c.curled = false; c.thinkT = 0; }
        return;
      case 'flee': {
        const t = c.target;
        if (!t || t.dead) { setState(c, 'wander'); c.thinkT = 0; return; }
        const away = Math.sign(c.x - t.x) || c.facing;
        let tx = c.x + away * 200, ty = c.y;
        if (sp.fly) ty = c.y - 80;
        else if (sp.aquatic) ty = c.y + (c.y < t.y ? -60 : 60);
        else if (sp.climb && world.climbPx(c.x, c.y)) ty = c.y - 120;
        else if (c.hitWallT > 0.3) { tx = c.x - away * 200; }
        c.energy -= dt * 0.003;
        steer(c, sim, tx, ty, true, dt);
        if (U.dist(c.x, c.y, t.x, t.y) > sp.sight * 1.5) { setState(c, 'wander'); c.thinkT = 0; }
        return;
      }
      case 'hunt': case 'mob': {
        const q = c.target;
        if (!q || q.dead) {
          if (q && q.dead && q.meat > 0 && sp.eats.carrion) { c.food = q; setState(c, 'eat'); }
          else { setState(c, 'wander'); c.thinkT = 0; }
          return;
        }
        c.chaseT = (c.chaseT || 0) + dt;
        const d = U.dist(c.x, c.y, q.x, q.y);
        const close = d < c.reach() + q.w * 0.5;
        const stalking = c.state === 'hunt' && d > 70 && q.state !== 'flee';
        steer(c, sim, q.x + q.vx * 0.2, q.y, !stalking, dt);
        if (close && c.biteCd <= 0) {
          c.biteCd = 0.7 + R() * 0.3;
          c.attackT = 0.25;
          const dmg = c.state === 'mob' ? sp.bite * 0.6 : sp.bite * (0.8 + c.scale * 0.4);
          q.takeHit(dmg, c, sim);
          sim.event({ type: 'attack', a: c, b: q });
          if (q.dead) { sim.stats.kills++; c.food = q; setState(c, 'eat'); sim.event({ type: 'kill', a: c, b: q }); }
        }
        if (c.state === 'hunt' && (c.chaseT > 14 || d > sp.sight * 1.6)) { markBad(c, q, sim); setState(c, 'wander'); c.thinkT = 0; }
        if (c.state === 'mob' && d > 160) { setState(c, 'wander'); c.thinkT = 0; }
        if (c.stuck > 3) { markBad(c, q, sim); setState(c, 'wander'); c.thinkT = 0; }
        return;
      }
      case 'forage': case 'scavenge': {
        const f = c.food;
        if (!f || (f.def ? f.food < 1 : (f.meat <= 0 || f.remove))) { setState(c, 'wander'); c.thinkT = 0; return; }
        const fx = f.x, fy = f.def ? (f.def.hang ? f.y + 3 : f.swarm ? f.y : f.y - 2) : f.y;
        steer(c, sim, fx, fy - (f.def && !f.def.hang && !f.swarm && !sp.aquatic ? c.h / 2 - 2 : 0), false, dt);
        const reachX = c.w / 2 + 6, reachY = c.h / 2 + 8 + (sp.climb || sp.fly ? 6 : 0) + (f.swarm ? 10 : 0);
        if (Math.abs(fx - c.x) < reachX && Math.abs(fy - c.y) < reachY) { setState(c, 'eat'); c.eatT = 0.4; sim.event({ type: 'eat', a: c, food: f }); }
        c.chaseT = (c.chaseT || 0) + dt;
        if (c.stuck > 3 || c.chaseT > 20) { markBad(c, f, sim); setState(c, 'wander'); c.thinkT = 0; }
        return;
      }
      case 'eat': {
        const f = c.food;
        ctl.mx = 0; ctl.my = c.flying ? -0.1 : 0;
        if (c.flying && f && f.def && !f.def.hang && !f.swarm) ctl.my = 0.5;
        if (!f || Math.abs(f.x - c.x) > c.w + 16 || Math.abs(f.y - c.y) > c.h + 20) { setState(c, 'wander'); c.thinkT = 0; return; }
        c.eatT = (c.eatT || 0) - dt;
        if (c.eatT <= 0) {
          c.eatT = 0.45;
          if (f.def) {
            if (f.food < 1) { setState(c, 'wander'); c.thinkT = 0; return; }
            f.food--; c.full = Math.min(1, c.full + 0.17);
          } else {
            if (f.meat <= 0) { setState(c, 'wander'); c.thinkT = 0; return; }
            f.meat--; c.full = Math.min(1, c.full + (sp.diet === 'scav' ? 0.16 : 0.12));
          }
          c.chewT = 0.3;
          if (c.full >= 0.97) { setState(c, 'wander'); c.thinkT = 0; }
        }
        return;
      }
      case 'court': {
        const m = c.target;
        if (!m || m.dead) { setState(c, 'wander'); c.thinkT = 0; return; }
        const d = U.dist(c.x, c.y, m.x, m.y);
        if (d > 14 + c.w) { steer(c, sim, m.x, m.y, false, dt); c.courtT = 0; }
        else {
          ctl.mx = 0; ctl.my = 0; c.facing = Math.sign(m.x - c.x) || c.facing;
          c.courtT += dt;
          if (c.courtT > 2.5) {
            c.courtT = 0;
            const mother = c.sex === 1 ? c : m, father = c.sex === 1 ? m : c;
            // no births in an already crowded spot: the young need room
            let crowd = 0;
            sim.near(c.x, c.y, 100, (o) => { if (!o.dead) crowd++; });
            if (sim.counts[sp.id] < sim.cap(sp) && crowd < 9) sim.birth(mother, father);
            else { c.libido = 0; c.breedT = sp.breedCd * 0.5; }
            if (m.controlled) m.wantMate = 0;
            setState(c, 'wander'); c.thinkT = 0;
            if (!m.controlled) { setState(m, 'wander'); m.thinkT = 0; }
          }
        }
        if (c.stuck > 3) { setState(c, 'wander'); c.thinkT = 0; }
        return;
      }
      case 'follow': {
        const l = c.target;
        if (!l || l.dead) { setState(c, 'wander'); c.thinkT = 0; return; }
        if (U.dist(c.x, c.y, l.x, l.y) < 24) { ctl.mx = 0; ctl.my = 0; c.thinkT = Math.min(c.thinkT, 0.5); return; }
        steer(c, sim, l.x, l.y, U.dist(c.x, c.y, l.x, l.y) > 120, dt);
        return;
      }
      case 'tosleep': {
        if (c.den) steer(c, sim, c.den.x, c.den.y - c.h / 2, sim.cycle.stormy(), dt);
        else { ctl.mx = 0; ctl.my = 0; }
        return;
      }
      default: { // wander / explore / investigate
        if (c.idleT > 0) { c.idleT -= dt; ctl.mx = 0; ctl.my = c.flying ? 0.3 : 0; if (R() < dt * 0.4) c.facing = -c.facing; return; }
        steer(c, sim, c.tx, c.ty, false, dt);
        if (U.dist(c.x, c.y, c.tx, c.ty) < 10) { c.thinkT = Math.min(c.thinkT, 0.2); }
      }
    }
  }

  // ---------------- steering ----------------
  function steer(c, sim, tx, ty, run, dt) {
    const sp = c.sp, ctl = c.ctl, world = sim.world;
    ctl.run = run;
    const dx = tx - c.x, dy = ty - c.y, dist = Math.hypot(dx, dy);
    // stuck detection
    c.prog.t += dt;
    if (c.prog.t > 1) {
      const moved = Math.abs(c.x - c.prog.x) + Math.abs(c.y - c.prog.y);
      if (moved < 6 && dist > 14) c.stuck++; else c.stuck = Math.max(0, c.stuck - 1);
      c.prog.t = 0; c.prog.x = c.x; c.prog.y = c.y;
    }
    c.hitWallT = c.hitWall ? (c.hitWallT || 0) + dt : 0;

    if (sp.aquatic) {
      if (!c.inWater) { // stranded: flop toward water
        let dir = c.facing;
        for (let k = 8; k < 80; k += 8) {
          if (world.waterPx(c.x + k, c.y + 6)) { dir = 1; break; }
          if (world.waterPx(c.x - k, c.y + 6)) { dir = -1; break; }
        }
        ctl.mx = dir; ctl.my = 0;
        return;
      }
      const n = dist > 0.1 ? 1 / dist : 0;
      ctl.mx = dx * n; ctl.my = dy * n;
      if (dist < 6) { ctl.mx *= 0.2; ctl.my *= 0.2; }
      if (!world.waterPx(c.x, c.y - c.h) && ctl.my < 0) ctl.my = 0.2;
      if (c.hitWall) ctl.my = (c.stuck & 1) ? 1 : -1;
      if (c.stuck > 1) { ctl.mx = -ctl.mx; }
      return;
    }

    if (sp.fly) {
      const wantAir = dist > 40 || dy < -14 || (c.flying && dist > 8);
      if (wantAir && c.energy > 0.08) {
        if (!c.flying) { ctl.fly = true; ctl.mx = Math.sign(dx); ctl.my = -1; return; }
        const n = dist > 0.1 ? 1 / dist : 0;
        ctl.mx = dx * n; ctl.my = dy * n;
        const ahead = c.x + Math.sign(dx) * (c.w / 2 + 10);
        if (world.solidPx(ahead, c.y) || world.solidPx(ahead, c.y + 8)) ctl.my = -1;
        if (world.solidPx(c.x, c.y + c.h / 2 + 10) && dy > -4 && dist > 30) ctl.my = Math.min(ctl.my, -0.4);
        if (c.stuck > 1) { ctl.my = -1; ctl.mx = (c.stuck & 1) ? 1 : -1; }
        return;
      }
      if (c.flying) { ctl.mx = dx * 0.05; ctl.my = 0.8; return; }
    }

    ctl.mx = Math.abs(dx) > 3 ? Math.sign(dx) : 0;
    ctl.my = 0;
    if (c.climbing) {
      if (dy < -6) ctl.my = -1; else if (dy > 6) ctl.my = 1;
      if (Math.abs(dy) < 10 || c.stuck > 1) { ctl.my = 0; if (Math.abs(dx) > 8) ctl.jump = true; }
      else ctl.mx = 0;
      return;
    }
    if (c.cling) { ctl.mx = c.cling; ctl.my = dy < 8 ? -1 : 1; if (c.stuck > 2) ctl.jump = true; return; }
    if (sp.climb && dy < -20 && world.climbPx(c.x, c.y) && Math.abs(dx) < 120) { ctl.my = -1; ctl.mx = 0; return; }
    if (sp.climb && dy > 28 && world.climbPx(c.x, c.y + c.h / 2 + 4)) ctl.my = 1;
    if (c.onGround) {
      const fx = c.x + ctl.mx * (c.w / 2 + 3);
      const foot = c.y + c.h / 2;
      if (ctl.mx && world.solidPx(fx, foot - 4) && world.solidPx(fx, foot - 12)) {
        if (sp.wall) ctl.my = -1; else ctl.jump = true;
      }
      if (ctl.mx && world.groundBelow(c.x + ctl.mx * (c.w / 2 + 6), foot + 1, 4 * TILE) === null && dy < 30) ctl.jump = true;
      if (dy < -24 && Math.abs(dx) < 56) ctl.jump = true;
      else if (dy < -c.h * 0.6 && Math.abs(dx) < 14 && dist < 40) ctl.jump = true;
      if (dy > 20 && c.groundT === T.PLAT && Math.abs(dx) < 48) { ctl.my = 1; ctl.jump = true; }
      if (!sp.swim && ctl.mx && world.waterPx(fx + ctl.mx * 6, foot + 4) && dy > -10) { ctl.jump = true; }
      if (c.stuck === 1) ctl.jump = true;
      if (c.stuck >= 2) { ctl.mx = -ctl.mx || c.facing; ctl.jump = R() < 0.5; }
    } else if (c.inWater) {
      ctl.my = dy < 0 ? -1 : 0.4;
      if (world.getPx(c.x, c.y - c.h) !== T.WATER) ctl.jump = R() < 0.1;
    }
    if (dist < 4) { ctl.mx = 0; ctl.my = 0; }
  }

  WM.AI = { think, act, steer, findFood, findThreat, findMate, call, visionK };
})(globalThis.WM = globalThis.WM || {});
