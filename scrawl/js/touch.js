// Scrawl — on-screen touch controls: a floating stick under the left thumb to move (push it
// up to jump), one under the right thumb to aim and cast, and buttons for the rest.
// Everything feeds G.Input, the same as keys and the gamepad.
(function () {
  'use strict';
  const G = window.G;
  const R = 56; // stick radius in CSS px

  const T = (G.Touch = { el: null, on: false });

  function stick(zone, side, state) {
    const base = document.createElement('div');
    base.className = 'stick ' + side;
    base.innerHTML = '<div class="knob"></div>';
    base.hidden = true;
    T.el.appendChild(base);
    const knob = base.firstChild;
    let id = null, ox = 0, oy = 0;
    zone.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') { G.Input.mouseDown(e); return; }
      if (id !== null) return;
      id = e.pointerId; ox = e.clientX; oy = e.clientY;
      zone.setPointerCapture(e.pointerId);
      base.hidden = false;
      base.style.left = ox - R + 'px'; base.style.top = oy - R + 'px';
      knob.style.transform = 'translate(0px,0px)';
      state.active = true; state.x = 0; state.y = 0;
      e.preventDefault();
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - ox, dy = e.clientY - oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      state.x = dx / R; state.y = dy / R;
      knob.style.transform = `translate(${dx}px,${dy}px)`;
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null; base.hidden = true;
      state.active = false; state.x = 0; state.y = 0;
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  T.init = function () {
    if (T.el) return;
    const el = (T.el = document.getElementById('touch'));
    if (!el) return;
    const I = G.Input;
    I.touch = { move: { active: false, x: 0, y: 0 }, aim: { active: false, x: 0, y: 0, was: false }, jump: false, jumpPressed: false, meleePressed: false };
    el.innerHTML = `<div class="tzone left"></div><div class="tzone right"></div>
      <div class="tbtns">
        <button data-b="melee" title="Melee">✊</button><button data-b="interact" title="Use">E</button><button data-b="next" title="Next power">⟳</button><button data-b="jump" class="big" title="Jump">▲</button>
      </div>
      <div class="ttop">
        <button data-p="map" title="Map">Map</button><button data-p="grimoire" title="Grimoire">Powers</button><button data-p="inventory" title="Inventory">Bag</button><button data-p="pause" title="Pause">❚❚</button><button data-fs title="Fullscreen">⛶</button>
      </div>`;
    stick(el.querySelector('.tzone.left'), 'left', I.touch.move);
    stick(el.querySelector('.tzone.right'), 'right', I.touch.aim);
    el.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button');
      if (!b || b.dataset.fs !== undefined) return;
      e.preventDefault();
      if (b.dataset.p) { I.touchPress(b.dataset.p); return; }
      const k = b.dataset.b;
      if (k === 'jump') { I.touch.jump = true; I.touch.jumpPressed = true; b.setPointerCapture(e.pointerId); }
      else if (k === 'melee') I.touch.meleePressed = true;
      else I.touchPress(k);
    });
    const up = (e) => { const b = e.target.closest && e.target.closest('button'); if (b && b.dataset.b === 'jump') I.touch.jump = false; };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // full screen needs a tap the browser counts as a gesture: the click, not the press
    el.querySelector('[data-fs]').addEventListener('click', () => G.UI.toggleFullscreen());
  };
  // Shows or hides the controls; cheap to call every frame.
  T.show = function (on) {
    if (on === T.on) return;
    if (on) T.init();
    T.on = on;
    if (!T.el) return;
    T.el.hidden = !on;
    if (!on && G.Input.touch) { const t = G.Input.touch; t.move.active = t.aim.active = false; t.jump = false; }
  };
})();
