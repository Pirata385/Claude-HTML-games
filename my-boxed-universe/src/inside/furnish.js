// Setting up one's own house: a piece is held in front, turned, coloured and set down where there is room for it.
import { KIT, spread } from './kit.js';
import { priceOf } from './homes.js';
import { ITEMS } from '../mortal/items.js';
import { eyes } from '../mortal/gaze.js';
export class Furnish {
  constructor(visit) { this.V = visit; this.on = false; this.id = null; this.p = null; this.turn = 0; this.c = 0; this.at = null; this.ok = false; this.t = 0; this.was = null; }
  get homes() { return this.V.L.stead.homes; } get h() { return this.V.own; } get m() { return this.V.r.me; }
  start() { if (!this.V.own || this.on) return; if (this.V.seat) this.V.stand(); this.on = true; this.id = null; this.V.r.first = false; }
  stop() { if (!this.on) return; this.drop(); this.on = false; this.V.view && this.V.view.refresh(); }
  // What a piece would cost now: { how: 'store' | 'need' | 'coins' | null, coins }
  price(id) { const h = this.h, m = this.m, f = KIT[id], coins = priceOf(id); if (h.store[id] > 0) return { how: 'store', coins }; if (Object.entries(f.need).every(([k, n]) => m.has(k, n))) return { how: 'need', coins }; return { how: m.gold >= coins ? 'coins' : null, coins }; }
  needs(id) { return Object.entries(KIT[id].need).map(([k, n]) => `${n} ${ITEMS[k].n.toLowerCase()}`).join(', '); }
  hold(id) { this.start(); this.drop(); this.id = id; this.t = 0; }
  // Takes up a piece that stands there already.
  lift(p) { this.drop(); this.id = p.k; this.p = p; this.was = { ...p }; this.turn = p.turn; this.c = p.c || 0; const i = this.h.props.indexOf(p); this.h.props.splice(i, 1); this.V.refit(); this.t = 0; }
  // Lets go of what is held; a piece that was only moved goes back to its place.
  drop() { if (this.p) { Object.assign(this.p, this.was); this.h.props.push(this.p); this.p = null; this.V.refit(); } this.id = null; this.at = null; }
  rotate() { if (this.id) { this.turn = (this.turn + 1) & 3; this.t = 0; this.V.app.sound.play('tap', 0.4); } }
  colour() { if (this.id && KIT[this.id].tint) { this.c = (this.c + 1) % 6; this.t = 0; this.V.app.sound.play('tap', 0.4); } }
  away() { if (!this.id) return; const V = this.V; if (this.p) { if (this.p.bag && this.p.bag.length) { V.H.say({ BOOKS: 'Take the books out first.', SHELF: 'Clear the shelf first.', RACK: 'Take the weapons off first.' }[this.id] || 'Empty the chest first.', true); return; } this.h.store[this.id] = (this.h.store[this.id] || 0) + 1; this.p = null; V.H.say(`${KIT[this.id].n}: put away. It waits in the list.`); V.app.changed(); } this.id = null; this.at = null; V.view.refresh(); }
  put() {
    const V = this.V, h = this.h, m = this.m, id = this.id; if (!id || !this.at) return; if (!this.ok) { V.H.say(this.at.bad ? 'That belongs on a wall. Go closer to one.' : 'There is no room for it here.', true); return; }
    if (this.p) { const f = KIT[id], a = this.at; Object.assign(this.p, { x: a.x, z: a.z, turn: a.turn, room: a.q.id, y: a.q.y + (f.hang || 0) + (f.ceil ? a.q.h : 0), ...(f.tint ? { c: this.c } : {}) }); h.props.push(this.p); this.p = null; this.id = null; }
    else { const q = this.price(id); if (!q.how) { V.H.say(`That takes ${this.needs(id)}, or ${q.coins} coins.`, true); return; } if (q.how === 'store') { if (!--h.store[id]) delete h.store[id]; } else if (q.how === 'need') for (const [k, n] of Object.entries(KIT[id].need)) m.take(k, n); else m.gold -= q.coins; this.homes.put(h, id, this.at, this.c); V.H.learn('craft', q.how === 'need' ? 4 : 0.5); V.H.hud.fresh(); if (!this.price(id).how) this.id = null; }
    V.app.sound.play('thud', 0.6); V.refit(); this.t = 0; V.app.changed();
  }
  // The piece in front that could be moved.
  aimed(f) { const V = this.V, H = V.hall, h = V.r.hero; let best = null, m = 1e9; for (const p of this.h.props) { const K = KIT[p.k], [x, y, z] = H.world(p), dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz), on = (dx * f[0] + dz * f[1]) / (d || 1); if (Math.abs(y - (K.hang || 0) - (K.ceil ? 3 : 0) - h.y) > 1.8 || d > Math.max(K.w, K.d) / 2 + 1.6 || on < (d < 0.8 ? -0.2 : 0.45)) continue; const s = d - on * 1.2 + (K.flat ? 0.8 : 0); if (s < m && eyes(V.H, x, y, z, Math.max(K.w, K.d) / 2, Math.max(0.2, K.h))) { m = s; best = p; } } return best; }
  offer(f) { if (this.id) return { t: this.ok ? `Set down the ${KIT[this.id].n.toLowerCase()}` : 'No room for it here', go: () => this.put() }; const p = this.aimed(f); return p ? { t: `Move the ${KIT[p.k].n.toLowerCase()}`, go: () => this.lift(p) } : null; }
  tick(dt) {
    if (!this.on || (this.t -= dt) > 0) return; this.t = 0.07; const V = this.V, h = V.r.hero, H = V.hall; if (!this.id) { V.view.refresh(); return; } const f = [-Math.sin(V.r.yaw), -Math.cos(V.r.yaw)], x = h.x - H.x, y = h.y - H.y, z = h.z - H.z, a = this.at = this.homes.aim(H.plan, this.id, x, y, z, f, this.turn); if (!a) { this.ok = false; V.view.refresh(); return; }
    const K = KIT[this.id], [w, d] = spread(this.id, a.turn), me = !K.flat && !K.hang && !K.ceil && Math.abs(a.x - x) < w + 0.3 && Math.abs(a.z - z) < d + 0.3, key = `${a.x}|${a.z}|${a.turn}|${h.y | 0}|${this.h.props.length}`; if (key !== this.key) { this.key = key; this.fit = !a.bad && this.homes.can(this.h, H.plan, this.id, a.x, a.z, a.turn, a.q); } this.ok = this.fit && !me; V.view.refresh({ k: this.id, x: a.x, z: a.z, y: a.q.y + (K.hang || 0) + (K.ceil ? a.q.h : 0), turn: a.turn, c: this.c, ghost: this.ok ? 2 : 3 });
  }
}
