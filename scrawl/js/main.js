// Scrawl — boot and the top-level states: title (over a live world), the Creature Workshop,
// and play. The game updates at a fixed 60 steps per second and draws once per frame.
(function () {
  'use strict';
  const G = window.G;
  const canvas = document.getElementById('game');
  const R = new G.Renderer(canvas);
  R.resize();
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
    G.UI.title({
      canContinue: false,
      onNew: () => openWorkshop((d) => startGame(d, (Math.random() * 2 ** 31) >>> 0), 'Begin'),
      onWorkshop: () => openWorkshop(null, 'Save'),
    });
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
    App.bg = null;
    App.game = new G.Game(R, Object.assign({ seed, design }, opts || {}));
    App.state = 'play';
    App.game.on(onEvent);
    G.UI.banner(design.name || 'Creature', 'is drawn into the world');
  }
  function onEvent(type, data, game) {
    if (type === 'death' && data.who === game.player) G.UI.banner('You came undone', 'The ink gathers again at the last altar…');
    if (type === 'sever' && data.who === game.player) G.UI.toast(`Your ${G.PART_TYPES[data.part.type].label.toLowerCase()} was torn off`, 'gold');
  }
  function pause() {
    if (App.state !== 'play') return;
    App.state = 'paused';
    G.UI.pause({ onResume: () => { App.state = 'play'; }, onQuit: () => toTitle() });
  }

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
    if (App.state === 'play' && I.pressed('pause')) pause();
    const game = App.state === 'title' ? App.bg : App.game;
    if (!game) { I.endFrame(); return; }
    if (App.state === 'title') { game.cam.x += 14 * dt; game.cam.y = G.lerp(game.cam.y, game.gen.surfaceAt(Math.round(game.cam.x)) - 70, dt); }
    const running = App.state === 'play' || App.state === 'title';
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 3) {
      if (running) game.update(STEP, App.state === 'play' ? a : NOINPUT);
      a.jumpPressed = false; a.castPressed = false; a.meleePressed = false;
      acc -= STEP;
      steps++;
    }
    if (acc > STEP) acc = 0;
    const t0 = performance.now();
    game.draw();
    if (App.state !== 'title') G.UI.hud(R.ctx, game, R);
    game.frameMs = G.lerp(game.frameMs, performance.now() - t0 + (game.simMs || 0), 0.05);
    I.endFrame();
  }

  // ---------- debug hooks (used by the smoke test) ----------
  window.DEV = {
    App, R,
    play(preset, seed, x) {
      const d = preset === undefined ? G.PRESETS[0].make() : G.PRESETS[preset].make();
      startGame(d, seed || 12345, x !== undefined ? { spawn: { x, y: null } } : undefined);
      return App.game;
    },
    workshop() { openWorkshop(null, 'Save'); },
  };

  if (Q.has('play')) DEV.play(+(Q.get('preset') || 0), +(Q.get('seed') || 12345), Q.has('x') ? +Q.get('x') : undefined);
  else if (Q.has('workshop')) { toTitle(); DEV.workshop(); }
  else toTitle();
  requestAnimationFrame(frame);
})();
