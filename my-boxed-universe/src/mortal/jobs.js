// What the trades of a mortal look like out in the world: the letterbox at the door, the walls that a builder raises, and
// what those who live on the land bring home on top of what others would.
import { mailOf, solidsOf, gapTo } from '../build/foot.js';
import { CULTURES } from '../life/names.js';
import { WORK, siteOf, bring, strike, lacks, stocked } from './townwork.js';
import { ITEMS } from './items.js';
import { eyes } from './gaze.js';
const R = Math.random, low = (id) => ITEMS[id].n.toLowerCase();
export const isA = (m, id) => !!(m && m.calling && m.calling.id === id);
// What a day's work gives on top, for whoever does it for a living. r: 0..1
export const MORE = {
  wood: (n, r) => Math.round(n * 0.4 + r), ore: (r) => (r < 0.4 ? 1 : 0), beast: 0.4, bite: 0.55 /* of the time until a fish bites */, fish: (r) => (r < 0.5 ? 1 : 0),
};
export class Jobs {
  constructor(H) { this.H = H; this.t = 0; }
  get m() { return this.H.m; } get S() { return this.H.S.shops; } get l() { return this.H.L.life; } get app() { return this.H.app; }
  // What the hands could do here.
  offer(h, f) { if (h.mount || h.boat || h.mode === 'fly' || this.H.r.depth > 1.5) return null; return this._box(h, f) || this._site(h, f); }
  _box(h, f) {
    for (const q of this.S.list) { if (!q.l || Math.abs(q.x - h.x) > 9 || Math.abs(q.z - h.z) > 9) continue; const b = this.S.building(q), t = this.l.town(q.town); if (!b || b.p < 1 || !t) continue; const [x, z] = mailOf(b, t.seed), dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (d > 1.7 || (d > 0.7 && (dx * f[0] + dz * f[1]) / d < 0.45) || !eyes(this.H, x, h.y - 0.3, z, 0.35, 1.8)) continue; const n = this.S.post.box(q).filter((e) => !e.read).length; return { t: n ? `Open the letterbox, ${n} new` : 'Open the letterbox', hot: n > 0, go: () => { this.H.act = { id: 'bend', a: 0 }; this.app.ui.mortal.trades.post.open(q); } }; } return null;
  }
  _site(h, f) {
    for (const q of this.S.list) for (const o of q.orders) {
      if (o.k !== 'site') continue; const b = siteOf(this.l, o), t = b && this.l.town(o.far === undefined ? o.at0 : o.far); if (!b || Math.abs(b.x - h.x) > 14 || Math.abs(b.z - h.z) > 14) continue; let d = 1e9; for (const s of solidsOf(b, t.seed, CULTURES[t.cul].style)) d = Math.min(d, gapTo(s, h.x, h.z).d); if (d > 3.4) continue; const dx = b.x - h.x, dz = b.z - h.z, l = Math.hypot(dx, dz) || 1; if ((l > 2 && (dx * f[0] + dz * f[1]) / l < 0.2) || !eyes(this.H, b.x, h.y - 0.6, b.z, 4, 5)) continue;
      const m = this.m, L = lacks(o), mine = L.filter(([id]) => m.has(id)); if (mine.length) return { t: `Bring ${mine.map(([id, n]) => `${Math.min(n, m.count(id))} ${low(id)}`).join(', ')}`, hot: true, go: () => { const got = bring(o, m); if (!got.length) return; this.H.act = { id: 'bend', a: 0 }; this.app.sound.play('chop', 0.8); this.H.fx.emit('dust', h.x + dx / l * 1.4, h.y + 0.2, h.z + dz / l * 1.4, 10, { spread: 0.8, speed: 1, up: 0.5 }); for (const [id, n] of got) this.H.say(`-${n} ${ITEMS[id].n}`); this.H.hud.fresh(); this.app.changed(); } };
      const W = WORK[o.w], top = Math.floor(W.blows * stocked(o) + 1e-9); if ((o.blows || 0) < top) return { t: `Build ${W.n}, ${Math.round(b.p * 100)}%`, hot: true, go: () => this._strike(q, o, b, t, h, [dx / l, dz / l]) }; return { t: `Still needed: ${L.map(([id, n]) => `${n} ${low(id)}`).join(', ')}`, go: () => this.H.say('Without that it goes no higher.') };
    } return null;
  }
  _strike(q, o, b, t, h, f) {
    const H = this.H; if (H.h.t < this.t) return; if (!H.m.tired(8)) { H.hud.puff(); return; } this.t = H.h.t + 0.5; const e = strike(this.l, o, H.divine ? 4 : 1); if (!e) return; H.act = { id: 'hew', a: 0 }; this.app.sound.play('chop', 0.9); H.fx.emit('chip', h.x + f[0] * 1.3, h.y + 1.2, h.z + f[1] * 1.3, 5, { speed: 2.4, up: 1.4 }); H.learn('craft', 1.6); this.H.L.builds.force = true; t.v++; H.hud.work(o.blows / WORK[o.w].blows); if (e !== 'done') return;
    H.hud.work(0); this.S.done(q, o, true); H.m.gold += o.pay; H.m.bond(o.who.key, 8); for (const a of H.L.crowd.list) if (a.town === t && a.type === 'p') H.m.bond(H._key(a), 2); H.L.crowd.stir(b.x, b.z, 26, 'love', 4); this.app.sound.play('bless', 0.9); H.fx.emit('dust', b.x, h.y + 0.5, b.z, 30, { spread: 4, speed: 1.4, up: 1 }); H.say(`${WORK[o.w].n[0].toUpperCase()}${WORK[o.w].n.slice(1)} stands. +${o.pay} coins`, true); this.l.tell('town', `${H.m.name} has built ${WORK[o.w].n} in ${t.name}.`, b.x, b.z); H.hud.fresh(); this.app.changed();
  }
  // Places on the compass: { x, z, n, main }
  places() {
    const o = [], l = this.l; for (const q of this.S.list) for (const e of q.orders) { if (e.sent) continue; const g = this.goal(e); if (g) o.push({ ...g, order: e.id }); } return o;
  }
  // Where an order has to go: to a wall, to somebody one can see, or to their town.
  goal(e) {
    const l = this.l; if (e.k === 'site') { const b = siteOf(l, e); return b ? { x: b.x, z: b.z, n: `Build ${WORK[e.w].n}` } : null; } if (e.far === undefined) return null; const t = l.town(e.far); if (!t) return null; const a = e.k === 'mission' ? this.H.L.crowd.list.find((p) => p.town === t && p.job === 'ruler' && !p.dead && !p.gone) : this.H.L.crowd.list.find((p) => p.town === t && !p.dead && !p.gone && !p.hide && this.H._key(p) === e.who.key); const n = e.k === 'mission' ? `The ruler in ${t.name}` : `${ITEMS[e.item].n} for ${e.who.name}`; return a ? { x: a.x, z: a.z, n } : { x: t.x, z: t.z, n: `${n}${e.k === 'mission' ? '' : `, ${t.name}`}` };
  }
  // On top of what a trunk, a rock, a beast or a pull of the line gives.
  wood(n) { return isA(this.m, 'woodcutter') ? MORE.wood(n, R()) : 0; }
  ore() { return isA(this.m, 'miner') ? MORE.ore(R()) : 0; }
}
