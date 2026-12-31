// Before a shelf, a rack for weapons, or the racks of one's own shop: every thing is put on the board one wants, and turned as
// one likes it. That is how it stands in the room (render/showcase.js). Rules: craft/stow.js.
import { ITEMS } from '../mortal/items.js';
import { SHELVES, TURNS, fitsOn, freeBoard, settleShelf, setBoard, rackOf, giveTo, fetch } from '../craft/stow.js';
import { outOf } from '../craft/layout.js';
import { sizeOn, poseOn } from '../render/showcase.js';
import { isWare } from '../mortal/callings.js';
import { PRICES, priceOf } from '../inside/shops.js';
import { Rummage } from './rummage.js';
import { el } from './dom.js';
const HALF = Math.PI / 2, low = (s) => s[0].toLowerCase() + s.slice(1), NAMES = { SHELF: 'Shelf', RACK: 'Weapon rack', WARES: 'Racks' };
export class Shelves extends Rummage {
  get inside() { return 'on the shelf'; } get full() { return this.shop ? 'The racks are full.' : 'There is no more room.'; } get put() { return 'Put up'; }
  // p: the piece of furniture, spot: where it stands. shop: whose racks they are, i: which of them, n: how many there are
  open(p, spot, shop = null, i = 0, n = 1) {
    if (!this.able || !SHELVES[p.k]) return false; this.p = p; this.k = p.k; this.shop = shop; this.rack = i; this.racks = n; this.many = !!shop; const S = this.S = SHELVES[p.k]; if (!shop) { p.bag = p.bag || []; settleShelf(p.k, p.bag, (id) => sizeOn(p.k, id)); } const side = this.side = S.half + 0.07, [x, y, z] = outOf(spot, side, 0, 0); this.vis = 1.1; this.top = S.h + 0.09; this.bare(true);
    this.begin(shop ? shop.name : NAMES[p.k], { x, y, z, a: spot.a, low: 0 }, this._layout(), [shop ? el('button', { onclick: () => { this.M.close(); this.M.trades.shop(shop, 'racks'); } }, 'Prices and orders') : '']); this.say(shop ? 'Drag what you sell onto the boards. A tap on its price changes it.' : `Drag things onto ${p.k === 'RACK' ? 'the rack' : 'the boards'}, one by one. Turn them with the wheel, or with a second finger.`); return true;
  }
  // The bag lies on a board that leans beside it. A rack is looked at as a whole, so there the board is larger.
  _layout() { const [c, n, u, v, w, d] = this.S.arms ? [5, 3, 0.3, 0.3, 1.52, 0.98] : [6, 4, 0.2, 0.207, 1.24, 0.86], B = { o: [0.06 + w / 2, 0, 0.12], a: 1.02, w, d }; this.x0 = -this.side - this.S.half - 0.05; this.x1 = 0.1 + w; return { board: { x: 0, z: 0, w: 1, d: 0.6, y: 0 }, B, cells: Array.from({ length: c * n }, (_, i) => [(i % c - (c - 1) / 2) * u, (Math.floor(i / c) - (n - 1) / 2) * v]), cell: [u * 0.95, v * 0.97], big: u * 0.8, single: !this.shop, rest: [[-0.5, -0.3, 0.75], [0.6, -0.3, 0.75]], view: { w: 0.3, z0: -0.02, z1: 0.02, seen: [] }, rise: 0.13, lamp: [this.x1 - 0.1, 0, 0.3] }; }
  bare(on) { const v = this.V && this.V.on && this.V.view; if (!v) return; v.aside = on ? (e) => e === this.p : null; v.refresh(); this.V.showOff(on ? this.p : null); }
  arrange() { const T = this.table, x = -this.side; T.lean = T.leanTo = 0; T.lantern.show = false; /* there is light enough in a house */ T.furniture({ SHELF: 'SHELF0', RACK: 'RACK0', WARES: 'WARES' }[this.k], [x, 0, 0]); this.tray = T.tool('board', { at: [0, 0, 0], scale: [this.L.B.w + 0.06, 0.03, this.L.B.d + 0.05], dark: 0 }); this.easel = T.tool('board', { at: [0, 0, 0], scale: [0.05, 0.03, 1.5], dark: 0 }); this.goal = Math.min(this.top, Math.max(this.S.y[Math.min(this.S.y.length - 1, 2)], 0.6)); this.lifted = null; this.ups = ['▲', '▼'].map((t, i) => { const n = el('button', { class: 'rscroll', 'aria-label': i ? 'Further down' : 'Further up', onclick: () => this.scroll(i ? -190 : 190) }, t); this.stage.append(n); return n; }); this._rise(0); }
  // How much of it is on the screen: all of it, where that is large enough for a finger, otherwise a part that can be moved.
  fit(w, h) { const all = this.top + 0.05, px = h / all, wide = h / w * (this.x1 - this.x0); this.vis = px > 225 || this.S.arms ? Math.max(all, wide) : Math.max(0.95, wide); this._rise(0); }
  scroll(px) { const s = this.cam && this.table ? this.table.seen(this.cam, 0, this.table.lift, 0)[2] : 300; this.goal += px / s; this._rise(0); }
  _rise(dt) {
    const T = this.table; if (!T || !T.frame) return; const half = this.vis / 2, a = half - 0.05, b = this.top - half; this.goal = a > b ? (a + b) / 2 : Math.max(a, Math.min(b, this.goal)); const was = this.lifted; T.lift = was === null || was === undefined ? this.goal : was + (this.goal - was) * (1 - Math.exp(-dt * 12)); this.L.view.seen = [-half, half].flatMap((y) => [[this.x0, T.lift + y, 0.16], [this.x1, T.lift + y, 0.16]]); if (T.lift === was) return; const d = T.lift - (was || 0), B = this.L.B; this.lifted = T.lift; B.o[1] = T.lift; for (const q of T.all) if (q.tray) { q.at[1] += d; q.to[1] += d; } const s = Math.sin(B.a), c = Math.cos(B.a); this.tray.at = [B.o[0], B.o[1] - 0.034 * c, B.o[2] - 0.034 * s]; this.tray.to = this.tray.at; this.tray.r = this.tray.rto = [B.a, 0, 0]; this.easel.at = this.easel.to = [B.o[0], T.lift - 0.62, B.o[2] - 0.2]; this.easel.r = this.easel.rto = [1.5, 0, 0]; for (const w of [T.R.want, T.Lh.want]) w.p = [w.p[0], w.p[1] + d, w.p[2]]; this.L.rest.forEach((q) => { q[1] = T.lift - half + 0.12; });
  }
  step(dt) { const h = this.hold; if (h && h.moved && this.cam) { const H = window.innerHeight, e = h.Y < 86 ? 1 : h.Y > H - 44 ? -1 : 0, x = this._face(h.X, h.Y)[0]; if (e && x < 0.05) this.goal += e * dt * 0.75; } this._rise(dt); const can = this.vis < this.top; this.ups.forEach((n, i) => { n.hidden = !can || (i ? this.goal <= this.vis / 2 - 0.04 : this.goal >= this.top - this.vis / 2 - 0.01); }); }
  // ---- what stands there: the bag of a shelf, or the goods of a shop that are on this rack
  entries() { return this.shop ? this.shop.goods.filter((e, i) => rackOf(e, this._nth(e, i), this.racks).rack === this.rack) : this.p.bag; }
  _nth(e) { return this.shop.goods.indexOf(e); }
  place(e) { return this.shop ? rackOf(e, this._nth(e), this.racks) : { x: e[2] / 1000, b: e[3], r: e[4], up: e[5] }; }
  _write(e, x, b, r, up) { const l = setBoard(this.k, x, b, r, up); if (this.shop) e.splice(3, 9, this.rack, ...l); else e.splice(2, 9, ...l); }
  poses(l) { return l.map((e) => { const at = this.place(e), o = poseOn(this.k, e[0], at), z = sizeOn(this.k, e[0]), up = o.lean > 0, high = up ? 2 * (o.at[1] - this.S.y[at.b]) : z.h, wide = up ? Math.abs(z.w * Math.cos(o.spin)) + Math.abs(z.d * Math.sin(o.spin)) : z.w; return { ...o, at: [o.at[0] - this.side, o.at[1], o.at[2]], h: z.h, wide: Math.max(0.16, Math.min(0.5, wide)), high: Math.max(0.16, Math.min(1.2, high)), mid: [o.at[0] - this.side, this.S.y[at.b] + high / 2, 0.1] }; }); }
  turnOf(e) { return this.place(e).r || 0; }
  upOf(e) { const a = this.place(e); return a.up === undefined ? (poseOn(this.k, e[0], a).lean > 0 ? 1 : 0) : a.up; }
  spin(e, d) { const a = this.place(e); this._write(e, a.x, a.b, (a.r + d + TURNS) % TURNS, this.upOf(e)); }
  _lay() { const s = this.sel; if (!s || s.from !== 'box') return; const a = this.place(s.e); this._write(s.e, a.x, a.b, a.r, this.upOf(s.e) ? 0 : 1); this.snd('tap', 0.25); this.app.changed(); this.sync(); this._info(); }
  _bits() { this.bits.lay = el('button', { onclick: () => this._lay() }, 'Lay it down'); return [this.bits.turn, this.bits.lay, this.bits.half, this.bits.all]; }
  told2(s) { this.bits.lay.hidden = s.from === 'bag' || !!this.S.arms; if (s.from === 'box') this.bits.lay.textContent = this.upOf(s.e) ? 'Lay it down' : 'Stand it up'; }
  fits(id) { return this.shop ? isWare(this.shop.trade, id) : fitsOn(this.k, id); }
  // ---- hands. A point of the page on the plane just before the shelf: [x, y above the floor]
  _face(X, Y) { const T = this.table, p = T.hit(this.cam, X, Y, { o: [0, 0, this.S.z + 0.12], a: HALF, w: 9, d: 9 }); return [p[0], -p[1]]; }
  _board(y) { const S = this.S; let b = 0; for (let i = 0; i < S.y.length; i++) if (y > S.y[i] - 0.06) b = i; return b; }
  held(h, X, Y) { const [x, y] = this._face(X, Y), z = sizeOn(this.k, h.id), up = h.up === undefined ? poseOn(this.k, h.id, { x: 0, b: 0, r: h.r }).lean > 0 : !!h.up; if (h.from === 'bag' && this.S.arms && h.r === 0 && !h.set) { h.set = true; h.r = 4; } const o = poseOn(this.k, h.id, { x: 0, b: 0, r: h.r, up: up ? 1 : 0 }); return { at: [x, y, this.S.z + 0.2], lean: o.lean, yaw: o.yaw, spin: o.spin, s: z.s }; }
  where(h) { const [x, y] = this._face(h.X, h.Y - (h.touch ? 40 : 0)), u = x + this.side; if (Math.abs(u) < this.S.half + 0.05) { const z = sizeOn(this.k, h.id), up = h.up === undefined ? poseOn(this.k, h.id, { x: 0, b: 0, r: h.r }).lean > 0 : !!h.up; return { x: Math.max(-this.S.w, Math.min(this.S.w, u)), b: this._board(y - (up ? 0 : z.h * 0.3)), up: up ? 1 : 0 }; } return x > 0 ? { bag: true } : null; }
  into(id, n, to) {
    const m = this.m, at = to || freeBoard(this.k, this.entries().map((e) => { const a = this.place(e); return [0, 0, a.x * 1000, a.b, a.r]; })), r = to ? to.r || 0 : this.S.arms ? 4 : 0, up = to && to.up !== undefined ? to.up : poseOn(this.k, id, { x: 0, b: 0, r: 0 }).lean > 0 ? 1 : 0; if (this.shop) { const S = this.M.trades.S, had = new Set(S.stacks(this.shop, id)), k = S.set(this.shop, id, Math.min(n, m.spare(id))); if (!k) { this.say(this.full); return 0; } m.take(id, k); const all = S.stacks(this.shop, id), news = all.filter((e) => !had.has(e)); /* the first new stack where the hand is, more of them wherever there is room */ if (news.length) news.forEach((e, i) => { const p = i ? freeBoard(this.k, this.entries().filter((q) => q !== e).map((q) => { const a = this.place(q); return [0, 0, a.x * 1000, a.b, a.r]; })) : at; this._write(e, p.x, p.b, r, up); }); else if (to) this._write(all[all.length - 1], at.x, at.b, r, up); return k; }
    if (this.p.bag.length >= this.S.most) { this.say(this.full); return 0; } const e = [id, 0]; this._write(e, at.x, at.b, r, up); this.p.bag.push(e); const k = giveTo(this.p, m, e, 1); if (!k) this.p.bag.pop(); return k;
  }
  outof(e, n) { if (this.shop) { const k = this.m.add(e[0], Math.min(n, e[1])); this.M.trades.S.unset(this.shop, e[0], k, e); return k; } const k = fetch(this.p, this.m, e[0], 1); if (k) this.p.bag.splice(this.p.bag.indexOf(e), 1); return k; }
  shift(e, n, to) { this._write(e, to.x, to.b, to.r, to.up === undefined ? 1 : to.up); return e; }
  changed() { this.M.trades && this.shop && this.V.showOff(this.p); }
  // ---- a price on a string, for a shop
  dress(e, o) { if (!this.shop) return; o.tag = el('button', { class: 'rtag', onclick: (ev) => { ev.stopPropagation(); this.M.trades.S.price(this.shop, e[0], (e[2] + 1) % PRICES.length); this.snd('tap', 0.3); this.app.changed(); this._tags(); } }); this.stage.append(o.tag); this._tag(e, o); }
  _tag(e, o) { const s = this.M.trades.S.short(this.shop).includes(e[0]), c = priceOf(e[0], e[2], s); o.tag.textContent = String(c); o.tag.title = `${PRICES[e[2]][0]}${s ? ', wanted' : ''}`; o.tag.setAttribute('aria-label', `${ITEMS[e[0]].n}: ${c} coins each, ${low(PRICES[e[2]][0])}. Change the price`); o.tag.classList.toggle('want', s); }
  _tags() { for (const [e, o] of this.things) if (o.tag) this._tag(e, o); }
  label(cam) { if (!this.shop) return; for (const [e, o] of this.things) { if (!o.tag) continue; const a = this.place(e), [X, Y] = this.table.seen(cam, a.x - this.side, this.S.y[a.b] - 0.045, this.S.front); o.tag.hidden = o.n <= 0 || Y < 50; o.tag.style.transform = `translate(${Math.round(X)}px,${Math.round(Y)}px) translate(-50%,-50%)`; } }
}
