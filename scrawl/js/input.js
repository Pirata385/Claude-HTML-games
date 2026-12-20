// Scrawl — unified input: keyboard and mouse, gamepad, and the on-screen touch sticks all
// feed one action state that the game reads each frame.
(function () {
  'use strict';
  const G = window.G;

  const BIND = {
    left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
    jump: ['Space', 'KeyW', 'ArrowUp'], interact: ['KeyE'], grimoire: ['Tab'], inventory: ['KeyI'], map: ['KeyM'],
    codex: ['KeyC'], pause: ['Escape', 'KeyP'], melee: ['KeyF'], slot1: ['Digit1'], slot2: ['Digit2'], slot3: ['Digit3'], slot4: ['Digit4'],
    next: ['KeyQ'], cast: [],
  };

  const I = (G.Input = {
    keys: {}, pressedKeys: {}, mouse: { x: 0, y: 0, down: [false, false, false], pressed: [false, false, false], moved: false },
    wheel: 0, aimMode: 'mouse', padAim: 0, padIndex: -1, pad: null, prevPad: {}, touch: null, blocked: false,
    // the frame's actions
    a: { mx: 0, my: 0, jump: false, jumpPressed: false, down: false, cast: false, castPressed: false, melee: false, meleePressed: false },
    init(canvas) {
      addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (!I.keys[e.code]) I.pressedKeys[e.code] = true;
        I.keys[e.code] = true;
        if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      });
      addEventListener('keyup', (e) => { I.keys[e.code] = false; });
      addEventListener('blur', () => { I.keys = {}; I.mouse.down = [false, false, false]; });
      canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') I.mouseDown(e); });
      addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') I.mouse.down[e.button] = false; });
      addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        I.mouse.x = e.clientX; I.mouse.y = e.clientY; I.aimMode = 'mouse'; I.mouse.moved = true;
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('wheel', (e) => { I.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
      addEventListener('gamepadconnected', (e) => { I.padIndex = e.gamepad.index; });
    },
    // a mouse or pen press on the game (the canvas, or a touch zone it passes through)
    mouseDown(e) {
      I.mouse.down[e.button] = true; I.mouse.pressed[e.button] = true;
      I.mouse.x = e.clientX; I.mouse.y = e.clientY; I.aimMode = 'mouse';
    },
    down(action) {
      for (const k of BIND[action]) if (I.keys[k]) return true;
      return false;
    },
    pressed(action) {
      for (const k of BIND[action]) if (I.pressedKeys[k]) return true;
      return !!I.padPressed[action] || !!I.touchPressed[action];
    },
    padPressed: {},
    touchPressed: {},
    // an on-screen button: counts as one press of the action
    touchPress(action) { I.touchPressed[action] = true; },
    // Reads every device into I.a; call once per frame before the game update.
    poll() {
      const a = I.a;
      let mx = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
      let my = (I.down('down') ? 1 : 0) - (I.down('up') ? 1 : 0);
      let jump = I.down('jump'), jumpPressed = I.pressed('jump');
      let cast = I.mouse.down[0], castPressed = I.mouse.pressed[0];
      let melee = I.mouse.down[2] || I.down('melee'), meleePressed = I.mouse.pressed[2] || I.pressed('melee');
      // gamepad
      I.padPressed = {};
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = (I.padIndex >= 0 && pads[I.padIndex]) || Array.from(pads || []).find((p) => p);
      if (pad) {
        const dz = (v) => (Math.abs(v) < 0.2 ? 0 : v);
        const lx = dz(pad.axes[0] || 0), ly = dz(pad.axes[1] || 0), rx = dz(pad.axes[2] || 0), ry = dz(pad.axes[3] || 0);
        const btn = (i) => !!(pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.4));
        const map = { jump: 0, melee: 2, interact: 3, prev: 4, next: 5, cast: 7, map: 8, pause: 9, grimoire: 1, inventory: 6, up: 12, down: 13, left: 14, right: 15 };
        const now = {};
        for (const k in map) now[k] = btn(map[k]);
        for (const k in now) if (now[k] && !I.prevPad[k]) I.padPressed[k] = true;
        I.prevPad = now;
        if (lx || ly || now.left || now.right) { mx = lx || (now.right ? 1 : 0) - (now.left ? 1 : 0); my = ly; }
        if (rx || ry) { I.aimMode = 'pad'; I.padAim = Math.atan2(ry, rx); }
        jump = jump || now.jump; jumpPressed = jumpPressed || !!I.padPressed.jump;
        cast = cast || now.cast; castPressed = castPressed || !!I.padPressed.cast;
        melee = melee || now.melee; meleePressed = meleePressed || !!I.padPressed.melee;
        if (I.padPressed.next) I.wheel += 1;
        if (I.padPressed.prev) I.wheel -= 1;
      }
      // touch sticks
      const t = I.touch;
      if (t) {
        if (t.move.active) { mx = G.clamp(t.move.x * 1.4, -1, 1); my = G.clamp(t.move.y * 1.4, -1, 1); if (t.move.y < -0.55) jump = true; }
        if (t.aim.active && Math.hypot(t.aim.x, t.aim.y) > 0.25) { I.aimMode = 'pad'; I.padAim = Math.atan2(t.aim.y, t.aim.x); cast = true; if (!t.aim.was) castPressed = true; }
        t.aim.was = t.aim.active && Math.hypot(t.aim.x, t.aim.y) > 0.25;
        if (t.jumpPressed) { jumpPressed = true; t.jumpPressed = false; }
        if (t.jump) jump = true;
        if (t.meleePressed) { meleePressed = true; melee = true; t.meleePressed = false; }
      }
      if (I.blocked) { mx = my = 0; jump = jumpPressed = cast = castPressed = melee = meleePressed = false; }
      a.mx = G.clamp(mx, -1, 1); a.my = G.clamp(my, -1, 1);
      a.jump = jump; a.jumpPressed = jumpPressed; a.down = my > 0.5;
      a.cast = cast; a.castPressed = castPressed; a.melee = melee; a.meleePressed = meleePressed;
      return a;
    },
    takeWheel() { const w = I.wheel; I.wheel = 0; return w; },
    endFrame() {
      I.pressedKeys = {};
      I.mouse.pressed = [false, false, false];
      I.padPressed = {};
      I.touchPressed = {};
    },
    // presses count once: after the first fixed step of a frame they are spent
    spendPresses() { I.pressedKeys = {}; I.padPressed = {}; I.touchPressed = {}; },
  });
})();
