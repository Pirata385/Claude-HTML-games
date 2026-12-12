// Hamsterrível — game modes (host-side state machines) and pure scoring rules.
// Modes: cage (lobby), train, course (random obstacle course), party (Party Run), almond (almond race).
(function (root) {
  'use strict';
  const HR = root.HR;
  const T = HR.C.TILE;
  const Ham = HR.Ham;
  const DT = HR.C.DT || 1 / 60;

  // ---- pure scoring (unit-tested) ------------------------------------------------------------
  const Score = HR.Score = {};
  Score.PARTY_RULES = { finish: 3, first: 1, kill: 1 };
  // stats: { pid: { finished, place (1 = first), kills } } -> { pid: points }
  Score.partyRun = function (stats, rules) {
    rules = rules || Score.PARTY_RULES;
    const pts = {};
    for (const pid in stats) {
      const s = stats[pid];
      let p = 0;
      if (s.finished) { p += rules.finish; if (s.place === 1) p += rules.first; }
      p += (s.kills || 0) * rules.kill;
      pts[pid] = p;
    }
    return pts;
  };
  // Credit a death: the owner of the obstacle gets a kill, unless it was their own hamster.
  Score.creditKill = function (stats, victimPid, killerPid) {
    if (!killerPid || killerPid === victimPid) return false;
    if (!stats[killerPid]) stats[killerPid] = { finished: false, place: 0, kills: 0 };
    stats[killerPid].kills = (stats[killerPid].kills || 0) + 1;
    return true;
  };
  Score.COURSE = [5, 3, 2, 1, 1, 1, 1, 1];
  Score.courseRound = (order) => { const pts = {}; order.forEach((pid, i) => { pts[pid] = Score.COURSE[i] || 1; }); return pts; };
  Score.matchOver = function (totals, runsDone, cfg) {
    if (cfg.limitType === 'runs') return runsDone >= cfg.limit;
    return Object.values(totals).some((v) => v >= cfg.limit);
  };

  // ---- shared helpers --------------------------------------------------------------------------
  const Modes = HR.Modes = {};

  function spawnAll(world, opts) {
    const L = world.level;
    const spawns = L.spawns && L.spawns.length ? L.spawns : [L.spawn];
    let i = 0;
    for (const p of world.players) {
      if (p.spectator && !(opts && opts.includeSpectators)) { const h = world.hamOf(p.id); if (h) world.hams.splice(world.hams.indexOf(h), 1); continue; }
      const s = spawns[i % spawns.length];
      const h = world.spawnHam(p, s.x + (Math.floor(i / spawns.length)) * 6, s.y);
      h.face = 1;
      i++;
    }
  }
  Modes.spawnAll = spawnAll;
  // Maimed down to a wriggling worm and nobody carrying you: after a while you're rescued (respawn whole).
  // Only in modes where dying respawns anyway; nobody bleeds out.
  function rescueStuck(world, h, after, place) {
    if (h.dead || !h.loco.incap || h.carriedBy || h.stunT > 0) { h.rescueT = 0; return false; }
    h.rescueT = (h.rescueT || 0) + DT;
    if (h.rescueT < after) return false;
    h.rescueT = 0;
    if (h.cheeks > 0) world.spillAlmonds(h, h.cheeks);
    world.event({ e: 'pop', text: 'RESGATADO!', x: h.x, y: h.y - 30, c: 1 });
    place();
    world.event({ e: 'respawn', id: h.id });
    return true;
  }

  // Players who joined mid-match (online guests, bots added later) watch until the mode lets them in.
  function admitLate(world) {
    const list = world.players.filter((p) => p.lateJoin);
    for (const p of list) { p.lateJoin = false; p.spectator = false; }
    return list;
  }
  Modes.admitLate = admitLate;
  // ... and modes that respawn anyway let them in at once.
  function admitNow(world, mode, place) {
    for (const p of admitLate(world)) {
      const h = place(p);
      if (mode.totals && mode.totals[p.id] === undefined) mode.totals[p.id] = 0;
      world.event({ e: 'respawn', id: h.id });
    }
  }

  const humans = (world) => world.players.filter((p) => !p.bot && !p.spectator);
  const activePlayers = (world) => world.players.filter((p) => !p.spectator);
  const nameOf = (world, pid) => { const p = world.playerById(pid); return p ? p.name : '?'; };

  function inGoal(world, h) {
    const g = world.level.goal;
    if (!g) return false;
    return HR.rectsOverlap(Ham.box(h), g) && !h.dead;
  }
  function resetObstacles(world) {
    for (const o of world.obs) HR.OB.reset(o);
    world.proj = [];
    world.event({ e: 'obsReset' });
  }
  // Freezing for a countdown; unfreezing starts a run with a short truce (see Ham.step).
  Modes.TRUCE = 2;
  function freezeAll(world, on) {
    for (const h of world.hams) h.frozen = on;
    if (!on) world.truceT = world.t + Modes.TRUCE;
  }

  // World: replace the level (new round) and instantiate its obstacles.
  HR.World.prototype.setLevel = function (L, keepObs) {
    this.level = L;
    if (!keepObs) {
      this.obs = [];
      for (const o of L.obstacles || []) this.addObstacle(o.type, o.x, o.y, o.rot, o.owner || 0, { phase: o.phase, span: o.span, len: o.len, dir: o.dir });
    }
    this.items = []; this.proj = [];
    this.levelVersion = (this.levelVersion || 0) + 1;
    this.rebuildEnv();
  };

  function baseHud(mode, extra) { return Object.assign({ mode: mode.id, phase: mode.phase, timer: 0, title: '', banner: '', scores: null, box: null, cursors: null }, extra || {}); }

  function totalsTable(world, totals) {
    return activePlayers(world).map((p) => ({ pid: p.id, name: p.name, pts: totals[p.id] || 0 })).sort((a, b) => b.pts - a.pts);
  }

  // =========================================================================================
  // TRAIN — sandbox: spawn obstacles, test the gore
  // =========================================================================================
  Modes.train = function (cfg) {
    return {
      id: 'train', phase: 'play', cfg: cfg || {}, respawn: {},
      start(world) {
        world.safe = false;
        world.setLevel(HR.Level.trainMap());
        spawnAll(world);
        world.hud = baseHud(this, { title: 'Treino livre' });
      },
      update(world, dt) {
        admitNow(world, this, (p) => { const s = world.level.spawn; return world.spawnHam(p, s.x + (p.id % 5) * 10, s.y); });
        for (const h of world.hams) {
          if (h.dead) {
            this.respawn[h.id] = (this.respawn[h.id] || 0) + dt;
            if (this.respawn[h.id] > 2.5) { this.respawn[h.id] = 0; const s = world.level.spawn; Ham.reset(h, s.x + (h.id % 5) * 10, s.y); world.event({ e: 'respawn', id: h.id }); }
          } else rescueStuck(world, h, 8, () => { const s = world.level.spawn; Ham.reset(h, s.x + (h.id % 5) * 10, s.y); });
        }
        world.hud = baseHud(this, { title: 'Treino livre' });
      },
      onDeath() {},
    };
  };

  // =========================================================================================
  // COURSE — random obstacle course, N rounds, points by arrival order
  // =========================================================================================
  Modes.course = function (cfg) {
    cfg = Object.assign({ rounds: 3, difficulty: 0.6, seed: (Math.random() * 1e6) | 0 }, cfg || {});
    return {
      id: 'course', cfg, phase: 'intro', t: 0, round: 0, totals: {}, order: [], dead: {}, firstT: 0, carnage: 0,
      start(world) { world.safe = false; this.nextRound(world); },
      nextRound(world) {
        this.round++;
        const seed = this.cfg.seed + this.round * 7919;
        world.setLevel(HR.Level.genCourse(seed, this.cfg.difficulty + (this.round - 1) * 0.12));
        for (const p of admitLate(world)) if (this.totals[p.id] === undefined) this.totals[p.id] = 0;
        spawnAll(world);
        this.order = []; this.dead = {}; this.phase = 'intro'; this.t = 3; this.firstT = 0;
        freezeAll(world, true);
        world.event({ e: 'banner', text: 'RODADA ' + this.round + '/' + this.cfg.rounds });
      },
      update(world, dt) {
        this.t -= dt;
        if (this.phase === 'intro') {
          if (this.t <= 0) { this.phase = 'run'; this.t = 90; freezeAll(world, false); world.event({ e: 'banner', text: 'VAI!' }); world.event({ e: 'sfx', s: 'go' }); }
        } else if (this.phase === 'run') {
          for (const h of world.hams) {
            if (h.finished || h.dead) continue;
            if (inGoal(world, h)) finish(world, this, h);
          }
          const alive = world.hams.filter((h) => !h.dead && !h.finished);
          if (this.order.length && !this.firstT) { this.firstT = 1; this.t = Math.min(this.t, 25); }
          if (!alive.length || this.t <= 0) this.endRound(world);
        } else if (this.phase === 'score') {
          if (this.t <= 0) {
            if (this.round >= this.cfg.rounds) this.end(world);
            else this.nextRound(world);
          }
        }
        world.hud = baseHud(this, {
          title: 'Percurso ' + this.round + '/' + this.cfg.rounds, timer: Math.max(0, this.t),
          scores: totalsTable(world, this.totals), banner: this.phase === 'intro' ? String(Math.ceil(this.t)) : '',
        });
      },
      endRound(world) {
        const pts = Score.courseRound(this.order);
        for (const pid in pts) this.totals[pid] = (this.totals[pid] || 0) + pts[pid];
        this.lastPts = pts;
        this.phase = 'score'; this.t = 4.5;
        world.event({ e: 'roundEnd', pts, order: this.order });
      },
      end(world) {
        const rows = totalsTable(world, this.totals);
        world.result = { title: 'Percurso aleatório', rows, winner: rows[0] && rows[0].pid };
        world.ended = true;
      },
      onDeath(world, h, info) { this.dead[h.pid] = true; feed(world, h, info); },
    };
  };

  function finish(world, mode, h) {
    if (h.finished) return;
    h.finished = true; h.inside = true; h.finishT = world.t;
    if (!mode.order.includes(h.pid)) mode.order.push(h.pid);
    const place = mode.order.length;
    world.event({ e: 'finish', id: h.id, pid: h.pid, place });
    world.event({ e: 'sfx', s: 'finish', x: h.x, y: h.y });
    if (h.carry) {
      const t = world.hamById(h.carry);
      Ham.releaseAll(h, world);
      if (t && !t.dead && !t.finished) { t.finished = true; t.inside = true; if (!mode.order.includes(t.pid)) mode.order.push(t.pid); world.event({ e: 'finish', id: t.id, pid: t.pid, place: mode.order.length, carried: true }); }
    }
    Ham.releaseAll(h, world);
  }

  function feed(world, h, info) {
    const victim = nameOf(world, h.pid);
    let text;
    const verb = HR.Damage.VERB[info.cause] || 'morreu';
    if (info.cause === 'void') text = victim + ' despencou no abismo';
    else text = victim + ' foi ' + verb;
    if (info.killer && info.killer !== h.pid) text += ' pela armadilha de ' + nameOf(world, info.killer);
    else if (info.killer && info.killer === h.pid) text += ' pela própria armadilha';
    else if (info.touch && info.touch !== h.pid) text += ' (cortesia de ' + nameOf(world, info.touch) + ')';
    world.event({ e: 'feed', text });
  }
  Modes.feed = feed;

  // =========================================================================================
  // PARTY RUN — players build the course; points for finishing and for kills by your traps
  // =========================================================================================
  // The demolition bomb is common (about one box in three) and gets likelier as the map fills up with
  // placed pieces; a big box may hold two.
  const BOX_POOL = (placed) => HR.OB.HAZARDS.map((t) => ({ t, w: 3 })).concat(HR.OB.PIECES.map((t) => ({ t, w: 2.2 }))).concat([{ t: 'demolish', w: 4 + Math.min(8, (placed || 0) * 0.6) }]);
  function rollBox(r, n, placed) {
    const pool = BOX_POOL(placed);
    const out = [];
    let demo = 0;
    const maxDemo = n >= 6 ? 2 : 1;
    while (out.length < n) {
      let tot = 0; for (const p of pool) tot += p.w;
      let k = r() * tot, pick = pool[0];
      for (const p of pool) { k -= p.w; if (k <= 0) { pick = p; break; } }
      if (pick.t === 'demolish') { if (demo >= maxDemo) continue; demo++; }
      if (out.filter((x) => x === pick.t).length >= 2) continue;
      out.push(pick.t);
    }
    // make sure there is at least one building piece in each box
    if (!out.some((t) => HR.OB.PIECES.includes(t))) out[out.length - 1] = r.pick(HR.OB.PIECES);
    return out;
  }
  Modes.rollBox = rollBox;

  // Validate a placement: inside the map and outside the protected start/goal zones.
  Modes.placementOk = function (world, type, x, y, rot) {
    const L = world.level;
    const def = HR.OB.defs[type];
    if (!def) return false;
    const fp = HR.OB.footprint({ type, x, y, rot, span: type === 'sawrail' ? 4 * T : 0, len: type === 'conveyor' ? 3 : 0 });
    if (fp.x < 0 || fp.y < -2 * T || fp.x + fp.w > L.w * T || fp.y + fp.h > L.h * T) return false;
    if (type === 'demolish') return true;
    const reach = HR.OB.reachBox(HR.OB.temp(type, x, y, rot, { span: type === 'sawrail' ? 4 * T : 0, len: type === 'conveyor' ? 3 : 0 }), world);
    for (const p of L.protect || []) if (HR.rectsOverlap(fp, p) || HR.rectsOverlap(reach, p)) return false;
    return true;
  };

  Modes.party = function (cfg) {
    cfg = Object.assign({ limitType: 'points', limit: 25, map: -1, seed: (Math.random() * 1e6) | 0 }, cfg || {});
    if (cfg.limitType === 'runs' && cfg.limit > 30) cfg.limit = 10;
    return {
      id: 'party', cfg, phase: 'pick', t: 0, runs: 0, totals: {}, stats: {}, box: [], cursors: {}, order: [], rng: HR.rng(cfg.seed),
      start(world) {
        world.safe = false;
        const mi = cfg.map >= 0 ? cfg.map : this.rng.int(3);
        world.setLevel(HR.Level.partyMap(mi));
        spawnAll(world);
        freezeAll(world, true);
        this.beginPick(world);
      },
      beginPick(world) {
        this.phase = 'pick'; this.t = 15;
        for (const p of admitLate(world)) if (this.totals[p.id] === undefined) this.totals[p.id] = 0;
        const n = activePlayers(world).length + 2;
        const types = rollBox(this.rng, n, world.obs.filter((o) => o.placed).length);
        const L = world.level;
        const cw = 44, gap = 6;
        const total = n * cw + (n - 1) * gap;
        const cx = HR.clamp(L.spawn.x + 120, total / 2 + 8, L.w * T - total / 2 - 8);
        this.box = types.map((t, i) => ({ type: t, x: Math.round(cx - total / 2 + i * (cw + gap)), y: Math.round(L.spawn.y - 120), w: cw, h: 50, taken: 0 }));
        this.cursors = {};
        for (const p of activePlayers(world)) this.cursors[p.id] = { item: null, rot: 0, placed: false, x: cx, y: L.spawn.y - 95, lastClick: null, lastRot: null, botT: 1 + this.rng() * 3 };
        for (const h of world.hams) { h.inside = true; }
        world.event({ e: 'banner', text: 'ESCOLHA UM ITEM' });
      },
      beginPlace(world) {
        this.phase = 'place'; this.t = 25;
        for (const pid in this.cursors) { const c = this.cursors[pid]; c.botT = 1.5 + this.rng() * 4; c.placed = !c.item; }
        world.event({ e: 'banner', text: 'COLOQUE SEU ITEM' });
      },
      beginRun(world) {
        this.phase = 'run'; this.t = 60; this.order = []; this.stats = {};
        for (const p of activePlayers(world)) this.stats[p.id] = { finished: false, place: 0, kills: 0 };
        resetObstacles(world);
        spawnAll(world);
        for (const h of world.hams) h.inside = false;
        freezeAll(world, false);
        world.event({ e: 'banner', text: 'CORRAM!' });
        world.event({ e: 'sfx', s: 'go' });
        if (HR.Gore && world.isHost === 'never') HR.Gore.keepDecals(world.level);
      },
      update(world, dt) {
        this.t -= dt;
        const inputs = (p) => world.inputFor(p);
        if (this.phase === 'pick' || this.phase === 'place') {
          for (const p of activePlayers(world)) {
            const c = this.cursors[p.id];
            if (!c) continue;
            if (p.bot) { this.botCursor(world, p, c, dt); continue; }
            const inp = inputs(p);
            c.x = HR.clamp(inp.cx, 0, world.level.w * T); c.y = HR.clamp(inp.cy, -2 * T, world.level.h * T);
            const clicked = c.lastClick !== null && inp.nClick !== c.lastClick;
            const rotated = c.lastRot !== null && inp.nRot !== c.lastRot;
            c.lastClick = inp.nClick; c.lastRot = inp.nRot;
            if (this.phase === 'pick' && clicked && !c.item) this.tryPick(world, p.id, c.x, c.y);
            if (this.phase === 'place' && c.item && !c.placed) {
              if (rotated) c.rot = c.rot === 0 ? 2 : 0;
              if (clicked) this.tryPlace(world, p.id);
            }
          }
          if (this.phase === 'pick') {
            const allPicked = activePlayers(world).every((p) => this.cursors[p.id] && this.cursors[p.id].item);
            if (allPicked || this.t <= 0) {
              // anyone who did not choose gets a random leftover
              for (const p of activePlayers(world)) { const c = this.cursors[p.id]; if (c && !c.item) { const left = this.box.filter((b) => !b.taken); if (left.length) { const b = left[this.rng.int(left.length)]; b.taken = p.id; c.item = b.type; } } }
              this.beginPlace(world);
            }
          } else if (this.phase === 'place') {
            const all = Object.values(this.cursors).every((c) => c.placed);
            if (all || this.t <= 0) this.beginRun(world);
          }
        } else if (this.phase === 'run') {
          for (const h of world.hams) if (!h.finished && !h.dead && inGoal(world, h)) { finish(world, this, h); const s = this.stats[h.pid]; if (s) { s.finished = true; s.place = this.order.indexOf(h.pid) + 1; } }
          for (const pid of this.order) { const s = this.stats[pid]; if (s && !s.finished) { s.finished = true; s.place = this.order.indexOf(pid) + 1; } }
          const alive = world.hams.filter((h) => !h.dead && !h.finished && !(h.loco.incap && !h.carriedBy && world.t - (h.incapT || 0) > 8));
          for (const h of world.hams) { if (h.loco.incap && !h.incapT) h.incapT = world.t; if (!h.loco.incap) h.incapT = 0; }
          if (!alive.length || this.t <= 0) this.scoreRun(world);
        } else if (this.phase === 'score') {
          if (this.t <= 0) {
            if (Score.matchOver(this.totals, this.runs, this.cfg)) this.end(world);
            else { freezeAll(world, true); this.beginPick(world); }
          }
        }
        world.hud = baseHud(this, {
          title: 'Party Run · ' + (this.cfg.limitType === 'points' ? 'até ' + this.cfg.limit + ' pts' : 'run ' + Math.min(this.cfg.limit, this.runs + (this.phase === 'run' ? 1 : 0)) + '/' + this.cfg.limit),
          timer: Math.max(0, this.t), scores: totalsTable(world, this.totals),
          box: this.phase === 'pick' ? this.box : null,
          cursors: this.phase === 'pick' || this.phase === 'place' ? Object.keys(this.cursors).map((pid) => { const c = this.cursors[pid]; return { pid: +pid, x: Math.round(c.x), y: Math.round(c.y), item: c.item, rot: c.rot, placed: c.placed, ok: c.item ? Modes.placementOk(world, c.item, snap8(c.x - 8), snap8(c.y - 8), c.rot) : true }; }) : null,
          lastPts: this.phase === 'score' ? this.lastPts : null,
        });
      },
      tryPick(world, pid, x, y) {
        for (const b of this.box) {
          if (b.taken) continue;
          if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.taken = pid; this.cursors[pid].item = b.type; world.event({ e: 'sfx', s: 'pick' }); return true; }
        }
        return false;
      },
      tryPlace(world, pid) {
        const c = this.cursors[pid];
        const x = snap8(c.x - 8), y = snap8(c.y - 8);
        if (!Modes.placementOk(world, c.item, x, y, c.rot)) { world.event({ e: 'sfx', s: 'nope' }); return false; }
        if (c.item === 'demolish') {
          const ids = [];
          for (const o of world.obs) {
            if (!o.placed) continue;
            const fp = HR.OB.footprint(o);
            if (HR.circleRect(x + 16, y + 16, 40, fp.x, fp.y, fp.w, fp.h)) ids.push(o.id);
          }
          world.obs = world.obs.filter((o) => !ids.includes(o.id));
          world.event({ e: 'obsDel', ids });
          world.event({ e: 'boom', x: x + 16, y: y + 16, r: 40 });
          world.event({ e: 'sfx', s: 'boom', x: x + 16, y: y + 16 });
        } else {
          const extra = { placed: true };
          if (c.item === 'sawrail') extra.span = 4 * T;
          if (c.item === 'conveyor') extra.len = 3;
          const o = world.addObstacle(c.item, x, y, c.rot, pid, extra);
          world.event({ e: 'obsAdd', o: packObs(o) });
          world.event({ e: 'sfx', s: 'place', x, y });
        }
        c.placed = true;
        return true;
      },
      botCursor(world, p, c, dt) {
        c.botT -= dt;
        if (c.botT > 0) return;
        if (this.phase === 'pick' && !c.item) {
          const left = this.box.filter((b) => !b.taken);
          if (!left.length) return;
          const pref = left.filter((b) => (HR.Bot && HR.Bot.prefersHazard(world, p)) ? HR.OB.HAZARDS.includes(b.type) : true);
          const b = (pref.length ? pref : left)[this.rng.int((pref.length ? pref : left).length)];
          c.x = b.x + b.w / 2; c.y = b.y + b.h / 2;
          this.tryPick(world, p.id, c.x, c.y);
        } else if (this.phase === 'place' && c.item && !c.placed) {
          const spot = HR.Bot ? HR.Bot.choosePlacement(world, c.item, p) : null;
          if (spot) { c.x = spot.x + 8; c.y = spot.y + 8; c.rot = spot.rot || 0; }
          if (!this.tryPlace(world, p.id)) { c.botT = 0.4; c.tries = (c.tries || 0) + 1; if (c.tries > 6) c.placed = true; }
        }
      },
      scoreRun(world) {
        this.runs++;
        const pts = Score.partyRun(this.stats);
        for (const pid in pts) this.totals[pid] = (this.totals[pid] || 0) + pts[pid];
        this.lastPts = pts;
        this.phase = 'score'; this.t = 5;
        world.event({ e: 'roundEnd', pts, stats: this.stats });
      },
      end(world) {
        const rows = totalsTable(world, this.totals);
        world.result = { title: 'Party Run', rows, winner: rows[0] && rows[0].pid };
        world.ended = true;
      },
      onDeath(world, h, info) {
        if (this.phase === 'run' && Score.creditKill(this.stats, h.pid, info.killer)) world.event({ e: 'pop', text: '+1 ' + nameOf(world, info.killer), x: h.x, y: h.y - 34, c: 1 });
        feed(world, h, info);
      },
    };
  };
  const snap8 = (v) => Math.round(v / 8) * 8;
  Modes.snap8 = snap8;
  function packObs(o) { return { id: o.id, type: o.type, x: o.x, y: o.y, rot: o.rot, owner: o.owner, span: o.span, len: o.len, phase: o.phase, placed: o.placed }; }
  Modes.packObs = packObs;

  // =========================================================================================
  // ALMOND RACE — steal almonds, carry them in your cheeks, bring them to the cage
  // =========================================================================================
  Modes.almond = function (cfg) {
    cfg = Object.assign({ time: 180, source: 'random', waves: true, seed: (Math.random() * 1e6) | 0 }, cfg || {});
    return {
      id: 'almond', cfg, phase: 'intro', t: 3, totals: {}, totalDeposited: 0, spawnT: 0, respawn: {}, rng: HR.rng(cfg.seed), waveT: 60, cursors: {},
      start(world) {
        world.safe = false;
        world.setLevel(HR.Level.almondMap(cfg.seed, cfg.source === 'random'));
        spawnAll(world);
        for (const p of activePlayers(world)) this.totals[p.id] = 0;
        if (cfg.source === 'players') this.beginPlace(world, 20);
        else { this.phase = 'intro'; this.t = 3; freezeAll(world, true); }
        world.event({ e: 'banner', text: 'CORRIDA DAS AMÊNDOAS' });
      },
      beginPlace(world, time) {
        this.prevPhase = this.phase === 'run' ? 'run' : 'intro';
        this.phase = 'place'; this.placeT = time;
        freezeAll(world, true);
        const L = world.level;
        for (const p of activePlayers(world)) {
          const h = world.hamOf(p.id);
          this.cursors[p.id] = { item: this.rng.pick(['saw', 'mousetrap', 'tacks', 'stove', 'scissors', 'wire', 'bomb', 'catpaw', 'fan', 'press', 'grater', 'laser', 'stapler']), rot: 0, placed: false, x: h ? h.x : L.cage.x, y: h ? h.y - 40 : L.cage.y, lastClick: null, lastRot: null, botT: 1 + this.rng() * 4 };
        }
        world.event({ e: 'banner', text: 'COLOQUE UMA ARMADILHA' });
      },
      update(world, dt) {
        const L0 = world.level;
        admitNow(world, this, (p) => { const s = L0.spawns[p.id % L0.spawns.length]; const h = world.spawnHam(p, s.x, s.y); h.frozen = this.phase !== 'run'; return h; });
        if (this.phase === 'place') {
          this.placeT -= dt;
          for (const p of activePlayers(world)) {
            const c = this.cursors[p.id];
            if (!c || c.placed) continue;
            if (p.bot) {
              c.botT -= dt;
              if (c.botT <= 0) { const spot = HR.Bot ? HR.Bot.choosePlacement(world, c.item, p) : null; if (spot) { c.x = spot.x + 8; c.y = spot.y + 8; c.rot = spot.rot || 0; } if (!placeAt(world, c, p.id)) { c.botT = 0.3; c.tries = (c.tries || 0) + 1; if (c.tries > 6) c.placed = true; } }
              continue;
            }
            const inp = world.inputFor(p);
            c.x = HR.clamp(inp.cx, 0, world.level.w * T); c.y = HR.clamp(inp.cy, -2 * T, world.level.h * T);
            const clicked = c.lastClick !== null && inp.nClick !== c.lastClick;
            const rotated = c.lastRot !== null && inp.nRot !== c.lastRot;
            c.lastClick = inp.nClick; c.lastRot = inp.nRot;
            if (rotated) c.rot = c.rot === 0 ? 2 : 0;
            if (clicked) placeAt(world, c, p.id);
          }
          if (Object.values(this.cursors).every((c) => c.placed) || this.placeT <= 0) {
            this.cursors = {};
            freezeAll(world, false);
            if (this.prevPhase === 'run') { this.phase = 'run'; }
            else { this.phase = 'intro'; this.t = 3; freezeAll(world, true); }
          }
        } else if (this.phase === 'intro') {
          this.t -= dt;
          if (this.t <= 0) { this.phase = 'run'; this.t = this.cfg.time; freezeAll(world, false); world.event({ e: 'banner', text: 'VAI!' }); world.event({ e: 'sfx', s: 'go' }); }
        } else if (this.phase === 'run') {
          this.t -= dt;
          this.spawnT -= dt;
          const L = world.level;
          const onMap = world.items.filter((it) => it.kind === 'almond').length;
          if (this.spawnT <= 0 && onMap < 7) {
            this.spawnT = 1.6;
            const spot = L.almondSpots[this.rng.int(L.almondSpots.length)];
            world.spawnItem('almond', spot.x + this.rng.int(10) - 5, spot.y - 6, 0, 0, { noPick: 0 });
          }
          for (const h of world.hams) {
            if (h.dead) {
              this.respawn[h.id] = (this.respawn[h.id] || 0) + dt;
              if (this.respawn[h.id] > 3) { this.respawn[h.id] = 0; const s = L.spawns[h.id % L.spawns.length]; Ham.reset(h, s.x, s.y); world.event({ e: 'respawn', id: h.id }); }
              continue;
            }
            if (rescueStuck(world, h, 6, () => { const s = L.spawns[h.id % L.spawns.length]; Ham.reset(h, s.x, s.y); })) continue;
            if (h.cheeks > 0 && HR.rectsOverlap(Ham.box(h), L.cage)) {
              this.totals[h.pid] = (this.totals[h.pid] || 0) + h.cheeks;
              this.totalDeposited += h.cheeks;
              world.event({ e: 'deposit', id: h.id, pid: h.pid, n: h.cheeks });
              world.event({ e: 'pop', text: '+' + h.cheeks, x: h.x, y: h.y - 30, c: 1 });
              world.event({ e: 'sfx', s: 'deposit', x: h.x, y: h.y });
              h.cheeks = 0;
            }
          }
          if (this.cfg.source === 'players' && this.cfg.waves) {
            this.waveT -= dt;
            if (this.waveT <= 0 && this.t > 20) { this.waveT = 60; this.beginPlace(world, 12); }
          }
          if (this.t <= 0) this.end(world);
        }
        world.hud = baseHud(this, {
          title: 'Corrida das Amêndoas', timer: Math.max(0, this.phase === 'place' ? this.placeT : this.t),
          scores: totalsTable(world, this.totals), banner: this.phase === 'intro' ? String(Math.ceil(this.t)) : '',
          cursors: this.phase === 'place' ? Object.keys(this.cursors).map((pid) => { const c = this.cursors[pid]; return { pid: +pid, x: Math.round(c.x), y: Math.round(c.y), item: c.item, rot: c.rot, placed: c.placed, ok: Modes.placementOk(world, c.item, snap8(c.x - 8), snap8(c.y - 8), c.rot) }; }) : null,
          deposited: this.totalDeposited,
        });
      },
      end(world) {
        const rows = totalsTable(world, this.totals);
        world.result = { title: 'Corrida das Amêndoas', rows, winner: rows[0] && rows[0].pid, unit: 'amêndoas' };
        world.ended = true;
      },
      onPickup() {},
      onDeath(world, h, info) {
        if (h.cheeks > 0) world.spillAlmonds(h, h.cheeks);
        feed(world, h, info);
      },
    };
  };
  function placeAt(world, c, pid) {
    const x = snap8(c.x - 8), y = snap8(c.y - 8);
    if (!Modes.placementOk(world, c.item, x, y, c.rot)) return false;
    const o = world.addObstacle(c.item, x, y, c.rot, pid, { placed: true, span: c.item === 'sawrail' ? 4 * T : undefined });
    world.event({ e: 'obsAdd', o: packObs(o) });
    world.event({ e: 'sfx', s: 'place', x, y });
    c.placed = true;
    return true;
  }

  // =========================================================================================
  // CAGE — the lobby (stations live in lobby.js)
  // =========================================================================================
  Modes.cage = function (cfg) {
    return {
      id: 'cage', phase: 'lobby', cfg: cfg || {}, countdown: 0, respawn: {},
      start(world) {
        world.safe = true;
        world.setLevel(HR.Lobby.cageMap());
        HR.Lobby.setup(world);
        for (const p of world.players) p.spectator = false;
        spawnAll(world);
        for (const h of world.hams) { h.x += (world.rng() - 0.5) * 80; h.ready = false; }
      },
      update(world, dt) {
        for (const h of world.hams) if (h.dead) { this.respawn[h.id] = (this.respawn[h.id] || 0) + dt; if (this.respawn[h.id] > 1.5) { this.respawn[h.id] = 0; const s = world.level.spawn; Ham.reset(h, s.x, s.y); } }
        const hs = humans(world);
        const ready = hs.length > 0 && hs.every((p) => { const h = world.hamOf(p.id); return h && h.ready; });
        const need = HR.App && HR.App.lobbyCfg ? HR.App.minPlayers(HR.App.lobbyCfg.mode) : 1;
        const enough = activePlayers(world).length >= need;
        if ((ready && enough) || this.forceStart) {
          this.countdown = this.countdown > 0 ? this.countdown - dt : (this.forceStart ? 3 : 3.5);
          if (this.countdown <= 0.01) { this.countdown = 0; this.forceStart = false; world.wantStart = true; }
        } else this.countdown = 0;
        world.hud = baseHud(this, {
          title: 'Gaiola', banner: this.countdown > 0 ? 'COMEÇANDO EM ' + Math.ceil(this.countdown) : '',
          ready: hs.filter((p) => { const h = world.hamOf(p.id); return h && h.ready; }).length, humans: hs.length, need, enough,
        });
      },
      onDeath() {},
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
