// Hamsterrível — app controller: boot, fixed-timestep loop, roles (offline / host / client),
// match flow between the cage and the modes, bots, and routing of world events.
(function (root) {
  'use strict';
  const HR = root.HR;
  const C = HR.C;

  const App = HR.App = {
    role: 'none', world: null, localPid: 1, players: [], nextPid: 2, net: null, paused: false,
    lobbyCfg: {
      mode: 'course',
      course: { rounds: 3, difficulty: 0.6 },
      party: { limitType: 'points', limit: 20, map: -1 },
      almond: { time: 180, source: 'random', waves: true },
    },
    lastResult: null, levelVersion: -1, acc: 0, last: 0, time: 0,
  };
  App.MODE_NAMES = { course: 'Percurso aleatório', party: 'Party Run', almond: 'Corrida das Amêndoas', train: 'Treino livre' };
  App.minPlayers = (mode) => (mode === 'party' ? 2 : 1);

  // Hamster size (models 1–4 being tried out): geometry, sprites and anything cached on the world.
  // Everyone in an online room should use the same size.
  App.applyHamScale = function (k) {
    HR.Ham.setScale(k);
    HR.Spr.setScale(HR.Ham.K);
    if (HR.Gore && HR.Gore.guts) HR.Gore.guts.clear();
    const w = App.world;
    if (w) { for (const h of w.hams) HR.Ham.updateShape(h); w._nav = null; }
  };

  App.boot = function () {
    HR.Profile.load();
    const s = HR.Profile.loadSettings();
    const tam = new URLSearchParams(location.search).get('tam');   // ?tam=0..4 tries a model without touching the settings
    App.hamOverride = tam !== null && HR.Ham.SCALES[+tam] ? HR.Ham.SCALES[+tam] : null;
    App.applyHamScale(App.hamOverride || s.hamScale || 1);
    HR.Render.init(document.getElementById('game'));
    HR.Render.setViewH(HR.Profile.VIEW_H[s.sharp] || C.VIEW_H);
    HR.Input.init(document.getElementById('game'));
    HR.Gore.intensity = s.gore; HR.Gore.style = s.blood;
    if (HR.Audio) HR.Audio.init(s);
    HR.Render.hooks.back.push((c, w) => { if (w.lobby) HR.Lobby.drawBack(c, w); });
    HR.Render.hooks.front.push((c, w) => { if (w.lobby) HR.Lobby.drawFront(c, w); });
    HR.Render.hooks.front.push((c, w, v) => HR.UI && HR.UI.drawWorldOverlay(c, w, v));
    HR.UI.init();
    HR.Input.onPause = () => HR.UI.togglePause();
    // background world on the title screen: the cage with a few bots
    App.demo();
    const code = (location.hash.match(/sala=([A-Za-z0-9]+)/) || [])[1];
    HR.UI.showTitle(code ? HR.cleanCode(code) : null);
    App.last = performance.now();
    requestAnimationFrame(App.loop);
    App.setupBackgroundTicker();
  };

  // ---- player list ------------------------------------------------------------------------------
  App.me = () => App.players.find((p) => p.id === App.localPid);
  App.makeLocalPlayer = function () {
    const prof = HR.Profile.data;
    return { id: 1, name: prof.name || 'Hamster', look: prof.look, bot: false };
  };
  App.addBot = function (diff) {
    if (App.role === 'client') return;
    if (App.players.length >= C.MAX_PLAYERS) { HR.UI.toast('Sala cheia (8 hamsters).'); return; }
    const used = new Set(App.players.map((p) => p.name));
    const pool = HR.Profile.BOT_NAMES.filter((n) => !used.has(n));
    const name = pool.length ? pool[Math.floor(Math.random() * pool.length)] : 'Bot ' + App.nextPid;
    const p = { id: App.nextPid++, name, look: HR.Spr.defaultLook((Math.random() * 1e9) | 0), bot: true, botDiff: diff || 'normal' };
    App.players.push(p);
    if (App.world) {
      App.world.addPlayer(p);
      if (App.world.mode && App.world.mode.id === 'cage') { const s = App.world.level.spawn; App.world.spawnHam(p, s.x + (Math.random() - 0.5) * 120, s.y); }
      else p.spectator = true, p.lateJoin = true;
    }
    App.playersChanged();
  };
  App.removeBot = function (pid) {
    const p = App.players.find((x) => x.id === pid && x.bot);
    if (!p) return;
    App.players = App.players.filter((x) => x !== p);
    if (App.world) App.world.removePlayer(pid);
    App.playersChanged();
  };
  App.playersChanged = function () {
    if (App.net && App.role === 'host') App.net.broadcastPlayers();
    HR.UI.refreshPanels();
  };

  // ---- sessions -------------------------------------------------------------------------------
  App.demo = function () {
    App.role = 'demo';
    App.players = [];
    const w = new HR.World(null, { seed: 7 });
    w.mode = HR.Modes.cage({});
    for (let i = 0; i < 4; i++) w.addPlayer({ id: 100 + i, name: HR.Profile.BOT_NAMES[i], look: HR.Spr.defaultLook(i * 77 + 3), bot: true, botDiff: 'normal' });
    w.mode.start(w);
    App.setWorld(w);
    App.localPid = -1;
  };

  App.playOffline = function () {
    App.leaveNet();
    App.role = 'offline';
    App.localPid = 1;
    App.nextPid = 2;
    App.players = [App.makeLocalPlayer()];
    App.toCage();
    HR.UI.toast('Bem-vindo à gaiola! Vá até a LARGADA quando estiver pronto.');
  };

  App.toCage = function (result) {
    const w = new HR.World(null, { seed: (Math.random() * 1e9) | 0 });
    for (const p of App.players) { p.spectator = false; p.lateJoin = false; w.addPlayer(p); }
    w.mode = HR.Modes.cage({});
    w.mode.start(w);
    if (result) w.lobby.lastResult = result;
    App.setWorld(w);
    if (App.net && App.role === 'host') App.net.sendLevel();
  };

  App.startMatch = function (modeId) {
    modeId = modeId || App.lobbyCfg.mode;
    if (App.players.filter((p) => !p.spectator).length < App.minPlayers(modeId)) {
      HR.UI.toast('Party Run precisa de pelo menos 2 hamsters: chame amigos ou adicione bots.');
      return false;
    }
    const w = new HR.World(null, { seed: (Math.random() * 1e9) | 0 });
    for (const p of App.players) { p.spectator = false; p.lateJoin = false; w.addPlayer(p); }
    const cfg = Object.assign({}, App.lobbyCfg[modeId] || {});
    w.mode = HR.Modes[modeId](cfg);
    w.mode.start(w);
    App.setWorld(w);
    if (App.net && App.role === 'host') App.net.sendLevel();
    HR.UI.closePanels();
    return true;
  };

  App.train = function () {
    if (App.role === 'client') return;
    App.startMatch('train');
  };

  App.setWorld = function (w) {
    App.world = w;
    App.levelVersion = -1;
    HR.Gore.reset(w.level);
    HR.Render.levelRef = null;
    HR.Render.cam.fx = undefined;
  };

  App.endMatch = function (early) {
    if (App.role === 'client') return;
    const res = early ? null : App.world.result;
    if (res) App.lastResult = res;
    App.toCage(res || App.lastResult);
    if (res) { HR.UI.showResults(res); if (App.net && App.role === 'host') App.net.sendResults(res); }
  };

  // Treino livre: spawn an obstacle in front of the local hamster (clients ask the host).
  App.trainSpawn = function (type, pid) {
    pid = pid || App.localPid;
    if (App.role === 'client') { if (App.net) App.net.request({ what: 'spawn', type }); return; }
    const w = App.world;
    if (!w || !w.mode || w.mode.id !== 'train') return;
    if (type === 'clear') { w.obs = w.obs.filter((o) => !o.placed); w.proj = []; w.event({ e: 'obsSync', obs: w.obs.map(HR.Modes.packObs) }); return; }
    const def = HR.OB.defs[type];
    const h = w.hamOf(pid);
    if (!def || !h) return;
    const fw = (type === 'sawrail' ? 6 : type === 'conveyor' ? 3 : def.w) * C.TILE;
    const fh = def.h * C.TILE;
    let x = h.dead ? h.x : h.x + h.face * 40 + (h.face > 0 ? 0 : -fw);
    x = HR.clamp(Math.round(x / 8) * 8, C.TILE, w.level.w * C.TILE - fw - C.TILE);
    // drop onto the floor under that spot
    let ty = Math.floor((h.y - 4) / C.TILE);
    while (ty < w.level.h - 1 && !HR.Level.get(w.level, Math.floor((x + fw / 2) / C.TILE), ty + 1)) ty++;
    let y = (ty + 1) * C.TILE - fh;
    if (type === 'press') y -= 3 * C.TILE;
    if (type === 'laser' || type === 'stapler' || type === 'fan') y -= 0;
    const extra = { placed: true };
    if (type === 'sawrail') extra.span = 4 * C.TILE;
    if (type === 'conveyor') extra.len = 3;
    if (w.obs.filter((o) => o.placed).length > 40) { const old = w.obs.find((o) => o.placed); w.obs.splice(w.obs.indexOf(old), 1); w.event({ e: 'obsDel', ids: [old.id] }); }
    const o = w.addObstacle(type, x, y, h.face > 0 ? 2 : 0, pid, extra);
    w.event({ e: 'obsAdd', o: HR.Modes.packObs(o) });
    w.event({ e: 'sfx', s: 'place', x, y });
  };

  // ---- online rooms (implementation in net.js) ----------------------------------------------
  App.hostRoom = function (keepSession) {
    if (App.role === 'host' && App.net) App.leaveNet();   // "try again": keep the cage, the bots and the match
    else if (!keepSession || App.role !== 'offline') App.playOffline();
    App.role = 'host';
    App.net = HR.Net.host(App);
    HR.UI.openPanel('invite');
  };
  App.joinRoom = function (code) {
    App.leaveNet();
    App.role = 'client';
    App.players = [];
    App.localPid = 0;
    App.world = null;
    App.net = HR.Net.join(App, code);
    HR.UI.toast('Conectando à sala ' + code + '...');
  };
  App.kick = function (pid) { if (App.role === 'host' && App.net) App.net.kick(pid); };
  App.netFailed = function (msg) {
    App.leaveNet();
    App.demo();
    HR.UI.showTitle();
    HR.UI.toast(msg, 6000);
  };

  App.leaveNet = function () {
    if (App.net) { try { App.net.close(); } catch (e) { /* ignore */ } }
    App.net = null;
  };

  App.quitToTitle = function () {
    App.leaveNet();
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    App.demo();
    HR.UI.showTitle();
  };

  App.setLook = function (look, name) {
    HR.Profile.data.look = HR.Profile.sanitizeLook(look);
    if (name !== undefined) HR.Profile.data.name = HR.Profile.cleanName(name) || HR.Profile.data.name;
    HR.Profile.save();
    const me = App.me();
    if (me) {
      me.look = HR.Profile.data.look; me.name = HR.Profile.data.name;
      const h = App.world && App.world.hamOf(me.id);
      if (h) { h.look = me.look; h.name = me.name; }
    }
    if (App.net) App.net.sendLook(HR.Profile.data.look, HR.Profile.data.name);
  };

  App.setCfg = function (patch) {
    if (App.role === 'client') return;
    for (const k in patch) {
      if (typeof patch[k] === 'object' && App.lobbyCfg[k]) Object.assign(App.lobbyCfg[k], patch[k]);
      else App.lobbyCfg[k] = patch[k];
    }
    if (App.net && App.role === 'host') App.net.broadcastCfg();
    HR.UI.refreshPanels();
  };

  App.forceStart = function () {
    if (App.role === 'client' || !App.world || !App.world.mode || App.world.mode.id !== 'cage') return;
    if (App.players.filter((p) => !p.spectator).length < App.minPlayers(App.lobbyCfg.mode)) { HR.UI.toast('Party Run precisa de pelo menos 2 hamsters.'); return; }
    App.world.mode.forceStart = true;
  };

  // ---- loop -----------------------------------------------------------------------------------
  App.loop = function (now) {
    const dt = Math.min(0.25, (now - App.last) / 1000);
    App.last = now;
    App.frame(dt);
    requestAnimationFrame(App.loop);
  };

  App.frame = function (dt) {
    App.acc += dt;
    let steps = 0;
    while (App.acc >= C.DT && steps < 5) { App.tick(); App.acc -= C.DT; steps++; }
    if (steps >= 5) App.acc = 0;
    App.draw(dt);
  };

  App.tick = function () {
    App.time += C.DT;
    if (App.role === 'client') { if (App.net) App.net.clientTick(HR.Input.frame(C.DT)); return; }
    const w = App.world;
    if (!w) return;
    if (App.paused && App.role === 'offline') return;
    if (App.localPid > 0) w.inputs[App.localPid] = HR.Input.frame(C.DT);
    if (App.net && App.role === 'host') App.net.hostInputs(w);
    w.step();
    const evs = w.drainEvents();
    App.handleEvents(evs, w);
    if (App.net && App.role === 'host') App.net.hostAfterTick(w, evs);
    if (w.wantStart) { w.wantStart = false; if (App.role !== 'demo') App.startMatch(); }
    if (w.ended && App.role !== 'demo') App.endMatch();
    else if (w.ended) App.demo();
  };

  App.handleEvents = function (evs, w) {
    for (const e of evs) {
      switch (e.e) {
        case 'hit': case 'death': case 'boom': case 'pop': HR.Gore.onEvent(e, w); break;
        case 'chips': for (let i = 0; i < 3; i++) HR.Gore.parts.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 40, life: 0.8, c: e.seed ? '#f2ead8' : '#d8a560', k: 'blood', sz: 1 }); break;
        case 'dust': HR.Gore.parts.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, life: 0.6, c: 'rgba(240,219,160,0.8)', k: 'smoke', sz: 1 }); break;
        case 'drop': HR.Gore.parts.push({ x: e.x, y: e.y, vx: 0, vy: 30, life: 0.8, c: '#7fc8ff', k: 'mist', sz: 1 }); break;
      }
      if (e.e === 'death' && w.hamById(e.id)) { /* gore handled above */ }
      if (HR.Audio && e.e === 'sfx') HR.Audio.sfx(e.s, e, w);
      if (HR.Audio && (e.e === 'hit' || e.e === 'death' || e.e === 'boom')) HR.Audio.onEvent(e, w);
      HR.UI.onEvent(e, w);
    }
  };

  // While placing, the camera stays put and scrolls when the cursor nears the screen edge.
  App.placeCamera = function (w, dt, reset) {
    const R = HR.Render, I = HR.Input;
    if (reset || !App.pcam) App.pcam = { x: R.cam.x + R.bw / 2, y: R.cam.y + R.bh / 2 };
    const pc = App.pcam;
    let ex = 0, ey = 0;
    if (I.cursor.moved === 'mouse' && I.mouse.inside !== false) {
      const W = innerWidth, H = innerHeight, m = 0.08;
      if (I.mouse.x < W * m) ex = -1; else if (I.mouse.x > W * (1 - m)) ex = 1;
      if (I.mouse.y < H * m) ey = -1; else if (I.mouse.y > H * (1 - m)) ey = 1;
    } else {
      const dx = I.cursor.x - pc.x, dy = I.cursor.y - pc.y;
      if (Math.abs(dx) > R.bw * 0.32) pc.x += (dx - Math.sign(dx) * R.bw * 0.32);
      if (Math.abs(dy) > R.bh * 0.3) pc.y += (dy - Math.sign(dy) * R.bh * 0.3);
    }
    pc.x += ex * 260 * dt; pc.y += ey * 200 * dt;
    const L = w.level;
    pc.x = HR.clamp(pc.x, R.bw / 2, Math.max(R.bw / 2, L.w * C.TILE - R.bw / 2));
    pc.y = HR.clamp(pc.y, -40 + R.bh / 2, Math.max(R.bh / 2, L.h * C.TILE + 24 - R.bh / 2));
    return { x: pc.x, y: pc.y, fixed: true };
  };

  App.cameraTarget = function (w, dt) {
    const me = w.hamOf(App.localPid);
    const hud = w.hud || {};
    if (hud.cursors && App.localPid > 0) {
      const c = hud.cursors.find((x) => x.pid === App.localPid);
      if (c && (!c.placed || (hud.box && !c.item))) return App.placeCamera(w, dt);
    }
    App.pcam = null;
    if (hud.box) { const b = hud.box[Math.floor(hud.box.length / 2)]; if (b) return { x: b.x + b.w / 2, y: b.y + 90, vx: 0 }; }
    if (me && !me.dead && !me.inside) return me;
    if (me && me.dead && me.ghost) return { x: me.ghost.x, y: me.ghost.y + 10, vx: me.ghost.vx || 0 };
    const alive = w.hams.find((h) => !h.dead && !h.inside);
    return alive || me || null;
  };

  App.draw = function (dt) {
    const w = App.world;
    if (!w || !w.level) return;
    if (App.levelVersion !== w.levelVersion) {
      const keep = w.mode && w.mode.id === 'party' && App.lastLevel === w.level;
      if (!keep) HR.Gore.reset(w.level);
      App.levelVersion = w.levelVersion; App.lastLevel = w.level;
      HR.Render.cam.fx = undefined;
    }
    HR.Gore.update(dt, w);
    const wantPlace = !!(w.hud && w.hud.cursors && App.localPid > 0);
    if (HR.Input.placeMode !== wantPlace) {
      HR.Input.setPlaceMode(wantPlace);
      if (wantPlace) {
        // start the cursor in view: over the item box, else above this player's hamster
        const box = w.hud.box, me = w.hamOf(App.localPid);
        let x, y;
        if (box && box.length) { x = (box[0].x + box[box.length - 1].x + box[0].w) / 2; y = box[0].y + box[0].h / 2; }
        else if (me) { x = me.x; y = me.y - 40; }
        else { x = HR.Render.cam.x + HR.Render.bw / 2; y = HR.Render.cam.y + HR.Render.bh / 2; }
        HR.Input.cursor.x = x; HR.Input.cursor.y = y; HR.Input.cursor.moved = false;
        App.pcam = { x, y: y + 40 };
      }
    }
    const target = App.cameraTarget(w, dt);
    HR.Render.follow(w, target, dt, HR.Render.cam.fx === undefined);
    HR.Render.frame(w, { localPid: App.localPid });
    HR.UI.hud(w);
  };

  // Keep the host simulating while its tab is in the background (rAF stops there).
  App.setupBackgroundTicker = function () {
    let worker = null, timer = null;
    const start = () => {
      if (App.role !== 'host') return;
      let lastT = performance.now();
      const step = () => { const now = performance.now(); App.acc += Math.min(0.5, (now - lastT) / 1000); lastT = now; let n = 0; while (App.acc >= C.DT && n < 30) { App.tick(); App.acc -= C.DT; n++; } if (n >= 30) App.acc = 0; };
      try {
        const blob = new Blob(['setInterval(function(){postMessage(0)},33)'], { type: 'text/javascript' });
        worker = new Worker(URL.createObjectURL(blob));
        worker.onmessage = step;
      } catch (e) { timer = setInterval(step, 33); }
    };
    const stop = () => { if (worker) { worker.terminate(); worker = null; } if (timer) { clearInterval(timer); timer = null; } App.last = performance.now(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) start(); else stop(); });
  };

  if (typeof window !== 'undefined') window.addEventListener('load', () => App.boot());
})(typeof window !== 'undefined' ? window : globalThis);
