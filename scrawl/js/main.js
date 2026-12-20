// Scrawl — boot and the top-level states: title (over a live world), the Creature Workshop,
// and play. The game updates at a fixed 60 steps per second and draws once per frame.
(function () {
  'use strict';
  const G = window.G;
  const canvas = document.getElementById('game');
  const R = new G.Renderer(canvas);
  G.Settings.load();
  R.resize();
  G.Settings.apply(R, null);
  G.Audio.unlock();
  G.Audio.setVolume(G.Settings.v.volume, G.Settings.v.music);
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('button')) G.Audio.ui(); }, true);
  addEventListener('resize', () => R.resize());
  G.Input.init(canvas);
  const Q = new URLSearchParams(location.search);
  const DESIGN_KEY = 'scrawl.design';

  const App = (G.App = { state: 'title', game: null, bg: null });

  function savedDesign() {
    try {
      const code = localStorage.getItem(DESIGN_KEY);
      if (code) { const d = G.Design.decode(code); if (G.Design.valid(d)) return d; }
    } catch (e) { /* ignore a broken saved design */ }
    return null;
  }
  function storeDesign(d) { try { localStorage.setItem(DESIGN_KEY, G.Design.encode(d)); } catch (e) { /* storage full or blocked */ } }

  // ---------- states ----------
  function toTitle() {
    App.state = 'title';
    App.game = null;
    G.Editor.close();
    const seed = (Math.random() * 1e9) | 0;
    App.bg = new G.Game(R, { seed, clock: 0.3 + Math.random() * 0.3 });
    App.bg.cam.x = (Math.random() - 0.5) * 4000;
    App.bg.cam.y = App.bg.gen.surfaceAt(Math.round(App.bg.cam.x)) - 70;
    const latest = G.Save.latest();
    G.UI.title({
      canContinue: latest >= 0,
      onContinue: () => loadSlot(latest),
      onNew: () => G.Screens.slots({ onLoad: loadSlot, onNew: newInSlot }),
      onWorkshop: () => openWorkshop(null, 'Save'),
      onSettings: () => openSettings(null),
    });
  }
  function openSettings(back) {
    G.UI.settings({ onChange: () => G.Settings.apply(R, App.game || App.bg), onClose: () => { if (back) back(); } });
  }
  // A fresh journey in a save slot: draw the creature, then wake at the Altar of Beginnings.
  function newInSlot(slot) {
    openWorkshop((d) => {
      startGame(d, (Math.random() * 2 ** 31) >>> 0, { slot });
      save('silent');
    }, 'Begin');
  }
  function loadSlot(slot) {
    G.UI.clear();
    const game = G.Save.read(slot, R, { slot });
    if (!game) { G.UI.toast('That journey could not be read', 'gold'); toTitle(); return; }
    begin(game);
    G.UI.banner(game.player.design.name || 'Creature', 'returns to the world');
  }
  function save(silent) {
    const g = App.game;
    if (!g || g.slot === undefined || g.slot === null || !g.player) return false;
    const ok = G.Save.write(g, g.slot);
    if (!silent || !ok) G.UI.toast(ok ? 'Journey saved' : 'Could not save: storage is blocked or full', 'gold');
    App.lastSave = performance.now();
    return ok;
  }
  function openWorkshop(then, label) {
    G.UI.clear();
    App.state = 'workshop';
    G.Editor.open(savedDesign() || G.PRESETS[0].make(), {
      doneLabel: label,
      onDone: (d) => { storeDesign(d); if (then) then(d); else toTitle(); },
      onCancel: () => toTitle(),
    });
  }
  function startGame(design, seed, opts) {
    G.UI.clear();
    const game = new G.Game(R, Object.assign({ seed, design }, opts || {}));
    if (opts && opts.slot !== undefined) game.slot = opts.slot;
    begin(game);
    G.UI.banner(design.name || 'Creature', 'is drawn into the world');
  }
  function begin(game) {
    App.bg = null;
    App.game = game;
    App.state = 'play';
    App.lastSave = performance.now();
    G.Settings.apply(R, game);
    game.on(onEvent);
    game.on(G.Audio.onEvent);
  }
  const RCOL = {};
  for (const r of G.RARITY) RCOL[r.id] = r.col;
  let codexQ = [], codexT = 0;
  function onEvent(type, data, game) {
    const T = G.UI.toast;
    if (type === 'death' && data.who === game.player) G.UI.banner('You came undone', 'The ink gathers again at the last altar…');
    if (type === 'sever' && data.who === game.player) T(`Your ${G.PART_TYPES[data.part.type].label.toLowerCase()} was torn off`, 'gold');
    if (type === 'altar') openAltar(game, data.obj);
    if (type === 'learn') T(`New power: ${data.p.name}${data.slot < 0 ? ' (in the Grimoire)' : ' — slot ' + (data.slot + 1)}`, 'gold');
    if (type === 'take' && data.item) T((data.item.kind === 'artifact' ? 'Relic: ' : '') + data.item.name + (data.item.kind === 'artifact' ? '' : ' — press I to wear it'), 'gold');
    if (type === 'discover') T('Altar found: ' + (data.obj.name || 'altar'));
    if (type === 'nest') T('A nest stirs…');
    if (type === 'nestCleared') T('The nest falls silent', 'gold');
    if (type === 'bagfull') T('Your bag is full', 'gold');
    if (type === 'godel' && data && game.player) T("Gödel's Knot holds you together", 'holy');
    if (type === 'bossStart') {
      if (data.i === 7 && data.form === 0) G.UI.banner('BE NOT AFRAID', data.name);
      else G.UI.banner(data.name, data.title);
      if (data.verse) T(data.verse, 'holy');
    }
    if (type === 'ascend') { G.UI.banner(data.first ? 'Heaven' : 'Heaven again', 'The light carries you up'); save('silent'); }
    if (type === 'holy' && data.k === 2) T('“Holy, holy, holy, is the LORD of hosts: the whole earth is full of his glory.”', 'holy');
    if (type === 'angelSlain') { G.UI.banner('The Gate of Heaven stands open', 'Walk through it'); save('silent'); }
    if (type === 'ending') openEnding(game, data);
    if (type === 'codex' && data.sect !== 'materials') {
      // finds that arrive together share one notice
      codexQ.push(data.name);
      if (!codexT) codexT = setTimeout(() => { T(G.Codex.summary(codexQ)); codexQ = []; codexT = 0; }, 400);
    }
    if (type === 'bossPhase') T(`${data.name} grows desperate`, 'gold');
    if (type === 'bossMove') T(data.text);
    if (type === 'bossSleep') T('The guardian sinks back into its slumber');
    if (type === 'bossDefeated') G.UI.banner(`${data.name} is slain`, 'Its key lies where it fell');
    if (type === 'key') {
      const def = G.GUARDIANS[data.i];
      G.UI.banner(`Key ${data.count} of 7`, data.count >= 7 ? 'The Gate of Heaven awaits at the Altar of Beginnings' : def.key);
      save('silent');
    }
  }
  function resume() { G.Screens.close(); App.state = 'play'; }
  function openEnding(game, data) {
    App.state = 'menu';
    save('silent');
    G.UI.ending({
      gift: data.gift, name: game.player.design.name,
      onDown: () => {
        const k = [...game.altars.entries()].find(([, a]) => a.name === 'Altar of Beginnings');
        if (k) G.Places.travel(game, k[0]);
        save('silent');
        App.state = 'play';
      },
      onStay: () => { App.state = 'play'; },
    });
  }
  function openAltar(game, obj) {
    const saved = save('silent');
    App.state = 'menu';
    G.Screens.altar(game, obj, {
      saved,
      onClose: resume,
      onWorkshop: () => {
        App.state = 'workshop';
        G.Editor.open(game.player.design, {
          doneLabel: 'Done',
          onDone: (d) => { storeDesign(d); game.setPlayerDesign(d); G.Items.recompute(game.player); save('silent'); resume(); },
          onCancel: resume,
        });
      },
    });
  }
  function openScreen(tab) {
    App.state = 'menu';
    G.Screens.open(tab, { game: App.game, onClose: resume });
  }
  function pause() {
    if (App.state !== 'play') return;
    App.state = 'paused';
    pauseMenu();
  }
  function pauseMenu() {
    App.pauseModal = G.UI.pause({
      onResume: () => { App.pauseModal = null; App.state = 'play'; },
      onQuit: () => { App.pauseModal = null; save('silent'); toTitle(); },
      onSettings: () => { App.pauseModal = null; openSettings(pauseMenu); },
    });
  }
  // Moves focus through the buttons of the open menu with the D-pad; A presses.
  function padNav() {
    const P = G.Input.padPressed;
    if (!P.up && !P.down && !P.left && !P.right && !P.jump) return;
    const root = document.querySelector('.ending') || [...document.querySelectorAll('.modal-back')].pop() || G.Screens.el || document.querySelector('#ui .title');
    if (!root) return;
    const list = [...root.querySelectorAll('button, select, input')].filter((b) => b.offsetParent !== null && !b.disabled);
    if (!list.length) return;
    let i = list.indexOf(document.activeElement);
    if (P.jump) { if (i >= 0) list[i].click(); else list[0].focus(); return; }
    const d = P.down || P.right ? 1 : -1;
    i = i < 0 ? 0 : (i + d + list.length) % list.length;
    list[i].focus();
  }
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && App.game) save('silent'); });

  // ---------- loop ----------
  const STEP = 1 / 60;
  let acc = 0, last = performance.now();
  const NOINPUT = { mx: 0, my: 0, jump: false, jumpPressed: false, down: false, cast: false, castPressed: false, melee: false, meleePressed: false };
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0) App.fps = G.lerp(App.fps || 60, 1 / dt, 0.05);
    if (dt > 0.1) dt = 0.1;
    if (G.Editor.isOpen) { G.Input.endFrame(); return; }
    const I = G.Input;
    const a = I.poll();
    if (App.state === 'play') {
      if (I.pressed('pause')) pause();
      else if (I.pressed('inventory')) openScreen('inventory');
      else if (I.pressed('grimoire')) openScreen('grimoire');
      else if (I.pressed('map')) openScreen('map');
      else if (I.pressed('codex')) openScreen('codex');
      else if (performance.now() - (App.lastSave || 0) > 180000) save('silent');
    } else if (App.state === 'menu' && G.Screens.el) {
      const t = G.Screens.tab;
      const tog = ['inventory', 'grimoire', 'map', 'codex'];
      if (I.pressed('pause') || tog.some((k) => k === t && I.pressed(k))) resume();
      else { const k = tog.find((q) => I.pressed(q)); if (k) G.Screens.open(k, Object.assign({}, G.Screens.ctx, { recenter: true })); }
    } else if (App.state === 'paused' && App.pauseModal && I.pressed('pause')) {
      App.pauseModal.close(); App.pauseModal = null; App.state = 'play';
    }
    if (App.state !== 'play') padNav();
    G.Touch.show(App.state === 'play' && G.Settings.touchOn());
    const game = App.state === 'title' ? App.bg : App.game;
    if (!game) { I.endFrame(); return; }
    if (App.state === 'title') { game.cam.x += 14 * dt; game.cam.y = G.lerp(game.cam.y, game.gen.surfaceAt(Math.round(game.cam.x)) - 70, dt); }
    const running = App.state === 'play' || App.state === 'title';
    acc += dt;
    let steps = 0;
    const st0 = App.state;
    while (acc >= STEP && steps < 3) {
      if (running && App.state === st0) game.update(STEP, App.state === 'play' ? a : NOINPUT);
      a.jumpPressed = false; a.castPressed = false; a.meleePressed = false;
      I.spendPresses();
      acc -= STEP;
      steps++;
    }
    if (acc > STEP) acc = 0;
    const t0 = performance.now();
    game.draw();
    if (App.state !== 'title') G.UI.hud(R.ctx, game, R);
    game.frameMs = G.lerp(game.frameMs, performance.now() - t0 + (game.simMs || 0), 0.05);
    if (App.state === 'play') G.Settings.adapt(game, game.frameMs);
    G.Audio.update(game, dt);
    // on fast displays some frames run no step: keep their presses for the next one
    if (steps > 0 || !running) I.endFrame();
  }

  // ---------- debug hooks (used by the smoke test) ----------
  window.DEV = {
    App, R,
    play(preset, seed, x, slot) {
      const d = preset === undefined ? G.PRESETS[0].make() : G.PRESETS[preset].make();
      const o = x !== undefined && x !== null ? { spawn: { x, y: null } } : {};
      if (slot !== undefined) o.slot = slot;
      startGame(d, seed || 12345, o);
      return App.game;
    },
    save, loadSlot, openScreen, openSettings,
    workshop() { openWorkshop(null, 'Save'); },
  };

  if (Q.has('play')) DEV.play(+(Q.get('preset') || 0), +(Q.get('seed') || 12345), Q.has('x') ? +Q.get('x') : undefined);
  else if (Q.has('workshop')) { toTitle(); DEV.workshop(); }
  else toTitle();
  requestAnimationFrame(frame);
})();
