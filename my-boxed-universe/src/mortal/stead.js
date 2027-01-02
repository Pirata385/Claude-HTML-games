// What mortals leave behind in a box: the living one, those who died, what they built, what they opened and cleared. Also
// the wells of magic and the bandits of the season. Belongs to the box, whoever is looking at it.
import { Things } from '../render/things.js';
import { planWells, ELEMENTS } from './magic.js';
import { planCamps } from './lairs.js';
import { cleanBook, PLACED, lived, endOf } from './book.js';
import { allOf } from './self.js';
import { booksIn, pack } from '../books/own.js';
import { planGate } from './gate.js';
import { handOver } from '../life/claim.js';
import { Kin, KIN, numberOf, ageOf, keyOf, birthOf, firstOf, wonderOf, chance } from './kin.js';
import { BANNERS } from '../life/names.js';
import { SHAPE, MOST as LITTER } from './drops.js';
import { holds, MOST } from './torch.js';
import { Homes } from '../inside/homes.js';
import { Shops } from '../inside/shops.js';
import { Works, strainOf, sourceOf, SECS } from './heat.js';
import { ORES } from './ore.js';
import { mailOf } from '../build/foot.js';
import { Blast } from './blast.js';
import { ITEMS } from './items.js';
import { hasFleece, isShorn } from './fleece.js';
import { Parcels } from './parcels.js';
import { freeOf } from '../life/couriers.js';
import { mewsOf, gateOf, lend } from '../life/mews.js';
import { BOX } from '../build/stables.js';
import { behind, camps, gear } from '../life/camping.js';
import { follow } from './citizen.js';
import { keep, drop, others, bury } from './lives.js';
import { bereft } from '../life/court.js';
import { Selves } from './selves.js';
const SOLID = { tent: [1.05, 1.5], workbench: [0.8, 0.95], loom: [0.62, 1.6], furnace: [0.8, 1.6], anvil: [0.45, 0.85], chest: [0.45, 0.7] };
// The place so many metres back along the way that a unit has come.
export class Stead {
  constructor(living) { this.L = living; this.things = new Things(); this.works = new Works(); this.blast = new Blast(living); this.extra = []; this.lights = []; this.carts = new Map(); this.gates = new Map(); this.selves = new Selves(this); this.clear(); }
  clear() { this.selves.clear(); this.blast.clear(); this.book = cleanBook(null); this.works.set(this.book.works); this.homes = new Homes(this.book, null); this.shops = new Shops(this.book, null, this.homes); this.parcels = new Parcels(this.book, null, this.homes, this.shops); this.kin = new Kin(this.book, null); this.wells = []; this.camps = []; this.gate = null; this.season = -1; this.world = null; this.extra = []; this.lights = []; this.v = (this.v || 0) + 1; this.things.show([]); }
  set(world, life, book) { this.v++; this.world = world; this.life = life; this.selves.clear(); if (life) { life.onToll = (...q) => this.selves.toll(...q); life.onBlow = (...q) => this.selves.blow(...q); } this.blast.clear(); this.book = cleanBook(book); if (life) { for (const q of this.book.lives) follow(q, life.moved); for (const k of this.book.kids) if (k.realm && life.moved[k.realm]) k.realm = life.moved[k.realm]; } this.works.set(this.book.works); this.homes = new Homes(this.book, life); this.homes.open(); this.shops = new Shops(this.book, life, this.homes); this.shops.who = (t, most) => this.L.crowd.somebody(t, most); this.shops.person = (t, i) => this.L.crowd.who(t, i); this.shops.gone = (key) => this.lost.includes(key); this.shops.purse = (q, n) => { const R = this.L.app.rider, m = R.on && R.mortal; if (!m || m.uid !== q.by || m.gold < n) return 0; m.gold -= n; return n; }; this.L.crowd.helps = (t, i) => { const q = this.shops.of(t); return q && q.help && q.help.i === i && !q.shut && !this.shops.busy(q) ? this.shops.building(q) : null; }; this.shops.post.camps = () => this.camps; this.parcels = new Parcels(this.book, life, this.homes, this.shops); this.parcels.lives = (key, w) => { const q = numberOf(key), t = q && life.town(q.town), C = this.L.crowd, e = t && !this.lost.includes(key) && !(C.away && C.away.has(key)) ? C.who(t, q.i) : null; return !!e && e.name === w.name; }; /* the shops of the townspeople (life/firms.js) open none beside the player's own, and nobody who is dead or walks with the player keeps one */ life.trades = (t) => this.shops.list.filter((q) => q.town === t.id).map((q) => q.trade); life.awaits = () => [...new Set(this.shops.list.filter((q) => q.l > 0).map((q) => q.town))].map((id) => life.town(id)).filter(Boolean); /* where caravans (life/caravans.js) are waited for */ life.absent = (key) => { const C = this.L.crowd; return key === C.me || !!(C.away && C.away.has(key)); }; this.kin = new Kin(this.book, life); this.kinT = 1; this.wells = planWells(world, life.towns); for (const w of this.wells) w.y = world.sample(w.x, w.z, 1).h; const G = this.gate = planGate(world, life.towns); if (G) { G.y = world.sample(G.x, G.z, 1).h; G.awake = 0; } this.season = -1; this.sweep(); if (world.deep) for (const b of world.deep.all) b.props.forEach((p, i) => { if (this.book.opened[`${b.d.seed}:${i}`] && p.k !== 'CHEST' && p.k !== 'SARCO') p.gone = true; }); for (const d of world.deep ? world.deep.list : []) d.empty = this.book.empty[d.seed] !== undefined; }
  // ---- fires at work. Each place has a name of its own, by where it stands.
  where(p) { return { key: `p${p.x.toFixed(1)}:${p.z.toFixed(1)}`, x: p.x, y: p.y, z: p.z }; }
  _work(p) { return this.works.of(`${this.where(p).key}:${p.k === 'campfire' ? 'fire' : 'furnace'}`); }
  busy(p) { const W = (p.k === 'campfire' || p.k === 'furnace') && this._work(p); return !!W && (W.jobs.length > 0 || W.coal > 0 || Object.keys(W.hot).length > 0 || Object.keys(W.out).length > 0); }
  // They follow the time of the world, which goes on while a page is open.
  _fires() {
    const l = this.life; if (!l || Math.abs(l.year - (this.fireY || 0)) * SECS < 0.2) return; this.fireY = l.year; const all = this.works.tick(this.life.year); if (!all.length) return; const A = this.L.app, H = A.rider.on && A.rider.hands, h = H && H.m && A.rider.hero, near = (W, r) => h && Math.hypot(W.x - h.x, W.z - h.z) < r; let news = false;
    for (const [key, W, e] of all) { news = news || e.k !== 'cold'; if (e.k === 'burst') { /* too many stones in one place: they are lost */ const by = near(W, 60) || !A.rider.on; this.blast.light(W, e.hot, key, !by); if (H && near(W, 14)) H.say('The stones are breaking. Get away!', true); if (A.ui.modal && A.ui.modal.mine === 'make' && near(W, 14)) A.ui.mortal.close(); } else if (!h) continue; else if (e.k === 'done') { H.say(`${e.n > 1 ? `${e.n} × ` : ''}${ITEMS[e.out].n}: ready.`, true); if (near(W, 14)) A.sound.play(W.k === 'fire' ? 'sizzle' : 'clang', 0.4); } else if (e.k === 'dust') H.say(`${e.n > 1 ? `${e.n} × ` : ''}${ITEMS[e.id].n}: used up, nothing but dust.`, true); else if (e.k === 'cold' && near(W, 20)) H.say('The furnace is not hot enough.', true); } if (news) A.changed();
  }
  // The fires go on wherever the player is: out here, and behind a door, where nothing else of this is drawn (living.within).
  burn(dt) { if (dt > 0 && this.life) this._fires(); this.blast.tick(dt); }
  // Bandits come and go with the years.
  sweep() { const s = Math.floor(this.life.year / 3); if (s === this.season) return; this.season = s; this.camps = planCamps(this.life, this.world).filter((c) => this.book.done[c.id] === undefined); for (const k of Object.keys(this.book.done)) if (/^c\d+-/.test(k) && !k.startsWith(`c${s}-`)) delete this.book.done[k]; }
  // Somebody whom the player lived as is gone for good. A realm they led goes to an heir or to the oldest.
  pass(q) {
    if (!q || !this.life) return; const at = numberOf(q.key), me = at && at.i >= KIN && this.kin.at(at.i); if (me) me.dead = this.life.year; if (q.uid) this.kin.mourn(q.uid); if (!q.realm) return; const C = this.L.crowd, H = this.kin.heir(q.uid), y = this.life.year; if (H) H.realm = q.realm; handOver(this.life, q.realm, (t) => { const o = H ? { name: H.name, sex: H.sex, age: ageOf(H, y) } : C.eldest(t); return o && { name: o.name, sex: o.sex, age: o.age }; }, !!H); q.realm = 0;
  }
  // One of the player's lives is over while nobody was in that body. q: the life as it was kept, by: of what. All of it goes into a grave.
  lay(q, by) {
    const S = this.book, y = this.life.year, age = Math.floor(q.age); bury(S, { x: q.x, y: q.y, z: q.z, yaw: q.yaw || 0, name: q.name, age, by, y1: y, gold: q.gold, bag: allOf(q) }); this.life.tell('town', `${q.name} died at ${age}, ${endOf(by)}.`, q.x, q.z); S.past.unshift({ name: q.name, age, by, y, done: q.done }); S.past.length = Math.min(30, S.past.length); if (!(q.blood && bereft(this.life, q.roll, `dies ${endOf(by)}`, q.blood)) /* a throne or a horn passes on */ && /^t\d+\./.test(q.key)) S.done[q.key] = y; drop(S, q.uid); this.pass(q); this.L.app.changed();
  }
  // Those who wait grow older, too.
  _lives() { const R = this.L.app.rider; for (const q of others(this.book, R.on ? R.mortal : R.coming && R.coming.mortal)) { const d = lived(q, this.life.year); if (!d.dead) continue; const e = this.selves.get(q.uid); if (e) { this.selves.end(e, 'old age'); continue; } this.lay(d.me, 'old age'); this.L.app.ui.mortal.lives.over(d.me, 'old age', this.book.graves[this.book.graves.length - 1]); } }
  // Children arrive, grow and surprise. Goes on whether or not the player is in a body.
  _family(dt) {
    if ((this.kinT -= dt) > 0) return; this.kinT = 1.5; this._lives(); const K = this.kin, l = this.life, ui = this.L.app.ui.mortal; for (const k of K.arrive(chance())) { const t = l.town(k.town); l.tell('town', birthOf(k), t.x, t.z, true); ui.born(k); this.L.app.changed(); } for (const [k, g] of K.shows()) { const t = l.town(k.town) || { x: 0, z: 0 }; l.tell('wrath', wonderOf(k, g, ageOf(k, l.year)), t.x, t.z, true); } if (!ui.ui.modal) for (const k of K.grew()) { this.L.crowd.renew(keyOf(k)); if (k.blood && Math.floor(ageOf(k, l.year) / 2) === 2) { const t = l.town(k.town) || { x: 0, z: 0 }; l.tell('town', firstOf(k), t.x, t.z, true); } } K.settle(this.homes);
  }
  serialize(me, soul) { const b = this.book; if (me) keep(b, me); const l = pack(booksIn(b, soul && soul.bag)); if (l.length) b.texts = l; else delete b.texts; return b; }
  // The things near the eye. extra: arrows, floats and sparks of this moment.
  update(cam, dt, fx) {
    if (!this.world) return; this.year = (this.year || 0) + dt; if (dt > 0 && this.life) { this._family(dt); this.selves.tick(dt); } this.burn(dt); if (this.life) for (const a of this.L.crowd.list) if (hasFleece(a)) a.shorn = isShorn(this.book.shorn, a, this.life.year); const c = cam.position, near = (q, r) => Math.abs(q.x - c.x) < r && Math.abs(q.z - c.z) < r, l = [], S = this.book; this.lights = []; for (const q of S.placed) { if (q === this.hush /* somebody has it open: ui/trunk.js */ || !near(q, 170) || PLACED[q.k] === 'CRAFT') continue; /* those are drawn with the traffic */ const W = q.k === 'furnace' ? this._work(q) : null, strain = W ? strainOf(W.hot) : 0, at = W && W.jobs[0] ? sourceOf(W, W.jobs[0].out).k : '', shake = Math.max(strain >= 1 - 1e-9 ? 0.02 * Math.min(2, strain) : 0, q.k === 'furnace' ? this.blast.shake(`${this.where(q).key}:furnace`) : 0); l.push({ k: PLACED[q.k], x: q.x + shake * Math.sin(this.year * 91), y: q.y, z: q.z + shake * Math.cos(this.year * 83), yaw: q.yaw, tilt: q.tilt || 0, out: this._out(q) });
      // A furnace burns only while something melts in it; stones shine through its mouth in their own colour.
      if (strain > 0 && dt > 0 && near(q, 40)) for (const id of Object.keys(W.hot)) if (Math.random() < dt * (1.5 + 9 * Math.min(1.5, strain))) fx.emit(shake ? 'spark' : 'light', q.x + Math.sin(q.yaw) * 0.7, q.y + 0.4, q.z + Math.cos(q.yaw) * 0.7, 1, { spread: 0.2, speed: shake ? 2 : 0.3, up: 0.8, scale: 0.7, col: ORES[id].c }); if (shake && dt > 0 && near(q, 16) && Math.random() < dt * 0.9) this.L.app.sound.play('sizzle', 0.5);
      if (q.k === 'campfire' || at) { this.lights.push([q.x, q.y + 0.9, q.z, 13]); if (dt > 0 && near(q, 70)) { if (Math.random() < dt * 3) fx.emit('ember', q.x, q.y + 0.7, q.z, 1, { spread: 0.2, up: 1.4 }); if (Math.random() < dt * 1.6) fx.emit('smoke', q.x, q.y + 1.2, q.z, 1, { spread: 0.15, up: 0.9, scale: 0.8 }); } } }
    this._torches(c, dt, fx, l);
    if (this.life) for (const t of this.life.towns) if (t.claims) { const k = this.life.realm(t.k); for (const [x, z] of t.claims) if (near({ x, z }, 420)) l.push({ k: 'CLAIM', x, y: this.world.sample(x, z, 1).h, z, yaw: x % 6, c: k ? BANNERS[k.color] : undefined, out: 1 }); } for (const q of S.drops) if (near(q, 90)) l.push({ k: SHAPE[q.k], x: q.x, y: q.y, z: q.z, yaw: q.yaw, out: this._out(q) }); for (const q of S.graves) if (near(q, 110)) l.push({ k: 'GRAVE', x: q.x, y: q.y, z: q.z, yaw: q.yaw, out: this._out(q) }); for (const q of this.wells) if (near(q, 260)) { const E = ELEMENTS[q.el]; l.push({ k: 'WELL', x: q.x, y: q.y, z: q.z, yaw: q.x % 6, c: E.c, out: 1 }); if (near(q, 60)) { this.lights.push([q.x, q.y + 1, q.z, 11]); if (dt > 0 && Math.random() < dt * 5) fx.emit('light', q.x, q.y + 0.4, q.z, 1, { spread: 0.9, up: 0.8, scale: 0.6, col: E.c }); } } this._post(near, l, dt, fx); if (this.life) this.L.crowd.derby.things(near, l, (t) => { const k = this.life.realm(t.k); return k ? BANNERS[k.color] : undefined; }); const G = this.gate; if (G && near(G, 420)) { G.awake = Math.max(0, G.awake - dt * 0.5); l.push({ k: G.awake > 0.05 ? 'GATEWAY' : 'GATE', x: G.x, y: G.y, z: G.z, yaw: G.yaw, c: [120, 210, 255], out: 1 }); if (near(G, 60)) { this.lights.push([G.x, G.y + 3, G.z, 9 + 8 * G.awake]); if (dt > 0 && Math.random() < dt * (3 + 26 * G.awake)) fx.emit('light', G.x, G.y + 2.9, G.z, 1, { spread: 1.8, up: 0.5, scale: 0.6, col: [140, 215, 255] }); } }
    for (const q of this.camps) if (near(q, 170)) { l.push({ k: 'CAMPFIRE', x: q.x, y: q.y === undefined ? (q.y = this.world.sample(q.x, q.z, 1).h) : q.y, z: q.z, out: 1 }); for (let i = 0; i < 2; i++) { const a = q.x + i * 2.4, X = q.x + Math.cos(a) * 5.2, Z = q.z + Math.sin(a) * 5.2; l.push({ k: 'TENT', x: X, y: this.world.sample(X, Z, 1).h, z: Z, yaw: Math.atan2(q.x - X, q.z - Z), out: 1 }); } this.lights.push([q.x, q.y + 0.9, q.z, 13]); if (dt > 0 && Math.random() < dt * 4) fx.emit('ember', q.x, q.y + 0.7, q.z, 1, { spread: 0.2, up: 1.4 }); } this.selves.things(near, l, dt, fx, this.lights); for (const q of this.extra) l.push(q); l.push(...this.L.arts.items()); { const H = this.L.app.rider.hands; if (H && H.aboard) { l.push(...H.aboard.battle.items()); H.coves.signs(l, this.lights, fx, dt); } } this.things.show(l);
  }
  // The letterboxes of the workshops, and the carts that caravans pull behind them.
  _post(near, l, dt = 0, fx = null) {
    const L = this.life, w = this.world; if (!L) return; this._mews(near, l, dt); for (const q of this.shops.list) { if (!(q.l > 0) || !near(q, 130)) continue; const b = this.shops.building(q), t = L.town(q.town); if (!b || b.p < 1) continue; const [x, z, yaw] = mailOf(b, t.seed), k = L.realm(t.k); l.push({ k: this.shops.post.flag(q) ? 'MAILBOXUP' : 'MAILBOX', x, y: w.sample(x, z, 1).h, z, yaw, c: k ? BANNERS[k.color] : undefined, out: 1 }); }
    for (const u of [...L.units, ...(L.post || [])]) { if ((u.kind !== 'caravan' && !u.ride) || u.air || !u.path || !near(u, 150)) continue; const K0 = L.realm(u.k); if (u.sea) { const at = behind(u, 1.5); l.push({ k: 'BOAT', x: u.x, y: w.sample(u.x, u.z, 1).water - 0.12, z: u.z, yaw: Math.atan2(u.x - at[0], u.z - at[1]), s: u.ride ? 1 : 1.5, out: 1 }); continue; } if (u.ride) continue; if (camps(u)) { this._camp(u, l, dt, fx, K0 ? BANNERS[K0.color] : undefined); continue; } this.carts.delete(u.id); const at = behind(u, 3.1), s = w.sample(at[0], at[1], 1); if (s.water > s.h + 0.1) continue; const d = L.decks && L.decks.at(at[0], at[1]), y = d !== null && d !== undefined && d > s.h - 0.3 ? d : s.h, k = L.realm(u.k), f = [u.x - at[0], u.z - at[1]], n = Math.hypot(...f) || 1, h2 = w.sample(at[0] + f[0] / n, at[1] + f[1] / n, 1).h; l.push({ k: 'CART', x: at[0], y, z: at[1], yaw: Math.atan2(f[0], f[1]), tilt: d === null || d === undefined ? Math.max(-0.4, Math.min(0.4, Math.atan2(s.h - h2, 1))) : 0, c: k ? BANNERS[k.color] : undefined, out: 1 }); }
  }
  // Where the couriers have their horses: the sign, and the gates of the boxes. One stands open while its horse is away.
  _mews(near, l, dt) {
    const L = this.life, w = this.world; for (const t of L.towns) {
      if (!t.b || !near(t, 330)) continue; if (lend(L, t)) this.v++; const q = mewsOf(L, t); if (!q || !near(q, 170)) continue; const k = L.realm(t.k), c = k ? BANNERS[k.color] : undefined, y = (x, z) => w.sample(x, z, 1).h, u = q.row ? q.n * q.w / 2 + 0.75 : 0, v = q.row ? q.front : 0, X = q.x + q.s[0] * u + q.f[0] * v, Z = q.z + q.s[1] * u + q.f[1] * v; l.push({ k: 'POSTSIGN', x: X, y: y(X, Z), z: Z, yaw: -q.r, c, out: 1 });
      if (!q.row || q.car || !t.mews || t.mews[0].p < 0 || !near(q, 90)) continue; const home = freeOf(L, t); for (let i = 0; i < q.n; i++) { const g = gateOf(q, i), id = `${t.id}.${i}`, to = q.who[i] === undefined || home.includes(q.who[i]) ? 0 : 1.85, was = this.gates.get(id), a = was === undefined ? to : was + Math.max(-1.6 * dt, Math.min(5 * dt, to - was)); this.gates.set(id, a); l.push({ k: 'STALLGATE', x: g[0], y: y(q.x + q.s[0] * (i - (q.n - 1) / 2) * BOX, q.z + q.s[1] * (i - (q.n - 1) / 2) * BOX), z: g[1], yaw: -g[2] - a, out: 1 }); }
    }
  }
  // A caravan that rests, or that sits beside a broken wheel. The cart is pushed to its place, the tent stands when it is there.
  _camp(u, l, dt, fx, c) {
    const w = this.world, y = (x, z) => w.sample(x, z, 1).h; for (const [k, x, z, f] of gear(u)) {
      const yaw = Math.atan2(f[0], f[1]); if (k === 'CART') { let q = this.carts.get(u.id); if (!q || Math.hypot(q[0] - x, q[1] - z) > 45) this.carts.set(u.id, (q = [x, z, yaw])); const d = Math.hypot(x - q[0], z - q[1]), m = Math.min(d, 2.2 * dt); if (d > 0.01) { q[0] += (x - q[0]) / d * m; q[1] += (z - q[1]) / d * m; } let t = (yaw - q[2]) % 6.2832; if (t > 3.1416) t -= 6.2832; if (t < -3.1416) t += 6.2832; q[2] += t * Math.min(1, dt * (d < 3 ? 1.6 : 0.2)); l.push({ k, x: q[0], y: y(q[0], q[1]), z: q[1], yaw: q[2], c, out: 1 }); if (d > 2) return; continue; }
      l.push({ k, x, y: y(x, z), z, yaw, c, out: 1 }); if (k === 'CAMPFIRE') { this.lights.push([x, y(x, z) + 0.9, z, 12]); if (fx && dt > 0 && Math.random() < dt * 4) fx.emit('ember', x, y(x, z) + 0.7, z, 1, { spread: 0.2, up: 1.4 }); }
    }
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
  blocks(x, z, o) { const put = (q, r, h) => { if (Math.hypot(q.x - x, q.z - z) < 14) o.push({ x: q.x, z: q.z, r, top: q.y + h, low: q.y - 1, id: q, flat: h < 2 }); }; for (const q of this.book.placed) if (SOLID[q.k]) put(q, ...SOLID[q.k]); for (const q of this.wells) put(q, 1.45, 0.6); this.L.crowd.derby.blocks(x, z, o); const G = this.gate; if (G) for (const s of [2.5, -2.5]) put({ x: G.x + Math.cos(G.yaw) * s, z: G.z + Math.sin(G.yaw) * s, y: G.y }, 0.55, 5.6); }
  // People who died with the player inside them are not seen in their town again.
  get lost() { const o = [], y = this.life ? this.life.year : 0; for (const [k, v] of Object.entries(this.book.done)) if (/^t\d+\.\d+$/.test(k) && y - v < 60) o.push(k); return o; }
  // f: what lies this way counts as nearer
  near(x, z, r, kinds, f, y, seen) { let best = null, m = 1e9; for (const q of this.book.placed) { if ((kinds ? !kinds.includes(q.k) : PLACED[q.k] === 'CRAFT') || (y !== undefined && Math.abs(q.y - y) > 3)) continue; const l = Math.hypot(q.x - x, q.z - z), d = f ? l - 1.6 * ((q.x - x) * f[0] + (q.z - z) * f[1]) / (l || 1) : l; if (l < r && d < m && (!seen || seen(q))) { m = d; best = q; } } return best; }
  shadow(r, cam) { this.things.shadow(r, cam); } render(r, cam) { this.things.render(r, cam); }
}
