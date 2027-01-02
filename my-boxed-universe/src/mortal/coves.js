// What no harbour office knows of: the coves of the pirates, with somebody at the fire who buys without asking, and the ships
// that lie on the sea bed with what was in their holds. Where both are is in life/pirates.js and life/fleets.js (l.wrecks).
import { coveNear, covesOf, piratesOf } from '../life/pirates.js';
import { ownShips, stow, unload, aboardOf, hotIn, roomIn, crewMost, HIRE } from '../life/captain.js';
import { CARGO, listCargo } from '../life/cargo.js';
import { SHIPS } from '../life/ships.js';
import { lie } from '../life/shipping.js';
import { personName } from '../life/names.js';
import { Rng, hash2 } from '../core/rng.js';
export const FENCE = { hot: 0.85, clean: 0.5, hire: 1.5, paper: 1.25 }; // shares of what a crate is worth, and what hands and lost papers cost there
const LOADS = 45, turned = (q, a, b) => [q.x + Math.cos(q.yaw) * a - Math.sin(q.yaw) * b, q.z + Math.sin(q.yaw) * a + Math.cos(q.yaw) * b];
// What the fence pays for n crates of a ship, and takes them when it is meant.
export function fenced(s, id, n, real = false) { const k = Math.min(n, aboardOf(s, id)), all = aboardOf(s, id), hot = hotIn(s, id), clean = Math.min(k, all - hot), c = Math.round(CARGO[id].v * (Math.max(0, k - clean) * FENCE.hot + clean * FENCE.clean)); if (real) unload(s, id, k); return c; }
export const paperFor = (v) => Math.max(20, Math.round(v * FENCE.paper)); // a price on a head, gone from the books
export class Coves {
  constructor(H) { this.H = H; this.begin(); }
  begin() { this.t = 0; this.here = []; this.props = []; this.cove = null; this.wreck = null; }
  get l() { return this.H.L.life; } get w() { return this.l.w; } get book() { const S = this.H.m.sea; return S.seen || (S.seen = []); }
  get list() { return covesOf(this.l); }
  knows(id) { return this.book.includes(id); } learn(id) { if (!this.knows(id)) { this.H.m.sea.seen = [...this.book, id].slice(-40); this.H.app.changed(); return true; } return false; }
  update(dt) {
    const H = this.H, h = H.h; if (!this.l || !H.m || (this.t -= dt) > 0) return; this.t = 0.5; if (H.r.visit.on || H.r.depth > 4 || H.divine) { this.clear(); return; } const c = coveNear(this.l, h.x, h.z, 95); if (c !== this.cove) { this.clear(); this.cove = c; } if (c) this.camp(c);
    /* what lies below */ let best = null, d = 75; for (const q of this.l.wrecks || []) { const e = Math.hypot(this.w.way(h.x, q.x), this.w.way(h.z, q.z)); if (e < d) { d = e; best = q; } } this.wreck = best; if (best && this.l.year - best.y > 0.005 && (d < 40 || h.y < this.w.sample(h.x, h.z, 1).water - 3.5) && this.learn(`w${best.id}`)) H.say(best.left.length || best.gold ? `Something lies on the sea bed here: the ${best.name}.` : `The ${best.name} lies here. Somebody has emptied it.`, true);
  }
  clear() { for (const a of this.here) { const i = this.H.hosts.indexOf(a); if (i >= 0) this.H.hosts.splice(i, 1); if (!a.gone) this.H.L.crowd.dismiss(a); } this.here = []; this.props = []; this.cove = null; }
  // The fire, the tents, the crates, and who sits there.
  camp(c) {
    const H = this.H, h = H.h, y = (x, z) => this.w.sample(x, z, 1).h; if (this.learn(`c${c.id}`)) H.say(`You have found ${c.name}. Nobody here asks where anything comes from.`, true); if (!this.props.length) for (const [k, a, b, t] of [['CAMPFIRE', 0, 0, 0], ['TENT', -4.6, -2.6, 2.1], ['TENT', 4.2, -3.4, -2.4], ['CRATES', 3.1, 1.2, 0.5], ['CRATES', -3.4, 1.9, 1.3], ['LOGSEAT', 0.2, -1.9, 0], ['LANTERNPOST', 1.9, 3.4, 0]]) { const [x, z] = turned(c, a, b), Y = y(x, z); if (this.w.sample(x, z, 1).water > Y) continue; this.props.push({ k, x, y: Y, z, yaw: k === 'TENT' ? Math.atan2(c.x - x, c.z - z) : c.yaw + t, out: 1 }); }
    if (this.here.length && this.here.every((a) => !a.gone && H.L.crowd.list.includes(a))) return; if (Math.hypot(c.x - h.x, c.z - h.z) > 80) return; this.here = this.here.filter((a) => !a.gone && H.L.crowd.list.includes(a)); const cul = (piratesOf(this.l)[0] || this.l.towns[0] || { cul: 0 }).cul; for (const [i, a, b, t, pose] of [[0, 1.6, 1.1, 0, ''], [1, -1.3, -1.9, 0.2, 'sit'], [2, 1.2, -1.9, -0.3, 'sit']]) { if (this.here.some((q) => q.seat === i)) continue; const [x, z] = turned(c, a, b), g = this.w.sample(x, z, 1); if (g.water > g.h) continue; const s = hash2(c.id, i, 31), n = H.host({ type: 'p', role: 'master', job: i ? 'guard' : 'trader', master: { id: 'fence', t: null, fine: 0 }, fence: c, seat: i, floor: 2, who: { name: personName(cul, new Rng(c.id * 13 + i)), sex: hash2(c.id, i, 33) < 0.5 ? 1 : 0, age: 28 + Math.floor(s * 34), job: 'sailor', roll: s, cul }, age: 28 + Math.floor(s * 34), x, z, unit: { kind: 'crew', id: 9000 + i, k: 0, cul, name: c.name }, i, stand: { x, z, yaw: c.yaw + t, pose } }); n.yaw = c.yaw + t; this.here.push(n); }
  }
  signs(out, lights, fx, dt) { for (const p of this.props) { out.push(p); if (p.k === 'CAMPFIRE') { lights.push([p.x, p.y + 0.9, p.z, 13]); if (dt > 0 && Math.random() < dt * 4) fx.emit('ember', p.x, p.y + 0.7, p.z, 1, { spread: 0.2, up: 1.4 }); } } }
  // ---- at the fire
  ships() { const c = this.cove; return c ? ownShips(this.l).filter((s) => Math.hypot(this.w.way(c.sx, s.x), this.w.way(c.sz, s.z)) < 120) : []; }
  sell(s, id, n) { const c = fenced(s, id, n, true); this.H.m.gold += c; return c; }
  hire(s) { const c = Math.round(HIRE * FENCE.hire); if (this.H.m.gold < c || (s.crew || 0) >= crewMost(s)) return false; this.H.m.gold -= c; s.crew = (s.crew || 0) + 1; return true; }
  paper(k) { const m = this.H.m, c = paperFor(m.law[k] || 0); if (m.gold < c) return false; m.gold -= c; delete m.law[k]; this.H.law(); return true; }
  // ---- at the bottom
  offer() {
    const q = this.wreck, h = this.H.h, H = this.H; if (!q || H.divine || (h.mode !== 'swim' && h.mode !== 'walk')) return null; const S = SHIPS[q.c], X = this.w.way(q.x, h.x), Z = this.w.way(q.z, h.z), c = Math.cos(q.yaw), s = Math.sin(q.yaw), u = Math.abs(c * X + s * Z), w = Math.abs(-s * X + c * Z), y = lie(this.w, q)[1]; if (u > S.W + 2.6 || w > S.L + 2 || h.y > y + 4 + S.L * 0.4) return null; if (!q.left.length && !q.gold) return null; return { t: `Search the ${q.name}`, go: () => this.search(q) };
  }
  search(q) {
    const H = this.H, m = H.m, own = ownShips(this.l).filter((s) => Math.hypot(this.w.way(q.x, s.x), this.w.way(q.z, s.z)) < LOADS && roomIn(s) > 0)[0], said = []; if (q.gold) { m.gold += q.gold; said.push(`${q.gold} coins`); q.gold = 0; H.app.sound.play('chest', 0.8); } const up = []; if (own) { for (const e of q.left) { const k = stow(own, e[0], e[1]); if (k) { up.push([e[0], k]); e[1] -= k; } } q.left = q.left.filter((e) => e[1] > 0); } if (up.length) said.push(`${listCargo(up)}, hauled up to the ${own.name}`); H.L.fx.emit('dust', H.h.x, H.h.y + 0.4, H.h.z, 14, { spread: 0.8, up: 0.6, speed: 0.8 }); H.app.sound.play('creak', 0.6);
    H.say(`${said.length ? `${said.join(', and ')}.` : ''}${q.left.length ? `${said.length ? ' ' : ''}${listCargo(q.left)} still ${q.left.length > 1 || q.left[0][1] > 1 ? 'lie' : 'lies'} in the hold. ${own ? 'Your ship is full.' : 'You need a ship of your own above it to haul that up.'}` : ''}`, true); if (m.learn && said.length) m.learn('sailing', 20); H.app.changed();
  }
}
