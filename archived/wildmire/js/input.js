// Wildmire — keyboard and touch input mapped to abstract actions.
(function (WM) {
  'use strict';
  const MAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'jump', KeyZ: 'jump', KeyJ: 'bite', KeyX: 'bite', KeyK: 'eat', KeyC: 'eat', KeyL: 'special', KeyV: 'special',
    KeyQ: 'call', KeyE: 'sleep', ShiftLeft: 'run', ShiftRight: 'run', KeyM: 'map', Tab: 'journal', KeyB: 'journal',
    Escape: 'pause', KeyP: 'pause',
  };

  function Input() {
    this.down = {}; this.hit = {};
    this.stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
    this.touchActive = false;
    this.anyKey = false;
    window.addEventListener('keydown', (e) => {
      const a = MAP[e.code];
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (a) {
        if (!this.down[a]) this.hit[a] = true;
        this.down[a] = true;
        if (a !== 'pause' || true) e.preventDefault();
      }
      this.anyKey = true;
    });
    window.addEventListener('keyup', (e) => { const a = MAP[e.code]; if (a) this.down[a] = false; });
    window.addEventListener('blur', () => { this.down = {}; });
  }
  const P = Input.prototype;

  P.bindTouch = function (root) {
    const stickEl = root.querySelector('#stick'), knob = root.querySelector('#knob');
    const st = this.stick;
    const R = 44;
    const zone = root.querySelector('#stickzone');
    const setKnob = () => { knob.style.transform = 'translate(' + (st.x * R) + 'px,' + (st.y * R) + 'px)'; };
    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      st.id = t.identifier; st.ox = t.clientX; st.oy = t.clientY;
      stickEl.style.left = (t.clientX - 60) + 'px'; stickEl.style.top = (t.clientY - 60) + 'px';
      stickEl.classList.add('on');
      this.touchActive = true;
    }, { passive: false });
    zone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === st.id) {
        let dx = (t.clientX - st.ox) / R, dy = (t.clientY - st.oy) / R;
        const l = Math.hypot(dx, dy);
        if (l > 1) { dx /= l; dy /= l; }
        st.x = dx; st.y = dy; setKnob();
      }
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) if (t.identifier === st.id) { st.id = null; st.x = 0; st.y = 0; setKnob(); stickEl.classList.remove('on'); }
    };
    zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);
    root.querySelectorAll('[data-act]').forEach((b) => {
      const a = b.getAttribute('data-act');
      b.addEventListener('touchstart', (e) => { e.preventDefault(); if (!this.down[a]) this.hit[a] = true; this.down[a] = true; b.classList.add('on'); this.touchActive = true; }, { passive: false });
      const up = (e) => { e.preventDefault(); this.down[a] = false; b.classList.remove('on'); };
      b.addEventListener('touchend', up); b.addEventListener('touchcancel', up);
      b.addEventListener('mousedown', (e) => { e.preventDefault(); this.hit[a] = true; this.down[a] = true; });
      b.addEventListener('mouseup', () => { this.down[a] = false; });
    });
  };

  P.axis = function () {
    const st = this.stick;
    let mx = (this.down.right ? 1 : 0) - (this.down.left ? 1 : 0);
    let my = (this.down.down ? 1 : 0) - (this.down.up ? 1 : 0);
    if (Math.abs(st.x) > 0.25) mx = Math.abs(st.x) > 0.55 ? Math.sign(st.x) : st.x * 1.4;
    if (Math.abs(st.y) > 0.4) my = Math.sign(st.y);
    return { mx, my, run: !!this.down.run || Math.hypot(st.x, st.y) > 0.95 };
  };
  P.take = function (a) { const v = !!this.hit[a]; this.hit[a] = false; return v; };
  P.endFrame = function () { this.hit = {}; this.anyKey = false; };

  WM.Input = Input;
})(globalThis.WM = globalThis.WM || {});
