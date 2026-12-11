// Hamsterrível — input: keyboard, mouse, gamepad and touch → one input frame per sim tick.
// Held states plus press counters (edges survive dropped network packets).
(function (root) {
  'use strict';
  const HR = root.HR;

  const Input = HR.Input = {
    keys: {}, held: { left: false, right: false, up: false, down: false, jump: false, bite: false, grab: false },
    n: { jump: 0, bite: 0, grab: 0, up: 0, click: 0, rot: 0 }, seq: 0,
    cursor: { x: 0, y: 0, moved: false }, mouse: { x: 0, y: 0, inside: false },
    placeMode: false, usingTouch: false, enabled: true,
    touch: { stick: null, sx: 0, sy: 0, ax: 0, ay: 0, btn: {} },
    pad: { prev: [] }, onPause: null, onAny: null,
  };

  const MAP = {
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    Space: 'jump', KeyJ: 'bite', KeyZ: 'bite', KeyK: 'grab', KeyX: 'grab',
  };

  function press(name) {
    if (!Input.enabled) return;
    if (name === 'jump') Input.n.jump++;
    else if (name === 'bite') Input.n.bite++;
    else if (name === 'grab') Input.n.grab++;
    else if (name === 'up') { Input.n.up++; Input.n.jump++; }
  }

  Input.init = function (canvas) {
    Input.canvas = canvas;
    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (Input.onAny) Input.onAny();
      if (e.code === 'Escape' || e.code === 'KeyP') { if (Input.onPause) Input.onPause(); return; }
      const a = MAP[e.code];
      if (Input.placeMode) {
        if (e.code === 'KeyR' || e.code === 'KeyQ') { Input.n.rot++; e.preventDefault(); return; }
        if (e.code === 'Enter') { Input.n.click++; e.preventDefault(); return; }
      }
      if (!a) return;
      e.preventDefault();
      if (!Input.keys[e.code]) { Input.keys[e.code] = true; if (!Input.held[a]) press(a); Input.held[a] = true; if (a === 'up') Input.held.jump = true; }
    });
    addEventListener('keyup', (e) => {
      const a = MAP[e.code];
      if (!a) return;
      Input.keys[e.code] = false;
      // keep the action held if another key of the same action is still down
      const still = Object.keys(MAP).some((k) => MAP[k] === a && Input.keys[k]);
      if (!still) Input.held[a] = false;
      if (a === 'up' || a === 'jump') Input.held.jump = Object.keys(MAP).some((k) => (MAP[k] === 'jump' || MAP[k] === 'up') && Input.keys[k]);
    });
    addEventListener('blur', () => { Input.keys = {}; for (const k in Input.held) Input.held[k] = false; });

    canvas.addEventListener('mousemove', (e) => { Input.mouse.x = e.clientX; Input.mouse.y = e.clientY; Input.mouse.inside = true; Input.cursor.moved = 'mouse'; });
    canvas.addEventListener('mouseleave', () => { Input.mouse.inside = false; });
    canvas.addEventListener('mousedown', (e) => {
      if (Input.onAny) Input.onAny();
      Input.mouse.x = e.clientX; Input.mouse.y = e.clientY; Input.cursor.moved = 'mouse';
      if (e.button === 2) Input.n.rot++; else Input.n.click++;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { if (Input.placeMode) { Input.n.rot++; e.preventDefault(); } }, { passive: false });

    // touch on the canvas: in placement mode, the finger is the cursor
    canvas.addEventListener('touchstart', (e) => {
      Input.usingTouch = true; document.body.classList.add('touch');
      if (Input.onAny) Input.onAny();
      if (Input.placeMode && e.touches.length) { const t = e.touches[0]; Input.mouse.x = t.clientX; Input.mouse.y = t.clientY; Input.cursor.moved = 'mouse'; }
    }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      if (Input.placeMode && e.touches.length) { const t = e.touches[0]; Input.mouse.x = t.clientX; Input.mouse.y = t.clientY; Input.cursor.moved = 'mouse'; }
    }, { passive: true });
    buildTouch();
    // phones and tablets get the on-screen controls from the start, not after a first tap
    const mm = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
    const touchOn = () => { if (!Input.usingTouch) { Input.usingTouch = true; document.body.classList.add('touch'); } };
    if (mm('(pointer: coarse)') || (navigator.maxTouchPoints > 0 && !mm('(pointer: fine)'))) touchOn();
    window.addEventListener('touchstart', touchOn, { capture: true, passive: true });
  };

  // ---- on-screen touch controls ---------------------------------------------------------------
  function buildTouch() {
    const wrap = document.createElement('div');
    wrap.id = 'touch';
    wrap.innerHTML = '<div id="tzone"></div><div id="tstick"><div id="tknob"></div></div>' +
      '<div id="tbtns"><button data-b="grab" class="tb tb-grab">AGARRAR</button><button data-b="bite" class="tb tb-bite">MORDER</button><button data-b="jump" class="tb tb-jump">PULAR</button></div>' +
      '<div id="tplace"><button data-p="rot" class="tb">GIRAR</button><button data-p="ok" class="tb tb-jump">COLOCAR</button></div>';
    document.body.appendChild(wrap);
    const zone = wrap.querySelector('#tzone'), stick = wrap.querySelector('#tstick'), knob = wrap.querySelector('#tknob');
    const T = Input.touch;
    const R = 46;
    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      Input.usingTouch = true; document.body.classList.add('touch');
      const t = e.changedTouches[0];
      T.stick = t.identifier; T.sx = t.clientX; T.sy = t.clientY; T.ax = 0; T.ay = 0;
      stick.style.display = 'block'; stick.style.left = (t.clientX - R) + 'px'; stick.style.top = (t.clientY - R) + 'px';
      knob.style.transform = 'translate(0px,0px)';
    }, { passive: false });
    const move = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== T.stick) continue;
        e.preventDefault();
        let dx = t.clientX - T.sx, dy = t.clientY - T.sy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        const wasUp = T.ay < -0.6;
        T.ax = dx / R; T.ay = dy / R;
        if (!wasUp && T.ay < -0.6) Input.n.up++;
        knob.style.transform = `translate(${dx}px,${dy}px)`;
      }
    };
    zone.addEventListener('touchmove', move, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) if (t.identifier === T.stick) { T.stick = null; T.ax = 0; T.ay = 0; stick.style.display = 'none'; }
    };
    zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);
    for (const b of wrap.querySelectorAll('[data-b]')) {
      const name = b.dataset.b;
      b.addEventListener('touchstart', (e) => { e.preventDefault(); if (Input.placeMode) { if (name === 'jump') Input.n.click++; else if (name === 'grab') Input.n.rot++; return; } T.btn[name] = true; press(name); b.classList.add('on'); }, { passive: false });
      const up = (e) => { e.preventDefault(); T.btn[name] = false; b.classList.remove('on'); };
      b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up, { passive: false });
    }
    for (const b of wrap.querySelectorAll('[data-p]')) {
      b.addEventListener('touchstart', (e) => { e.preventDefault(); if (b.dataset.p === 'rot') Input.n.rot++; else Input.n.click++; }, { passive: false });
    }
  }

  // ---- gamepad --------------------------------------------------------------------------------
  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp) return null;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const prev = Input.pad.prev;
    const edge = (i) => b(i) && !prev[i];
    const ax = Math.abs(gp.axes[0]) > 0.2 ? gp.axes[0] : (b(15) ? 1 : b(14) ? -1 : 0);
    const ay = Math.abs(gp.axes[1]) > 0.2 ? gp.axes[1] : (b(13) ? 1 : b(12) ? -1 : 0);
    if (Input.placeMode) { if (edge(0)) Input.n.click++; if (edge(1) || edge(2)) Input.n.rot++; }
    else {
      if (edge(0)) Input.n.jump++;
      if (edge(2)) Input.n.bite++;
      if (edge(1)) Input.n.grab++;
      if (edge(3)) Input.n.up++;
    }
    if (edge(9) && Input.onPause) Input.onPause();
    if (ay < -0.6 && !(Input.pad.wasUp)) Input.n.up++;
    Input.pad.wasUp = ay < -0.6;
    const any = gp.buttons.some((x) => x.pressed) || Math.abs(ax) > 0.3 || Math.abs(ay) > 0.3;
    if (any && Input.onAny) Input.onAny();
    Input.pad.prev = gp.buttons.map((x) => x.pressed);
    return { ax, ay, jump: b(0), bite: b(2), grab: b(1), down: ay > 0.6 };
  }

  // Build this tick's frame. dt is used to move the placement cursor with sticks/keys.
  Input.frame = function (dt) {
    const H = Input.held, T = Input.touch;
    const pad = pollPad();
    let mx = (H.right ? 1 : 0) - (H.left ? 1 : 0);
    let my = (H.down ? 1 : 0) - (H.up ? 1 : 0);
    if (T.stick !== null) { mx = Math.abs(T.ax) > 0.22 ? T.ax : 0; my = Math.abs(T.ay) > 0.3 ? T.ay : 0; }
    if (pad && (Math.abs(pad.ax) > 0.2 || Math.abs(pad.ay) > 0.2)) { mx = pad.ax; my = pad.ay; }
    // placement cursor
    if (HR.Render && HR.Render.canvas) {
      if (Input.cursor.moved === 'mouse') {
        const w = HR.Render.screenToWorld(Input.mouse.x, Input.mouse.y);
        Input.cursor.x = w.x; Input.cursor.y = w.y;
      }
      if (Input.placeMode && (mx || my)) { Input.cursor.moved = 'stick'; Input.cursor.x += mx * 200 * dt; Input.cursor.y += my * 200 * dt; }
    }
    if (!Input.enabled) { mx = 0; my = 0; }
    const f = {
      mx: Input.placeMode ? 0 : HR.clamp(mx, -1, 1), my: HR.clamp(my, -1, 1),
      jump: !Input.placeMode && (H.jump || !!T.btn.jump || !!(pad && pad.jump)),
      bite: H.bite || !!T.btn.bite || !!(pad && pad.bite),
      grab: H.grab || !!T.btn.grab || !!(pad && pad.grab),
      up: my < -0.6, down: H.down || my > 0.6 || !!(pad && pad.down),
      nJump: Input.n.jump, nBite: Input.n.bite, nGrab: Input.n.grab, nUp: Input.n.up,
      cx: Math.round(Input.cursor.x), cy: Math.round(Input.cursor.y), nClick: Input.n.click, nRot: Input.n.rot,
      seq: ++Input.seq,
    };
    if (!Input.enabled) { f.jump = f.bite = f.grab = f.down = false; }
    return f;
  };

  Input.setPlaceMode = function (on) {
    Input.placeMode = !!on;
    document.body.classList.toggle('placing', !!on);
  };
})(typeof window !== 'undefined' ? window : globalThis);
