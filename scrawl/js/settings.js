// Scrawl — player settings: pixel scale, how much of the world around the screen simulates,
// sound and music volume, screen shake, and the touch controls. Kept in localStorage.
// When frames run slow, the simulated margin shrinks for a while and grows back after.
(function () {
  'use strict';
  const G = window.G;
  const KEY = 'scrawl.settings';
  const DEFAULTS = { scale: 0, quality: 'high', volume: 0.7, music: 0.45, shake: 1, touch: 'auto' };
  // world pixels simulated beyond each screen edge
  const MARGIN = { high: 64, medium: 32, low: 8 };
  const clamp01 = (v) => G.clamp(+v || 0, 0, 1);
  const RULES = {
    scale: (v) => G.clamp(Math.round(+v || 0), 0, 4),
    quality: (v) => (MARGIN[v] !== undefined ? v : null),
    volume: clamp01,
    music: clamp01,
    shake: clamp01,
    touch: (v) => (['auto', 'on', 'off'].includes(v) ? v : null),
  };

  const S = (G.Settings = {
    MARGIN, DEFAULTS,
    v: Object.assign({}, DEFAULTS),
    storage: null,
    load(storage) {
      S.storage = storage !== undefined ? storage : (() => { try { return localStorage; } catch (e) { return null; } })();
      S.v = Object.assign({}, DEFAULTS);
      let d = null;
      try { d = S.storage && JSON.parse(S.storage.getItem(KEY) || 'null'); } catch (e) { d = null; }
      if (d && typeof d === 'object') for (const k in RULES) if (d[k] !== undefined) { const v = RULES[k](d[k]); if (v !== null) S.v[k] = v; }
      return S.v;
    },
    set(k, value) {
      if (!RULES[k]) return false;
      const v = RULES[k](value);
      if (v === null) return false;
      S.v[k] = v;
      try { if (S.storage) S.storage.setItem(KEY, JSON.stringify(S.v)); } catch (e) { /* storage blocked */ }
      return true;
    },
    // Pushes the settings into the renderer, the running game and the sound.
    apply(R, game) {
      if (R) {
        const was = R.userScale;
        R.userScale = S.v.scale;
        R.shakeMult = S.v.shake;
        if (was !== R.userScale && typeof R.resize === 'function' && typeof window.innerWidth === 'number') R.resize();
      }
      if (game) { game.simBase = MARGIN[S.v.quality]; game.simMargin = game.simBase; }
      if (G.Audio && G.Audio.setVolume) G.Audio.setVolume(S.v.volume, S.v.music);
    },
    // Called once per drawn frame with the smoothed frame time in ms.
    adapt(game, frameMs) {
      const base = game.simBase !== undefined ? game.simBase : MARGIN[S.v.quality];
      if (frameMs > 22) game.simMargin = Math.max(0, game.simMargin - 2);
      else if (frameMs < 15 && game.simMargin < base) game.simMargin = Math.min(base, game.simMargin + 1);
      return game.simMargin;
    },
    // Whether the on-screen sticks should show. Automatic: only on a touch device with no
    // mouse or trackpad (a touch-screen laptop keeps its mouse). env stands in for window in tests.
    touchOn(env) {
      if (S.v.touch !== 'auto') return S.v.touch === 'on';
      if (!env && S.autoTouch !== undefined) return S.autoTouch;
      const w = env || window;
      let on = false;
      try {
        const mm = (q) => !!(w.matchMedia && w.matchMedia(q).matches);
        const touch = env ? !!env.ontouch : 'ontouchstart' in w || (w.navigator && w.navigator.maxTouchPoints > 0);
        on = touch && !mm('(any-pointer: fine)');
      } catch (e) { on = false; }
      if (!env) S.autoTouch = on;
      return on;
    },
  });
})();
