// Wildmire — game controller: screens, the player's creature, camera, events, saving and the main loop.
(function (WM) {
  'use strict';
  const U = WM.U, T = WM.T, TILE = WM.TILE, UI = WM.UI, $ = WM.$;
  const LW = WM.LW, LH = WM.LH;
  const SAVE_KEY = 'wildmire.save.v2', SET_KEY = 'wildmire.settings.v1';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  const REGION_NAME = { surface: '', cave: 'Caves', ruin: 'Ruins', water: 'Under water' };

  const G = {
    state: 'loading', canvas: $('screen'),
    settings: Object.assign({ vol: { master: 0.8, music: 0.6, sfx: 0.8, amb: 0.7 }, integer: false, hints: true, log: true, touch: 'auto' }, store.get(SET_KEY) || {}),
    sound: new WM.Sound(), input: new WM.Input(),
    projectiles: [], attractT: 0, watchTarget: null, lastTime: 0, acc: 0,
  };
  WM.game = G;
  G.sound.vol = Object.assign(G.sound.vol, G.settings.vol);

  G.saveSettings = function () { store.set(SET_KEY, G.settings); };

  G.resize = function () {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.floor(window.innerWidth * dpr), ch = Math.floor(window.innerHeight * dpr);
    G.canvas.width = cw; G.canvas.height = ch;
    let s = Math.min(cw / LW, ch / LH);
    if (G.settings.integer && s >= 2) s = Math.floor(s);
    if (G.renderer) {
      G.renderer.scale = s;
      G.renderer.ox = Math.floor((cw - LW * s) / 2); G.renderer.oy = Math.floor((ch - LH * s) / 2);
    }
    const g = G.canvas.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch);
  };
  G.isTouch = function () { return G.settings.touch === 'on' || (G.settings.touch === 'auto' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)); };
  G.updateTouch = function () {
    const on = G.state === 'play' && G.isTouch();
    $('touch').hidden = !on;
    document.body.classList.toggle('touchui', on);
  };

  // ---------------- world ----------------
  G.newWorld = function (seedStr) {
    G.seedStr = seedStr;
    G.seed = /^\d+$/.test(seedStr) ? (+seedStr >>> 0) : U.hashStr(seedStr);
    G.world = new WM.World(G.seed);
    G.species = WM.generateSpecies(G.seed);
    G.sim = new WM.Sim(G.world, G.species, G.seed);
    G.sim.populate();
    for (let i = 0; i < 240; i++) G.sim.step(1 / 10); // let the world settle into its routines
    G.sim.events.length = 0;
    G.renderer = new WM.Renderer(G.canvas, G.world, G.sim);
    G.resize();
    G.player = null;
    G.journal = { disc: new Set(), ate: {}, plants: {}, biomes: new Set(), seenT: new Map() };
    G.stats = { days: 0, meals: 0, kills: 0, offspring: 0, lives: 0, born: 0 };
    G.explored = new Uint8Array(Math.ceil(WM.WORLD_W / 4) * Math.ceil(WM.WORLD_H / 4));
    G.lineage = new Set();
    G.visitedDens = [];
    const c = G.randomCreature();
    G.attract = c; G.attractT = 0;
    if (c) G.camSnap(c);
  };
  G.randomCreature = function () {
    const a = G.sim.creatures.filter((c) => !c.dead && !c.sp.aquatic && G.world.regionAt(c.x, c.y) === 'surface');
    return a.length ? a[Math.floor(Math.random() * a.length)] : G.sim.creatures[0];
  };

  // ---------------- camera ----------------
  G.camTarget = function (c) {
    return { x: c.x - LW / 2 + c.facing * 22 + c.vx * 0.25, y: c.y - LH * 0.56 + (c.vy > 60 ? c.vy * 0.15 : 0) };
  };
  G.clampCam = function () {
    const cam = G.renderer.cam;
    cam.x = U.clamp(cam.x, 0, WM.WORLD_W * TILE - LW);
    cam.y = U.clamp(cam.y, -60, WM.WORLD_H * TILE - LH);
  };
  G.camSnap = function (c) { const t = G.camTarget(c); G.renderer.cam.x = t.x; G.renderer.cam.y = t.y; G.clampCam(); };
  G.camFollow = function (c, dt, rate) {
    const t = G.camTarget(c), cam = G.renderer.cam;
    cam.x += (t.x - cam.x) * Math.min(1, dt * (rate || 4));
    cam.y += (t.y - cam.y) * Math.min(1, dt * (rate || 4) * 0.8);
    G.clampCam();
  };

  // ---------------- lives ----------------
  G.startLife = function (sp, opts) {
    opts = opts || {};
    let c = opts.creature;
    if (!c) {
      c = G.sim.spawnAtDen(sp, opts.juvenile ? { juvenile: true } : {});
      if (!c) return;
      if (!opts.juvenile) { c.age = sp.mature * 1.1; c.updateScale(true); }
      c.full = Math.max(c.full, 0.75); c.energy = Math.max(c.energy, 0.8); c.hp = c.maxHp;
    }
    if (G.player && !G.player.dead) G.player.controlled = false;
    c.controlled = true; c.state = 'player'; c.sleeping = false; c.target = null;
    G.player = c; G.sim.player = c;
    G.stats.lives++;
    G.lifeStart = { time: G.sim.time, meals: G.stats.meals, kills: G.stats.kills, offspring: G.stats.offspring };
    G.journal.disc.add(sp.id);
    G.camSnap(c);
    G.lastRegion = null; G.lastBiome = null;
    G.setState('play');
    UI.toast(sp.name, (c.isAdult() ? '' : 'young · ') + WM.BIOMES[G.world.biomeAtPx(c.x)].name);
    G.hintT = 0;
    G.buildHints();
  };
  G.buildHints = function () {
    const sp = G.player.sp;
    const t = G.isTouch() ? null : [
      '<span class="kbd">Space</span>' + (sp.fly ? 'jump / flap' : sp.aquatic ? 'leap' : 'jump'),
      '<span class="kbd">J</span>bite <span class="kbd">K</span>eat',
      '<span class="kbd">L</span>' + UI.special(sp).toLowerCase(),
      '<span class="kbd">Q</span>call <span class="kbd">E</span>rest',
      sp.climb ? '<span class="kbd">↑↓</span>climb poles & vines' : '',
      '<span class="kbd">M</span>map <span class="kbd">Tab</span>journal',
    ];
    $('hint').innerHTML = t ? t.filter(Boolean).join('<br>') : '';
  };

  G.setState = function (s) {
    G.state = s;
    $('hud').hidden = !(s === 'play' || s === 'sleep');
    $('sleepov').hidden = s !== 'sleep';
    document.body.classList.toggle('playing', s === 'play' || s === 'sleep');
    G.updateTouch();
    if (s === 'play') UI.hideAll();
  };

  // ---------------- player actions ----------------
  G.edibleNear = function () {
    const p = G.player, sp = p.sp;
    const rx = p.w / 2 + 9, ry = p.h / 2 + 10 + (sp.climb || sp.fly ? 6 : 0);
    let best = null, bd = 1e9;
    if (sp.eats.plant || sp.eats.insect) {
      for (const f of G.world.plantsNear(p.x, 40)) {
        if (f.food < 1) continue;
        if ((f.diet === 'plant' && !sp.eats.plant) || (f.diet === 'insect' && !sp.eats.insect)) continue;
        const dx = Math.abs(f.x - p.x), dy = Math.abs((f.def.hang ? f.y + 5 : f.y - 3) - p.y);
        if (dx < rx && dy < ry && dx + dy < bd) { bd = dx + dy; best = f; }
      }
    }
    if (sp.eats.carrion || sp.eats.meat) {
      G.sim.near(p.x, p.y, 40, (q) => {
        if (!q.dead || q.meat <= 0) return;
        const dx = Math.abs(q.x - p.x), dy = Math.abs(q.y - p.y);
        if (dx < rx + q.w / 2 && dy < ry && dx + dy < bd) { bd = dx + dy; best = q; }
      });
    }
    return best;
  };
  G.denNear = function () {
    const p = G.player;
    const d = G.world.densNear(p.x, p.y + p.h / 2, G.sim.denType(p.sp), null, 30);
    return d && Math.abs(d.x - p.x) < 20 && Math.abs(d.y - (p.y + p.h / 2)) < 14 ? d : null;
  };
  G.pipeNear = function () {
    const p = G.player, tx = Math.floor(p.x / TILE), ty = Math.floor((p.y + p.h / 2 - 2) / TILE);
    for (const pp of G.world.pipes) {
      if (Math.abs(pp.ax - tx) <= 1 && Math.abs(pp.ay - ty) <= 1) return { x: pp.bx, y: pp.by };
      if (Math.abs(pp.bx - tx) <= 1 && Math.abs(pp.by - ty) <= 1) return { x: pp.ax, y: pp.ay };
    }
    return null;
  };

  G.playerActions = function (dt) {
    const p = G.player, inp = G.input, sp = p.sp, sim = G.sim;
    const ax = inp.axis();
    const ctl = p.ctl;
    ctl.mx = ax.mx; ctl.my = ax.my; ctl.run = ax.run; ctl.jumpHeld = !!inp.down.jump; ctl.fly = false;
    if (inp.take('jump')) p.jumpBuf = 0.14;
    if (p.flying && inp.down.jump) ctl.my = -1;
    // timers
    for (const k of ['biteCdP', 'specCd', 'eatT', 'pounceT', 'dashT', 'glowBurst']) if (p[k] > 0) p[k] -= dt;
    p.boost = p.dashT > 0 ? 1.6 : 1;
    // sleeping in place: any input wakes you
    if (p.sleeping) {
      if (ax.mx || ax.my || p.jumpBuf > 0 || p.hurtT > 0) { p.sleeping = false; UI.toast('You wake up'); }
      else { ctl.mx = ctl.my = 0; return; }
    }
    // special held behaviours
    const spec = sp.defense;
    p.curled = false; p.hidden = false;
    if (inp.down.special && (spec === 'spikes' || spec === 'shell')) { p.curled = true; ctl.mx = ctl.my = 0; p.jumpBuf = 0; }
    if (inp.down.special && spec === 'camo' && Math.abs(p.vx) < 10) { p.hidden = true; ctl.mx = 0; }
    if (inp.take('special') && !(p.specCd > 0)) G.special(p);
    if (inp.take('bite') && !(p.biteCdP > 0)) G.bite(p);
    if (inp.down.eat) {
      if (!(p.eatT > 0)) {
        p.eatT = 0.5;
        const f = G.edibleNear();
        if (f) G.eat(p, f);
        else if (inp.hit.eat) UI.toast('Nothing here you can eat', 'You eat: ' + UI.foodText(sp, G.species));
      }
      inp.hit.eat = false;
    }
    if (inp.take('call')) G.callOut(p);
    if (inp.take('sleep')) G.rest(p);
    // pipes: tap ↓ on the keyboard, or push the touch stick down (held briefly) at a pipe mouth
    if (p.pipeCd > 0) p.pipeCd -= dt;
    if (ax.my < 0.3) p.pipeLatch = false; // after a trip, let go of "down" before the next one
    p.pipeHold = ax.my > 0.55 && Math.abs(ax.mx) < 0.6 && !p.pipeLatch ? (p.pipeHold || 0) + dt : 0;
    if ((inp.hit.down || p.pipeHold > 0.12) && !(p.pipeCd > 0)) {
      const pp = G.pipeNear();
      if (pp) { G.travelPipe(p, pp); p.pipeCd = 0.5; p.pipeHold = 0; p.pipeLatch = true; }
    }
  };

  G.bite = function (p) {
    const sim = G.sim, sp = p.sp;
    p.biteCdP = 0.45; p.attackT = 0.22;
    let best = null, bd = 1e9;
    sim.near(p.x, p.y, p.reach() + 20, (q) => {
      if (q === p || q.dead) return;
      const dx = q.x - p.x, dy = Math.abs(q.y - p.y);
      if (Math.abs(dx) > 4 && Math.sign(dx) !== p.facing) return;
      if (Math.abs(dx) > p.reach() + q.w / 2 + 4 || dy > p.h / 2 + q.h / 2 + 4) return;
      if (Math.abs(dx) < bd) { bd = Math.abs(dx); best = q; }
    });
    if (best) {
      const dmg = sp.bite * (0.8 + 0.4 * p.scale) * (p.pounceT > 0 ? 2 : 1);
      best.takeHit(dmg, p, sim);
      sim.event({ type: 'attack', a: p, b: best });
      if (best.dead) { G.stats.kills++; sim.stats.kills++; sim.event({ type: 'kill', a: p, b: best }); }
      p.pounceT = 0;
    } else G.sound.sfxPlay('bite', 0.3);
  };
  G.eat = function (p, f) {
    const sp = p.sp;
    if (G.lastMeal !== f) { G.stats.meals++; G.lastMeal = f; }
    if (f.def) { f.food--; p.full = Math.min(1, p.full + 0.14); (G.journal.plants[sp.id] || (G.journal.plants[sp.id] = new Set())).add(f.type); }
    else { f.meat--; p.full = Math.min(1, p.full + (sp.diet === 'scav' ? 0.16 : 0.12)); if (f.sp !== sp) (G.journal.ate[sp.id] || (G.journal.ate[sp.id] = new Set())).add(f.sp.id); }
    p.chewT = 0.3;
    G.sound.sfxPlay('eat', 0.7);
    G.renderer.burst(f.x, f.y - 3, f.def ? '#c8d070' : '#8a3a3a', 3, 25);
    if (p.full >= 0.99 && !G.fullToast) { G.fullToast = true; UI.toast('Full'); setTimeout(() => { G.fullToast = false; }, 5000); }
  };
  G.special = function (p) {
    const sp = p.sp, sim = G.sim, def = sp.defense;
    if (def === 'spikes' || def === 'shell' || def === 'camo') return; // held abilities
    if (def === 'poison') {
      p.specCd = 1.4;
      G.projectiles.push({ x: p.x + p.facing * p.w / 2, y: p.y - 2, vx: p.facing * 220 + p.vx, vy: -60, life: 1.5, owner: p, color: sp.colors.accent });
      G.sound.sfxPlay('spit', 0.8);
    } else if (def === 'mob') {
      p.specCd = 6;
      let threat = null;
      sim.near(p.x, p.y, 220, (q) => { if (!q.dead && q.sp.preySet.has(sp.id) && (!threat || U.dist(p.x, p.y, q.x, q.y) < U.dist(p.x, p.y, threat.x, threat.y))) threat = q; });
      let n = 0;
      sim.near(p.x, p.y, 220, (q) => {
        if (q === p || q.dead || q.sp !== sp) return;
        n++;
        if (threat) { q.state = 'mob'; q.target = threat; q.thinkT = 3; } else { q.leader = p; q.followT = sim.time + 20; }
      });
      G.callOut(p, true);
      UI.toast(threat ? 'Your herd turns on the ' + threat.sp.name : 'Your herd gathers', n + ' answer');
    } else if (def === 'fight') {
      p.specCd = 1.6; p.pounceT = 0.7;
      p.vx = p.facing * sp.speed * 2.6;
      if (p.onGround) p.vy = -Math.sqrt(2 * WM.GRAV * sp.jump * TILE) * 0.55;
      G.sound.sfxPlay('jump', 1);
    } else if (sp.glow) {
      p.specCd = 8; p.glowBurst = 1;
      G.renderer.flash = 0.35;
      G.sound.sfxPlay('flash', 1);
      sim.near(p.x, p.y, 140, (q) => { if (q !== p && !q.dead && q.sp.role !== 'apex') { q.alarm = p; q.lastAttacker = p; q.hurtT = 1.5; q.sleeping = false; q.thinkT = 0; } });
    } else {
      p.specCd = 4; p.dashT = 1.2;
      G.sound.sfxPlay('flap', 1);
    }
  };
  G.callOut = function (p, silent) {
    const sim = G.sim, sp = p.sp;
    sim.event({ type: 'call', c: p });
    sim.noise(p.x, p.y, 200, p);
    let n = 0;
    sim.near(p.x, p.y, 260, (q) => {
      if (q === p || q.dead) return;
      if (q.sp === sp) { q.leader = p; q.followT = sim.time + 25; n++; }
    });
    if (silent) return;
    if (p.isAdult() && p.full > 0.5 && p.breedT <= 0 && sim.counts[sp.id] < sim.cap(sp)) {
      p.wantMate = 25;
      UI.toast('You call for a mate', n ? n + ' of your kind heard you' : 'No one of your kind is near');
    } else if (!p.isAdult()) UI.toast('You call out', 'Too young to breed');
    else if (p.full <= 0.5) UI.toast('You call out', 'Too hungry to breed');
    else if (p.breedT > 0) UI.toast('You call out', 'Not ready to breed again yet');
    else UI.toast('You call out', n ? n + ' of your kind follow you' : '');
  };
  // Sleeping: time runs 60x faster until your waking time (a 12-minute night passes in 12 seconds).
  // In a den you are safe; out in the open anything that bites you wakes you up.
  G.SLEEP_SPEED = 60;
  G.rest = function (p) {
    const den = G.denNear(), cyc = G.sim.cycle;
    const resting = cyc.isRest(p.sp.activity);
    if (!resting && p.energy > 0.6) { UI.toast('You are not tired', 'Sleep when it is your resting time (' + ({ day: 'night', night: 'day', dusk: 'midday or midnight' })[p.sp.activity] + ')'); return; }
    const dur = resting ? cyc.untilWake(p.sp.activity) : 60;
    G.sleepLeft = dur; G.sleepTotal = dur; G.sleepAcc = 0;
    p.sleeping = true; p.inDen = !!den; p.safe = !!den; p.hurtT = 0;
    if (den) { p.home = den; if (G.visitedDens.indexOf(den) < 0) G.visitedDens.push(den); }
    G.setState('sleep');
    $('sleepText').textContent = den ? 'SLEEPING…' : 'SLEEPING IN THE OPEN…';
    G.sound.setScene(G.world.biomeAtPx(p.x), den ? 'den' : G.world.regionAt(p.x, p.y), cyc.name(), den ? 0 : cyc.rain(), 0, false);
  };
  G.travelPipe = function (p, to) {
    p.x = (to.x + 0.5) * TILE; p.y = (to.y + 1) * TILE - p.h / 2 - 0.5; p.vx = p.vy = 0;
    if (p.body) p.body.init = false;
    G.renderer.flash = 0.25;
    G.sound.sfxPlay('pipe', 0.8);
    G.camSnap(p);
  };

  G.updateProjectiles = function (dt) {
    const sim = G.sim;
    for (const b of G.projectiles) {
      b.life -= dt; b.vy += 300 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (G.world.solidPx(b.x, b.y)) { b.life = 0; G.renderer.burst(b.x, b.y, b.color, 5, 30); continue; }
      sim.near(b.x, b.y, 10, (q) => {
        if (b.life <= 0 || q === b.owner || q.dead) return;
        q.takeHit(0.8, b.owner, sim); q.poison = Math.max(q.poison, 6);
        q.alarm = b.owner; q.thinkT = 0;
        b.life = 0; G.renderer.burst(b.x, b.y, b.color, 6, 40);
        if (q.dead) { G.stats.kills++; sim.event({ type: 'kill', a: b.owner, b: q }); }
      });
    }
    G.projectiles = G.projectiles.filter((b) => b.life > 0);
  };
  G.drawProjectiles = function () {
    const ctx = G.renderer.ctx, ox = G.renderer.cx, oy = G.renderer.cy;
    for (const b of G.projectiles) { ctx.fillStyle = b.color; ctx.fillRect(Math.round(b.x - ox) - 1, Math.round(b.y - oy) - 1, 2, 2); }
  };

  // ---------------- events from the simulation ----------------
  G.processEvents = function () {
    const sim = G.sim, p = G.player, R = G.renderer;
    const focus = p || G.attract;
    for (const e of sim.events) {
      const c = e.c || e.a;
      const dx = c ? c.x - (focus ? focus.x : R.cam.x + LW / 2) : 0, dy = c ? c.y - (focus ? focus.y : R.cam.y + LH / 2) : 0;
      const d = Math.hypot(dx, dy), vol = U.clamp(1 - d / 420, 0, 1), pan = U.clamp(dx / 260, -1, 1);
      const seen = c && R.onScreen(c);
      switch (e.type) {
        case 'call': if (vol > 0) { G.sound.call(c.sp, vol, pan); c.callFx = 1; } break;
        case 'attack':
          if (vol > 0) G.sound.sfxPlay(e.b === p ? 'hurt' : 'bite', vol * 0.8, pan);
          if (seen) R.burst(e.b.x, e.b.y, U.mix(e.b.sp.colors.body, '#7a1a1a', 0.6), 4, 35);
          if (e.b === p) { R.shake = 4; }
          break;
        case 'kill':
          if (seen) {
            R.burst(e.b.x, e.b.y, '#7a1a1a', 10, 50);
            (G.journal.ate[e.a.sp.id] || (G.journal.ate[e.a.sp.id] = new Set())).add(e.b.sp.id);
            if (G.settings.log && e.a !== p && e.b !== p) UI.log('A ' + e.a.sp.name + ' caught a ' + e.b.sp.name + '.');
            if (e.a === p) UI.log('You caught a ' + e.b.sp.name + '.');
          }
          break;
        case 'eat':
          if (seen && e.a !== p) {
            if (e.food.def) (G.journal.plants[e.a.sp.id] || (G.journal.plants[e.a.sp.id] = new Set())).add(e.food.type);
            else if (e.food.sp) (G.journal.ate[e.a.sp.id] || (G.journal.ate[e.a.sp.id] = new Set())).add(e.food.sp.id);
          }
          break;
        case 'birth': {
          const mine = p && (e.c === p || e.father === p);
          if (mine) {
            G.stats.offspring += e.kids.length;
            for (const k of e.kids) G.lineage.add(k.id);
            UI.toast('Your young are born!', e.kids.length + ' little ' + p.sp.name + (e.kids.length > 1 ? 's' : ''));
            G.sound.sfxPlay('birth', 1);
            if (e.c !== p) for (const k of e.kids) { k.leader = p; k.followT = sim.time + 120; }
          } else if (seen && G.settings.log) UI.log('A ' + e.c.sp.name + ' gave birth to ' + e.kids.length + ' young.');
          if (e.c && G.lineage.has(e.c.id)) for (const k of e.kids) G.lineage.add(k.id);
          break;
        }
        case 'death':
          if (e.c === p) G.onPlayerDeath(e);
          else if (seen && G.settings.log && e.cause !== 'killed' && e.cause !== 'wounds') UI.log('A ' + e.c.sp.name + ' ' + (e.cause === 'old age' ? 'died of old age' : e.cause) + '.');
          break;
      }
    }
    sim.events.length = 0;
  };

  G.onPlayerDeath = function (e) {
    const p = G.player;
    G.deadT = 1.6;
    G.watchTarget = e.killer && !e.killer.dead ? e.killer : null;
    const life = G.sim.time - G.lifeStart.time;
    const causes = { killed: 'You were killed by a ' + (e.killer ? e.killer.sp.name : 'predator') + '.', starved: 'You starved.', drowned: 'You drowned.',
      'old age': 'You died of old age, after a long life.', poisoned: 'Poison overcame you.', 'dried out': 'You dried out on land.', wounds: 'Your wounds were too deep.' };
    $('deadTitle').textContent = 'THE ' + p.sp.name.toUpperCase() + ' IS GONE';
    $('deadText').textContent = causes[e.cause] || 'You died.';
    $('deadStats').textContent = 'Lived ' + Math.max(1, Math.round(life / 60)) + ' min (' + (life / WM.CYCLE_LEN).toFixed(1) + ' days) · meals ' + (G.stats.meals - G.lifeStart.meals) +
      ' · kills ' + (G.stats.kills - G.lifeStart.kills) + ' · young ' + (G.stats.offspring - G.lifeStart.offspring) + '. The world goes on.';
    G.sound.sfxPlay('death', 1);
    G.player = null; G.sim.player = null;
    G.deadSpecies = p.sp;
    G.setState('dying');
  };
  G.heir = function () {
    const kids = G.sim.creatures.filter((c) => !c.dead && G.lineage.has(c.id));
    kids.sort((a, b) => b.age - a.age);
    return kids[0] || null;
  };
  G.showDead = function () {
    G.setState('dead');
    UI.show('dead');
    const h = G.heir();
    $('bHeir').hidden = !h;
    $('bReborn').textContent = 'Be reborn as a young ' + G.deadSpecies.name;
  };

  // ---------------- saving ----------------
  G.save = function () {
    const p = G.player;
    if (!p || p.dead) return false;
    const bits = G.explored, bytes = new Uint8Array(Math.ceil(bits.length / 8));
    for (let i = 0; i < bits.length; i++) if (bits[i]) bytes[i >> 3] |= 1 << (i & 7);
    let bin = ''; for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const J = G.journal, ser = (o) => { const r = {}; for (const k in o) r[k] = [...o[k]]; return r; };
    const ok = store.set(SAVE_KEY, {
      v: 1, seedStr: G.seedStr, sp: p.sp.id, x: p.x, y: p.y, full: p.full, energy: p.energy, hp: p.hp / p.maxHp, age: p.age, sex: p.sex, gene: p.gene,
      time: G.sim.cycle.t, stats: G.stats, journal: { disc: [...J.disc], ate: ser(J.ate), plants: ser(J.plants), biomes: [...J.biomes] }, explored: btoa(bin),
    });
    if (ok) UI.log('Game saved.');
    return ok;
  };
  G.load = function () {
    const d = store.get(SAVE_KEY);
    if (!d || d.v !== 1) return false;
    $('loading').hidden = false;
    setTimeout(() => {
      G.newWorld(d.seedStr);
      G.sim.cycle.t = d.time;
      const sp = G.species[d.sp];
      const c = G.sim.spawn(sp, d.x, d.y, { gene: d.gene });
      c.age = d.age; c.sex = d.sex; c.updateScale(true); c.full = d.full; c.energy = d.energy; c.hp = d.hp * c.maxHp;
      G.stats = Object.assign(G.stats, d.stats); G.stats.lives--;
      const J = G.journal;
      d.journal.disc.forEach((i) => J.disc.add(i)); d.journal.biomes.forEach((b) => J.biomes.add(b));
      for (const k in d.journal.ate) J.ate[k] = new Set(d.journal.ate[k]);
      for (const k in d.journal.plants) J.plants[k] = new Set(d.journal.plants[k]);
      try { const bin = atob(d.explored); for (let i = 0; i < G.explored.length; i++) G.explored[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1; } catch (e) { /* ignore */ }
      $('loading').hidden = true;
      G.startLife(sp, { creature: c });
    }, 30);
    return true;
  };

  // ---------------- per-frame play logic ----------------
  G.exploreTick = function () {
    const p = G.player;
    if (!p) return;
    const cw = Math.ceil(WM.WORLD_W / 4), tx = Math.floor(p.x / TILE / 4), ty = Math.floor(p.y / TILE / 4);
    for (let y = ty - 5; y <= ty + 5; y++) for (let x = tx - 8; x <= tx + 8; x++) {
      if (x < 0 || y < 0 || x >= cw || y >= Math.ceil(WM.WORLD_H / 4)) continue;
      if ((x - tx) * (x - tx) / 64 + (y - ty) * (y - ty) / 25 <= 1) G.explored[y * cw + x] = 1;
    }
  };
  G.discoverTick = function (dt) {
    const J = G.journal;
    for (const c of G.sim.creatures) {
      if (c.dead || J.disc.has(c.sp.id) || !G.renderer.onScreen(c)) continue;
      const t = (J.seenT.get(c.sp.id) || 0) + dt;
      J.seenT.set(c.sp.id, t);
      if (t > 1.5) { J.disc.add(c.sp.id); UI.log('New species observed: ' + c.sp.name + ' (' + c.sp.roleLabel.toLowerCase() + ').'); }
    }
  };
  G.placeTick = function () {
    const p = G.player, w = G.world;
    const b = w.biomeAtPx(p.x), region = p.submerged ? 'water' : w.regionAt(p.x, p.y);
    G.journal.biomes.add(b);
    G.placeName = WM.BIOMES[b].name + (REGION_NAME[region] ? ' · ' + REGION_NAME[region] : '');
    if (b !== G.lastBiome) {
      if (G.lastBiome !== null && G.lastBiome !== undefined) UI.toast(WM.BIOMES[b].name, WM.BIOMES[b].desc);
      G.lastBiome = b;
    } else if (region !== G.lastRegion && G.lastRegion && (region === 'cave' || region === 'ruin')) {
      if (G.sim.time - (G.regionToastT || 0) > 20) { UI.toast(region === 'cave' ? 'The Caves' : 'The Ruins', WM.BIOMES[b].name); G.regionToastT = G.sim.time; }
    }
    G.lastRegion = region;
    // music
    let hunted = null;
    G.sim.near(p.x, p.y, 260, (q) => { if (!q.dead && q.target === p && (q.state === 'hunt' || q.state === 'mob')) hunted = q; });
    const place = region === 'surface' ? 'surface' : region;
    G.sound.setScene(b, place, G.sim.cycle.name(), G.sim.cycle.rain(), G.sim.cycle.light(), !!hunted);
    UI.alert(hunted ? '! A ' + hunted.sp.name + ' is hunting you' : '');
    // context prompt
    let pr = '';
    if (G.pipeNear()) pr = (G.isTouch() ? '▼ stick down' : '↓') + ' crawl through the pipe';
    else {
      const f = G.edibleNear();
      if (f) pr = (G.isTouch() ? 'EAT' : 'K') + ' · eat ' + (f.def ? f.def.name : 'the ' + f.sp.name + ' carcass');
      else if (G.denNear()) pr = (G.isTouch() ? 'REST' : 'E') + ' · sleep in this den' + (G.sim.cycle.isRest(p.sp.activity) ? '' : ' (not your resting time)');
    }
    UI.prompt(pr);
  };

  // ---------------- main loop ----------------
  G.frame = function (now) {
    requestAnimationFrame(G.frame);
    const dt = Math.min(0.05, (now - (G.lastTime || now)) / 1000);
    G.lastTime = now;
    const inp = G.input;
    if (G.state === 'loading') return;
    if (UI.visible() === 'pick' || UI.visible() === 'journal') UI.tickPortraits(dt);
    const R = G.renderer, sim = G.sim;
    if (!R) return;
    // global keys
    if (G.state === 'play') {
      if (inp.take('pause')) { G.openPause(); }
      else if (inp.take('map')) { G.openMap(); }
      else if (inp.take('journal')) { G.openJournal(); }
    } else if (G.state === 'pause' || G.state === 'menu') {
      if (inp.take('pause') || ((UI.visible() === 'mapScreen') && inp.take('map')) || ((UI.visible() === 'journal') && inp.take('journal'))) G.closeMenus();
    } else if (G.state === 'watch') {
      if (inp.anyKey || inp.hit.jump || inp.hit.pause) { G.showDead(); }
    }
    const running = G.state === 'play' || G.state === 'title' || G.state === 'dying' || G.state === 'watch' || G.state === 'pick' || G.state === 'dead';
    if (G.state === 'sleep') {
      const p = G.player;
      // simulate SLEEP_SPEED seconds of world time per real second, in 1/12 s steps
      const SD = 1 / 12;
      G.sleepAcc = (G.sleepAcc || 0) + Math.min(dt, 0.1) * G.SLEEP_SPEED;
      let ns = 0;
      while (G.sleepAcc >= SD && G.sleepLeft > 0 && ns < 40 && !(p.hurtT > 0)) { sim.cam = { x: R.cam.x, y: R.cam.y, w: LW, h: LH }; sim.step(SD); G.sleepLeft -= SD; G.sleepAcc -= SD; ns++; }
      if (G.sleepAcc > SD * 40) G.sleepAcc = SD * 40; // a very slow device sleeps a little slower instead of stalling
      G.processEvents();
      p.ctl.mx = p.ctl.my = 0;
      $('sleepSub').textContent = 'Day ' + (sim.cycle.day() + 1) + ' · ' + sim.cycle.name() + ' · ' + Math.round(100 * (1 - G.sleepLeft / G.sleepTotal)) + '%';
      const attacked = !p.inDen && p.hurtT > 0;
      if (G.sleepLeft <= 0 || p.full < 0.08 || p.dead || attacked) {
        p.sleeping = false; p.safe = false; p.energy = 1;
        G.stats.days = Math.max(G.stats.days, sim.cycle.day());
        if (!p.dead) { G.setState('play'); UI.toast(attacked ? 'Something attacks you!' : p.full < 0.08 ? 'Hunger wakes you' : 'You wake up', 'Day ' + (sim.cycle.day() + 1) + ' · ' + sim.cycle.name()); G.save(); }
      }
    } else if (running) {
      if (G.state === 'play' && G.player) G.playerActions(dt);
      G.acc += dt;
      let n = 0;
      while (G.acc >= 1 / 60 && n < 4) {
        sim.cam = { x: R.cam.x, y: R.cam.y, w: LW, h: LH };
        const p = G.player;
        if (p) p.ctl.jump = p.jumpBuf > 0;
        sim.step(1 / 60);
        if (p) { p.jumpBuf = p.jumped || p.flying || p.climbing ? 0 : (p.jumpBuf || 0) - 1 / 60; p.jumped = false; p.ctl.jump = false; }
        G.acc -= 1 / 60; n++;
      }
      if (n === 4) G.acc = 0;
      G.updateProjectiles(dt);
      G.processEvents();
      const p = G.player;
      if (G.state === 'play' && p) {
        G.camFollow(p, dt);
        G.tick4 = (G.tick4 || 0) + dt;
        if (G.tick4 > 0.25) { G.tick4 = 0; G.exploreTick(); G.discoverTick(0.25); G.placeTick(); }
        G.hintT += dt;
        $('hint').style.opacity = G.settings.hints && G.hintT < 90 ? 1 : 0;
        G.stats.days = Math.max(G.stats.days, sim.cycle.day());
        G.autosaveT = (G.autosaveT || 0) + dt;
        if (G.autosaveT > 90) { G.autosaveT = 0; G.save(); }
        UI.updateHUD(G);
      } else if (G.state === 'dying') {
        G.deadT -= dt;
        if (G.deadT <= 0) G.showDead();
      } else if (G.state === 'watch') {
        if (!G.watchTarget || G.watchTarget.dead) G.watchTarget = G.randomCreature();
        G.camFollow(G.watchTarget, dt, 2);
        const t = G.watchTarget;
        G.sound.setScene(G.world.biomeAtPx(t.x), t.submerged ? 'water' : G.world.regionAt(t.x, t.y), sim.cycle.name(), sim.cycle.rain(), sim.cycle.light(), false);
      } else {
        // attract mode behind the menus
        G.attractT += dt;
        if (!G.attract || G.attract.dead || G.attractT > 14) { G.attract = G.randomCreature(); G.attractT = 0; G.camSnap(G.attract); }
        G.camFollow(G.attract, dt, 2);
        const t = G.attract;
        if (G.sound.ctx) G.sound.setScene(G.world.biomeAtPx(t.x), G.world.regionAt(t.x, t.y), sim.cycle.name(), sim.cycle.rain(), sim.cycle.light(), false, G.state === 'title' || G.state === 'pick' ? 'music-title' : null);
      }
    }
    R.extraDraw = G.drawProjectiles;
    R.render(dt, G.player);
    inp.endFrame();
  };

  // ---------------- menus ----------------
  G.openPause = function () { G.setState('pause'); UI.show('pause'); };
  G.openMap = function () {
    G.setState('menu'); UI.show('mapScreen');
    G.renderer.drawMap($('mapcv'), G.explored, G.player, G.visitedDens);
    $('mapLegend').textContent = 'Explored areas only. Red: you · Yellow: dens you slept in. Biomes west→east: ' + WM.BIOMES.map((b) => b.name).join(' → ');
  };
  G.openJournal = function () { G.setState('menu'); UI.show('journal'); UI.buildJournal(G); };
  G.closeMenus = function () { G.sound.sfxPlay('ui', 0.5); if (G.player) G.setState('play'); else { UI.show('title'); G.setState('title'); } };

  G.openPicker = function (title) {
    G.setState('pick');
    UI.show('pick');
    UI.buildPicker(G.species, (sp) => { G.sound.init(); G.sound.sfxPlay('ui', 1); G.startLife(sp); }, title);
  };

  G.init = function () {
    window.addEventListener('resize', G.resize);
    G.input.bindTouch($('touch'));
    UI.bindSettings(G);
    let lastScreen = 'title';
    const openSettings = (from) => { lastScreen = from; UI.show('settings'); };
    $('seed').value = String(Math.floor(Math.random() * 1e6));
    $('bDice').onclick = () => { $('seed').value = String(Math.floor(Math.random() * 1e6)); };
    $('bNew').onclick = () => {
      G.sound.init(); G.sound.sfxPlay('ui', 1);
      const s = ($('seed').value || '').trim() || String(Math.floor(Math.random() * 1e6));
      $('loading').hidden = false;
      setTimeout(() => {
        if (s !== G.seedStr) G.newWorld(s);
        $('loading').hidden = true;
        G.openPicker();
      }, 30);
    };
    $('bContinue').onclick = () => { G.sound.init(); G.load(); };
    $('bHow').onclick = () => { lastScreen = 'title'; UI.show('how'); };
    $('bHow2').onclick = () => { lastScreen = 'pause'; UI.show('how'); };
    $('bHowClose').onclick = () => UI.show(lastScreen);
    $('bSettings').onclick = () => openSettings('title');
    $('bPSettings').onclick = () => openSettings('pause');
    $('bSClose').onclick = () => UI.show(lastScreen);
    $('bMenu').onclick = () => { location.href = '../index.html'; };
    $('bPickBack').onclick = () => { if (G.player) G.setState('play'); else { G.setState('title'); UI.show('title'); } };
    $('bResume').onclick = () => G.closeMenus();
    $('bJournal').onclick = () => G.openJournal();
    $('bMap').onclick = () => G.openMap();
    $('bMapClose').onclick = () => G.closeMenus();
    $('bJClose').onclick = () => G.closeMenus();
    $('bSave').onclick = () => { if (G.save()) UI.toast('Saved'); G.closeMenus(); };
    $('bQuit').onclick = () => { G.save(); G.player.controlled = false; G.player.state = 'wander'; G.player = null; G.sim.player = null; G.setState('title'); UI.show('title'); $('bContinue').hidden = !store.get(SAVE_KEY); };
    $('bHeir').onclick = () => { const h = G.heir(); if (h) G.startLife(h.sp, { creature: h }); };
    $('bReborn').onclick = () => G.startLife(G.deadSpecies, { juvenile: true });
    $('bOther').onclick = () => G.openPicker('CHOOSE YOUR NEXT LIFE');
    $('bWatch').onclick = () => { UI.hideAll(); G.setState('watch'); UI.toast('The world goes on', 'Press any key to return'); };
    G.canvas.addEventListener('touchstart', () => { if (G.state === 'watch') G.showDead(); });
    $('bContinue').hidden = !store.get(SAVE_KEY);
    setTimeout(() => {
      G.newWorld($('seed').value);
      $('loading').hidden = true;
      G.setState('title');
      UI.show('title');
    }, 30);
    requestAnimationFrame(G.frame);
  };

  if (typeof document !== 'undefined') G.init();
})(globalThis.WM = globalThis.WM || {});
