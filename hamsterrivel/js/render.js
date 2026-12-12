// Hamsterrível — renderer: low-res buffer scaled by an integer factor, camera, themed parallax
// backgrounds, auto-tiled level art, hamsters, ghosts, bitmap font, pops and off-screen arrows.
(function (root) {
  'use strict';
  const HR = root.HR;
  const T = HR.C.TILE;
  const Spr = HR.Spr;
  const Ham = HR.Ham;

  const Render = HR.Render = {
    canvas: null, ctx: null, buf: null, bctx: null, scale: 3, bw: 320, bh: 180,
    cam: { x: 0, y: 0, tx: 0, ty: 0 }, viewH: HR.C.VIEW_H, levelCanvas: null, levelRef: null,
    bgCache: {}, hooks: { back: [], front: [], hud: [] },
  };

  Render.init = function (canvas) {
    Render.canvas = canvas;
    Render.ctx = canvas.getContext('2d');
    Render.buf = document.createElement('canvas');
    Render.bctx = Render.buf.getContext('2d');
    Render.resize();
    addEventListener('resize', Render.resize);
  };

  Render.resize = function () {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cw = Math.max(1, Math.floor(innerWidth * dpr)), ch = Math.max(1, Math.floor(innerHeight * dpr));
    let s = Math.max(1, Math.round(ch / Render.viewH));
    while (s > 1 && cw / s < 300) s--;
    Render.scale = s;
    Render.canvas.width = cw; Render.canvas.height = ch;
    Render.bw = Math.ceil(cw / s); Render.bh = Math.ceil(ch / s);
    Render.buf.width = Render.bw; Render.buf.height = Render.bh;
    Render.ctx.imageSmoothingEnabled = false;
    Render.bctx.imageSmoothingEnabled = false;
  };
  Render.setViewH = function (v) { Render.viewH = v; Render.resize(); };

  // screen (CSS px) -> world px
  Render.screenToWorld = function (sx, sy) {
    const dpr = Render.canvas.width / innerWidth;
    return { x: (sx * dpr) / Render.scale + Render.cam.x, y: (sy * dpr) / Render.scale + Render.cam.y };
  };
  Render.worldToScreen = function (wx, wy) {
    const dpr = Render.canvas.width / innerWidth;
    return { x: ((wx - Render.cam.x) * Render.scale) / dpr, y: ((wy - Render.cam.y) * Render.scale) / dpr };
  };

  // ---- bitmap font 3×5 ------------------------------------------------------------------------
  const GL = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
    G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101',
    S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
    Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
    4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
    '!': '010010010000010', '?': '110001010000010', '.': '000000000000010', ',': '000000000010100', ':': '000010000010000', '-': '000000111000000',
    "'": '010010000000000', '+': '000010111010000', '#': '101111101111101', '/': '001001010100100', '(': '010100100100010', ')': '010001001001010',
    '%': '101001010100101', '*': '000101010101000', '_': '000000000000111', '=': '000111000111000', '<': '001010100010001', '>': '100010001010100',
  };
  const ACC = { 'Á': 'A', 'À': 'A', 'Â': 'A', 'Ã': 'A', 'É': 'E', 'Ê': 'E', 'Í': 'I', 'Ó': 'O', 'Ô': 'O', 'Õ': 'O', 'Ú': 'U', 'Ç': 'C', 'Ü': 'U' };
  Render.textWidth = (s, sc) => String(s).length * 4 * (sc || 1) - (sc || 1);
  Render.text = function (ctx, s, x, y, col, sc, outline) {
    sc = sc || 1;
    s = String(s).toUpperCase();
    x = Math.round(x); y = Math.round(y);
    const draw = (ox, oy, c) => {
      ctx.fillStyle = c;
      let cx = x + ox;
      for (const ch0 of s) {
        const ch = ACC[ch0] || ch0;
        const g = GL[ch];
        if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') ctx.fillRect(cx + (i % 3) * sc, y + oy + Math.floor(i / 3) * sc, sc, sc);
        if (ACC[ch0] && g) ctx.fillRect(cx + sc, y + oy - sc * 2, sc, sc);
        cx += 4 * sc;
      }
    };
    if (outline) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) draw(ox, oy, outline);
    draw(0, 0, col);
  };

  // ---- themes -----------------------------------------------------------------------------------
  const THEME = {
    kitchen: { sky: '#f4e6cc', wall: '#efdcbc', grid: '#e2caa3', far: '#d9bf96', top: '#ece7df', top2: '#cfc8bd', body: '#a96a3d', body2: '#8b532c', edge: '#5e3519', plank: '#c98b52' },
    workshop: { sky: '#cdb894', wall: '#b99a6a', grid: '#a3855a', far: '#8f7350', top: '#d8b37a', top2: '#b48d55', body: '#9a7444', body2: '#7c5a32', edge: '#4a3219', plank: '#c79c5c' },
    lab: { sky: '#dfeef2', wall: '#d2e6ec', grid: '#b9d3db', far: '#a6c4ce', top: '#e9f0f3', top2: '#b6c3ca', body: '#8f9ea8', body2: '#76858f', edge: '#45525b', plank: '#9fb0ba' },
    bedroom: { sky: '#e8d7ef', wall: '#dcc6e6', grid: '#cbb0d8', far: '#b897c6', top: '#7cc0a0', top2: '#5c9d7f', body: '#8a5a3b', body2: '#6f4529', edge: '#3f2414', plank: '#b07a4e' },
    cage: { sky: '#e9d8b8', wall: '#dcc59c', grid: '#c9ad7f', far: '#b89a6c', top: '#e8c98a', top2: '#c9a160', body: '#9bc3dd', body2: '#7aa5c3', edge: '#3f6683', plank: '#f2a3b8' },
  };
  Render.THEME = THEME;

  function bgFor(theme, h) {
    const key = theme + ':' + h;
    if (Render.bgCache[key]) return Render.bgCache[key];
    const th = THEME[theme] || THEME.kitchen;
    const W = 512;
    const cv = Spr.newCanvas(W, h);
    const c = cv.getContext('2d');
    c.fillStyle = th.wall; c.fillRect(0, 0, W, h);
    const r = HR.rng(HR.hash(theme));
    if (theme === 'kitchen' || theme === 'lab') {
      c.fillStyle = th.grid;
      const s = theme === 'lab' ? 24 : 32;
      for (let x = 0; x < W; x += s) c.fillRect(x, 0, 1, h);
      for (let y = 0; y < h; y += s) c.fillRect(0, y, W, 1);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      for (let x = 0; x < W; x += s) for (let y = 0; y < h; y += s) c.fillRect(x + 2, y + 2, 3, 1);
    } else if (theme === 'workshop') {
      c.fillStyle = th.grid;
      for (let x = 6; x < W; x += 12) for (let y = 6; y < h; y += 12) c.fillRect(x, y, 2, 2);
    } else if (theme === 'bedroom') {
      for (let x = 0; x < W; x += 20) { c.fillStyle = th.grid; c.fillRect(x, 0, 8, h); }
      c.fillStyle = 'rgba(255,255,255,0.3)';
      for (let x = 4; x < W; x += 20) for (let y = 10; y < h; y += 30) c.fillRect(x, y, 2, 2);
    } else if (theme === 'cage') {
      c.fillStyle = th.grid;
      for (let y = 0; y < h; y += 6) c.fillRect(0, y, W, 1);
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 0, W, h * 0.4);
    }
    // far silhouettes (cabinets, shelves, windows, posters)
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(r() * W), w = 40 + Math.floor(r() * 70), y = Math.floor(h * (0.1 + r() * 0.3)), hh = 30 + Math.floor(r() * 60);
      c.fillStyle = th.far;
      if (theme === 'kitchen' && i % 2 === 0) { c.fillStyle = '#bfe3f2'; c.fillRect(x, y, w, hh); c.fillStyle = '#ffffff'; c.fillRect(x + w / 2 - 1, y, 2, hh); c.fillRect(x, y + hh / 2, w, 2); c.fillStyle = th.far; c.fillRect(x - 3, y + hh, w + 6, 3); }
      else if (theme === 'lab' && i % 2 === 0) { c.fillRect(x, y, w, 3); for (let k = 0; k < 4; k++) { c.fillStyle = ['#7fd1c7', '#f29fb0', '#f5d36b', '#9fb7f5'][k]; c.fillRect(x + 4 + k * 10, y - 8, 6, 8); } c.fillStyle = th.far; }
      else if (theme === 'bedroom' && i % 2 === 0) { c.fillStyle = ['#f6c96b', '#8fd1ff', '#ff9fb5'][i % 3]; c.fillRect(x, y, 30, 40); c.fillStyle = '#ffffff88'; c.fillRect(x + 4, y + 4, 22, 3); }
      else if (theme === 'workshop') { c.fillStyle = th.far; c.fillRect(x, y, 4, 20); c.fillRect(x - 4, y + 18, 12, 4); }
      else { c.globalAlpha = 0.5; c.fillRect(x, y, w, hh); c.globalAlpha = 1; }
    }
    Render.bgCache[key] = cv;
    return cv;
  }

  // Pre-render the level's tiles once.
  function buildLevelCanvas(level) {
    const th = THEME[level.theme] || THEME.kitchen;
    const cv = Spr.newCanvas(level.w * T, level.h * T);
    const c = cv.getContext('2d');
    const get = (x, y) => (x < 0 || x >= level.w ? 1 : y < 0 || y >= level.h ? (y >= level.h ? 1 : 0) : level.tiles[y * level.w + x]);
    const r = HR.rng(level.seed + 13);
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        const t = level.tiles[y * level.w + x];
        const px = x * T, py = y * T;
        if (t === 1) {
          const topOpen = get(x, y - 1) !== 1;
          const lOpen = get(x - 1, y) !== 1, rOpen = get(x + 1, y) !== 1;
          c.fillStyle = th.body; c.fillRect(px, py, T, T);
          // texture
          if (level.theme === 'kitchen') { c.fillStyle = th.body2; if ((x + y) % 3 === 0) c.fillRect(px + 2, py + 3, T - 4, 1); if (x % 4 === 0) c.fillRect(px, py, 1, T); }
          else if (level.theme === 'workshop') { c.fillStyle = th.body2; for (let i = 0; i < 3; i++) c.fillRect(px, py + 3 + i * 5 + ((x * 3) % 2), T, 1); }
          else if (level.theme === 'lab') { c.fillStyle = th.body2; c.fillRect(px, py + T - 1, T, 1); c.fillRect(px + T - 1, py, 1, T); c.fillStyle = '#c3cdd3'; c.fillRect(px + 2, py + 2, 1, 1); c.fillRect(px + T - 3, py + 2, 1, 1); }
          else if (level.theme === 'bedroom') { c.fillStyle = th.body2; if (y % 2) c.fillRect(px, py + 8, T, 1); c.fillRect(px + ((y * 5) % T), py, 1, T); }
          else if (level.theme === 'cage') { c.fillStyle = th.body2; c.fillRect(px, py + T - 2, T, 2); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(px + 1, py + 1, T - 2, 1); }
          if (lOpen) { c.fillStyle = th.edge; c.fillRect(px, py, 1, T); }
          if (rOpen) { c.fillStyle = th.edge; c.fillRect(px + T - 1, py, 1, T); }
          if (topOpen) {
            c.fillStyle = th.top; c.fillRect(px, py, T, 4);
            c.fillStyle = th.top2; c.fillRect(px, py + 4, T, 1);
            c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(px, py, T, 1);
            if (level.theme === 'kitchen') { c.fillStyle = '#b9b2a6'; for (let i = 0; i < 3; i++) c.fillRect(px + Math.floor(r() * T), py + 1 + Math.floor(r() * 3), 1, 1); }
            if (level.theme === 'cage') { c.fillStyle = '#c9a160'; for (let i = 0; i < 5; i++) c.fillRect(px + Math.floor(r() * T), py + Math.floor(r() * 4), 2, 1); c.fillStyle = '#f6dfa8'; for (let i = 0; i < 3; i++) c.fillRect(px + Math.floor(r() * T), py + Math.floor(r() * 3), 1, 1); }
            if (level.theme === 'bedroom') { c.fillStyle = '#9ad6b9'; for (let i = 0; i < 4; i++) c.fillRect(px + Math.floor(r() * T), py, 1, 2); }
            if (lOpen) { c.fillStyle = th.top2; c.fillRect(px, py, 1, 5); }
            if (rOpen) { c.fillStyle = th.top2; c.fillRect(px + T - 1, py, 1, 5); }
          }
        } else if (t === 2) {
          c.fillStyle = th.plank; c.fillRect(px, py, T, 4);
          c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(px, py, T, 1);
          c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(px, py + 3, T, 1);
          if (get(x - 1, y) !== 2) { c.fillStyle = th.edge; c.fillRect(px + 2, py + 4, 2, 4); }
          if (get(x + 1, y) !== 2) { c.fillStyle = th.edge; c.fillRect(px + T - 4, py + 4, 2, 4); }
        }
      }
    }
    // ground decor
    for (const d of level.decor || []) drawDecor(c, level.theme, d);
    return cv;
  }
  function drawDecor(c, theme, d) {
    const x = d.x, y = d.y;
    const k = d.k % 6;
    const P = (xx, yy, w, h, col) => { c.fillStyle = col; c.fillRect(x + xx, y + yy, w, h); };
    if (theme === 'kitchen') {
      if (k === 0) { P(0, -6, 5, 6, '#f3f3f3'); P(5, -5, 1, 3, '#f3f3f3'); P(1, -6, 3, 1, '#7a4a24'); }
      else if (k === 1) { P(0, -2, 4, 2, '#e9c27a'); P(5, -1, 2, 1, '#e9c27a'); }
      else if (k === 2) { P(0, -3, 3, 3, '#f5d36b'); P(1, -2, 1, 1, '#e0b13c'); }
      else if (k === 3) { P(0, -9, 1, 9, '#c8ccd2'); P(-1, -10, 3, 2, '#c8ccd2'); }
      else { P(0, -1, 2, 1, '#ffffff'); P(3, -1, 1, 1, '#ffffff'); }
    } else if (theme === 'workshop') {
      if (k === 0) { P(0, -2, 6, 2, '#8d939c'); P(5, -3, 1, 4, '#8d939c'); }
      else if (k === 1) { P(0, -3, 3, 3, '#b0b6be'); P(1, -2, 1, 1, '#5a5f66'); }
      else if (k === 2) { P(0, -1, 7, 1, '#e3b85a'); }
      else { P(0, -2, 2, 2, '#6d737b'); }
    } else if (theme === 'lab') {
      if (k === 0) { P(0, -7, 4, 7, '#a6e3d9'); P(1, -9, 2, 2, '#e6f6f3'); P(0, -3, 4, 3, '#4fc2ad'); }
      else if (k === 1) { P(0, -2, 5, 2, '#ffffff'); P(1, -3, 3, 1, '#ffffff'); }
      else if (k === 2) { P(0, -6, 3, 6, '#f29fb0'); P(0, -6, 3, 1, '#ffffff'); }
      else { P(0, -1, 3, 1, '#9aa4ab'); }
    } else if (theme === 'bedroom') {
      if (k === 0) { P(0, -6, 6, 6, '#e94b3c'); P(1, -5, 4, 4, '#ffffff'); P(2, -4, 2, 2, '#e94b3c'); }
      else if (k === 1) { P(0, -3, 8, 3, '#3d8be0'); P(1, -4, 2, 1, '#3d8be0'); P(5, -4, 2, 1, '#3d8be0'); }
      else if (k === 2) { P(0, -4, 4, 4, '#f1c232'); }
      else { P(0, -2, 3, 2, '#4cbf6b'); }
    } else {
      P(0, -1, 3, 1, '#d8b06a');
    }
  }

  function drawGoal(c, g, t) {
    // a mouse-hole exit with a checkered flag
    const x = Math.round(g.x), y = Math.round(g.y), w = g.w, h = g.h;
    c.fillStyle = '#5b3a22'; c.fillRect(x - 3, y - 2, w + 6, h + 2);
    c.fillStyle = '#1a120c'; c.fillRect(x, y + 4, w, h - 4); c.fillRect(x + 2, y + 1, w - 4, 3); c.fillRect(x + 6, y, w - 12, 1);
    c.fillStyle = '#ffd23f'; for (let i = 0; i < 3; i++) if (Math.sin(t * 4 + i) > 0) c.fillRect(x + 6 + i * 8, y + 14, 2, 2);
    const fx = x + w + 6, fy = y - 16;
    c.fillStyle = '#7a7f87'; c.fillRect(fx, fy, 1, h + 18);
    for (let yy = 0; yy < 6; yy++) for (let xx = 0; xx < 9; xx++) {
      const wave = Math.round(Math.sin(t * 6 + xx * 0.7) * 0.8);
      c.fillStyle = (Math.floor(xx / 2) + Math.floor(yy / 2)) % 2 ? '#111' : '#fff';
      c.fillRect(fx + 1 + xx, fy + yy + wave, 1, 1);
    }
    Render.text(c, 'SAÍDA', x - 1, y - 9, '#ffd23f', 1, '#3a2414');
  }

  function drawCageGoal(c, g, world) {
    const x = Math.round(g.x), y = Math.round(g.y), w = g.w, h = g.h;
    c.fillStyle = 'rgba(255,240,200,0.25)'; c.fillRect(x, y, w, h);
    c.fillStyle = '#c3cbd3';
    for (let xx = 0; xx <= w; xx += 4) c.fillRect(x + xx, y, 1, h);
    c.fillRect(x, y, w + 1, 1); c.fillRect(x, y + h - 1, w + 1, 1);
    c.fillStyle = '#e3443c'; c.fillRect(x - 1, y - 3, w + 3, 3);
    const n = (world && world.mode && world.mode.totalDeposited) || 0;
    for (let i = 0; i < Math.min(n, 60); i++) Spr.drawAlmond(c, x + 6 + (i * 7) % (w - 10), y + h - 1 - Math.floor(i / ((w - 10) / 7)) * 3);
    Render.text(c, 'GAIOLA', x + w / 2 - Render.textWidth('GAIOLA') / 2, y - 10, '#fff', 1, '#3a2414');
  }

  // ---- camera -----------------------------------------------------------------------------------
  Render.follow = function (world, target, dt, snap) {
    const L = world.level;
    const vw = Render.bw, vh = Render.bh;
    if (target && target.fixed) {
      Render.cam.lx = 0;
      Render.cam.tx = target.x - vw / 2;
      Render.cam.ty = target.y - vh / 2;
    } else if (target) {
      const look = HR.clamp((target.vx || 0) * 0.35, -60, 60);
      Render.cam.lx = HR.lerp(Render.cam.lx || 0, look, Math.min(1, dt * 2.5));
      Render.cam.tx = target.x + Render.cam.lx - vw / 2;
      Render.cam.ty = target.y - 18 - vh * 0.55;
    }
    const maxX = Math.max(0, L.w * T - vw), maxY = Math.max(0, L.h * T + 24 - vh);
    Render.cam.tx = L.w * T < vw ? (L.w * T - vw) / 2 : HR.clamp(Render.cam.tx, 0, maxX);
    Render.cam.ty = L.h * T + 24 < vh ? (L.h * T - vh) / 2 : HR.clamp(Render.cam.ty, -40, maxY);
    const k = snap ? 1 : Math.min(1, dt * 7);
    Render.cam.fx = HR.lerp(Render.cam.fx === undefined ? Render.cam.tx : Render.cam.fx, Render.cam.tx, k);
    Render.cam.fy = HR.lerp(Render.cam.fy === undefined ? Render.cam.ty : Render.cam.fy, Render.cam.ty, k);
    const sh = HR.Gore && !HR.Gore.noShake ? HR.Gore.shake : 0;
    Render.cam.x = Math.round(Render.cam.fx + (sh ? (Math.random() - 0.5) * sh : 0));
    Render.cam.y = Math.round(Render.cam.fy + (sh ? (Math.random() - 0.5) * sh : 0));
  };

  // ---- hamster drawing --------------------------------------------------------------------------
  const COLORS = ['#ffd23f', '#5ad1ff', '#ff6b9a', '#7bff6b', '#c77dff', '#ff9f1c', '#ffffff', '#ff5050'];
  Render.playerColor = (world, pid) => { const i = world.players.findIndex((p) => p.id === pid); return COLORS[(i < 0 ? 0 : i) % COLORS.length]; };

  Render.drawHamster = function (c, h, world, opts) {
    opts = opts || {};
    if (h.inside) return;
    const sprite = Spr.render(h);
    const x = Math.round(h.x), y = Math.round(h.y);
    const carried = h.carriedBy && world.hamById(h.carriedBy);
    const upside = h.dead && !carried;
    const k = Ham.K;
    c.save();
    if (carried) {
      // lying limp on the carrier's back, the head drooping a little forward
      c.translate(x, y); c.scale(h.face, 1); c.rotate(0.14); c.translate(0, -Math.round(1.5 * k));
    } else if (h.dead && h.flat) {
      c.translate(x, y); c.scale(h.face * 1.4, 0.3);   // squashed by a press or a rolling pin: a hamster pancake
    } else if (upside) {
      c.translate(x, y - Math.round(19 * k)); c.scale(h.face, -1);
    } else if (h.climb && !h.dead) {
      // on a wall: turned head-up with the paws on the wall
      c.translate(x + h.climb * Math.round(h.w / 2 - h.h / 2), y - Math.round(h.h / 2)); c.rotate(-h.climb * Math.PI / 2); c.translate(0, Math.round(h.h / 2));
      c.scale(h.face, 1);
    } else if (h.station && h.station.type === 'tube') {
      c.translate(x, y - 7 * k); c.rotate(h.station.ang || 0); c.translate(0, 7 * k);
      c.scale(h.face, 1);
    } else {
      c.translate(x, y);
      if (h.anim.spin) { c.translate(0, -8 * k); c.rotate(h.anim.t * h.anim.spin); c.translate(0, 8 * k); }
      if (h.station && h.station.type === 'sand') { c.translate(0, -7 * k); c.rotate(h.anim.t * 9); c.translate(0, 7 * k); }
      c.scale(h.face, 1);
    }
    if (opts.alpha) c.globalAlpha = opts.alpha;
    c.drawImage(sprite, -Spr.OX, -Spr.OY);
    if (HR.Gore && HR.Gore.xray.has(h.id) && Math.floor(h.anim.t * 30) % 2 === 0) drawXray(c, h);
    c.restore();
    if (h.stunT > 0 && !h.dead) {
      for (let i = 0; i < 3; i++) {
        const a = h.anim.t * 6 + i * 2.1;
        c.fillStyle = i === 1 ? '#fff' : '#ffd23f';
        c.fillRect(Math.round(h.x + (h.face * 9 + Math.cos(a) * 7) * k), Math.round(h.y + (-22 + Math.sin(a) * 2) * k), 1, 1);
      }
    }
  };

  function drawXray(c, h) {
    // a comic skeleton flash: dark silhouette with white bones (drawn in base units, snapped)
    const k = Ham.K;
    const F = (x, y, w, hh) => { const X = Math.round(x * k), Y = Math.round(y * k); c.fillRect(X, Y, Math.max(1, Math.round((x + w) * k) - X), Math.max(1, Math.round((y + hh) * k) - Y)); };
    const ox = h.body.halved ? Ham.HALF_BASE : 0;
    c.fillStyle = 'rgba(20,20,40,0.75)';
    F(-14 + ox + (h.body.halved ? 8 : 0), -18, h.body.halved ? 20 : 32, 17);
    c.fillStyle = '#ffffff';
    const P = h.body.parts;
    if (!P.head.gone) { F(8 + ox, -16, 6, 5); c.fillStyle = '#000'; F(12 + ox, -15, 1, 1); c.fillStyle = '#fff'; F(14 + ox, -12, 2, 1); }
    F((h.body.halved ? 1 : -12) + ox, -10, h.body.halved ? 8 : 20, 1);
    for (let i = (h.body.halved ? 2 : -9); i < 8; i += 3) F(i + ox, -12, 1, 4);
    for (const leg of ['legFN', 'legBN']) if (!P[leg].gone) F(Ham.BASE[leg].cx + ox, -9, 1, 8);
  }

  function drawGhost(c, h, t) {
    const g = h.ghost;
    if (!g) return;
    const x = Math.round(g.x), y = Math.round(g.y + Math.sin(t * 3 + h.id) * 2);
    const k = Ham.K;
    const F = (x0, y0, w, hh) => { const X = Math.round(x0 * k), Y = Math.round(y0 * k); c.fillRect(X, Y, Math.max(1, Math.round((x0 + w) * k) - X), Math.max(1, Math.round((y0 + hh) * k) - Y)); };
    c.save();
    c.globalAlpha = 0.55;
    c.translate(x, y); c.scale(g.face || 1, 1);
    c.fillStyle = '#f4f8ff';
    F(-9, -9, 18, 8); F(-7, -11, 12, 2); F(2, -13, 8, 7);
    for (let i = -9; i < 9; i += 3) F(i, -1 + ((i + Math.floor(t * 8)) % 2), 2, 2);
    c.fillStyle = '#20202a'; F(6, -11, 1, 2); F(8, -11, 1, 2);
    c.globalAlpha = 0.9;
    c.fillStyle = '#ffe35a';
    for (let i = -3; i <= 3; i++) F(4 + i, -16 - (Math.abs(i) === 3 ? 0 : 1), 1, 1);
    F(1, -16, 7, 1);
    c.restore();
  }

  // ---- frame ------------------------------------------------------------------------------------
  Render.frame = function (world, view) {
    const c = Render.bctx;
    const L = world.level;
    const vw = Render.bw, vh = Render.bh;
    if (Render.levelRef !== L || Render.levelDirty) { Render.levelCanvas = buildLevelCanvas(L); Render.levelRef = L; Render.levelDirty = false; }
    const cam = Render.cam;
    const th = THEME[L.theme] || THEME.kitchen;
    // background with parallax
    c.fillStyle = th.sky; c.fillRect(0, 0, vw, vh);
    const bg = bgFor(L.theme, Math.max(vh, L.h * T));
    const bx = -Math.round(cam.x * 0.35) % bg.width, by = -Math.round(cam.y * 0.35);
    for (let x = bx - bg.width; x < vw; x += bg.width) c.drawImage(bg, x, by);
    // darkness below the map (the void)
    const voidY = L.h * T - cam.y;
    if (voidY < vh) { c.fillStyle = '#1b1210'; c.fillRect(0, voidY, vw, vh - voidY); }

    c.save();
    c.translate(-cam.x, -cam.y);
    // the deep void fades into darkness
    c.drawImage(Render.levelCanvas, 0, 0);
    if (HR.Gore && HR.Gore.decal) c.drawImage(HR.Gore.decal, 0, 0);
    if (L.goal) drawGoal(c, L.goal, world.t);
    if (L.cage) drawCageGoal(c, L.cage, world);
    for (const fn of Render.hooks.back) fn(c, world, view);

    // obstacles
    const x0 = cam.x - 64, x1 = cam.x + vw + 64;
    for (const o of world.obs) {
      const d = HR.OB.defs[o.type];
      if (!d || !d.draw) continue;
      const fp = HR.OB.footprint(o);
      if (fp.x + fp.w < x0 - 300 || fp.x > x1 + 100) continue;
      d.draw(c, o, world);
    }
    if (HR.Gore) HR.Gore.drawBack(c);
    for (const it of world.items) if (it.kind === 'almond') Spr.drawAlmond(c, it.x, it.y, world.t + it.id);
    for (const p of world.proj) { const d = HR.OB.proj[p.kind]; if (d && d.draw) d.draw(c, p); }

    // hamsters: corpses first, then the living, the local player last (on top)
    const order = world.hams.slice().sort((a, b) => (a.dead !== b.dead ? (a.dead ? -1 : 1) : (a.pid === view.localPid) - (b.pid === view.localPid)));
    if (HR.Gore) HR.Gore.drawGuts(c);
    for (const h of order) {
      if (h.x < x0 || h.x > x1) continue;
      if (h.carriedBy) continue;
      Render.drawHamster(c, h, world);
      if (h.carry) { const t = world.hamById(h.carry); if (t) Render.drawHamster(c, t, world); }
    }
    for (const fn of Render.hooks.front) fn(c, world, view);
    if (HR.Gore) HR.Gore.drawFront(c);
    for (const h of world.hams) if (h.dead && h.ghost) drawGhost(c, h, world.t);

    // names and pops
    for (const h of world.hams) {
      if (h.inside || (h.dead && !h.ghost)) continue;
      const nx = h.dead ? h.ghost.x : h.x, ny = h.dead ? h.ghost.y - 20 * Ham.K : h.y - h.h - 6 - 7 * Ham.K - (h.look && h.look.hat !== 'none' ? 6 * Ham.K : 0);
      const col = Render.playerColor(world, h.pid);
      const name = (h.name || '?').slice(0, 12);
      if (h.pid !== view.localPid || view.showOwnName) Render.text(c, name, nx - Render.textWidth(name) / 2, ny, h.dead ? '#cfd6ff' : col, 1, 'rgba(20,14,10,0.85)');
      else { c.fillStyle = col; c.fillRect(Math.round(nx) - 1, Math.round(ny) + 2, 3, 1); c.fillRect(Math.round(nx), Math.round(ny) + 3, 1, 1); }
      if (h.cheeks > 0 && !h.dead) for (let i = 0; i < h.cheeks; i++) Spr.drawAlmond(c, nx - (h.cheeks - 1) * 4 + i * 8, ny - 3);
      // the climbing stamina, while climbing or until it has refilled
      if (!h.dead && (h.climb || h.climbStam < 0.999)) {
        const st = Math.max(0, h.climbStam), bw = 14, bx = Math.round(nx - bw / 2), by = Math.round(ny - (h.cheeks > 0 ? 12 : 6));
        const low = st < 0.25 && Math.floor(world.t * 8) % 2 === 0;
        c.fillStyle = 'rgba(20,14,10,0.8)'; c.fillRect(bx - 1, by - 1, bw + 2, 4);
        c.fillStyle = low ? '#ffffff' : st > 0.5 ? '#6fdc5a' : st > 0.25 ? '#ffd23f' : '#ff4a4a';
        c.fillRect(bx, by, Math.max(1, Math.round(bw * st)), 2);
      }
    }
    if (HR.Gore) for (const p of HR.Gore.pops) {
      const k = p.t / 1.1;
      const sc = p.t < 0.08 ? 3 : 2;
      const col = p.c === 1 ? '#ffd23f' : p.c === 2 ? '#ffffff' : '#ff5a5a';
      Render.text(c, p.text, p.x - Render.textWidth(p.text, sc) / 2, p.y - k * 14, col, sc, '#1a0f0a');
    }
    c.restore();

    // off-screen arrows for other players
    for (const h of world.hams) {
      if (h.pid === view.localPid || h.dead) continue;
      const sx = h.x - cam.x, sy = h.y - 8 - cam.y;
      if (sx >= 0 && sx < vw && sy >= 0 && sy < vh) continue;
      const ax = HR.clamp(sx, 6, vw - 7), ay = HR.clamp(sy, 6, vh - 7);
      c.fillStyle = Render.playerColor(world, h.pid);
      c.fillRect(Math.round(ax) - 2, Math.round(ay) - 2, 5, 5);
      c.fillStyle = '#000'; c.fillRect(Math.round(ax), Math.round(ay), 1, 1);
    }
    for (const fn of Render.hooks.hud) fn(c, world, view);

    const m = Render.ctx;
    m.imageSmoothingEnabled = false;
    m.drawImage(Render.buf, 0, 0, Render.bw * Render.scale, Render.bh * Render.scale);
  };
})(typeof window !== 'undefined' ? window : globalThis);
