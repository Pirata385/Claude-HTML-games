// More than one finger on the glass. A browser turns a touch into a click only while that finger is alone, so with a thumb on
// the stick no button would answer. This listens to every touch and presses the button itself when there is company.
const WHAT = 'button,a,label,summary,input,[role=button]', SLIP = 26, TWICE = 700;
const signal = (type) => (typeof Event === 'function' ? new Event(type, { bubbles: true }) : { type });
// Like a real click (detail 1), so that a button that tells taps from keys is not fooled.
const press = (b) => b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, view: window }));
export class Taps {
  // at(x, y): what lies there
  constructor(o = {}) { this.press = o.press || press; this.now = o.now || (() => performance.now()); this.at = o.at || ((x, y) => document.elementFromPoint(x, y)); this.on = new Map(); this.last = null; this.lastT = -1e9; }
  listen(doc) { const add = (n, f) => doc.addEventListener(n, (e) => this[f](e), { capture: true }); add('pointerdown', 'down'); add('pointermove', 'move'); add('pointerup', 'up'); add('pointercancel', 'cancel'); add('click', 'click'); return this; }
  down(e) {
    if (e.pointerType === 'mouse') return; const b = e.target && e.target.closest ? e.target.closest(WHAT) : null; for (const q of this.on.values()) q.alone = false; const p = { b, x: e.clientX, y: e.clientY, alone: this.on.size === 0 }; this.on.set(e.pointerId, p); if (!p.alone && this._slides(b)) this._slide(p, e, 'input');
  }
  move(e) { const p = this.on.get(e.pointerId); if (p && !p.alone && this._slides(p.b)) this._slide(p, e, 'input'); }
  up(e) {
    const p = this.on.get(e.pointerId); if (!p) return; this.on.delete(e.pointerId); if (p.alone || !p.b || p.b.disabled) return; if (this._slides(p.b)) { this._slide(p, e, 'change'); return; }
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLIP) return; const u = this.at(e.clientX, e.clientY); if (!u) return; let b = p.b; if (b.isConnected === false) { b = u.closest(WHAT); /* drawn anew under the finger */ if (!b || b.disabled) return; } if (u !== b && !b.contains(u)) return; this.last = b; this.lastT = this.now(); this.press(b);
  }
  cancel(e) { this.on.delete(e.pointerId); }
  // A click the browser makes after all, of a press that was already counted.
  click(e) { if (e.isTrusted && this.last && this.now() - this.lastT < TWICE && (e.target === this.last || this.last.contains(e.target))) { this.last = null; e.stopImmediatePropagation(); e.preventDefault(); } }
  _slides(b) { return !!b && b.tagName === 'INPUT' && b.type === 'range' && !b.disabled; }
  _slide(p, e, type) { const s = p.b, r = s.getBoundingClientRect(), a = +s.min || 0, b = s.max === '' ? 100 : +s.max, st = +s.step || 1, k = Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width || 1))), v = String(Math.round(((b - a) * k) / st) * st + a); if (s.value !== v) { s.value = v; s.dispatchEvent(signal('input')); } if (type === 'change') s.dispatchEvent(signal('change')); }
}
