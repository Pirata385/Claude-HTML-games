// Hamsterrível — procedural hamster sprite: per-pixel shaded ellipses, fur patterns, wounds,
// stumps, jiggle, clothes. Drawn facing right into a small canvas, then flipped by the renderer.
(function (root) {
  'use strict';
  const HR = root.HR;
  // Sprite canvas size and origin (feet). Shapes are in base units; K sprite pixels per unit, so a
  // bigger hamster gets more pixels (finer detail), never an upscaled copy. See Spr.setScale.
  const OX0 = 24, OY0 = 35;
  let K = 1, SW = 48, SH = 42, OX = OX0, OY = OY0;
  const Spr = HR.Spr = { K, SW, SH, OX, OY };

  // ---- palette --------------------------------------------------------------------------------
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
  const WHITE = [255, 255, 255], BLACK = [0, 0, 0], CREAM = [250, 238, 214];
  Spr.FURS = [
    { id: 'dourado', name: 'Dourado', c: '#d99a52' }, { id: 'creme', name: 'Creme', c: '#efd2a6' },
    { id: 'canela', name: 'Canela', c: '#c06f35' }, { id: 'chocolate', name: 'Chocolate', c: '#7b4a2b' },
    { id: 'preto', name: 'Preto', c: '#3d3532' }, { id: 'cinza', name: 'Cinza', c: '#9d9ca3' },
    { id: 'branco', name: 'Branco', c: '#f3f0e8' }, { id: 'mel', name: 'Mel', c: '#e6b566' },
    { id: 'rosa', name: 'Rosa choque', c: '#f08ab8' }, { id: 'azul', name: 'Azul', c: '#6ea6ff' },
    { id: 'verde', name: 'Verde', c: '#7fd27a' }, { id: 'roxo', name: 'Roxo', c: '#a67ce0' },
  ];
  Spr.PATTERNS = [
    { id: 'liso', name: 'Liso' }, { id: 'faixa', name: 'Faixa' }, { id: 'manchas', name: 'Manchas' },
    { id: 'panda', name: 'Panda' }, { id: 'ruao', name: 'Ruão' }, { id: 'agouti', name: 'Agouti' },
  ];
  Spr.EYES = [{ id: 'preto', name: 'Pretos', c: '#141010' }, { id: 'rubi', name: 'Rubi', c: '#b3162c' }, { id: 'azul', name: 'Azuis', c: '#2a5bd7' }];
  Spr.HATS = [
    { id: 'none', name: 'Nenhum' }, { id: 'cartola', name: 'Cartola' }, { id: 'bone', name: 'Boné' }, { id: 'gorro', name: 'Gorro' },
    { id: 'coroa', name: 'Coroa' }, { id: 'viking', name: 'Viking' }, { id: 'helice', name: 'Hélice' }, { id: 'chef', name: 'Chef' }, { id: 'cone', name: 'Cone de festa' },
  ];
  Spr.GLASSES = [{ id: 'none', name: 'Nenhum' }, { id: 'escuros', name: 'Óculos escuros' }, { id: 'monoculo', name: 'Monóculo' }, { id: 'redondos', name: 'Redondos' }];
  Spr.OUTFITS = [
    { id: 'none', name: 'Nada' }, { id: 'camiseta', name: 'Camiseta' }, { id: 'cachecol', name: 'Cachecol' },
    { id: 'capa', name: 'Capa' }, { id: 'colete', name: 'Colete' }, { id: 'tutu', name: 'Tutu' },
  ];
  Spr.CLOTH = ['#e04848', '#3f7fe0', '#40b860', '#f2c232', '#9b59d0', '#ff8ac2', '#222630', '#f4f4f4'];

  const palCache = {};
  function furPal(id, charred) {
    const key = id + ':' + charred;
    if (palCache[key]) return palCache[key];
    const f = Spr.FURS.find((x) => x.id === id) || Spr.FURS[0];
    let base = hex(f.c);
    if (charred === 2) base = mix(base, [42, 34, 30], 0.82);
    else if (charred === 1) base = mix(base, [60, 45, 35], 0.35);
    const p = {
      base, light: mix(base, WHITE, 0.32), dark: mix(base, BLACK, 0.3), line: mix(base, BLACK, 0.62),
      under: charred === 2 ? mix(base, CREAM, 0.15) : mix(base, CREAM, 0.68),
    };
    p.underDark = mix(p.under, BLACK, 0.16);
    p.underLight = mix(p.under, WHITE, 0.3);
    palCache[key] = p;
    return p;
  }
  Spr.furPal = furPal;

  Spr.defaultLook = function (seed) {
    const r = HR.rng(seed || 1);
    return {
      fur: r.pick(Spr.FURS.slice(0, 8)).id, pattern: r.pick(Spr.PATTERNS).id, eye: r.chance(0.8) ? 'preto' : 'rubi',
      hat: r.chance(0.6) ? r.pick(Spr.HATS.slice(1)).id : 'none', glasses: r.chance(0.25) ? r.pick(Spr.GLASSES.slice(1)).id : 'none',
      outfit: r.chance(0.5) ? r.pick(Spr.OUTFITS.slice(1)).id : 'none', cloth: r.int(Spr.CLOTH.length), boots: r.chance(0.3),
    };
  };

  // ---- geometry per frame ----------------------------------------------------------------------
  const DRAW = ['cape', 'legBF', 'legFF', 'tail', 'butt', 'belly', 'chest', 'ears', 'head', 'cheeks', 'legBN', 'legFN'];
  const IDX = {}; DRAW.forEach((n, i) => { IDX[n] = i; });
  const LEGS = { legFN: 1, legFF: 1, legBN: 1, legBF: 1 };
  const ATTACH = {
    legFN: [7.6, -3.6, 1.4], legFF: [4.4, -3.6, 1.3], legBN: [-6.6, -3.6, 1.5], legBF: [-9.8, -3.6, 1.4],
    tail: [-14.8, -9.2, 1.1], ears: [8.6, -15.6, 1.3], cheeks: [12.2, -8.2, 1.8], head: [9, -10, 3.4], belly: [1.6, -8.6, 3.6], butt: [-5.6, -7.4, 3],
  };
  const PARENT = { legFN: 'chest', legFF: 'chest', legBN: 'butt', legBF: 'butt', tail: 'butt', ears: 'head', cheeks: 'head', head: 'chest', belly: 'chest', butt: 'belly' };

  function hash2(x, y, s) {
    let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // Build the list of ellipses for this frame (local coords, facing right).
  function shapes(h, only) {
    const P = h.body.parts;
    const ox = h.body.halved ? HR.Ham.HALF_BASE : 0;
    const out = [];
    const run = h.anim ? h.anim.run : 0;
    const moving = h.anim && h.anim.moving;
    const mode = h.loco ? h.loco.mode : 'run';
    const bob = moving && mode !== 'worm' ? Math.round(Math.sin(run * 2) * 0.6) : 0;
    const worm = mode === 'worm';
    for (const name of DRAW) {
      if (name === 'cape') continue;
      if (only && !only[name]) continue;
      const st = P[name];
      if (!st || st.gone) continue;
      const g = HR.Ham.partGeo(h, name, true);
      let cx = g.cx + ox, cy = g.cy, rx = g.rx, ry = g.ry;
      const j = h.jig && h.jig[name];
      if (j) {
        cx += j.x; cy += j.y;
        const sq = HR.clamp(j.y * 0.07, -0.18, 0.18);
        rx *= 1 + sq; ry *= 1 - sq;
      }
      if (LEGS[name]) {
        const far = name === 'legFF' || name === 'legBF';
        const ph = run + (name === 'legFN' ? 0 : name === 'legBN' ? Math.PI : name === 'legFF' ? Math.PI : 0) + (name[3] === 'B' ? Math.PI * 0.5 : 0);
        if (moving) { cx += Math.sin(ph) * 1.7; cy -= Math.max(0, -Math.cos(ph)) * 1.3; }
        if (st.broken) { cx += 1.2; cy += 0.4; rx *= 0.9; }
        if (far) cy += 0.1;
      } else {
        cy += bob;
      }
      if (worm) cy += 2.6 + Math.sin((h.anim ? h.anim.t : 0) * 9 + cx * 0.4) * 0.8;
      if (mode === 'drag' && (name === 'butt' || name === 'tail')) cy += 1.6;
      if (mode === 'crawl' && !LEGS[name]) cy += 1.2;
      if (mode === 'hop' && !LEGS[name]) cy -= (cx - ox) * 0.08;
      out.push({ name, i: IDX[name], cx, cy, rx, ry, st });
    }
    return out;
  }

  // ---- sprite cache ----------------------------------------------------------------------------
  const cache = new Map();
  function canvasFor(key) {
    let c = cache.get(key);
    if (!c) {
      const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(SW, SH) : document.createElement('canvas');
      cv.width = SW; cv.height = SH;
      const ctx = cv.getContext('2d', key === '__gib' ? { willReadFrequently: true } : undefined);
      c = { cv, ctx, img: ctx.createImageData(SW, SH), own: new Int8Array(SW * SH) };
      cache.set(key, c);
    }
    return c;
  }
  Spr.setScale = function (k) {
    K = k; SW = Math.ceil(48 * k); SH = Math.ceil(42 * k); OX = Math.round(OX0 * k); OY = Math.round(OY0 * k);
    Spr.K = K; Spr.SW = SW; Spr.SH = SH; Spr.OX = OX; Spr.OY = OY;
    cache.clear();
  };
  Spr.newCanvas = function (w, h) {
    const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas');
    cv.width = w; cv.height = h;
    return cv;
  };

  // Render a hamster (or a subset of its parts for gibs) into its cached canvas. Returns the canvas.
  Spr.render = function (h, opts) {
    opts = opts || {};
    const c = opts.target || canvasFor(opts.key || h.id);
    const img = c.img, d = img.data, own = c.own;
    d.fill(0); own.fill(-1);
    const look = h.look || {};
    const only = opts.only || null;
    const list = shapes(h, only);
    const seed = HR.hash(h.name || 'x') & 0xffff;
    const pattern = look.pattern || 'liso';
    // clothes: the cloth colour in three tones, a second colour for stripes, the boots' own colour
    const outfit = look.outfit || 'none', ci = look.cloth || 0;
    const clothRGB = hex(Spr.CLOTH[ci]), clothLite = mix(clothRGB, WHITE, 0.3), clothDark = mix(clothRGB, BLACK, 0.35);
    const stripeRGB = hex(Spr.CLOTH[(ci + 2) % Spr.CLOTH.length]);
    const bootRGB = hex(Spr.CLOTH[(ci + 3) % Spr.CLOTH.length]);
    const tone = (c, sh) => (sh > 0.42 ? mix(c, WHITE, 0.3) : sh < -0.3 ? mix(c, BLACK, 0.3) : c);
    const RED = [178, 16, 40], DRED = [104, 8, 22], PINK = [232, 112, 128], BONE = [244, 240, 226], CHAR = [38, 30, 28], BRUISE = [120, 70, 140];
    const MEAT = [200, 44, 62], GUTS = [70, 4, 14], FAT = [246, 220, 170], MARROW = [140, 18, 30];
    const bloody = h.bloody || 0;   // other hamsters' blood soaked into the fur (cosmetic, see Gore)

    // pass 1: ownership (which shape is on top at each pixel)
    for (const s of list) {
      const x0 = Math.max(0, Math.floor(OX + (s.cx - s.rx - 1) * K)), x1 = Math.min(SW - 1, Math.ceil(OX + (s.cx + s.rx + 1) * K));
      const y0 = Math.max(0, Math.floor(OY + (s.cy - s.ry - 1) * K)), y1 = Math.min(SH - 1, Math.ceil(OY + (s.cy + s.ry + 1) * K));
      for (let py = y0; py <= y1; py++) {
        const ny = ((py + 0.5 - OY) / K - s.cy) / s.ry;
        for (let px = x0; px <= x1; px++) {
          const nx = ((px + 0.5 - OX) / K - s.cx) / s.rx;
          if (nx * nx + ny * ny <= 1.0) own[py * SW + px] = s.i;
        }
      }
    }
    const byIdx = {};
    for (const s of list) byIdx[s.i] = s;
    const chestS = list.find((q) => q.name === 'chest');
    const neckX = chestS ? chestS.cx + 2.6 : null;   // where the head meets the chest

    // pass 2: colour
    for (let py = 0; py < SH; py++) {
      for (let px = 0; px < SW; px++) {
        const k = py * SW + px;
        const o = own[k];
        if (o < 0) continue;
        const s = byIdx[o];
        const lx = (px + 0.5 - OX) / K, ly = (py + 0.5 - OY) / K;
        const nx = (lx - s.cx) / s.rx, ny = (ly - s.cy) / s.ry;
        const pal = furPal(look.fur || 'dourado', s.st.charred);
        let shade = -(nx * 0.35 + ny * 0.85);
        let col;
        const name = s.name;
        const far = name === 'legFF' || name === 'legBF';
        // fur pattern
        let base = pal.base, light = pal.light, dark = pal.dark;
        let isWhite = false;
        if (pattern === 'faixa' && (name === 'belly' || name === 'butt') && lx > -6.5 && lx < 1.5) isWhite = true;
        else if (pattern === 'manchas' && !LEGS[name] && hash2(Math.floor((lx + 30) / 4), Math.floor((ly + 30) / 4), seed) < 0.33) isWhite = true;
        else if (pattern === 'panda' && (name === 'chest' || name === 'belly')) isWhite = true;
        if (isWhite && !s.st.charred) { const w = furPal('branco', 0); base = w.base; light = w.light; dark = w.dark; }
        if (pattern === 'panda' && (name === 'head' || name === 'butt' || name === 'ears' || LEGS[name]) && !s.st.charred) {
          const b = furPal('preto', 0);
          if (!(name === 'head' && nx > 0.3 && ny > -0.4)) { base = b.base; light = b.light; dark = b.dark; }
        }
        const under = ny > 0.38 && (name === 'belly' || name === 'chest' || name === 'head' || name === 'butt' || name === 'cheeks');
        if (under) { base = pal.under; light = pal.underLight; dark = pal.underDark; shade += 0.2; }
        if (shade > 0.42) col = light; else if (shade < -0.3) col = dark; else col = base;
        if (pattern === 'ruao' && hash2(px, py, seed) < 0.22 && !under) col = mix(col, WHITE, 0.55);
        if (pattern === 'agouti' && hash2(px, py, seed + 3) < 0.28 && !under) col = mix(col, BLACK, 0.3);
        if (s.st.charred === 1 && hash2(px, py, 7) < 0.3) col = [40, 32, 28];
        if (s.st.charred === 2 && hash2(px, py, 9) < 0.08) col = [255, 120, 30];
        // clothes are painted on the part under them, so they move, jiggle and fly off with it;
        // positions are measured from the part's own (jiggling) centre
        const rx = lx - s.cx;
        const nearOwner = (idx) => own[k - 1] === idx || own[k + 1] === idx || own[k - SW] === idx || own[k + SW] === idx;
        let worn = false;
        if (outfit === 'camiseta') {
          // a T-shirt: the chest and the front of the belly, short sleeves, a hem, a collar and a stripe
          const torso = name === 'chest' || (name === 'belly' && rx > -4.4);
          const sleeve = (name === 'legFN' || name === 'legFF') && ly < -2.5;
          if (torso || sleeve) {
            worn = true;
            col = tone(clothRGB, shade);
            if (name === 'belly' && rx < -3.7) col = clothDark;
            else if (sleeve && ly > -3.0) col = clothDark;
            else if (torso && Math.abs(ly - (s.cy - HR.Ham.BASE[name].cy) + 9.3) < 0.5) col = mix(col, WHITE, 0.6);
            if (name === 'chest' && nearOwner(IDX.head)) col = mix(clothRGB, WHITE, 0.65);
          }
        } else if (outfit === 'colete') {
          // a vest over the back, with a darker trim along its edge
          if ((name === 'chest' || (name === 'belly' && rx > -5.6)) && ny < 0.3) {
            worn = true;
            col = tone(clothRGB, shade);
            if (ny > 0.1 || (name === 'belly' && rx < -4.9) || (name === 'chest' && nearOwner(IDX.head))) col = clothDark;
          }
        }
        if (LEGS[name]) {
          // boots cover the lower half of the leg: a light cuff, the boot, a dark sole
          if (look.boots && ly > -2.9) { worn = true; col = ly > -0.25 ? mix(bootRGB, BLACK, 0.5) : ly < -2.4 ? mix(bootRGB, WHITE, 0.35) : tone(bootRGB, shade); }
          else if (ly > -1.1) col = [236, 150, 160];
        }
        if (worn && s.st.charred) col = mix(col, [40, 32, 28], 0.35 * s.st.charred);
        if (name === 'ears' && nx > -0.35 && nx < 0.45 && ny > -0.4 && ny < 0.5) col = [230, 140, 150];
        if (name === 'tail') col = [236, 160, 170];
        if (bloody > 0.02) {
          const b1 = hash2(Math.floor((lx + 40) / 2.2), Math.floor((ly + 40) / 2.2), 503);
          if (b1 < bloody * 0.42 || hash2(px, py, 501) < bloody * 0.1) col = mix(col, b1 < bloody * 0.18 ? DRED : RED, 0.7);
        }
        if (far) col = mix(col, BLACK, 0.22);
        // outline against empty pixels or against parts behind (for legs, cheeks, ears)
        let edge = false;
        const nb = [k - 1, k + 1, k - SW, k + SW];
        for (let q = 0; q < 4; q++) {
          const n = nb[q];
          const nxp = q === 0 ? px - 1 : q === 1 ? px + 1 : px, nyp = q === 2 ? py - 1 : q === 3 ? py + 1 : py;
          if (nxp < 0 || nxp >= SW || nyp < 0 || nyp >= SH || own[n] < 0) { edge = true; break; }
          if ((LEGS[name] || name === 'cheeks' || name === 'ears' || name === 'head') && own[n] < o && own[n] !== IDX.cheeks && !(name === 'head' && own[n] === IDX.chest)) { edge = true; break; }
        }
        if (edge) col = mix(col, BLACK, s.st.charred === 2 ? 0.3 : 0.55);
        d[k * 4] = col[0]; d[k * 4 + 1] = col[1]; d[k * 4 + 2] = col[2]; d[k * 4 + 3] = 255;
      }
    }

    // drawing helpers, all in base units: put = one base pixel (a K×K block), dot = one fine pixel,
    // disk = a round blob, seg = a thin line (whiskers, scratches stay fine on bigger models)
    const setPx = (X, Y, rgb, a) => {
      if (X < 0 || Y < 0 || X >= SW || Y >= SH) return;
      const k = (Y * SW + X) * 4;
      if (a !== undefined && a < 1 && d[k + 3]) { const m = mix([d[k], d[k + 1], d[k + 2]], rgb, a); d[k] = m[0]; d[k + 1] = m[1]; d[k + 2] = m[2]; return; }
      d[k] = rgb[0]; d[k + 1] = rgb[1]; d[k + 2] = rgb[2]; d[k + 3] = 255;
    };
    const put = (x, y, rgb, a) => {
      const cx = Math.round(x - 0.5), cy = Math.round(y - 0.5);
      const X0 = OX + Math.round(cx * K), X1 = Math.max(X0 + 1, OX + Math.round((cx + 1) * K));
      const Y0 = OY + Math.round(cy * K), Y1 = Math.max(Y0 + 1, OY + Math.round((cy + 1) * K));
      for (let Y = Y0; Y < Y1; Y++) for (let X = X0; X < X1; X++) setPx(X, Y, rgb, a);
    };
    const dot = (x, y, rgb, a) => setPx(Math.floor(OX + x * K), Math.floor(OY + y * K), rgb, a);
    const disk = (x, y, r, rgb, a) => {
      r *= K;
      const X = OX + x * K, Y = OY + y * K;
      for (let yy = Math.floor(Y - r); yy <= Math.ceil(Y + r); yy++) for (let xx = Math.floor(X - r); xx <= Math.ceil(X + r); xx++) {
        const dx = xx + 0.5 - X, dy = yy + 0.5 - Y;
        if (dx * dx + dy * dy <= r * r) setPx(xx, yy, rgb, a);
      }
    };
    const seg = (x0, y0, x1, y1, rgb, a, th) => {
      th = th || 1;
      const X0 = OX + x0 * K, Y0 = OY + y0 * K, X1 = OX + x1 * K, Y1 = OY + y1 * K;
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(X1 - X0), Math.abs(Y1 - Y0))));
      const seen = new Set();
      for (let i = 0; i <= n; i++) {
        const X = Math.floor(X0 + (X1 - X0) * i / n), Y = Math.floor(Y0 + (Y1 - Y0) * i / n);
        for (let u = 0; u < th; u++) for (let t = 0; t < th; t++) { const q = (Y + u) * SW + X + t; if (!seen.has(q)) { seen.add(q); setPx(X + t, Y + u, rgb, a); } }
      }
    };
    const LINE = K >= 1.75 ? 2 : 1;   // eyelids, X eyes and scratches thicken a little on the biggest models
    const ownerAt = (x, y) => { const X = Math.floor(OX + x * K), Y = Math.floor(OY + y * K); if (X < 0 || Y < 0 || X >= SW || Y >= SH) return -1; return own[Y * SW + X]; };

    // wounds: gashes open onto fat, meat and bone; blood runs down the fur below them
    const run = (x, y, len, salt) => {   // a trickle of fine pixels down the fur, stopping at the outline
      let X = Math.floor(OX + x * K), Y = Math.floor(OY + y * K);
      const n = Math.round(len * K);
      for (let i = 0; i < n; i++) {
        Y++;
        if (hash2(X, Y, salt) < 0.16) X += hash2(Y, X, salt) < 0.5 ? -1 : 1;
        if (X < 0 || X >= SW || Y >= SH || own[Y * SW + X] < 0) break;
        setPx(X, Y, i >= n - 2 || i % 4 === 3 ? DRED : RED, 0.92);
      }
    };
    for (const s of list) {
      for (let mi = 0; mi < s.st.marks.length; mi++) {
        const m = s.st.marks[mi];
        const mx = s.cx + m.x * s.rx * 0.72, my = s.cy + m.y * s.ry * 0.72;
        if (ownerAt(mx, my) !== s.i) continue;
        const sz = m.s || 1, salt = seed + mi * 31 + s.i * 7;
        switch (m.k) {
          case 0: seg(mx - 0.5, my + 1.5, mx + sz + 0.5, my - sz + 0.5, RED, undefined, LINE); run(mx + sz * 0.5, my, 1.5 + sz, salt); break;
          case 1:
            if (sz === 1) { put(mx, my, GUTS); put(mx + 1, my, RED); put(mx, my - 1, PINK); put(mx + 1, my + 1, MEAT); run(mx + 0.5, my + 1, 3, salt); }
            else {
              const rx = sz, ry = sz - 0.5;
              for (let yy = -sz + 1; yy <= sz - 1; yy++) for (let xx = -sz; xx <= sz; xx++) {
                const e = xx * xx / (rx * rx) + yy * yy / (ry * ry);
                if (e > 1.05 || ownerAt(mx + xx, my + yy) !== s.i) continue;
                // skin rim with a line of yellow fat on top; inside, striated meat, dark at the core
                put(mx + xx, my + yy, e > 0.62 ? (yy < 0 ? FAT : PINK) : e > 0.22 ? ((xx + yy) & 1 ? MEAT : RED) : GUTS);
              }
              if (sz >= 3) { put(mx, my - 1, BONE); put(mx + 1, my - 1, BONE); put(mx + 2, my, BONE); put(mx + 1, my, MARROW); }
              for (let k = 0; k < sz; k++) run(mx - sz + 1 + k * 1.4, my + sz - 1, 3 + sz * 2 + hash2(k, mi, seed) * 5, salt + k);
            }
            break;
          case 2: put(mx, my, GUTS); if (sz > 1) { put(mx + 1, my, DRED); put(mx, my + 1, RED); put(mx - 1, my, MEAT); } run(mx + 0.5, my + 1, 2 + sz * 2.5, salt); break;
          case 3: for (let yy = -1; yy <= 1; yy++) for (let xx = -sz; xx <= sz; xx++) if (ownerAt(mx + xx, my + yy) === s.i && hash2(xx, yy, m.x * 100 | 0) < 0.8) put(mx + xx, my + yy, CHAR); if (sz > 1) { put(mx, my, [255, 110, 30]); put(mx + 1, my - 1, [255, 190, 60]); } if (sz > 2) put(mx - 1, my, MEAT); break;
          case 4: for (let yy = 0; yy <= sz; yy++) for (let xx = -sz; xx <= sz; xx++) if (ownerAt(mx + xx, my + yy) === s.i) put(mx + xx, my + yy, (xx + yy) & 1 ? BRUISE : [90, 50, 110], 0.6); break;
          case 5: put(mx, my, RED); put(mx + 1, my - 1, BONE); put(mx + 2, my - 2, BONE); put(mx + 2, my - 3, WHITE); put(mx + 1, my, MARROW); run(mx + 0.5, my + 1, 4, salt); break;
        }
      }
    }

    // stumps where a part is gone but its parent is still there: a cross-section, not a red dot
    if (!only) {
      const P = h.body.parts;
      const ox = h.body.halved ? HR.Ham.HALF_BASE : 0;
      for (const name in ATTACH) {
        if (!P[name].gone || P[PARENT[name]].gone) continue;
        if (name === 'butt' && P.belly.gone) continue;
        const [ax, ay, r] = ATTACH[name];
        const cx = ax + ox, cy = ay;
        if (name === 'belly') {
          // the halved hamster: ragged meat, ribs every few rows, the spine on top, guts bulging out below
          for (let yy = -5; yy <= 4; yy++) {
            const xx = cx - 1 + (hash2(yy, 3, seed) < 0.5 ? 0 : -1);
            put(xx - 1, cy + yy, GUTS); put(xx, cy + yy, yy & 1 ? MEAT : RED); put(xx + 1, cy + yy, yy % 3 === 0 ? BONE : PINK);
          }
          put(cx - 1, cy - 4, BONE); put(cx, cy - 4, BONE); put(cx - 1, cy - 3, MARROW); put(cx, cy - 3, BONE); put(cx, cy - 2, WHITE);
          disk(cx - 1.6, cy + 3, 1.7, PINK); disk(cx - 2.1, cy + 3.4, 0.9, MEAT); dot(cx - 1.3, cy + 2.3, [255, 176, 190]);
          for (let k = 0; k < 3; k++) run(cx - 2 + k * 0.7, cy + 4, 4 + k * 2.5, seed + 90 + k);
          continue;
        }
        const sx = Math.round(cx - 0.5) + 0.5, sy = Math.round(cy - 0.5) + 0.5;
        if (r < 1.7) { disk(sx, sy, r * 1.1, PINK); disk(sx, sy, r * 0.75, MEAT); dot(sx, sy, BONE); }   // a paw, the tail, an ear
        else {
          // fat ring, raw meat with dark striations, the bone (or spine) with its marrow
          disk(sx, sy, r * 1.08, FAT); disk(sx, sy, r * 0.92, PINK); disk(sx, sy, r * 0.8, MEAT);
          for (let a = 0; a < 6; a++) seg(sx, sy, sx + Math.cos(a * 1.05 + seed) * r * 0.76, sy + Math.sin(a * 1.05 + seed) * r * 0.76, DRED);
          disk(sx, sy, r * 0.38, BONE); disk(sx, sy, r * 0.2, MARROW);
        }
        run(sx, sy + r * 0.6, 3 + r * 2, seed + IDX[name]);
      }
    }

    // face
    const P2 = h.body.parts;
    if (!P2.head.gone && (!only || only.head)) {
      const hs = list.find((s) => s.name === 'head');
      if (hs) {
        const ex = hs.cx + 1.6, ey = hs.cy - 1.6;
        const ecx = Math.round(ex - 0.5) + 1, ecy = Math.round(ey - 0.5) + 1;   // eye centre (corner of its 2×2 cells)
        const eyeC = hex((Spr.EYES.find((e) => e.id === look.eye) || Spr.EYES[0]).c);
        if (h.dead) {
          const cx = ecx - 0.5, cy = ecy - 0.5;
          seg(cx - 1, cy - 1, cx + 1, cy + 1, BLACK, undefined, LINE); seg(cx + 1, cy - 1, cx - 1, cy + 1, BLACK, undefined, LINE);
        } else if (h.body.eye === 0) {
          if (h.anim && h.anim.blink < 0) seg(ecx - 1.5, ecy - 0.5, ecx + 0.5, ecy - 0.5, BLACK, undefined, LINE);
          else if (h.stunT > 0) { put(ex, ey, eyeC); put(ex - 1, ey - 1, eyeC); put(ex + 1, ey + 1, eyeC); put(ex + 1, ey - 1, WHITE); }
          else {
            // an eye of D×D sprite pixels on the pixel grid (2 at 1×, 3 at 1.25–1.5×, 4 at 1.75–2× with
            // rounded corners), a white glint at its top left
            const D = Math.round(2 * K), r2 = (D / 2) * (D / 2) + 0.3;
            const X0 = Math.round(OX + ecx * K - D / 2), Y0 = Math.round(OY + ecy * K - D / 2);
            for (let yy = 0; yy < D; yy++) for (let xx = 0; xx < D; xx++) {
              const dx = xx + 0.5 - D / 2, dy = yy + 0.5 - D / 2;
              if (D < 4 || dx * dx + dy * dy <= r2) setPx(X0 + xx, Y0 + yy, eyeC);
            }
            const g = D >= 4 ? 1 : 0;
            setPx(X0 + g, Y0 + g, WHITE);
            if (D >= 3) setPx(X0 + D - 1 - g, Y0 + D - 1 - g, mix(eyeC, WHITE, 0.3));   // a faint second glint
          }
        } else {
          put(ex, ey, DRED); put(ex + 1, ey, DRED); put(ex, ey + 1, RED); put(ex + 1, ey + 1, DRED);
          if (h.body.eye === 1) {
            const sw = h.jig ? h.jig.cheeks.x * 0.8 : 0;
            put(ex + 1, ey + 2, RED); put(ex + 1 + sw * 0.3, ey + 3, RED);
            put(ex + 1 + sw, ey + 4, WHITE); put(ex + 2 + sw, ey + 4, WHITE); put(ex + 1 + sw, ey + 5, WHITE); put(ex + 2 + sw, ey + 5, eyeC);
          } else { put(ex, ey + 2, RED); put(ex, ey + 3, RED); }
        }
        // nose, teeth, whiskers
        const nxp = hs.cx + hs.rx - 0.2, nyp = hs.cy - 0.4;
        put(nxp, nyp, [232, 120, 140]); put(nxp - 1, nyp, [210, 100, 120]);
        const open = h.anim && h.anim.bite > 0.08;
        const ty = nyp + 2 + (open ? 1 : 0);
        if (h.body.teeth < 2) { put(nxp - 1, ty, WHITE); put(nxp - 1, ty + 1, WHITE); }
        if (h.body.teeth < 1) { put(nxp - 2, ty, [236, 236, 228]); put(nxp - 2, ty + 1, [236, 236, 228]); }
        else if (h.body.teeth === 1) put(nxp - 2, ty, RED);
        if (open) { put(nxp - 1, nyp + 1, DRED); put(nxp - 2, nyp + 1, DRED); }
        const wc = [235, 230, 222];
        seg(nxp + 1, nyp - 0.3, nxp + 4.6, nyp - 1.4, wc, 0.55);
        seg(nxp + 1, nyp + 0.85, nxp + 4.6, nyp + 2, wc, 0.55);
        if (K >= 1.5) seg(nxp + 1, nyp + 0.3, nxp + 4.8, nyp + 0.35, wc, 0.45);
      }
    }

    // ---- clothes worn over the body: the cape, the scarf's knot and loose end, the tutu, vest buttons
    if (!only) {
      const flow = HR.clamp(Math.abs(h.vx || 0) / 110, 0, 1), t = (h.anim && h.anim.t) || 0;
      const P3 = h.body.parts;
      if (outfit === 'capa' && chestS) {
        // over the back from the neck to the bum, then hanging down behind (standing) or streaming out (running)
        const lining = mix(clothRGB, BLACK, 0.55);
        const backS = list.find((q) => q.name === 'butt') || list.find((q) => q.name === 'belly') || chestS;
        const xFront = chestS.cx + 2.2, xBack = backS.cx - backS.rx * 0.8;
        const X0 = Math.floor(OX + xBack * K), X1 = Math.ceil(OX + xFront * K);
        let backTop = null, neckTop = null;
        for (let X = X0; X <= X1; X++) {
          let yt = -1;
          for (let Y = 0; Y < SH; Y++) { const ow = own[Y * SW + X]; if (ow === IDX.chest || ow === IDX.belly || ow === IDX.butt) { yt = Y; break; } }
          if (yt < 0) continue;
          const u = HR.clamp((xFront - (X + 0.5 - OX) / K) / (xFront - xBack), 0, 1);   // 0 at the neck, 1 at the back
          const lift = Math.round(flow * u * 1.6 * K + Math.sin(t * 11 + u * 5) * flow * 0.5 * K);
          const th = Math.max(3, Math.round((2.6 + u * 2.6) * K)), top = yt - 1 - lift - (u < 0.12 ? Math.round(1.2 * K) : 0);   // thicker towards the back, a little collar at the neck
          for (let Y = top; Y < top + th; Y++) setPx(X, Y, Y === top ? clothLite : Y === top + th - 1 ? lining : clothRGB);
          if (backTop === null) backTop = top;
          neckTop = top;
        }
        if (backTop !== null) {
          const cols = Math.round((2.4 + flow * 8) * K);
          for (let i = 1; i <= cols; i++) {
            const d = i / K;
            const top = backTop + Math.round(((1 - flow) * d * 1.2 - flow * d * 0.25 + Math.sin(t * 13 - d * 1.3) * flow * 1.0) * K);
            const len = Math.max(3, Math.round(((1 - flow) * (9 - d * 0.6) + flow * (4.6 - d * 0.18)) * K));
            for (let Y = top; Y < top + len; Y++) setPx(X0 - i, Y, Y === top ? clothLite : Y === top + len - 1 ? lining : clothRGB);
          }
        }
        if (neckTop !== null) { setPx(X1, neckTop + 1, [244, 206, 80]); setPx(X1 - 1, neckTop + 1, [190, 150, 40]); }   // the clasp
      }
      if (outfit === 'cachecol' && neckX !== null && !P3.head.gone) {
        // a thick striped band wrapped round the neck, a bit fatter than the neck itself
        const NX0 = Math.floor(OX + (neckX - 1.5) * K), NX1 = Math.ceil(OX + (neckX + 1.5) * K);
        for (let X = NX0; X <= NX1; X++) {
          let yt = -1, yb = -1;
          for (let Y = 0; Y < SH; Y++) { const ow = own[Y * SW + X]; if (ow === IDX.chest || ow === IDX.head) { if (yt < 0) yt = Y; yb = Y; } }
          if (yt < 0) continue;
          yt = Math.max(yt, Math.floor(OY + -13.2 * K)) - 1; yb = Math.min(yb, Math.ceil(OY + -4.2 * K)) + 1;
          for (let Y = yt; Y <= yb; Y++) {
            const bx = (X + 0.5 - OX) / K, by = (Y + 0.5 - OY) / K;
            let c2 = (Math.floor((by + bx * 0.7 + 40) / 1.5) & 1) ? clothRGB : stripeRGB;
            if (X === NX0 || X === NX1 || Y === yt || Y === yb) c2 = mix(c2, BLACK, 0.35);
            else if (X === NX0 + 1) c2 = mix(c2, WHITE, 0.2);
            setPx(X, Y, c2);
          }
        }
        // the knot under the chin and the loose end: resting on the chest when still, streaming back when running
        const kx = neckX + 0.6, ky = chestS.cy + 1.6;
        const a = (112 + flow * 58 + Math.sin(t * 14) * flow * 10) * Math.PI / 180;
        const len = 4.6;
        for (let d = 0; d <= len; d += 0.5 / K) {
          disk(kx + Math.cos(a) * d, ky + Math.sin(a) * d, 1.0, (Math.floor(d / 1.5) & 1) ? stripeRGB : clothRGB);
        }
        const ex = kx + Math.cos(a) * len, ey = ky + Math.sin(a) * len;
        for (let f = -1; f <= 1; f++) seg(ex + f * 0.6 * Math.sin(a), ey - f * 0.6 * Math.cos(a), ex + f * 0.6 * Math.sin(a) + Math.cos(a) * 1.2, ey - f * 0.6 * Math.cos(a) + Math.sin(a) * 1.2, clothDark);
        disk(kx, ky, 1.25, clothRGB); disk(kx - 0.3, ky - 0.3, 0.55, mix(clothRGB, WHITE, 0.35));
      }
      if (outfit === 'tutu' && !P3.belly.gone) {
        // a tutu is a ring of tulle round the waist; on a hamster on all fours the waist stands upright,
        // so seen from the side the ring is a vertical frill: a satin band across the body, tulle fanning
        // out above the back and below the belly, ruffled along its edges
        const bs = list.find((q) => q.name === 'belly');
        const x0 = bs.cx - 2, yc = bs.cy - 0.8;
        const yTop = yc - 10.8, yBot = -0.4;   // the lower frill is squashed short by the floor
        const pinks = [[255, 160, 210], [255, 196, 230], [240, 112, 178]], band = [206, 60, 134], bandLite = [236, 104, 170];
        let bodyTop = null, bodyBot = null;   // the body's outline in the waist column, for the satin band
        const BX = Math.round(OX + x0 * K);
        for (let Y = 0; Y < SH; Y++) if (own[Y * SW + BX] === IDX.belly || own[Y * SW + BX] === IDX.butt) { if (bodyTop === null) bodyTop = Y; bodyBot = Y; }
        for (let Y = Math.floor(OY + yTop * K); Y <= Math.ceil(OY + yBot * K); Y++) {
          const by = (Y + 0.5 - OY) / K;
          const span = by < yc ? yc - yTop : yBot - yc;
          const u = Math.min(1, Math.abs(by - yc) / span);
          let half = 1.7 + 3.3 * Math.pow(u, 1.1) + 0.55 * Math.sin(by * 2.4);
          if (u > 0.85) half *= Math.sqrt(Math.max(0, 1 - ((u - 0.85) / 0.15) ** 2));   // rounded tips
          for (let X = Math.floor(OX + (x0 - half) * K); X <= Math.ceil(OX + (x0 + half) * K); X++) {
            const bx = (X + 0.5 - OX) / K, dx = bx - x0;
            if (Math.abs(dx) > half) continue;
            const onBody = bodyTop !== null && Y >= bodyTop && Y <= bodyBot;
            let c2;
            if (onBody && Math.abs(dx) < 0.75) c2 = dx < -0.2 ? bandLite : band;   // the satin waistband
            else {
              // layers of tulle: an inner (shaded) layer near the body, fold lines fanning out to the tips
              const fold = Math.floor((dx / Math.max(1, half)) * 3.2 + 10) & 1;
              c2 = u < 0.35 && !onBody ? pinks[fold ? 0 : 2] : pinks[fold ? 1 : 0];
            }
            if (Math.abs(dx) > half - 0.55) c2 = pinks[2];                         // ruffled edge
            if (hash2(X, Y, 61) < 0.07) c2 = [255, 244, 250];                      // sparkles
            setPx(X, Y, c2);
          }
        }
      }
      if (outfit === 'colete' && chestS) {
        // two buttons down the front edge
        const by = chestS.cy + chestS.ry * 0.14;
        for (const bx of [chestS.cx + 2.1, chestS.cx - 0.6]) { put(bx, by, [240, 200, 70]); dot(bx - 0.25, by - 0.25, [255, 236, 150]); }
      }
    }

    c.ctx.putImageData(img, 0, 0);
    // hats and glasses drawn with canvas primitives on top
    if (!only || only.head) drawHat(c.ctx, h, list);
    if (!only || only.head) drawGlasses(c.ctx, h, list);
    return c.cv;
  };

  // a rectangle in base units (hats, glasses, clothes), snapped to the sprite's pixel grid
  function px(ctx, x, y, w, hh, col) {
    const cx = Math.round(x - 0.5), cy = Math.round(y - 0.5);
    const X0 = OX + Math.round(cx * K), Y0 = OY + Math.round(cy * K);
    const X1 = OX + Math.round((cx + w) * K), Y1 = OY + Math.round((cy + hh) * K);
    ctx.fillStyle = col; ctx.fillRect(X0, Y0, Math.max(1, X1 - X0), Math.max(1, Y1 - Y0));
  }

  function drawHat(ctx, h, list) {
    const look = h.look || {};
    if (!look.hat || look.hat === 'none' || h.body.parts.head.gone || h.hatOff) return;
    const hs = list.find((s) => s.name === 'head');
    if (!hs) return;
    const x = hs.cx - 1, y = hs.cy - hs.ry + 0.5;   // top of the head
    const cl = Spr.CLOTH[look.cloth || 0], cl2 = Spr.CLOTH[((look.cloth || 0) + 2) % Spr.CLOTH.length];
    switch (look.hat) {
      case 'cartola': px(ctx, x - 6, y - 1, 12, 1, '#16161a'); px(ctx, x - 3.5, y - 9, 7, 8, '#22222a'); px(ctx, x - 3.5, y - 9, 1, 8, '#3a3a46'); px(ctx, x - 3.5, y - 3, 7, 1, cl); break;
      case 'bone': px(ctx, x - 4, y - 4, 8, 3, cl); px(ctx, x - 3, y - 5, 6, 1, cl); px(ctx, x + 3, y - 1, 5, 1, cl2); px(ctx, x - 1, y - 6, 2, 1, cl2); px(ctx, x - 4, y - 4, 8, 1, '#ffffff44'); break;
      case 'gorro': px(ctx, x - 4.5, y - 4, 9, 4, cl); for (let i = 0; i < 9; i += 2) px(ctx, x - 4.5 + i, y - 1, 1, 1, cl2); px(ctx, x - 3, y - 5, 6, 1, cl); px(ctx, x - 1, y - 7, 2, 2, '#f4f4f4'); break;
      case 'coroa': px(ctx, x - 4, y - 3, 8, 3, '#f2c232'); px(ctx, x - 4, y - 5, 1, 2, '#f2c232'); px(ctx, x - 0.5, y - 6, 1, 3, '#f2c232'); px(ctx, x + 3, y - 5, 1, 2, '#f2c232'); px(ctx, x - 1, y - 2, 2, 1, '#e0343f'); px(ctx, x - 4, y - 3, 8, 1, '#fff2a6'); break;
      case 'viking': px(ctx, x - 4.5, y - 4, 9, 4, '#9aa3ad'); px(ctx, x - 4.5, y - 1, 9, 1, '#6b737c'); px(ctx, x - 7, y - 6, 2, 3, '#f1ead8'); px(ctx, x - 6, y - 7, 1, 1, '#f1ead8'); px(ctx, x + 5, y - 6, 2, 3, '#f1ead8'); px(ctx, x + 5, y - 7, 1, 1, '#f1ead8'); px(ctx, x - 0.5, y - 4, 1, 4, '#c8ced5'); break;
      case 'helice': {
        px(ctx, x - 4, y - 3, 8, 3, '#e04848'); px(ctx, x - 4, y - 3, 3, 3, '#3f7fe0'); px(ctx, x + 1, y - 3, 3, 3, '#f2c232');
        px(ctx, x - 0.5, y - 5, 1, 2, '#333');
        const a = Math.sin(((h.anim && h.anim.t) || 0) * 25);
        px(ctx, x - 5 * Math.abs(a) - 0.5, y - 6, Math.max(1, Math.round(10 * Math.abs(a))), 1, '#50c878');
        break;
      }
      case 'chef': px(ctx, x - 3.5, y - 2, 7, 2, '#f4f4f4'); px(ctx, x - 4.5, y - 8, 9, 6, '#ffffff'); px(ctx, x - 5, y - 7, 1, 3, '#ffffff'); px(ctx, x + 4.5, y - 7, 1, 3, '#ffffff'); px(ctx, x - 3, y - 9, 6, 1, '#ffffff'); px(ctx, x - 3.5, y - 3, 7, 1, '#d9d9d9'); break;
      case 'cone': for (let i = 0; i < 8; i++) { const w = Math.max(1, Math.round(7 - i * 0.85)); px(ctx, x - w / 2, y - 1 - i, w, 1, i % 3 === 0 ? cl2 : cl); } px(ctx, x - 0.5, y - 10, 2, 2, '#f2c232'); break;
    }
  }

  function drawGlasses(ctx, h, list) {
    const look = h.look || {};
    if (!look.glasses || look.glasses === 'none' || h.body.parts.head.gone) return;
    const hs = list.find((s) => s.name === 'head');
    if (!hs) return;
    const ex = hs.cx + 1.6, ey = hs.cy - 1.6;
    if (look.glasses === 'escuros') { px(ctx, ex - 1.5, ey - 1, 5, 3, '#121216'); px(ctx, ex - 1, ey - 1, 2, 1, '#5a6ba8'); px(ctx, ex - 5, ey - 1, 4, 1, '#121216'); }
    else if (look.glasses === 'monoculo') { ctx.fillStyle = '#e2b53a'; for (const [dx, dy] of [[-2, -1], [-2, 0], [-2, 1], [2, -1], [2, 0], [2, 1], [-1, -2], [0, -2], [1, -2], [-1, 2], [0, 2], [1, 2]]) px(ctx, ex + 0.5 + dx, ey + 0.5 + dy, 1, 1, '#e2b53a'); px(ctx, ex - 1, ey + 3, 1, 3, '#e2b53a'); }
    else if (look.glasses === 'redondos') { for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) px(ctx, ex + 0.5 + dx, ey + 0.5 + dy, 1, 1, '#2b2b2b'); px(ctx, ex - 5, ey, 3, 1, '#2b2b2b'); }
  }

  // A cropped snapshot of some parts (for gibs). Returns {cv, ox, oy} where (ox,oy) is the
  // offset from the parts' centroid to the canvas top-left.
  Spr.partsSnapshot = function (look, name, removed, extra) {
    const body = HR.Damage.newBody();
    const only = {};
    for (const r of removed) { only[r.part] = 1; const st = body.parts[r.part]; st.charred = r.state.charred; st.broken = r.state.broken; st.marks = r.state.marks; }
    for (const k of HR.Damage.ORDER) if (!only[k]) body.parts[k].gone = true;
    const fake = { id: -1, name: name || 'x', look, body, cheeks: (extra && extra.cheeks) || 0, fat: 0, jig: null, anim: { t: 0, run: 0, blink: 1 }, loco: { mode: 'run' }, dead: extra && extra.dead, hatOff: extra && extra.hatOff };
    const tmp = canvasFor('__gib');
    Spr.render(fake, { target: tmp, only });
    // crop
    const d = tmp.img.data;
    let x0 = SW, y0 = SH, x1 = -1, y1 = -1;
    const id = tmp.ctx.getImageData(0, 0, SW, SH).data;
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) if (id[(y * SW + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const w = x1 - x0 + 1, hh = y1 - y0 + 1;
    const cv = Spr.newCanvas(w, hh);
    cv.getContext('2d').drawImage(tmp.cv, x0, y0, w, hh, 0, 0, w, hh);
    // add a raw red edge where it was cut
    const cx = cv.getContext('2d');
    cx.fillStyle = '#b8102c';
    const n = removed[0].part, e = Math.max(1, Math.round(K));
    if (n.startsWith('leg')) cx.fillRect(0, 0, w, e);
    else if (n === 'belly') cx.fillRect(w - e, 0, e, hh);
    else if (n === 'head') cx.fillRect(0, hh - 2 * e, Math.min(4 * e, w), 2 * e);
    void d;
    return { cv, w, h: hh, lx: x0 - OX + w / 2, ly: y0 - OY + hh / 2 };
  };

  // Standalone hat sprite (it flies off when the head goes).
  Spr.hatSnapshot = function (look) {
    if (!look || !look.hat || look.hat === 'none') return null;
    const cv = Spr.newCanvas(SW, SH);
    const ctx = cv.getContext('2d');
    drawHat(ctx, { look, body: HR.Damage.newBody(), anim: { t: 0 } }, [{ name: 'head', cx: HR.Ham.BASE.head.cx, cy: HR.Ham.BASE.head.cy, rx: 6.5, ry: 6 }]);
    const id = ctx.getImageData(0, 0, SW, SH).data;
    let x0 = SW, y0 = SH, x1 = -1, y1 = -1;
    for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) if (id[(y * SW + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const w = x1 - x0 + 1, hh = y1 - y0 + 1;
    const out = Spr.newCanvas(w, hh);
    out.getContext('2d').drawImage(cv, x0, y0, w, hh, 0, 0, w, hh);
    return { cv: out, w, h: hh };
  };
  Spr.setScale(HR.Ham.K);

  Spr.drawAlmond = function (ctx, x, y, t) {
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = '#7a4a24'; ctx.fillRect(x - 3, y - 4, 7, 4); ctx.fillRect(x - 2, y - 5, 5, 1); ctx.fillRect(x - 2, y, 5, 1);
    ctx.fillStyle = '#c4874a'; ctx.fillRect(x - 2, y - 4, 5, 3); ctx.fillRect(x - 1, y - 5, 3, 1);
    ctx.fillStyle = '#e9b27a'; ctx.fillRect(x - 1, y - 4, 2, 1);
    if (t !== undefined && Math.sin(t * 4) > 0.85) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 2, y - 6, 1, 1); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
