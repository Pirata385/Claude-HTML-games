// Looking through a chest or before a shelf: the bag lies open beside it, and everything is taken, turned and laid down with
// one's own hands. What trunk.js and shelves.js have in common. The camera and the pictures are those of the workbench.
import { ITEMS } from '../mortal/items.js';
import { share, onFace } from '../craft/layout.js';
import { Table } from '../render/table.js';
import { el } from './dom.js';
const TELLS = 5000, HALF = 380 /* ms: whoever holds on that long takes only half */, TWICE = 380;
export class Rummage {
  constructor(M) { this.M = M; this.on = false; this.table = null; this.t = 0; this.piles = new Map(); this.things = new Map(); this.hold = this.sel = null; this.page = 0; }
  get app() { return this.M.app; } get m() { return this.M.m; } get r() { return this.M.r; } get V() { return this.M.r.visit; }
  get able() { const h = this.r.hero, H = this.M.H; return !!(h && !h.boat && !H.mount && !(H.dragon && H.dragon.on) && h.mode !== 'fly' && h.mode !== 'swim' && !(this.r.desk && this.r.desk.on)); }
  // ---- open and close. f: where the table is, L: how it is laid out (B: the face on which the bag lies, cells: [u, v] on it)
  begin(title, f, L, acts) {
    const M = this.M; this.f = f; this.L = L; this.page = 0; this.hold = this.sel = null; this.last = null; this.hp = this.m.hp; this.stage = el('div', { class: 'tabletop' }); this.told = el('p', { class: 'wsay', role: 'status' }); this.more = el('button', { class: 'morebag', hidden: true, onclick: () => { this.page++; this.lay(); } }, 'More from the bag'); this.name = el('b', {}); this.bits = { turn: el('button', { onclick: () => this.turn(2) }, 'Turn'), half: el('button', { onclick: () => this._cross(true) }, 'Half'), all: el('button', { onclick: () => this._cross(false) }, 'Move') }; this.info = el('div', { class: 'rinfo', hidden: true }, this.name, ...this._bits()); this.num = el('i', { class: 'holdnum', hidden: true }); this.stage.append(this.more, this.info, this.num, this.told);
    const box = M.sheet('chest', 'craft rummage', title, this.stage, el('div', { class: 'racts' }, ...acts)), modal = M.ui.modal, gone = modal.gone; modal.gone = () => { if (gone) gone(); this._shut(); }; this.box = box; this.on = true; this._listen(); this.table = this.table || new Table(this.app); this.r.desk = this; this.app.living.desk = this.table; this.table.open(f, 'box', L, this.V.on, this.r.body.dress); this.table.over = true; this.arrange(); this.sync(true); this.lay();
  }
  _bits() { return [this.bits.turn, this.bits.half, this.bits.all]; }
  _shut() { this.on = false; clearTimeout(this.sayT); document.removeEventListener('keydown', this.keys, true); if (this.hold) this.hold.q.drop(); this.hold = this.sel = null; this.piles.clear(); this.things.clear(); if (this.table) this.table.close(); this.closed(); }
  quit() { this.on = false; document.removeEventListener('keydown', this.keys, true); if (this.table) { this.table.clear(); this.table.k = this.table.want = 0; } this.r.desk = null; this.app.living.desk = null; this.bare(false); }
  // The camera asks here (hero/rider.js).
  look(cam, dt) {
    const W = window.innerWidth, H = window.innerHeight, T = this.table; if (this.on) { this.t += dt; const low = H < 560; this.box.classList.toggle('low', low); this.stage.style.width = `${W}px`; const top = low ? 48 : 62, foot = low ? 10 : 64; T.free = [14 / W, top / H, (W - 28) / W, (H - top - foot) / H]; this.fit(W - 28, H - top - foot); if (this.m && this.m.hp < this.hp - 1.5) { this.M.say('You are attacked!', true); this.M.close(); } else if (this.m) this.hp = this.m.hp; if (this.on) this._tick(dt); } const u = T.look(cam, dt, W, H); this.cam = T.eye; if (!T.on && !this.on) { this.bare(false); if (this.r.desk === this) this.r.desk = null; this.app.living.desk = null; return 0; } if (this.on) this._dom(T.eye); return u;
  }
  get lamp() { return this.table && this.table.lamp; } fit() {} closed() {}
  say(t) { this.told.textContent = t; this.box.classList.add('telling'); clearTimeout(this.sayT); this.sayT = setTimeout(() => this.box.classList.remove('telling'), TELLS); }
  snd(n, k = 0.4) { this.app.sound.play(n, k); }
  // ---- the bag: one heap of each kind
  fits() { return true; }
  kinds() { return [...new Set(this.m.bag.map((e) => e[0]))].filter((id) => ITEMS[id].k !== 'quest' && this.fits(id)); }
  lay() {
    const T = this.table, C = this.L.cells, all = this.kinds(), pages = Math.max(1, Math.ceil(all.length / C.length)); this.page %= pages; const ids = all.slice(this.page * C.length, (this.page + 1) * C.length); this.more.hidden = pages < 2; for (const [id, p] of this.piles) if (!ids.includes(id)) { for (const q of p.l) q.drop(); p.node.remove(); this.piles.delete(id); }
    const taken = new Set([...this.piles.values()].map((p) => p.i)), gear = Object.values(this.m.gear); let next = 0; for (const id of ids) { let p = this.piles.get(id); if (!p) { while (taken.has(next)) next++; taken.add(next); p = { id, i: next, l: [], node: this._node(`heap${gear.includes(id) ? ' worn' : ''}`, (e) => this.grab('bag', id, null, e), () => this._over('bag', id, null)) }; p.num = el('small', {}); p.node.append(p.num, el('span', {}, `${ITEMS[id].n}${gear.includes(id) ? ', worn' : ''}`)); p.node.dataset.id = id; this.piles.set(id, p); } this._count(p); } void T;
  }
  _count(p) {
    const T = this.table, B = this.L.B, held = this.hold && this.hold.from === 'bag' && this.hold.id === p.id ? this.hold.n : 0, n = p.left = this.m.count(p.id) - held, [u, v] = this.L.cells[p.i], want = n <= 0 ? 0 : n >= 12 ? 3 : n >= 4 ? 2 : 1; p.num.textContent = n > 1 ? String(n) : ''; p.node.setAttribute('aria-label', `${ITEMS[p.id].n}, ${n} in your bag`); while (p.l.length > want) p.l.pop().drop();
    while (p.l.length < want) { const i = p.l.length, at = onFace(B, u + [0, 0.036, -0.034][i], v + [0, -0.03, 0.034][i], 0.002 + i * 0.004), q = T.goods(p.id, { most: this.L.big * [1, 0.86, 0.78][i], at, r: [B.a, 0, 0], spin: [0.12, 0.9, -0.7][i] + (p.i % 3) * 0.2, dark: B.a ? 0 : 0.5 }); q.tray = true; q.under = B.a ? -9 : B.o[1]; p.l.push(q); }
  }
  _node(cls, down, click) { const n = el('button', { class: cls, onclick: (e) => { if (!e.detail) click(); }, onpointerdown: (e) => { if (e.button) return; e.preventDefault(); n.focus({ preventScroll: true }); down(e); } }); this.stage.append(n); return n; }
  // ---- what is in the box. Every entry has its pictures, its number and its button; what is gone gives its picture to its like.
  sync(first = false) {
    const T = this.table, l = this.entries(), free = new Map(); for (const [e, o] of this.things) if (!l.includes(e)) { this.things.delete(e); o.node.remove(); if (o.tag) o.tag.remove(); const k = free.get(e[0]) || []; k.push(...o.l); free.set(e[0], k); } const poses = this.poses(l);
    l.forEach((e, i) => { let o = this.things.get(e); if (!o) { o = { l: [], node: this._node('heap thing', (ev) => this.grab('box', e[0], e, ev), () => this._over('box', e[0], e)) }; o.num = el('small', {}); o.node.append(o.num, el('span', {}, ITEMS[e[0]].n)); o.node.dataset.id = e[0]; this.things.set(e, o); if (this.dress) this.dress(e, o); } const n = e[1] - (this.hold && this.hold.e === e ? this.hold.n : 0), P = poses[i], want = n <= 0 ? 0 : this.L.single ? 1 : n >= 12 ? 3 : n >= 4 ? 2 : 1; o.n = n; o.P = P; o.z = i; o.num.textContent = n > 1 ? String(n) : ''; o.node.setAttribute('aria-label', `${ITEMS[e[0]].n}, ${n} ${this.inside}`); while (o.l.length > want) o.l.pop().drop(); while (o.l.length < want) { const old = (free.get(e[0]) || []).pop(), j = o.l.length, q = old || T.goods(e[0], { s: first ? P.s * 0.98 : 0.02, at: this._from ? this._from.slice() : [P.at[0], P.at[1] + (first ? 0 : 0.12), P.at[2]], r: [P.lean, P.yaw, 0], spin: P.spin, dark: P.lean ? 0 : 0.45 }); void j; o.l.push(q); }
      o.l.forEach((q, j) => { const a = P.yaw * 1 + j * 0.8, c = P.lean ? 0 : j ? 0.03 : 0; q.to = [P.at[0] + c * Math.cos(a + 1), P.at[1] + (P.lean ? 0 : j * P.h * 0.32), P.at[2] + c * Math.sin(a + 1)]; q.rto = [P.lean, P.lean ? P.yaw : P.yaw + j * 0.7, 0]; q.spinto = P.spin; q.sto = P.s * [1, 0.9, 0.82][j]; q.quick = 13; q.under = P.lean ? -9 : P.at[1]; }); }); this._from = null; for (const k of free.values()) for (const q of k) q.drop();
  }
  _after() { this.r.redress(); this.M.fresh(); this.app.changed(); this.changed(); this.sync(); for (const p of this.piles.values()) this._count(p); this.lay(); this._info(); }
  changed() {}
  // ---- hands
  _listen() {
    const s = this.stage; s.addEventListener('pointermove', (e) => { this.at = [e.clientX, e.clientY, e.pointerType !== 'mouse']; const h = this.hold; if (h && e.pointerId === h.pid) { h.X = e.clientX; h.Y = e.clientY; if (Math.hypot(h.X - h.x, h.Y - h.y) > 9) h.moved = true; } else if (this.pan && e.pointerId === this.pan.id) { this.scroll((e.clientY - this.pan.y) / 1); this.pan.y = e.clientY; } }); s.addEventListener('pointerdown', (e) => { if (this.hold && e.pointerId !== this.hold.pid) { this.turn(2); return; } /* a second finger turns what the first one holds */ if (e.target === s) { this._pick(null); if (this.scroll) this.pan = { id: e.pointerId, y: e.clientY }; } });
    const up = (e) => { if (this.pan && e.pointerId === this.pan.id) this.pan = null; if (this.hold && e.pointerId === this.hold.pid) this.let(e.type === 'pointercancel'); }; s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up); s.addEventListener('wheel', (e) => { e.preventDefault(); if (this.hold || !this.scroll) this.turn(e.deltaY > 0 ? 1 : -1); else this.scroll(-e.deltaY * 0.6); }, { passive: false }); this.keys = (e) => { if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); e.stopPropagation(); this.turn(2); } }; document.addEventListener('keydown', this.keys, true);
  }
  // from: 'bag' or 'box', e: the entry in the box
  grab(from, id, e, ev) {
    if (this.hold) return; const n = this._most(from, id, e); if (n < 1) return; const T = this.table, src = from === 'bag' ? this.piles.get(id) : this.things.get(e), p = src.l[0], h = this.hold = { from, id, e, n, pid: ev.pointerId, x: ev.clientX, y: ev.clientY, X: ev.clientX, Y: ev.clientY, t: performance.now(), touch: ev.pointerType !== 'mouse', moved: false, r: from === 'box' ? this.turnOf(e) : 0, up: from === 'box' && this.upOf ? this.upOf(e) : undefined }; h.q = T.goods(id, { s: p.s, at: p.at, r: p.r, spin: p.spin, quick: 24, dark: 0.4 }); h.left = p.at[0] < 0; if (from === 'bag') this._count(src); else this.sync(); this.snd('tap', 0.25); try { this.stage.setPointerCapture(ev.pointerId); } catch (err) { /* synthetic pointer */ }
  }
  _most(from, id, e) { return this.L.single && !this.many ? 1 : from === 'bag' ? this.m.count(id) : e[1]; }
  let(lost) {
    const h = this.hold; this.hold = null; this.num.hidden = true; const back = () => { h.q.drop(); if (h.from === 'bag') { const p = this.piles.get(h.id); if (p) this._count(p); } else { this._from = h.q.at.slice(); this.sync(); } }; if (lost) { back(); return; }
    if (!h.moved) { back(); if (h.half) { this._go(h.from, h.id, h.e, h.n, null); return; } const now = performance.now(), key = h.e || h.id; if (this.last && this.last.key === key && now - this.last.t < TWICE) { this.last = null; this._over(h.from, h.id, h.e); return; } this.last = { key, t: now }; this._pick({ from: h.from, id: h.id, e: h.e }); return; }
    const to = this.where(h); if (!to) { back(); return; } this._from = h.q.at.slice(); h.q.drop(); if (to.bag) { if (h.from === 'bag') { back(); return; } this._go('box', h.id, h.e, h.n, null); return; } if (h.from === 'bag') this._go('bag', h.id, null, h.n, { ...to, r: h.r }); else { const e = this.shift(h.e, h.n, { up: h.up, ...to, r: h.r }); this.snd('step', 0.35); this._after(); if (e) this._pick({ from: 'box', id: h.id, e }); }
  }
  // Over to the other side, all of it (or as many as may go at once).
  _over(from, id, e) { if (from === 'bag' && !this.piles.has(id)) return; this._go(from, id, e, this._most(from, id, e), null); }
  _cross(half) { const s = this.sel; if (!s) return; const n = this._most(s.from, s.id, s.e); this._go(s.from, s.id, s.e, half ? Math.ceil(n / 2) : n, null); }
  _go(from, id, e, n, to) {
    if (n < 1) return;
    if (from === 'bag') { const p = this.piles.get(id); if (!this._from && p && p.l[0]) this._from = p.l[0].at.slice(); const k = this.into(id, n, to); if (!k) { this._from = null; this.snd('undo', 0.3); this._count(p); return; } this.snd('step', 0.35); if (k < n) this.say(this.full); } else { const k = this.outof(e, n); if (!k) { this._from = null; this.say('Your bag is full.'); this.snd('undo', 0.3); this.sync(); return; } this.snd('tap', 0.4); if (k < n) this.say('Your bag is full.'); if (this.sel && this.sel.e === e && !this.entries().includes(e)) this.sel = null; }
    if (this.sel && this.sel.from === 'bag' && !this.m.has(this.sel.id)) this.sel = null; this._after();
  }
  turn(d) { const h = this.hold, s = this.sel; if (h) { h.r = (h.r + d + 16) % 16; h.set = true; this.snd('tap', 0.2); return; } if (!s || s.from !== 'box') return; this.spin(s.e, d); this.snd('tap', 0.25); this.app.changed(); this.changed(); this.sync(); }
  _pick(s) { this.sel = s; this._info(); }
  _info() { const s = this.sel; this.info.hidden = !s; if (!s) return; const n = s.from === 'bag' ? this.m.count(s.id) : s.e[1]; this.name.textContent = `${ITEMS[s.id].n}${n > 1 ? ` × ${n}` : ''}`; this.bits.turn.hidden = s.from === 'bag'; this.bits.half.hidden = !(n > 1) || (this.L.single && !this.many); this.bits.all.textContent = s.from === 'bag' ? this.put : 'Take'; if (this.told2) this.told2(s); }
  // ---- every frame
  _tick(dt) {
    const T = this.table, h = this.hold, B = this.L.B; if (h && !h.moved && !h.half && h.n > 1 && performance.now() - h.t > HALF) { h.half = true; h.n = Math.ceil(h.n / 2); this.snd('step', 0.3); if (h.from === 'bag') this._count(this.piles.get(h.id)); else this.sync(); } for (const [key, o] of [...this.piles.entries(), ...this.things.entries()]) { const on = this.sel && (this.sel.e || this.sel.id) === key, lit = on ? 0.32 + 0.12 * Math.sin(this.t * 4) : o.node.matches(':hover,:focus-visible') ? 0.3 : 0; for (const q of o.l) q.lit = lit; } void B;
    if (this.step) this.step(dt); if (h) { const y = h.Y - (h.touch && h.moved ? 40 : 0), P = this.held(h, h.X, y), q = h.q; q.to = P.at; q.rto = [P.lean, P.yaw, 0]; q.spinto = P.spin; q.sto = P.s * (h.half || h.n <= 3 ? 1 : 1.08); q.under = P.under === undefined ? -9 : P.under; const p = [P.at[0] + (h.left ? -0.012 : 0.012), P.at[1] + 0.03 + Math.min(0.06, q.h * q.s), P.at[2] + 0.075]; if (h.left) { T.left(p, 0.6, [-0.62, -0.12, 0]); T.right(this.L.rest[1], 0.35); } else { T.right(p, 0.6, [-0.62, 0.12, 0]); T.left(this.L.rest[0], 0.35); } } else { const x = this.at && this.cam ? Math.max(-1, Math.min(1, this.at[0] / window.innerWidth * 2 - 1)) : 0, [a, b] = this.L.rest; T.left([a[0] + x * 0.08, a[1], a[2]], 0.3); T.right([b[0] + x * 0.08, b[1], b[2]], 0.3); }
  }
  _dom(cam) {
    const T = this.table, B = this.L.B, P = [], box = (n, p, w, d, z = 0) => { const [X, Y, s] = T.seen(cam, ...p); P.push({ n, X, Y, s, W: Math.max(44, w * s), H: Math.max(40, d * s), z }); }; for (const p of this.piles.values()) { const none = !(p.left > 0); p.node.classList.toggle('empty', none); const [u, v] = this.L.cells[p.i]; box(p.node, onFace(B, u, v, 0.02), this.L.cell[0], this.L.cell[1]); if (none) P.pop(); } for (const o of this.things.values()) { o.node.hidden = o.n <= 0; if (o.n > 0) box(o.node, o.P.mid || o.P.at, o.P.wide || 0.18, o.P.high || 0.17, 2 + o.z); } share(P); const W = window.innerWidth, H = window.innerHeight; for (const e of P) { e.n.style.cssText = `transform:translate(${Math.round(e.X - e.W / 2)}px,${Math.round(e.Y - e.H / 2)}px);width:${Math.floor(e.W)}px;height:${Math.floor(e.H)}px;z-index:${e.z}`; e.n.classList.toggle('off', e.Y < 30 || e.Y > H - 6 || e.X < 0 || e.X > W); }
    if (this.label) this.label(cam); const h = this.hold; this.num.hidden = !h || h.n < 2; if (h && h.n > 1) { this.num.textContent = `${h.n}${h.half ? ' (half)' : ''}`; this.num.style.transform = `translate(${Math.round(h.X + 22)}px,${Math.round(h.Y - (h.touch ? 74 : 34))}px)`; }
  }
}
