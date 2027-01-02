// Hands on the avatar: keyboard and a captured mouse, or thumbs on glass. Fills one input record that the rider reads.
const KEYS = { w: 'f', ArrowUp: 'f', s: 'b', ArrowDown: 'b', a: 'l', ArrowLeft: 'l', d: 'r', ArrowRight: 'r', Shift: 'run', ' ': 'jump', c: 'down' };
export class Pad {
  constructor(app, rider) {
    this.app = app; this.r = rider; this.el = app.gfx.canvas; this.keys = new Set(); this.stick = null; this.looks = new Map(); this.btn = new Set(); this.boost = false; this.jumped = false; this.free = false; this.at = null;
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.el; if (!this.locked) { this.r.use(false); this.r.crush(false); if (this.bits & 2) this.r.alt(false); this.bits = 0; this.keys.clear(); } });
  }
  get locked() { return this._l || false; } set locked(v) { this._l = v; this.app.ui.root.classList.toggle('locked', v); }
  get touch() { return this.app.ui.root.classList.contains('touch'); }
  // keep: 'all' while one flies on from the air into space, 'lock' (only the captured mouse) when one comes down.
  reset(keep) { if (keep === 'all') { this.btn.clear(); this.jumped = false; return; } if (keep === 'lock') { const l = this.locked; this._l = false; this.reset(); this._l = l; return; } this.keys.clear(); this.looks.clear(); this.btn.clear(); this.stick = null; this.boost = false; this.jumped = false; this.at = null; this.bits = 0; if (this.locked) document.exitPointerLock(); }
  // Browsers may refuse to capture the mouse, inside another page above all. Then the pointer aims and a drag looks around.
  // soft: after a sheet is closed. A refusal then means nothing; the next click asks again.
  grab(soft) { if (this.free || this.locked || !this.el.requestPointerLock) { this.free = this.free || !this.el.requestPointerLock; return; } try { const p = this.el.requestPointerLock(); if (p && p.catch) p.catch(() => { this.free = this.free || !soft; }); } catch (e) { this.free = this.free || !soft; } if (!soft) setTimeout(() => { if (!this.locked && (this.r.on || this.app.input.flying)) this.free = true; }, 700); }
  turn(dx, dy, k = 0.0042) { const s = this.app.settings; this.r.turn(-dx * k * s.speed, -dy * k * s.speed * (s.invert ? -1 : 1)); }
  // Buttons pressed while another is held arrive as moves, so the state of all of them is read each time.
  _mouse(e) { const b = e.buttons || 0, was = this.bits || 0; this.bits = b; if ((b ^ was) & 1) this.r.use(!!(b & 1)); if ((b ^ was) & 2) this.r.alt(!!(b & 2)); }
  down(e) {
    if (e.pointerType === 'mouse') { if (this.locked || this.free) { this.at = [e.clientX, e.clientY]; if (e.button !== 0) this.looks.set(e.pointerId, [e.clientX, e.clientY]); this._mouse(e); } else this.grab(); return; }
    try { this.el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ } if (!this.stick && e.clientX < window.innerWidth * 0.42 && e.clientY > window.innerHeight * 0.3) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; this.app.ui.hud.stick(this.stick); } else this.looks.set(e.pointerId, [e.clientX, e.clientY]);
  }
  move(e) {
    if (e.pointerType === 'mouse' && e.button > -1 && (this.locked || this.free)) this._mouse(e); if (this.locked) { if (Math.abs(e.movementX) > 260 || Math.abs(e.movementY) > 260) return; /* a hiccup some browsers have while the mouse is held */ if (e.movementX || e.movementY) this.turn(e.movementX, e.movementY, 0.0024); return; } if (e.pointerType === 'mouse') this.at = [e.clientX, e.clientY]; const s = this.stick; if (s && s.id === e.pointerId) { const R = 52; let dx = e.clientX - s.x, dy = e.clientY - s.y; const l = Math.hypot(dx, dy); if (l > R * 1.5) { s.x += dx * (1 - R * 1.5 / l); s.y += dy * (1 - R * 1.5 / l); dx = e.clientX - s.x; dy = e.clientY - s.y; } s.dx = Math.max(-1, Math.min(1, dx / R)); s.dy = Math.max(-1, Math.min(1, dy / R)); this.app.ui.hud.stick(s); return; }
    const q = this.looks.get(e.pointerId); if (q) { const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; this.turn(dx, dy, e.pointerType === 'mouse' ? 0.005 : 0.0062); }
  }
  up(e) { if (e.pointerType === 'mouse') { if (this.bits) this._mouse(e); else if (e.button === 0) this.r.use(false); } this.looks.delete(e.pointerId); if (this.stick && this.stick.id === e.pointerId) { this.stick = null; this.app.ui.hud.stick(null); } }
  wheel(d) { if (this.keys.has('run') && (this.r.mortal ? this.r.hero.star : this.r.hero.mode === 'fly' || this.r.powers.id === 'speed')) { this.r.faster(-d * 0.0005); return; } this.r.zoomBy(Math.exp(d * 0.0016)); }
  // Returns true when the key belongs to the avatar.
  key(k, on, repeat) { const q = KEYS[k]; if (q === 'down' && this.r.mortal && this.r.hero && !['fly', 'swim'].includes(this.r.hero.mode)) { if (on) this.r.powers.dodge(); return true; } if (q) { if (on) { if (q === 'jump' && !repeat && !this.keys.has('jump')) this.jumped = true; this.keys.add(q); } else { this.keys.delete(q); if (q === 'run') this.rest = false; } return true; } return false; }
  // No more running, until the key is pressed once more.
  calm() { this.boost = false; this.rest = this.keys.has('run'); this.app.ui.hud.sync(); }
  press(name, on) { if (on) { if (name === 'jump' && !this.btn.has('jump')) this.jumped = true; this.btn.add(name); } else this.btn.delete(name); }
  read() {
    const K = this.keys, s = this.stick, h = (a, b) => (K.has(a) ? 1 : 0) - (K.has(b) ? 1 : 0); let mx = h('r', 'l'), mz = h('f', 'b'); if (s) { const l = Math.hypot(s.dx, s.dy), d = l < 0.14 ? 0 : 1; mx += s.dx * d; mz -= s.dy * d; } if (this.boost && !s && !K.has('f')) mz = Math.max(mz, this.r.hero.mode === 'fly' ? 1 : 0); const air = this.r.hero.mode === 'fly' || this.r.hero.mode === 'swim', hold = K.has('jump') || this.btn.has('jump'), o = { mx: Math.max(-1, Math.min(1, mx)), mz: Math.max(-1, Math.min(1, mz)), up: air ? (hold ? 1 : 0) - (K.has('down') || this.btn.has('down') ? 1 : 0) : 0, run: (K.has('run') && !this.rest) || this.boost, jump: this.jumped, hold }; this.jumped = false; return o;
  }
}
