// Those who teach a class: masters of the sword and of the bow on a training yard near the town hall, and hermits who live
// by the entrance of a crypt and know what a scythe is for. Where they are follows from the land and the town; nothing of it
// is saved. Here is also the duel that somebody has to win who wants to change from one class to another.
import { CLASSES, take, tested } from './classes.js';
import { idOf, PIECES } from './regalia.js';
import { ITEMS } from './items.js';
import { hallOf } from '../life/halls.js';
import { raceOf } from '../life/races.js';
import { personName, BANNERS } from '../life/names.js';
import { bloodOf } from '../life/azhuran.js';
import { dress } from '../creatures/human.js';
import { dressAzhuran } from '../creatures/azhuran.js';
import { dressMortal } from '../hero/look.js';
import { Rng, hash2, hashInt } from '../core/rng.js';
export const TITLE = { sword: 'Master of the sword', archer: 'Master of the bow', reaper: 'Hermit', mage: 'Battlemage of the school', peace: 'Drillmaster', bestial: 'Elder of the claws' }, HOURS = [7, 20];
const YARDS = new Set(['sword', 'archer']), SIZE = { fire: 3, well: 1.6, market: 4.4, keep: 8, hall: 6, factory: 9.5, station: 10.5, school: 7.8, office: 7.4, hospital: 8, power: 8.4, airport: 13, shrine: 6.4, dock: 4, work: 4.2 }, kept = new WeakMap(), TAU = 6.2832, ROOM = 4.4;
const council = (t) => hallOf(t, 'townhall') || (t.b || []).find((b) => (b.t === 'hall' || b.t === 'keep') && b.p >= 1) || null;
// Which classes a town teaches: both in a capital, one or both elsewhere, none where nobody meets to decide anything.
export function taught(l, t) { const k = l.realm(t.k); if (!k || raceOf(t.cul).apart || k.era < 1 || t.pop < 22) return []; if (k.capital === t.id) return ['sword', 'archer']; const h = hash2(t.seed, 61, 7); return h < 0.4 ? ['sword'] : h < 0.8 ? ['archer'] : ['sword', 'archer']; }
// The yard: level, dry and free ground, as near to the town hall as there is any. Returns { x, z, yaw } or null.
export function yardOf(l, t) {
  if (!t.b || !taught(l, t).length) return null; const c = kept.get(t); if (c && c.v === t.v) return c.at; const H = council(t), o = H ? [H.x, H.z] : [t.x, t.z], w = l.w, all = [...t.b.filter((b) => b.p > -1).map((b) => [b.x, b.z, SIZE[b.t] || 4]), ...(t.halls || []).map((h) => [h.x, h.z, 5.4]), ...(t.stand || []).map((h) => [h.x, h.z, 1.6]), ...(t.barns || []).map((h) => [h.x, h.z, 4])], P = t.plan || (l.planOf ? l.planOf(t) : null), roads = P ? P.streets : []; let best = null, top = 60;
  for (let d = 9; d < 58; d += 2.5) for (let i = 0, n = Math.round(d * 0.9); i < n; i++) { const a = hash2(t.seed, 3, 9) * TAU + i / n * TAU, x = o[0] + Math.cos(a) * d, z = o[1] + Math.sin(a) * d; let v = d * 0.5 + Math.hypot(x - t.x, z - t.z) * 0.18; if (v >= top || Math.max(Math.abs(x), Math.abs(z)) > w.inner - 10 || all.some((b) => Math.hypot(b[0] - x, b[1] - z) < b[2] + ROOM)) continue; for (const s of roads) for (let e = 0; e < s.length; e += 2) if (Math.hypot(t.x + s[e] - x, t.z + s[e + 1] - z) < ROOM - 0.8) v += 7; if (P && P.plots.some((s) => Math.hypot(t.x + s[0] - x, t.z + s[1] - z) < ROOM + 6)) v += 14; if (v >= top) continue; let lo = 1e9, hi = -1e9, dry = true; for (let e = 0; e < 9; e++) { const q = e ? [Math.cos(e * 0.785) * ROOM, Math.sin(e * 0.785) * ROOM] : [0, 0], s = w.sample(x + q[0], z + q[1], 1); if (s.h < s.water + 0.4 || w.open(x + q[0], z + q[1])) { dry = false; break; } lo = Math.min(lo, s.h); hi = Math.max(hi, s.h); } if (!dry || hi - lo > 2.4 || (w.deep && w.deep.gate(x, z, 14))) continue; v += (hi - lo) * 5; if (v < top) { top = v; best = { x, z, yaw: Math.atan2(-(o[0] - x), o[1] - z) }; } }
  kept.set(t, { v: t.v, at: best }); return best;
}
// Crypts with somebody beside them: about every second one, and one at least. They like it quiet: of those near a town only the quietest will do.
export function hermits(l) { const w = l.w, far = (d) => l.towns.reduce((m, t) => Math.min(m, Math.hypot(t.x - d.x, t.z - d.z)), 1e9), A = (w.deep ? w.deep.list : []).filter((d) => d.k === 'crypt').map((d) => [far(d), d]).sort((a, b) => b[0] - a[0]), L = A.filter((q, i) => i === 0 || q[0] > 110).map((q) => q[1]); return L.filter((d, i) => i === 0 || L.length < 3 || hash2(d.seed, 5, 3) < 0.5).map((d) => { const S = Math.sin(d.yaw), C = Math.cos(d.yaw); let at = null; for (const [out, side] of [[9, 6], [9, -6], [13, 5], [13, -5], [16, 0], [7, 9], [7, -9]]) { const x = d.x - S * out + C * side, z = d.z - C * out - S * side, s = w.sample(x, z, 1); if (s.h > s.water + 0.3 && !w.open(x, z)) { at = { x, z, yaw: Math.atan2(-(d.x - x), d.z - z), d }; break; } } return at; }).filter(Boolean); }
// Beside a school of magic, by the ring of stones of the Astranthropus, before a temple of the elements: one more master each.
// Which of those a town has: [{ id, x, z, yaw }]
const near = new WeakMap(), built = (t, k) => (t.b || []).find((b) => b.t === k && b.p >= 1) || null;
export function posts(l, t) {
  const R = raceOf(t.cul).id, c = near.get(t); if (c && c.v === t.v && c.b === !!t.b) return c.o; const o = [], w = l.w, all = [...(t.b || []).filter((b) => b.p > -1).map((b) => [b.x, b.z, SIZE[b.t] || 4]), ...(t.halls || []).map((h) => [h.x, h.z, 5.4])], put = (id, b, far, home) => { for (const [d, side] of [[far, 3.6], [far, -3.6], [far + 2, 5.5], [far + 2, -5.5], [far + 4, 0], [far + 6, 7], [far + 6, -7]]) { const S = Math.sin(b.r || 0), C = Math.cos(b.r || 0), x = b.x - S * d + C * side, z = b.z + C * d + S * side, q = w.sample(x, z, 1); if (q.h < q.water + 0.3 || w.open(x, z) || all.some((e) => (e[0] !== b.x || e[1] !== b.z) && Math.hypot(e[0] - x, e[1] - z) < e[2] + 0.8)) continue; o.push({ id, x, z, yaw: Math.atan2(-(x - b.x), z - b.z) + (home ? Math.PI : 0) }); return; } if (!t.b) o.push({ id, x: b.x, z: b.z, yaw: 0 }); };
  if (R === 'human') { const s = hallOf(t, 'academy'); if (s) put('mage', s, 8.4); } else if (R === 'astran') { const s = built(t, 'shrine'); put('peace', s || { x: t.x, z: t.z, r: 0 }, s ? 8.5 : 6); } else if (R === 'azhuran') { const s = built(t, 'shrine') || (!t.b && t.pop > 60 ? { x: t.x, z: t.z, r: 0 } : null); if (s) put('bestial', s, 8.6); } near.set(t, { v: t.v, b: !!t.b, o }); return o;
}
// All who teach a class: [{ id, x, z, n: where, t: town, d: crypt }]
export function teachers(l, id) { if (id === 'reaper') return hermits(l).map((h) => ({ id, x: h.x, z: h.z, yaw: h.yaw, d: h.d, n: h.d.name })); if (!YARDS.has(id)) return l.towns.flatMap((t) => posts(l, t).filter((q) => q.id === id).map((q) => ({ ...q, t, n: t.name }))); const o = []; for (const t of l.towns) { if (!taught(l, t).includes(id)) continue; const c = council(t), y = t.b ? yardOf(l, t) : null; if (t.b && !y) continue; o.push({ id, x: y ? y.x : c ? c.x : t.x, z: y ? y.z : c ? c.z : t.z, t, n: t.name }); } return o; }
export const nearest = (l, id, x, z) => teachers(l, id).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] || null;
// What stands about on a yard, in its own directions: [thing, to the side, ahead, turn]
const YARD = [['DUMMY', -2.4, 2.2, 0.3], ['DUMMY', -0.4, 2.9, 0], ['BUTT', 2.6, 3.2, -0.1], ['RACK', -3.4, -1.6, 1.4]], SPOT = { sword: [-1.5, 0.6], archer: [2.2, -2.6] };
const turned = (q, a, b) => [q.x + Math.cos(q.yaw) * a - Math.sin(q.yaw) * b, q.z + Math.sin(q.yaw) * a + Math.cos(q.yaw) * b];
export class Masters {
  constructor(H) { this.H = H; this.begin(); }
  begin() { this.t = 0; this.here = new Map(); this.props = []; this.duel = null; }
  get l() { return this.H.L.life; }
  // How one of them looks and is called. fine: the quality of what they wear
  _person(id, seed, cul, k, fine) {
    const r = (i) => hash2(seed, 77 + i, id.length), sex = r(1) < 0.45 ? 1 : 0, az = raceOf(cul).id === 'azhuran' ? { ...bloodOf(r(2)), horns: 5 + Math.floor(r(3) * 3) } : null, age = 38 + Math.floor(r(4) * 24), roll = r(5), own = Object.keys(PIECES).filter((p) => PIECES[p].cls === id), gear = {}; for (const p of own) if (!gear[PIECES[p].k] || (PIECES[p].k === 'hand' && r(6) < 0.4)) gear[PIECES[p].k] = ITEMS[idOf(p, fine)];
    const base = (az ? dressAzhuran : dress)({ blood: az, roll, cul, era: 2, job: 'gatherer', sex, old: Math.max(0, (age - 40) / 30), banner: k ? BANNERS[k.color] : undefined }); return { who: { name: personName(cul, new Rng(hashInt(seed, 41, id.length))), sex, age, roll, job: 'captain', cul, ...(az ? { blood: az } : {}) }, wearing: dressMortal(base, gear), az, gear };
  }
  _spots() {
    const l = this.l, h = this.H.h, o = []; for (const t of l.towns) { if (!t.b || Math.hypot(t.x - h.x, t.z - h.z) > 190) continue; for (const q of posts(l, t)) { if (Math.hypot(q.x - h.x, q.z - h.z) > 90) continue; const K = l.realm(t.k); o.push({ key: `p${t.id}${q.id}`, id: q.id, x: q.x, z: q.z, yaw: q.yaw, seed: t.seed, cul: t.cul, k: K, t, fine: 2, day: true }); } const y = yardOf(l, t); if (!y || Math.hypot(y.x - h.x, y.z - h.z) > 90) continue; const k = l.realm(t.k), T = taught(l, t); this._lay(y, YARD.filter(([n]) => n !== 'BUTT' || T.includes('archer')).filter(([n], i) => n !== 'DUMMY' || i !== 1 || T.includes('sword')), `y${t.id}`); for (const id of T) { const [x, z] = turned(y, ...SPOT[id]); o.push({ key: `m${t.id}${id}`, id, x, z, yaw: y.yaw, seed: t.seed, cul: t.cul, k, t, fine: k && k.capital === t.id ? 2 : 1, day: true }); } }
    for (const q of hermits(l)) { if (Math.hypot(q.x - h.x, q.z - h.z) > 90) continue; this._lay(q, [['LANTERNPOST', 1.6, 0.8, 0], ['LOGSEAT', 0, -0.9, 0]], `c${q.d.seed}`); o.push({ key: `h${q.d.seed}`, id: 'reaper', x: q.x, z: q.z, yaw: q.yaw, seed: q.d.seed, cul: l.towns.length ? l.towns.slice().sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z)).filter((t) => !raceOf(t.cul).apart).map((t) => t.cul)[0] || 0 : 0, k: null, t: null, fine: 2 }); } return o;
  }
  _lay(q, L, key) { for (const [k, a, b, t] of L) { const [x, z] = turned(q, a, b); this.props.push({ k, x, z, y: this.H.w.sample(x, z, 1).h, yaw: q.yaw + t, out: 1, key }); } }
  signs(out) { if (this.H.r.visit.on) return; for (const p of this.props) out.push(p); }
  update(dt) {
    const H = this.H, h = H.h; if (this.duel) this._duel(dt); if ((this.t -= dt) > 0 || !this.l) return; this.t = 0.8; if (H.r.visit.on || H.r.depth > 4) { this.props = []; return; } this.props = []; const now = H.app.time, S = this._spots(), keys = new Set(); for (const q of S) { if (q.day && (now < HOURS[0] || now > HOURS[1])) continue; keys.add(q.key); const a = this.here.get(q.key); if (a && !a.gone && H.L.crowd.list.includes(a)) { Object.assign(a.stand, { x: q.x, z: q.z, yaw: q.yaw }); continue; } if (Math.hypot(q.x - h.x, q.z - h.z) > 75) continue; this._host(q); }
    for (const [k, a] of this.here) if (!(this.duel && this.duel.a === a) && (!keys.has(k) || a.gone || !H.L.crowd.list.includes(a))) { this.here.delete(k); const i = H.hosts.indexOf(a); if (i >= 0) H.hosts.splice(i, 1); if (!a.gone) H.L.crowd.dismiss(a); }
  }
  _host(q) { const p = this._person(q.id, q.seed, q.cul, q.k, q.fine), a = this.H.host({ type: 'p', role: 'master', job: 'captain', master: { id: q.id, t: q.t, fine: q.fine }, floor: 2, who: p.who, wearing: p.wearing, age: p.who.age, x: q.x, z: q.z, stand: { x: q.x, z: q.z, yaw: q.yaw, pose: { archer: 'shoot', sword: 'sword', mage: 'pray', bestial: 'pray' }[q.id] || '' }, ...(p.az ? { az: p.az } : {}) }); a.yaw = q.yaw; this.here.set(q.key, a); return a; }
  // ---- a class
  // Takes it up, or shows first what they can do. Returns 'taken' or 'duel'.
  teach(a, id) { const m = this.H.m; if (!tested(m, id) || m.divine) { this._take(id); return 'taken'; } this.start(a, id); return 'duel'; }
  _take(id) { const H = this.H, m = H.m, h = H.h, C = CLASSES[id]; take(m, id); H.app.sound.play('bless', 1); H.fx.emit('light', h.x, h.y + 1, h.z, 50, { spread: 0.8, up: 2.2, speed: 1.5, scale: 1.2, col: C.c }); m.hot = 'tech'; m.tech = m.cls.hand[0]; H.r.redress(); H.hud.fresh(); H.app.changed(); }
  start(a, id) { const H = this.H, m = H.m, need = 170 + 9 * Math.min(20, m.skill('blades') + m.skill('archery') * 0.5); a.role = 'foe'; a.conjured = true; a.robbed = true; a.hate = 60; a.sight = 60; a.top = a.hp = need / 0.7; a.dmg = 12; a.fast = 3.4; m.hp = m.maxHp; m.breath = m.maxBreath; a.job = id === 'archer' || id === 'mage' ? 'archer' : 'captain'; m.floor = 1; this.duel = { a, id, t: 0, x: a.x, z: a.z, hp: m.hp }; H.app.sound.play('horn', 0.6); H.say(`${a.who.name} hands you water, steps back and nods. Whoever is down to a third has lost.`, true); }
  // A blow on its way to a master who has not asked for it. In a duel it counts, and a.floor (fight.js) sees to it that nobody dies.
  parry(a, d) { if (!a.master) return d; const H = this.H, D = this.duel; if (D && D.a === a) return d; H.fx.emit('spark', a.x, a.y + 1.4, a.z, 8, { speed: 4 }); H.app.sound.play('clang', 0.6); if (!(this.told > H.h.t)) { this.told = H.h.t + 5; H.say(`${a.who.name} turns it aside without looking. “Ask first.”`, true); } return 0; }
  _duel(dt) { const D = this.duel, H = this.H, m = H.m, h = H.h, a = D.a; D.t += dt; if (!m || !h) { this.duel = null; return; } a.hate = 60; const far = Math.hypot(h.x - D.x, h.z - D.z) > 38, won = a.hp <= a.top * 0.3 || a.dead, lost = m.hp <= m.maxHp * 0.3; if (!won && !lost && !far && !a.gone) return; this.duel = null; m.floor = 0; Object.assign(a, { role: 'master', hate: 0, foe: null, conjured: false, robbed: false, fighting: false, act: '', wind: 0, hp: a.top }); H.F._calm(a); H.app.sound.play(won ? 'bless' : 'undo', 0.8); if (won) { m.hp = Math.max(m.hp, m.maxHp * 0.6); this._take(D.id); H.hud.klass.risen(a, D.id); } else { m.hp = Math.max(m.hp, m.maxHp * 0.5); H.say(far ? `${a.who.name} watches you go, and does not say anything.` : `${a.who.name} holds out a hand. “Not yet. Come back when it hurts less.”`, true); } }
  stop() { if (this.H.m) this.H.m.floor = 0; this.begin(); }
}
