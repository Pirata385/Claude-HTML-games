// What mortals leave behind in a box: the living one, those who died, what they built, what they opened and cleared. Also
// the wells of magic and the bandits of the season. Belongs to the box, whoever is looking at it.
import { Things } from '../render/things.js';
import { planWells, ELEMENTS } from './magic.js';
import { planCamps } from './lairs.js';
import { cleanBook, PLACED } from './book.js';
import { planGate } from './gate.js';
import { handOver } from '../life/claim.js';
import { Kin, KIN, numberOf, ageOf, keyOf, birthOf, firstOf, wonderOf, chance } from './kin.js';
import { BANNERS } from '../life/names.js';
import { SHAPE, MOST as LITTER } from './drops.js';
import { holds, MOST } from './torch.js';
import { Homes } from '../inside/homes.js';
import { Works, strainOf, sourceOf, SECS } from './heat.js';
import { ORES } from './ore.js';
import { ITEMS } from './items.js';
const SOLID = { tent: [1.05, 1.5], workbench: [0.8, 0.95], furnace: [0.8, 1.6], anvil: [0.45, 0.85], chest: [0.45, 0.7] };
export class Stead {
  constructor(living) { this.L = living; this.things = new Things(); this.works = new Works(); this.extra = []; this.lights = []; this.clear(); }
  clear() { this.book = cleanBook(null); this.works.set(this.book.works); this.homes = new Homes(this.book, null); this.kin = new Kin(this.book, null); this.wells = []; this.camps = []; this.gate = null; this.season = -1; this.world = null; this.extra = []; this.lights = []; this.v = (this.v || 0) + 1; this.things.show([]); }
  set(world, life, book) { this.v++; this.world = world; this.life = life; this.book = cleanBook(book); this.works.set(this.book.works); this.homes = new Homes(this.book, life); this.kin = new Kin(this.book, life); this.kinT = 1; this.wells = planWells(world, life.towns); for (const w of this.wells) w.y = world.sample(w.x, w.z, 1).h; const G = this.gate = planGate(world, life.towns); if (G) { G.y = world.sample(G.x, G.z, 1).h; G.awake = 0; } this.season = -1; this.sweep(); if (world.deep) for (const b of world.deep.all) b.props.forEach((p, i) => { if (this.book.opened[`${b.d.seed}:${i}`] && p.k !== 'CHEST' && p.k !== 'SARCO') p.gone = true; }); for (const d of world.deep ? world.deep.list : []) d.empty = this.book.empty[d.seed] !== undefined; }
  // ---- fires at work. Each place has a name of its own, by where it stands.
  where(p) { return { key: `p${p.x.toFixed(1)}:${p.z.toFixed(1)}`, x: p.x, y: p.y, z: p.z }; }
  _work(p) { return this.works.of(`${this.where(p).key}:${p.k === 'campfire' ? 'fire' : 'furnace'}`); }
  busy(p) { const W = (p.k === 'campfire' || p.k === 'furnace') && this._work(p); return !!W && (W.jobs.length > 0 || W.coal > 0 || Object.keys(W.hot).length > 0 || Object.keys(W.out).length > 0); }
  // They follow the time of the world, which goes on while a page is open.
  _fires() {
    const l = this.life; if (!l || Math.abs(l.year - (this.fireY || 0)) * SECS < 0.2) return; this.fireY = l.year; const all = this.works.tick(this.life.year); if (!all.length) return; const A = this.L.app, H = A.rider.on && A.rider.hands, h = H && H.m && A.rider.hero, near = (W, r) => h && Math.hypot(W.x - h.x, W.z - h.z) < r; let news = false;
    for (const [, W, e] of all) { news = news || e.k !== 'cold'; if (e.k === 'burst') this._burst(W, e.hot, near(W, 60)); else if (!h) continue; else if (e.k === 'done') { H.say(`${e.n > 1 ? `${e.n} × ` : ''}${ITEMS[e.out].n}: ready.`, true); if (near(W, 14)) A.sound.play(W.k === 'fire' ? 'sizzle' : 'clang', 0.4); } else if (e.k === 'dust') H.say(`${e.n > 1 ? `${e.n} × ` : ''}${ITEMS[e.id].n}: used up, nothing but dust.`, true); else if (e.k === 'cold' && near(W, 20)) H.say('The furnace is not hot enough.', true); } if (news) A.changed();
  }
  // Too many stones in one place. They are lost; whoever stands there is hurt, but nobody dies of it.
  _burst(W, hot, seen) {
    const A = this.L.app, fx = this.L.fx, k = Object.entries(hot).reduce((s, [id, n]) => s + n * (1 + Object.keys(ORES).indexOf(id) * 0.02), 0), y = W.y + 0.7, H = A.rider.on && A.rider.hands, m = H && H.m; if (seen || !A.rider.on) { for (const id of Object.keys(hot)) { fx.emit('spark', W.x, y, W.z, 26, { speed: 9, up: 4, col: ORES[id].c }); fx.emit('light', W.x, y, W.z, 18, { spread: 0.8, speed: 5, up: 1, scale: 1.6, col: ORES[id].c }); } fx.emit('flame', W.x, y, W.z, 30, { spread: 0.7, speed: 7, up: 3, scale: 2.2 }); fx.emit('smoke', W.x, y + 0.6, W.z, 14, { spread: 1, scale: 2, up: 1.4 }); fx.emit('rock', W.x, y, W.z, 20, { spread: 0.4, speed: 7, up: 4, scale: 0.7 }); }
    if (m) { const h = A.rider.hero, d = Math.hypot(W.x - h.x, W.y - h.y, W.z - h.z); if (seen) { A.sound.play('boom', Math.max(0.2, 1 - d / 60)); A.god.shake = Math.max(A.god.shake || 0, Math.max(0, 0.5 - d / 50)); } H.say('The Calorisites have shattered!', true); if (d < 7 && !m.divine && !(H.evade > 0)) { const hurt = Math.min(m.hp - Math.min(m.hp, m.maxHp * 0.08), Math.min(60, 22 + k * 1.6) * (1 - d / 9)); if (hurt > 0) { m.hp -= hurt; H._pain({ dealt: hurt }, hurt); } } if (A.ui.modal && A.ui.modal.mine === 'make') A.ui.mortal.close(); }
    const F = this.L.crowd.fight; for (const b of this.L.crowd.list) { if (b.dead || b.gone || b.hide || Math.hypot(b.x - W.x, b.z - W.z) > 7 || Math.abs(b.y - W.y) > 4) continue; if (b.hp === undefined) b.hp = F.health(b); b.hp = Math.max(1, b.hp - 30); if (!(b.hate > 0)) { b.fear = 8; b.fx = W.x; b.fz = W.z; b.act = ''; b.there = false; } }
  }
  // Bandits come and go with the years.
  sweep() { const s = Math.floor(this.life.year / 3); if (s === this.season) return; this.season = s; this.camps = planCamps(this.life, this.world).filter((c) => this.book.done[c.id] === undefined); for (const k of Object.keys(this.book.done)) if (/^c\d+-/.test(k) && !k.startsWith(`c${s}-`)) delete this.book.done[k]; }
  // Somebody whom the player lived as is gone for good. A realm they led goes to an heir or to the oldest.
  pass(q) {
    if (!q || !this.life) return; const at = numberOf(q.key), me = at && at.i >= KIN && this.kin.at(at.i); if (me) me.dead = this.life.year; if (!q.realm) return; const C = this.L.crowd, H = this.kin.heir(q.uid), y = this.life.year; if (H) H.realm = q.realm; handOver(this.life, q.realm, (t) => { const o = H ? { name: H.name, sex: H.sex, age: ageOf(H, y) } : C.eldest(t); return o && { name: o.name, sex: o.sex, age: o.age }; }, !!H); q.realm = 0;
  }
  // Children arrive, grow and surprise. Goes on whether or not the player is in a body.
  _family(dt) {
    if ((this.kinT -= dt) > 0) return; this.kinT = 1.5; const K = this.kin, l = this.life, ui = this.L.app.ui.mortal; for (const k of K.arrive(chance())) { const t = l.town(k.town); l.tell('town', birthOf(k), t.x, t.z, true); ui.born(k); this.L.app.changed(); } for (const [k, g] of K.shows()) { const t = l.town(k.town) || { x: 0, z: 0 }; l.tell('wrath', wonderOf(k, g, ageOf(k, l.year)), t.x, t.z, true); } if (!ui.ui.modal) for (const k of K.grew()) { this.L.crowd.renew(keyOf(k)); if (k.blood && Math.floor(ageOf(k, l.year) / 2) === 2) { const t = l.town(k.town) || { x: 0, z: 0 }; l.tell('town', firstOf(k), t.x, t.z, true); } } K.settle(this.homes);
  }
  serialize(me) { if (me) this.book.me = me; return this.book; }
  // The things near the eye. extra: arrows, floats and sparks of this moment.
  update(cam, dt, fx) {
    if (!this.world) return; this.year = (this.year || 0) + dt; if (dt > 0 && this.life) { this._family(dt); this._fires(); } const c = cam.position, near = (q, r) => Math.abs(q.x - c.x) < r && Math.abs(q.z - c.z) < r, l = [], S = this.book; this.lights = []; for (const q of S.placed) { if (!near(q, 170) || PLACED[q.k] === 'CRAFT') continue; /* those are drawn with the traffic */ const W = q.k === 'furnace' ? this._work(q) : null, strain = W ? strainOf(W.hot) : 0, at = W && W.jobs[0] ? sourceOf(W, W.jobs[0].out).k : '', shake = strain >= 1 - 1e-9 ? 0.02 * Math.min(2, strain) : 0; l.push({ k: PLACED[q.k], x: q.x + shake * Math.sin(this.year * 91), y: q.y, z: q.z + shake * Math.cos(this.year * 83), yaw: q.yaw, tilt: q.tilt || 0, out: this._out(q) });
      // A furnace burns only while something melts in it; stones shine through its mouth in their own colour.
      if (strain > 0 && dt > 0 && near(q, 40)) for (const id of Object.keys(W.hot)) if (Math.random() < dt * (1.5 + 9 * Math.min(1.5, strain))) fx.emit(shake ? 'spark' : 'light', q.x + Math.sin(q.yaw) * 0.7, q.y + 0.4, q.z + Math.cos(q.yaw) * 0.7, 1, { spread: 0.2, speed: shake ? 2 : 0.3, up: 0.8, scale: 0.7, col: ORES[id].c }); if (shake && dt > 0 && near(q, 16) && Math.random() < dt * 0.9) this.L.app.sound.play('sizzle', 0.5);
      if (q.k === 'campfire' || at) { this.lights.push([q.x, q.y + 0.9, q.z, 13]); if (dt > 0 && near(q, 70)) { if (Math.random() < dt * 3) fx.emit('ember', q.x, q.y + 0.7, q.z, 1, { spread: 0.2, up: 1.4 }); if (Math.random() < dt * 1.6) fx.emit('smoke', q.x, q.y + 1.2, q.z, 1, { spread: 0.15, up: 0.9, scale: 0.8 }); } } }
    this._torches(c, dt, fx, l);
    if (this.life) for (const t of this.life.towns) if (t.claims) { const k = this.life.realm(t.k); for (const [x, z] of t.claims) if (near({ x, z }, 420)) l.push({ k: 'CLAIM', x, y: this.world.sample(x, z, 1).h, z, yaw: x % 6, c: k ? BANNERS[k.color] : undefined, out: 1 }); } for (const q of S.drops) if (near(q, 90)) l.push({ k: SHAPE[q.k], x: q.x, y: q.y, z: q.z, yaw: q.yaw, out: this._out(q) }); for (const q of S.graves) if (near(q, 110)) l.push({ k: 'GRAVE', x: q.x, y: q.y, z: q.z, yaw: q.yaw, out: this._out(q) }); for (const q of this.wells) if (near(q, 260)) { const E = ELEMENTS[q.el]; l.push({ k: 'WELL', x: q.x, y: q.y, z: q.z, yaw: q.x % 6, c: E.c, out: 1 }); if (near(q, 60)) { this.lights.push([q.x, q.y + 1, q.z, 11]); if (dt > 0 && Math.random() < dt * 5) fx.emit('light', q.x, q.y + 0.4, q.z, 1, { spread: 0.9, up: 0.8, scale: 0.6, col: E.c }); } } const G = this.gate; if (G && near(G, 420)) { G.awake = Math.max(0, G.awake - dt * 0.5); l.push({ k: G.awake > 0.05 ? 'GATEWAY' : 'GATE', x: G.x, y: G.y, z: G.z, yaw: G.yaw, c: [120, 210, 255], out: 1 }); if (near(G, 60)) { this.lights.push([G.x, G.y + 3, G.z, 9 + 8 * G.awake]); if (dt > 0 && Math.random() < dt * (3 + 26 * G.awake)) fx.emit('light', G.x, G.y + 2.9, G.z, 1, { spread: 1.8, up: 0.5, scale: 0.6, col: [140, 215, 255] }); } }
    for (const q of this.camps) if (near(q, 170)) { l.push({ k: 'CAMPFIRE', x: q.x, y: q.y === undefined ? (q.y = this.world.sample(q.x, q.z, 1).h) : q.y, z: q.z, out: 1 }); for (let i = 0; i < 2; i++) { const a = q.x + i * 2.4, X = q.x + Math.cos(a) * 5.2, Z = q.z + Math.sin(a) * 5.2; l.push({ k: 'TENT', x: X, y: this.world.sample(X, Z, 1).h, z: Z, yaw: Math.atan2(q.x - X, q.z - Z), out: 1 }); } this.lights.push([q.x, q.y + 0.9, q.z, 13]); if (dt > 0 && Math.random() < dt * 4) fx.emit('ember', q.x, q.y + 0.7, q.z, 1, { spread: 0.2, up: 1.4 }); } for (const q of this.extra) l.push(q); l.push(...this.L.arts.items()); this.things.show(l);
  }
  // ---- torches: [x, y, z, yaw, on a wall]
  light(q) { const T = this.book.torches; if (T.length >= MOST) return false; T.push([q.x, q.y, q.z, q.yaw, q.wall ? 1 : 0].map((v) => Math.round(v * 1000) / 1000)); return true; }
  // The one at hand, in the direction f.
  torchAt(x, y, z, f, r = 2.4) { let best = null, m = r; for (const q of this.book.torches) { const X = q[0] - x, Z = q[2] - z, d = Math.hypot(X, Z); if (d > m || Math.abs(q[1] - y - 0.8) > 2.4 || (d > 0.7 && (X * f[0] + Z * f[1]) / d < 0.6)) continue; m = d; best = q; } return best; }
  unlight(q) { const i = this.book.torches.indexOf(q); if (i >= 0) this.book.torches.splice(i, 1); return i >= 0; }
  _torches(c, dt, fx, l) {
    const w = this.world, T = this.book.torches, S = w.wrap ? w.m.side : 0; if (!T.length) return; const check = dt > 0 && (this.holdT = (this.holdT || 0) - dt) < 0; if (check) this.holdT = 0.5; for (const q of T.slice()) {
      let X = q[0] - c.x, Z = q[2] - c.z; if (S) { X -= S * Math.round(X / S); Z -= S * Math.round(Z / S); } if (Math.abs(X) > 130 || Math.abs(Z) > 130) continue; const x = c.x + X, z = c.z + Z, wall = q[4] === 1, lean = wall ? 0.26 : 0, d = Math.hypot(X, q[1] - c.y, Z), fx1 = x + Math.sin(q[3]) * lean, fz1 = z + Math.cos(q[3]) * lean, y1 = q[1] + (wall ? 0.5 : 1.25);
      if (check && d < 50 && !holds(w, { x, y: q[1], z, yaw: q[3], wall })) { this.unlight(q); fx.emit('ember', fx1, y1, fz1, 14, { spread: 0.1, speed: 2, up: 1 }); fx.emit('smoke', fx1, y1, fz1, 4, { spread: 0.1, scale: 0.6 }); continue; }
      l.push({ k: wall ? 'SCONCE' : 'STAKE', x, y: q[1], z, yaw: q[3], out: this._out({ x, y: q[1], z }) }); if (d < 90) this.lights.push([x + Math.sin(q[3]) * (wall ? 0.7 : 0), y1 + 0.35, z + Math.cos(q[3]) * (wall ? 0.7 : 0), 13.5, 1]); if (dt > 0 && d < 24) { if (Math.random() < dt * 1.4) fx.emit('ember', fx1, y1 + 0.2, fz1, 1, { spread: 0.05, up: 1 }); }
    }
  }
  // Under the open sky, where the bulb lights it?
  _out(q) { return this.world.sample(q.x, q.z, 1).h0 - q.y < 2 ? 1 : 0; }
  // Something falls to the ground here.
  drop(l) { const w = this.world, D = this.book.drops; for (const q of l) { const s = w.sample(q.x, q.z, 1); D.push({ ...q, y: Math.max(s.h, s.water - 0.12) }); } while (D.length > LITTER) D.shift(); }
  // Round things to walk around.
  blocks(x, z, o) { const put = (q, r, h) => { if (Math.hypot(q.x - x, q.z - z) < 14) o.push({ x: q.x, z: q.z, r, top: q.y + h, low: q.y - 1, id: q, flat: h < 2 }); }; for (const q of this.book.placed) if (SOLID[q.k]) put(q, ...SOLID[q.k]); for (const q of this.wells) put(q, 1.45, 0.6); const G = this.gate; if (G) for (const s of [2.5, -2.5]) put({ x: G.x + Math.cos(G.yaw) * s, z: G.z + Math.sin(G.yaw) * s, y: G.y }, 0.55, 5.6); }
  // People who died with the player inside them are not seen in their town again.
  get lost() { const o = [], y = this.life ? this.life.year : 0; for (const [k, v] of Object.entries(this.book.done)) if (/^t\d+\.\d+$/.test(k) && y - v < 60) o.push(k); return o; }
  // f: what lies this way counts as nearer
  near(x, z, r, kinds, f, y) { let best = null, m = 1e9; for (const q of this.book.placed) { if ((kinds ? !kinds.includes(q.k) : PLACED[q.k] === 'CRAFT') || (y !== undefined && Math.abs(q.y - y) > 3)) continue; const l = Math.hypot(q.x - x, q.z - z), d = f ? l - 1.6 * ((q.x - x) * f[0] + (q.z - z) * f[1]) / (l || 1) : l; if (l < r && d < m) { m = d; best = q; } } return best; }
  shadow(r, cam) { this.things.shadow(r, cam); } render(r, cam) { this.things.render(r, cam); }
}
