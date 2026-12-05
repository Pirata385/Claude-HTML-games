// Main loop: runs the simulation for as many steps as the speed asks (within a frame budget),
// renders the current scale into a low-resolution pixel framebuffer, and handles input.
(function () {
  const PR = window.PR;
  const canvas = document.getElementById('view');
  const ctx = canvas.getContext('2d');
  const buf = document.createElement('canvas'), bctx = buf.getContext('2d');
  let PX = 1; // CSS pixels per art pixel
  let fbA, fbB;
  const mapLayer = { fb: null, key: '', camKey: '', k: 0, row: 0, changed: 0 }; // cached HD map terrain
  const cam = new PR.Camera();
  const state = {
    world: null, speed: 100000, overlay: { kind: 'terrain' }, clouds: true, follow: false, targeting: null,
    selCell: -1, selDeme: null, selSpecies: null, selElement: 'Fe', box: new PR.molecular.Box(), hits: [], effRate: 0, lastMap: 0,
    mapDirty: true, spin: 0, mw: PR.micro.create(), selAgent: null, clock: 0,
  };
  PR.state = state; PR.cam = cam;

  // HD pixel art: one art pixel per CSS pixel (2×2 only on very large screens, to keep the frame
  // rate); the canvas backing store follows devicePixelRatio and is upscaled nearest-neighbour.
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = window.innerHeight;
    PX = w * h > 2.4e6 ? 2 : 1;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const fw = Math.ceil(w / PX), fh = Math.ceil(h / PX);
    if (!fbA || fbA.w !== fw || fbA.h !== fh) { fbA = new PR.pix.FB(fw, fh); fbB = new PR.pix.FB(fw, fh); mapLayer.fb = new PR.pix.FB(fw, fh); mapLayer.key = ''; buf.width = fw; buf.height = fh; state.box.key = ''; }
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 150));
  if (window.visualViewport) visualViewport.addEventListener('resize', resize);
  document.addEventListener('fullscreenchange', () => setTimeout(resize, 50));
  resize();

  // ---------- world lifecycle ----------
  function startWorld(world) {
    state.world = world; state.selCell = -1; state.selDeme = null; state.selSpecies = null; state.box.key = '';
    world._relief = null; state.mapDirty = true;
    world.onNote = (n) => PR.ui.toast(n);
    cam.z = matchMedia('(max-width: 820px), (max-height: 500px)').matches ? 0.8 : 0.3; cam.lon = 0; cam.lat = 12; // phones open on the globe
    PR.ui.onWorld(world);
    history.replaceState(null, '', '?seed=' + encodeURIComponent(world.seed));
  }
  PR.main = {
    newWorld(seed) { startWorld(PR.world.create(seed)); },
    startWorld,
    trigger(type, cell, params) { const ev = PR.events.trigger(state.world, type, cell, params); state.mapDirty = true; return ev; },
    focusCell(i) { cam.setFromCell(i); if (cam.z < 1.3) cam.z = 1.45; },
    focusDeme(d) { // zoom so one individual is ~70 px across
      state.selDeme = d; state.selSpecies = d.sp; state.selCell = d.cell; cam.setFromCell(d.cell);
      cam.z = PR.clamp(2 + Math.log10((d.ph.size / 70) / 2) / Math.log10(2.5e-9), 2.02, 2.93);
    },
    setZoom(z) { cam.z = PR.clamp(z, 0, 4); },
    track(a) { state.mw.track = a; },
    watchFirstLife() { // jump to the birthplace of life and zoom down to the first cells
      const w = state.world; if (!w || !w.firstLife) return;
      if (state.speed > 1 / 365.25 || state.speed === Infinity) PR.ui.setSpeed(1 / 8766); // one hour per second
      // the birthplace, or if life has moved on, a thriving population nearby
      let cell = w.firstLife.cell;
      const L = w.life;
      if (L && !L.demes.some((d) => d.cell === cell && d.B > 1e7)) {
        let best = null, bs = -Infinity;
        for (const d of L.demes) { if (d.B < 1e6) continue; const sc = Math.log10(d.B) - PR.events.cellDistanceKm(w, cell, d.cell) / 1500; if (sc > bs) { bs = sc; best = d; } }
        if (best) cell = best.cell;
      }
      cam.setFromCell(cell); cam.ox = 0; cam.oy = 0; state.selCell = cell;
      cam.z = 2 + Math.log10((1e-6 / 45) / 2) / Math.log10(2.5e-9); // a 1 µm cell ≈ 45 px
      PR.ui.syncZoom();
    },
    sunHeightAt, localDaylight,
    view() { return { w: fbA.w, h: fbA.h, px: PX }; },
    animTime() { return animT; },
  };

  // ---------- simulation stepping ----------
  let lastT = performance.now(), simDebt = 0;
  function simulate(dtReal) {
    const w = state.world; if (!w || state.speed === 0) { state.effRate = 0; return; }
    state.lastRun = state.speed;
    // at high speeds the planet gets more of each frame (the views stay fluid enough at ~30 fps)
    const budget = state.speed >= 1e6 ? 26 : 13, t0 = performance.now();
    // Long steps when the player asks for speed: ~10 planet steps per second of real time are
    // enough, up to 1 Myr per step (each model integrates or counts events per step).
    w.stepCap = state.speed === Infinity ? 1e6 : PR.clamp(state.speed / 10, 2e4, 1e6);
    const measured = (yrs) => { state.effRate = state.effRate > 0 ? state.effRate * 0.9 + 0.1 * yrs / dtReal : yrs / dtReal; };
    if (state.speed === Infinity) {
      let yrs = 0;
      while (performance.now() - t0 < budget) yrs += PR.world.tick(w, 1e12);
      measured(yrs);
    } else {
      simDebt = Math.min(simDebt + state.speed * dtReal, Math.max(0.02, state.speed * 0.25));
      let yrs = 0;
      // the planet model ticks once at least ~4 days have built up; slower speeds just accumulate
      const minStep = Math.min(0.01, state.speed * 0.5);
      while (simDebt >= minStep && simDebt > 1e-9 && performance.now() - t0 < budget) { const d = PR.world.tick(w, simDebt); simDebt -= d; yrs += d; }
      // can't keep up: carry at most one frame's worth, so time never piles up into a long jump
      if (performance.now() - t0 >= budget) simDebt = Math.min(simDebt, state.speed * dtReal);
      if (state.speed < 1e3) state.effRate = state.speed; else measured(yrs); // show the real rate
    }
    state.clock = w.age + simDebt; // the fine clock, including time not yet handed to the planet
    if (state.follow && w.life && w.life.favorite) {
      let best = null;
      for (const d of w.life.demes) if (PR.life.isFavClade(w.life, d.sp) && (!best || d.B > best.B)) best = d;
      if (best && best.cell !== cam.cell()) { const tl = cam.lon, ta = cam.lat; cam.setFromCell(best.cell); const nl = cam.lon, na = cam.lat; let dl = ((nl - tl + 540) % 360) - 180; cam.lon = tl + dl * 0.15; cam.lat = ta + (na - ta) * 0.15; }
    }
  }

  // ---------- rendering ----------
  function renderBand(fb, band, t) {
    const w = state.world;
    if (band === 0) {
      fb.clear(0xff070505);
      if (cam.z < 0.5) {
        PR.astro.system(fb, w, PR.clamp(cam.z / 0.5, 0, 1), t, cam.lon + state.spin);
      } else {
        PR.astro.starfield(fb, 7, cam.lon * 0.3, 0);
        const r = cam.globeRadius(fb);
        PR.astro.globe(fb, w, fb.w / 2, fb.h / 2, r, cam.lon + state.spin, cam.lat, t, { clouds: state.clouds, k: Math.max(1, Math.ceil(r / 330)), sun: sunDirection() });
      }
    } else if (band === 1) {
      drawMap(fb, t);
    } else if (band === 2) {
      state.hits = [];
      const mpp = cam.mpp();
      PR.micro.sync(state.mw, w, cam.cell(), fb.w * mpp, fb.h * mpp, mpp, cam.ox, cam.oy);
      PR.organisms.scene(fb, w, { cell: cam.cell(), mpp, ox: cam.ox, oy: cam.oy }, t, state.hits, state.mw);
    } else {
      drawMolecules(fb, t);
    }
  }


  // ---------- the planet's day ----------
  // Sub-solar point from the fine clock: the planet turns once per day (planet.day hours) and its
  // tilt swings the sun north and south over the year. Only shown when time runs slowly enough to
  // see it (at most a couple of days per second); faster, light is the daily average.
  function sunDirection() {
    const sp = state.speed > 0 ? state.speed : (state.lastRun || 1e5); // paused: keep the look of the last speed
    const w = state.world; if (!w || sp > 2 / 365.25 || sp === Infinity) return null;
    const p = w.planet, hours = state.clock * 8766, rot = (hours / p.day) % 1;
    const yearFrac = (state.clock / p.year) % 1;
    const dec = p.tilt * Math.sin(yearFrac * Math.PI * 2) * Math.PI / 180, lon = (180 - rot * 360) * Math.PI / 180;
    return { dec, lon, x: Math.cos(dec) * Math.cos(lon), y: Math.sin(dec), z: Math.cos(dec) * Math.sin(lon) };
  }
  function sunHeightAt(latDeg, lonDeg) { // sine of the sun's elevation, or null when days are averaged
    const s = sunDirection(); if (!s) return null;
    const la = latDeg * Math.PI / 180, lo = lonDeg * Math.PI / 180;
    return Math.sin(la) * Math.sin(s.dec) + Math.cos(la) * Math.cos(s.dec) * Math.cos(lo - s.lon);
  }
  function nightShade(fb, w, cx, cy, pp) {
    const s = sunDirection(); if (!s) return;
    const { W, H } = PR.planet, S = PR.mapView.S, k = 3, BAY = PR.pix.BAYER, px = fb.px;
    // sun elevation = sin(lat)·sin(dec) + cos(lat)·cos(dec)·cos(lon − subsolar lon): per column once
    const cosCol = new Float32Array(Math.ceil(fb.w / k) + 1);
    for (let x = 0, j = 0; x < fb.w; x += k, j++) cosCol[j] = Math.cos((((cx + (x - fb.w / 2) / pp) / S) * 360 / W - 180) * Math.PI / 180 - s.lon);
    const sd = Math.sin(s.dec), cd = Math.cos(s.dec);
    for (let y = 0; y < fb.h; y += k) {
      const lat = 90 - ((cy + (y - fb.h / 2) / pp) / S) * 180 / H; if (lat < -90 || lat > 90) continue;
      const la = lat * Math.PI / 180, a1 = Math.sin(la) * sd, a2 = Math.cos(la) * cd;
      for (let x = 0, j = 0; x < fb.w; x += k, j++) {
        const e = a1 + a2 * cosCol[j];
        if (e > 0.12) continue;
        const dark = e < -0.12 ? 0.28 : 0.28 + (e + 0.12) / 0.24 * 0.72; // twilight band, dithered
        for (let yy = y; yy < Math.min(y + k, fb.h); yy++) for (let xx = x; xx < Math.min(x + k, fb.w); xx++) {
          const i = yy * fb.w + xx;
          px[i] = PR.pix.shade(px[i], BAY[(yy & 3) * 4 + (xx & 3)] * 0.12 + dark);
        }
      }
    }
  }
  function localDaylight() {
    const e = sunHeightAt(cam.lat, cam.lon);
    return e === null ? 0.7 : PR.clamp(e * 1.6 + 0.15, 0, 1);
  }

  // texture column for each screen column (wrapping east–west), computed once per frame
  let colBuf = new Int32Array(0);
  function colIndex(w, cx, pp, DW, k = 1) {
    if (colBuf.length < w) colBuf = new Int32Array(w);
    for (let x = 0; x < w; x += k) { let u = Math.floor(cx + (x + 0.5 - w / 2) / pp) % DW; if (u < 0) u += DW; colBuf[x] = u; }
    return colBuf;
  }
  function drawMap(fb, t) {
    const w = state.world, { W, H } = PR.planet, S = PR.mapView.S, DW = PR.mapView.DW, DH = PR.mapView.DH;
    const ppc = cam.ppc(fb), pp = ppc / S; // screen px per detail texel
    const tex = w._detail;
    const cx = (cam.lon + 180) / 360 * DW, cy = (90 - cam.lat) / 180 * DH;
    fb.clear(0xff05060c);
    if (pp < 1.3) { // whole planet: the stored texture is already finer than the screen
      const ucol = colIndex(fb.w, cx, pp, DW), px = fb.px, fw = fb.w;
      for (let y = 0; y < fb.h; y++) {
        const v = Math.floor(cy + (y + 0.5 - fb.h / 2) / pp);
        if (v < 0 || v >= DH) continue;
        const row = v * DW, o = y * fw;
        for (let x = 0; x < fw; x++) px[o + x] = tex[row + ucol[x]];
      }
    } else { // zoomed in: HD relief, cached; coarse while the camera moves, refined when it rests
      const L = mapLayer, now = performance.now();
      const camKey = [cam.lon.toFixed(6), cam.lat.toFixed(6), ppc.toFixed(4), fb.w, fb.h].join();
      const view = { cx, cy, pp, ppc };
      if (camKey !== L.camKey) {
        L.camKey = camKey; L.changed = now; L.k = 3; L.row = 0; L.stamp = w._detailStamp;
        PR.mapView.renderHD(w, L.fb, view, 3, 0, fb.h);
      } else if ((L.k === 3 && now - L.changed > 140) || (L.k === 1 && L.stamp !== w._detailStamp && L.row >= fb.h)) {
        L.k = 2; L.row = 0; L.stamp = w._detailStamp; // start a full-resolution pass
      }
      if (L.k === 2) { // progressive: a band of rows per frame
        const rows = Math.ceil(fb.h / 6);
        PR.mapView.renderHD(w, L.fb, view, 1, L.row, Math.min(fb.h, L.row + rows));
        L.row += rows; if (L.row >= fb.h) L.k = 1;
      }
      fb.copy(L.fb);
    }
    const toScreen = (gx, gy) => { // grid coordinates (cells) → screen
      let dx = gx * S - cx; dx -= Math.round(dx / DW) * DW;
      return [fb.w / 2 + dx * pp, fb.h / 2 + (gy * S - cy) * pp];
    };
    // clouds
    if (state.clouds && ppc < 90) { // clouds drift with the winds, dithered, with soft shadows below
      const drift = t * 0.06, BAY = PR.pix.BAYER, k = 2, px = fb.px, fw = fb.w, ctex = w._clouds;
      const ucl = colIndex(fw, cx + drift * S, pp, DW, k);
      for (let y = 0; y < fb.h && ctex; y += k) {
        const v = Math.floor(cy + (y - fb.h / 2) / pp); if (v < 0 || v >= DH) continue;
        const crow = v * DW;
        for (let x = 0; x < fw; x += k) {
          const cb = ctex[crow + ucl[x]];
          if (cb === 0) continue;
          const a = Math.min(0.85, cb / 255);
          for (let yy = y; yy < Math.min(y + k, fb.h); yy++) for (let xx = x; xx < Math.min(x + k, fw); xx++) {
            const i = yy * fw + xx;
            if (BAY[(yy & 3) * 4 + (xx & 3)] < a) px[i] = a > 0.6 ? 0xfff6f6f6 : 0xffd8dde2;
            else if (BAY[((yy + 2) & 3) * 4 + ((xx + 3) & 3)] < a * 0.4) px[i] = PR.pix.shade(px[i], 0.8); // shadow
          }
        }
      }
    }
    nightShade(fb, w, cx, cy, pp);
    // life markers when zoomed in
    const L = w.life;
    if (L && ppc > 7) {
      for (const d of L.demes) {
        const k = PR.hash01(d.id, 1, 2), j = PR.hash01(d.id, 3, 4);
        const [sx, sy] = toScreen((d.cell % W) + 0.15 + 0.7 * k, Math.floor(d.cell / W) + 0.15 + 0.7 * j);
        if (sx < -4 || sy < -4 || sx > fb.w + 4 || sy > fb.h + 4) continue;
        const col = PR.organisms.bodyColor(w, d.g, d.ph);
        const s = PR.clamp(Math.log10(d.B) / 3, 1, 4) * Math.min(1.6, ppc / 30);
        fb.disc(sx, sy, s, PR.pix.shade(col, 0.5)); fb.disc(sx, sy, Math.max(0.6, s - 1), col);
        if (PR.life.isFavClade(L, d.sp)) fb.ring(sx, sy, s + 2, 0xff4ad2ff);
      }
    }
    // volcanoes
    if (ppc > 5) for (let i = 0; i < PR.planet.N; i++) if (w.volcano[i] > 0.6) {
      const [sx, sy] = toScreen((i % W) + 0.5, Math.floor(i / W) + 0.5);
      if (sx < 0 || sy < 0 || sx > fb.w || sy > fb.h) continue;
      fb.poly([[sx, sy - 3], [sx - 3, sy + 2], [sx + 3, sy + 2]], 0xff3a3a46); fb.set(sx, sy - 3, 0xff2a8aff);
    }
    // selection
    if (state.selCell >= 0) {
      const [sx, sy] = toScreen(state.selCell % W, Math.floor(state.selCell / W));
      const sz = ppc;
      fb.line(sx, sy, sx + sz, sy, 0xffffffff); fb.line(sx, sy + sz, sx + sz, sy + sz, 0xffffffff);
      fb.line(sx, sy, sx, sy + sz, 0xffffffff); fb.line(sx + sz, sy, sx + sz, sy + sz, 0xffffffff);
    }
    // crosshair at centre when deep in
    if (ppc > 150) { const c = 0x80ffffff; fb.line(fb.w / 2 - 4, fb.h / 2, fb.w / 2 + 4, fb.h / 2, c); fb.line(fb.w / 2, fb.h / 2 - 4, fb.w / 2, fb.h / 2 + 4, c); }
  }

  function drawMolecules(fb, t) {
    const w = state.world, cell = cam.cell(), scale = cam.pmpp();
    const key = cell + ':' + fb.w + 'x' + fb.h;
    if (state.box.key !== key) { state.box.fill(w, cell, fb.w, fb.h, 20); state.box.key = key; state.boxScale = 20; PR.ui.refreshSoon(); }
    if (state.speed > 0) for (let k = 0; k < 2; k++) state.box.step(1); // frozen while paused
    fb.clear(w.height[cell] < 0 ? 0xff1c1408 : 0xff0c0a08);
    // render at the current zoom: the box is periodic so it tiles
    drawBox(fb, scale);
  }
  function drawBox(fb, s) {
    const box = state.box, at = box.atoms, P = PR.pix;
    const Wb = box.W, Hb = box.H;
    const cx = fb.w / 2, cy = fb.h / 2;
    const nx = Math.ceil(fb.w * s / Wb) + 1, ny = Math.ceil(fb.h * s / Hb) + 1;
    for (let iy = -Math.ceil(ny / 2); iy <= Math.ceil(ny / 2); iy++) for (let ix = -Math.ceil(nx / 2); ix <= Math.ceil(nx / 2); ix++) {
      const offX = ix * Wb - (box.W / 2) + cam.mx, offY = iy * Hb - (box.H / 2) + cam.my;
      for (const b of box.bonds) {
        const A = at[b.i], B = at[b.j];
        let dx = B.x - A.x, dy = B.y - A.y; if (Math.abs(dx) > Wb / 2 || Math.abs(dy) > Hb / 2) continue;
        const x0 = cx + (A.x + offX) / s, y0 = cy + (A.y + offY) / s;
        if (x0 < -40 || y0 < -40 || x0 > fb.w + 40 || y0 > fb.h + 40) continue;
        const x1 = x0 + dx / s, y1 = y0 + dy / s;
        if (b.order === 1) fb.line(x0, y0, x1, y1, 0xffb0a8a0);
        else { const l = Math.hypot(dx, dy) || 1, px = -dy / l * 1.5, py = dx / l * 1.5; for (let k = 0; k < b.order; k++) { const m = k - (b.order - 1) / 2; fb.line(x0 + px * m, y0 + py * m, x1 + px * m, y1 + py * m, 0xffb0a8a0); } }
      }
      for (const a of at) {
        const x = cx + (a.x + offX) / s, y = cy + (a.y + offY) / s, r = Math.max(1.2, a.el.rcov / s * 0.55);
        if (x < -r || y < -r || x > fb.w + r || y > fb.h + r) continue;
        const c = P.hex(a.el.color);
        fb.disc(x, y, r + 0.8, P.shade(c, 0.4)); fb.disc(x, y, r, c);
        fb.disc(x - r * 0.35, y - r * 0.35, Math.max(0.6, r * 0.3), P.mix(c, 0xffffffff, 0.65));
        if (r > 6) fb.text(a.el.sym, x - a.el.sym.length * 2 + 1, y - 2, a.el.sym === 'H' || a.el.sym === 'He' ? 0xff303030 : 0xfff4f4f4);
      }
    }
  }

  function render(t) {
    const w = state.world; if (!w) return;
    const now = performance.now();
    // rebuild the surface texture twice a second while time runs (not while paused)
    if (state.mapDirty || (now - state.lastMap > 500 && w.age !== state.lastMapAge)) {
      PR.mapView.build(w, state.overlay); state.lastMap = now; state.mapDirty = false; state.lastMapAge = w.age;
    }
    const bl = cam.blend();
    renderBand(fbA, bl.a, t);
    if (bl.b >= 0) {
      renderBand(fbB, bl.b, t);
      const tt = PR.clamp(bl.t, 0, 1), a = fbA.px, b = fbB.px, mix = PR.pix.mix;
      for (let i = 0; i < a.length; i++) a[i] = mix(a[i], b[i], tt);
    }
    bctx.putImageData(fbA.img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, canvas.width, canvas.height);
  }

  // ---------- input ----------
  let drag = null, pinch = null, moved = 0, lastTap = null;
  const pointers = new Map();
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) { const [p, q] = [...pointers.values()]; pinch = { d: Math.hypot(p.x - q.x, p.y - q.y), z: cam.z }; drag = null; }
    else { drag = { x: e.clientX, y: e.clientY }; moved = 0; }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) { hover(e); return; }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [p, q] = [...pointers.values()];
      cam.z = PR.clamp(pinch.z + Math.log2(Math.hypot(p.x - q.x, p.y - q.y) / pinch.d) * 0.35, 0, 4); PR.ui.syncZoom(); return;
    }
    if (!drag) return;
    const dx = (e.clientX - drag.x) / PX, dy = (e.clientY - drag.y) / PX;
    moved += Math.abs(dx) + Math.abs(dy);
    drag = { x: e.clientX, y: e.clientY };
    canvas.classList.add('dragging');
    pan(dx, dy);
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    canvas.classList.remove('dragging');
    if (pointers.size < 2) pinch = null;
    const tol = e.pointerType === 'touch' ? 10 : 3;
    if (drag && moved < tol && e.type === 'pointerup') {
      const now = performance.now();
      if (e.pointerType === 'touch' && lastTap && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
        zoomAt(0.25, e.clientX / PX, e.clientY / PX); lastTap = null; // double-tap: zoom in here
      } else { click(e); lastTap = { t: now, x: e.clientX, y: e.clientY }; }
    }
    drag = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const dz = -Math.sign(e.deltaY) * Math.min(0.12, Math.abs(e.deltaY) * 0.0012);
    zoomAt(dz, e.clientX / PX, e.clientY / PX);
  }, { passive: false });
  canvas.addEventListener('dblclick', (e) => zoomAt(0.25, e.clientX / PX, e.clientY / PX));

  function zoomAt(dz, sx, sy) {
    const before = screenToCell(sx, sy);
    cam.z = PR.clamp(cam.z + dz, 0, 4);
    // keep the point under the cursor in place on the map
    if (cam.z >= 1 && cam.z < 2 && before) {
      const ppc = cam.ppc(fbA);
      cam.lon = before.lon - (sx - fbA.w / 2) / ppc * 360 / PR.planet.W;
      cam.lat = PR.clamp(before.lat + (sy - fbA.h / 2) / ppc * 180 / PR.planet.H, -89, 89);
    }
    PR.ui.syncZoom();
  }

  function pan(dx, dy) {
    const b = cam.z < 1 ? 0 : cam.z < 2 ? 1 : cam.z < 3 ? 2 : 3;
    if (b === 0) { const r = cam.globeRadius(fbA); cam.lon -= dx / r * 57; cam.lat = PR.clamp(cam.lat + dy / r * 57, -85, 85); }
    else if (b === 1) { const ppc = cam.ppc(fbA); cam.lon -= dx / ppc * 360 / PR.planet.W; cam.lat = PR.clamp(cam.lat + dy / ppc * 180 / PR.planet.H, -89, 89); }
    else if (b === 2) { cam.ox -= dx * cam.mpp(); cam.oy -= dy * cam.mpp(); }
    else { cam.mx += dx * cam.pmpp(); cam.my += dy * cam.pmpp(); }
    cam.lon = ((cam.lon + 540) % 360) - 180;
  }

  // screen (art pixels) → lat/lon (globe or map); null if off the planet
  function screenToCell(sx, sy) {
    const w = state.world; if (!w) return null;
    if (cam.z >= 0.5 && cam.z < 1) {
      const r = cam.globeRadius(fbA), nx = (sx - fbA.w / 2) / r, ny = -(sy - fbA.h / 2) / r;
      if (nx * nx + ny * ny > 1) return null;
      const nz = Math.sqrt(1 - nx * nx - ny * ny);
      const lat0 = cam.lat * Math.PI / 180, lon0 = (cam.lon + state.spin) * Math.PI / 180;
      const yy = ny * Math.cos(lat0) + nz * Math.sin(lat0), zz = -ny * Math.sin(lat0) + nz * Math.cos(lat0);
      const wx = zz * Math.cos(lon0) - nx * Math.sin(lon0), wz = zz * Math.sin(lon0) + nx * Math.cos(lon0);
      const lat = Math.asin(yy) * 180 / Math.PI, lon = Math.atan2(wz, wx) * 180 / Math.PI;
      return { lat, lon, cell: latLonCell(lat, lon) };
    }
    if (cam.z >= 1 && cam.z < 2) {
      const ppc = cam.ppc(fbA);
      const lon = ((cam.lon + (sx - fbA.w / 2) / ppc * 360 / PR.planet.W + 540) % 360) - 180;
      const lat = cam.lat - (sy - fbA.h / 2) / ppc * 180 / PR.planet.H;
      if (lat < -90 || lat > 90) return null;
      return { lat, lon, cell: latLonCell(lat, lon) };
    }
    return null;
  }
  function latLonCell(lat, lon) {
    const { W, H } = PR.planet;
    const x = Math.floor((lon + 180) / 360 * W), y = PR.clamp(Math.floor((90 - lat) / 180 * H), 0, H - 1);
    return y * W + ((x % W) + W) % W;
  }

  function click(e) {
    const sx = e.clientX / PX, sy = e.clientY / PX;
    if (state.targeting) {
      const c = screenToCell(sx, sy) || { cell: cam.cell() };
      PR.ui.fireTarget(c.cell);
      return;
    }
    if (cam.z >= 2 && cam.z < 3) {
      let best = null, bd = Infinity;
      for (const h of state.hits) { const d = Math.hypot(h.x - sx, h.y - sy); if (d < h.r + 3 && d < bd) { bd = d; best = h; } }
      const deme = best && state.world.life ? state.world.life.demes.find((d) => d.id === best.agent.demeId) : null;
      if (best && deme) { state.selAgent = best.agent; state.selDeme = deme; state.selSpecies = deme.sp; state.selCell = deme.cell; PR.ui.show('inspect'); PR.ui.refresh(); }
      else { state.selCell = cam.cell(); state.selDeme = null; PR.ui.show('inspect'); PR.ui.refresh(); }
      return;
    }
    if (cam.z >= 3) { state.selCell = cam.cell(); state.selDeme = null; PR.ui.show('inspect'); PR.ui.refresh(); return; }
    const c = screenToCell(sx, sy);
    if (c) { state.selCell = c.cell; state.selDeme = null; PR.ui.show('inspect'); PR.ui.refresh(); }
  }
  function hover(e) {
    const c = screenToCell(e.clientX / PX, e.clientY / PX);
    PR.ui.hover(c, state.targeting);
  }

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.key === ' ') { e.preventDefault(); PR.ui.togglePause(); }
    else if (e.key === '+' || e.key === '=') { cam.z = PR.clamp(cam.z + 0.08, 0, 4); PR.ui.syncZoom(); }
    else if (e.key === '-' || e.key === '_') { cam.z = PR.clamp(cam.z - 0.08, 0, 4); PR.ui.syncZoom(); }
    else if (e.key === 'Escape') PR.ui.cancelTarget();
    else if (e.key === 'f' || e.key === 'F') PR.ui.toggleFullscreen();
    else if (e.key.startsWith('Arrow')) {
      const d = 12; pan(e.key === 'ArrowLeft' ? d : e.key === 'ArrowRight' ? -d : 0, e.key === 'ArrowUp' ? d : e.key === 'ArrowDown' ? -d : 0);
    }
  });

  // ---------- frame ----------
  let animT = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    // the animation clock stops when time is paused: atoms, cells, smoke and clouds freeze too
    const running = state.speed > 0;
    if (running) animT += dt;
    const t = animT;
    if (state.world) {
      simulate(dt);
      if (running && cam.z < 1 && !drag && !state.targeting && !sunDirection()) cam.lon = ((cam.lon + dt * 4 + 540) % 360) - 180; // slow axial spin
      if (cam.z > 1.94 && cam.z < 3.06) { // the micro world runs on the same clock as the planet
        const rate = state.speed === Infinity ? state.effRate : state.speed;
        PR.micro.step(state.mw, state.world, rate * dt * 3.15576e7, state.speed ? dt : 0, localDaylight());
        const a = state.mw.track;
        if (a && a.stage !== 'dead') { const [dx, dy] = PR.micro.rel(state.mw, a, cam.ox, cam.oy); const f = Math.min(1, dt * 5); cam.ox += dx * f; cam.oy += dy * f; }
      }
      render(t);
      PR.ui.tick(dt);
    }
    requestAnimationFrame(frame);
  }

  PR.ui.init(state, cam);
  requestAnimationFrame(frame);
})();
