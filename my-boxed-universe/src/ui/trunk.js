// A chest that stands open, with the bag beside it. Whatever is laid into it stays where it was laid. Rules: craft/stow.js.
import { TRUNK, TURNS, STACK, hasPlace, lies, settle, tidy, putIn, give, giveTo, fetch } from '../craft/stow.js';
import { outOf } from '../craft/layout.js';
import { sizeIn } from '../render/showcase.js';
import { Rummage } from './rummage.js';
import { el } from './dom.js';
const SIDE = 0.62, UP = 0.36, FLOOR = 0.197 - UP, B = { o: [0.6, 0, 0], a: 0, w: 1.2, d: 0.78 };
const layout = () => ({ board: { x: 0, z: 0, w: 1, d: 0.6, y: 0 }, B, cells: Array.from({ length: 24 }, (_, i) => [-0.475 + (i % 6) * 0.19, -0.27 + Math.floor(i / 6) * 0.185]), cell: [0.18, 0.175], big: 0.155, rest: [[-0.9, 0.12, 0.5], [0.75, 0.08, 0.5]], view: { w: 1.22, z0: -0.4, z1: 0.42 }, rise: 1.22, lamp: [0.02, 0, -0.36] });
export class Trunk extends Rummage {
  get inside() { return 'in the chest'; } get full() { return 'The chest is full.'; } get put() { return 'Put in'; }
  // q: what has the bag, spot: the place of a chest in a house, p: the piece of furniture there. Something set down knows its own.
  open(q, spot, p = null) {
    if (!this.able) return false; const s = spot || (q.yaw !== undefined ? { x: q.x, y: q.y, z: q.z, a: -(q.yaw || 0) } : null); if (!s) return false; const [x, y, z] = outOf(s, SIDE, UP, 0); this.q = q; this.p = p; q.bag = q.bag || []; settle(q.bag, sizeIn); this.bare(true);
    this.begin('Chest', { x, y, z, a: s.a, low: 0 }, layout(), [el('button', { onclick: () => { tidy(q.bag, sizeIn); this.snd('step', 0.5); this._pick(null); this._after(); } }, 'Tidy up'), spot ? '' : el('button', { onclick: () => { this.M.close(); this.M.H.unset(q); } }, 'Take the chest along')]); this.snd('chest', 0.6); this.say('Drag things to and fro. Hold a pile to take half of it, tap twice to move all of it.'); return true;
  }
  // The one that stands there shut is not drawn meanwhile.
  bare(on) { this.app.living.stead.hush = on && !this.p ? this.q : null; const v = this.V && this.V.on && this.V.view; if (v && this.p) { v.aside = on ? (e) => e === this.p : null; v.refresh(); } }
  arrange() { const T = this.table, at = (y, z) => [-SIDE, y - UP, z]; T.tool('trunk', { at: at(0, 0), dark: 0 }); this.lid = T.tool('trunklid', { at: at(0.42, -0.36), dark: 0, quick: 7 }); this.lid.rto = [-1.95, 0, 0]; T.bench(0.0, 1.2, -0.4, 0.4); }
  closed() { if (this.lid) { this.lid.rto = [0, 0, 0]; this.lid.quick = 16; } this.snd('chest', 0.35); }
  entries() { return this.q.bag; }
  poses(l) { return lies(l, sizeIn).map((o, i) => { const z = sizeIn(l[i][0]); return { at: [o.x - SIDE, FLOOR + o.y, o.z], lean: 0, yaw: -o.r, spin: 0, s: z.s, h: z.h, wide: Math.max(0.12, z.w * 0.95), high: Math.max(0.11, z.d * 0.95) }; }); }
  turnOf(e) { return e[4] || 0; }
  spin(e, d) { e[4] = ((e[4] || 0) + d + TURNS) % TURNS; }
  // Where the hand is: over the chest, or over the bag.
  _spot(X, Y) { const [x, z] = this.table.under(this.cam, X, Y, 0.02); return [x, z]; }
  held(h, X, Y) { const [x, z] = this.table.under(this.cam, X, Y, 0.16), s = sizeIn(h.id).s, i = x < -0.05; return { at: [x, 0.16, z], lean: 0, spin: 0, yaw: -h.r / TURNS * Math.PI * 2, s: s * 1.05, under: i ? FLOOR + 0.1 : 0 }; }
  where(h) { const [x, z] = this._spot(h.X, h.Y - (h.touch ? 40 : 0)), u = x + SIDE; if (Math.abs(u) < TRUNK.w / 2 + 0.12 && Math.abs(z) < TRUNK.d / 2 + 0.14) return { x: Math.max(-TRUNK.w / 2, Math.min(TRUNK.w / 2, u)), z: Math.max(-TRUNK.d / 2, Math.min(TRUNK.d / 2, z)) }; return x > -0.02 && Math.abs(z) < 0.6 ? { bag: true } : null; }
  // Its like, if the hand is just over it and there is room.
  _like(id, to, not) { return to && this.q.bag.find((e) => e !== not && e[0] === id && e[1] < STACK && hasPlace(e) && Math.hypot(e[2] / 1000 - to.x, e[3] / 1000 - to.z) < 0.085); }
  into(id, n, to) {
    const q = this.q, m = this.m, l = q.bag, e = this._like(id, to); let k = e ? giveTo(q, m, e, n) : 0; if (k < n) k += give(q, m, id, to ? Math.min(n - k, STACK) : n - k, TRUNK.most, to); settle(l, sizeIn); if (!k) this.say(this.full); return k;
  }
  outof(e, n) { const q = this.q, k = fetch(q, this.m, e[0], Math.min(n, e[1])); e[1] -= k; if (!e[1]) q.bag.splice(q.bag.indexOf(e), 1); return k; }
  shift(e, n, to) {
    const l = this.q.bag, o = this._like(e[0], to, e); if (o) { const k = Math.min(n, STACK - o[1]); o[1] += k; e[1] -= k; if (!e[1]) l.splice(l.indexOf(e), 1); return o; } if (n < e[1]) { if (l.length >= TRUNK.most) { this.say(this.full); return e; } e[1] -= putIn(l, e[0], n, l.length + 1 /* one stack */, { x: to.x, z: to.z, r: to.r }); return l[l.length - 1]; } const at = []; putIn(at, e[0], 1, 1, { x: to.x, z: to.z, r: to.r }); e.splice(2, 3, ...at[0].slice(2)); l.splice(l.indexOf(e), 1); l.push(e); return e;
  }
}
