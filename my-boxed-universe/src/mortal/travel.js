// Travelling without walking every step: to a town, or to the capital of a realm. How long it takes follows from how fast one runs, or the
// mount one sits on, and from the way there: by the road where there is one, over land, by boat where the sea lies between, straight through
// the air on wings. One is under way twelve hours a day and rests the others. Whoever does not carry enough to eat does not set out.
import { ITEMS } from './items.js';
import { HARD } from './self.js';
import { findPath, pathLength } from '../life/path.js';
import { inTown } from '../life/district.js';
import { standing } from '../life/honour.js';
import { solidsOf, gapTo } from '../build/foot.js';
import { CULTURES } from '../life/names.js';
import { HOURS_PER_YEAR } from '../life/eras.js';
import { clamp } from '../core/noise.js';
export const STRIDE = 15, AWAKE = 12, FERRY = 120, ON_FOOT = 6.3, TOP = 48; // metres an hour for every metre a second one can run, hours under way in a day, metres an hour by boat
export const EATS = { foot: 4.4, ride: 2.9, wings: 5.4, rest: 1.8 }; // what an hour takes out of one, on the scale of the bar for food
// How long: { awake: hours under way, nights, all: hours in total }
export function hoursOf(land, sea, v) { const awake = land / (Math.max(0.5, v) * STRIDE) + sea / FERRY, nights = Math.max(0, Math.ceil(awake / AWAKE - 1e-6) - 1); return { awake, nights, all: awake + nights * (24 - AWAKE) }; }
// How much to eat. kind: 'foot' | 'ride' | 'wings', hard: how hungry this life is (HARD in self.js)
export const needFor = (h, kind, hard = 1) => Math.max(8, Math.ceil((h.awake * EATS[kind] + h.nights * (24 - AWAKE) * EATS.rest) * hard));
export const larder = (bag) => bag.reduce((s, [id, n]) => s + (ITEMS[id] && ITEMS[id].k === 'food' ? ITEMS[id].food * n : 0), 0);
// What is eaten on the way: the plain things first, and nothing more than it takes. [[item, how many]] or null when it is not enough.
export function rations(bag, need) {
  const l = []; for (const [id, n] of bag) if (ITEMS[id] && ITEMS[id].k === 'food') for (let i = 0; i < n; i++) l.push(id); if (larder(bag) < need) return null; l.sort((a, b) => ITEMS[a].v / ITEMS[a].food - ITEMS[b].v / ITEMS[b].food || ITEMS[a].food - ITEMS[b].food); const o = []; let sum = 0; for (const id of l) { if (sum >= need) break; o.push(id); sum += ITEMS[id].food; } for (let i = 0; i < o.length; i++) { const f = ITEMS[o[i]].food; if (sum - f >= need) { sum -= f; o.splice(i--, 1); } } const m = new Map(); for (const id of o) m.set(id, (m.get(id) || 0) + 1); return [...m];
}
export const lasting = (all) => { const h = Math.max(1, Math.round(all)); if (h < 24) return h === 1 ? 'an hour' : `${h} hours`; const d = Math.floor(h / 24), r = h % 24; return `${d === 1 ? 'a day' : `${d} days`}${r ? ` and ${r === 1 ? 'an hour' : `${r} hours`}` : ''}`; };
export const daysOf = (all) => { const d = all / 24; return d < 0.95 ? `${Math.max(0.1, Math.round(d * 10) / 10)} of a day` : `${Math.round(d * 10) / 10} ${Math.round(d * 10) === 10 ? 'day' : 'days'}`; };
export const menu = (l) => l.map(([id, n]) => `${n} ${ITEMS[id].n.toLowerCase()}`).join(', ');
export const NIGHTS = ['You sleep under a cart. It is not your cart.', 'At the fire somebody tells how it was before. It was worse, and he misses it.', 'A dog walks along for an hour. Then it remembers that it lives somewhere.', 'It rains, and the only tree in sight has been taken by sheep.', 'You ask the way. Three people point in four directions.', 'The stars are out. You count them until you no longer know who is counting.', 'Somebody has carved a name into the milestone. It is spelled in two ways, to be safe.', 'You share your fire with a pedlar. In the morning he has sold you a spoon.', 'An owl asks who you are, the whole night long.', 'You dream that you have already arrived, and are cross with the morning.'];
const within = (t, x, z) => inTown(t, x, z, 40) || Math.hypot(t.x - x, t.z - z) < 34;
export class Travel {
  constructor(H) { this.H = H; this.busy = false; this.kept = new Map(); }
  get l() { return this.H.L.life; }
  // How one gets about just now: { kind, v: metres a second, air, name } or { no: why not }
  how() {
    const H = this.H, h = H.h, m = H.m, q = H.mount; if (q && !q.self) { const M = h.mount, name = q.p.n; if (q.s.realm === 'sea') return { no: `${name} cannot go ashore.` }; const air = q.s.realm === 'air' || !!M.wings; return { kind: 'ride', v: Math.min(TOP, (air && M.wings) || M.run), air, name }; }
    if (m.divine) return { kind: 'wings', v: TOP, air: true }; if (h.star) { const s = h.swift, k = h.laden || 1; return s.fly ? { kind: 'wings', v: Math.min(TOP, s.fly * k), air: true } : { kind: 'foot', v: Math.min(TOP, s.run * k), air: false }; } return { kind: 'foot', v: ON_FOOT * (1 + ((m.perks && m.perks.fast) || 0)), air: false };
  }
  // Why one cannot set out from here, or ''.
  refuse() {
    const H = this.H, h = H.h, C = H.L.crowd, V = H.r.visit; if (!H.m || this.busy || H.asleep || H.dying) return 'Not now.'; if (H.dragon.on || H.dragon.turning) return 'Not in this shape. Nobody would share a fire with you.'; if (h.boat) return 'Get out first, or drive there yourself.'; if (H.masters.duel || H.trials.on) return 'Not in the middle of this.'; if (!V.on && H.r.depth > 3) return 'Find the way back to daylight first.'; if (!V.on && h.mode === 'swim') return 'Get out of the water first.'; if (C.list.some((a) => a.hate > 0 && !a.dead && !a.gone && Math.hypot(a.x - h.x, a.z - h.z) < 30)) return 'Not with somebody after you.'; return this.how().no || '';
  }
  get at() { return this.H.r.visit.street || this.H.h; }
  here(t) { const p = this.at, w = this.H.w, x = t.x + w.way(t.x, p.x), z = t.z + w.way(t.z, p.z); return within(t, x, z); }
  // The way to a town: { p: points, land, sea: metres } or null
  route(t, air) {
    const l = this.l, w = this.H.w, P = this.at, x = w.at ? w.at(P.x) : P.x, z = w.at ? w.at(P.z) : P.z, key = `${t.id}|${air ? 1 : 0}|${Math.round(x / 24)}|${Math.round(z / 24)}|${l.roads.length}`; if (this.kept.has(key)) return this.kept.get(key); if (this.kept.size > 260) this.kept.clear(); let o = null; if (air) { const dx = w.way(x, t.x), dz = w.way(z, t.z); o = { p: [x, z, x + dx, z + dz], land: Math.hypot(dx, dz), sea: 0 }; } else {
      const near = l.towns.find((q) => q !== t && within(q, x, z)); let p = near ? l.way(near, t, 0) : findPath(l.land, x, z, t.x, t.z, 0); if (!p) p = near ? l.way(near, t, 1) : findPath(l.land, x, z, t.x, t.z, 1); if (p) { if (near) p = [x, z, ...p.slice(2)]; const all = pathLength(p); let sea = 0; const wet = l.land.wet, C = l.land.cell * 0.5; for (let i = 0; i < p.length - 2; i += 2) { const d = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(d / C)); for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; if (wet[l.land.cellOf(p[i] + (p[i + 2] - p[i]) * f, p[i + 1] + (p[i + 3] - p[i + 1]) * f)] === 2) sea += d / n; } } if (sea < 30) sea = 0; o = { p, land: all - sea, sea }; }
    } this.kept.set(key, o); return o;
  }
  // Everything there is to know before one sets out: { t, how, way, hours, need, have, food, ok, why }
  plan(t) {
    const H = this.H, m = H.m, how = this.how(), no = this.refuse(), have = larder(m.bag); if (this.here(t)) return { t, how, ok: false, here: true, why: 'You are here.', have }; if (how.no) return { t, how, ok: false, why: how.no, have }; const way = this.route(t, how.air); if (!way) return { t, how, ok: false, why: 'No way leads there.', have }; const hours = hoursOf(way.land, way.sea, how.v), need = m.divine ? 0 : needFor(hours, how.kind, (HARD[m.hard] || HARD.fair).need), food = need ? rations(m.bag, need) : []; return { t, how, way, hours, need, have, food, ok: !no && !!food, why: no || (food ? '' : `You need food for ${need}, and carry ${have}.`), short: !food };
  }
  // What one should know as well.
  warnings(P) { const H = this.H, m = H.m, l = this.l, t = P.t, o = [], A = H.absence, own = m.citizen && m.citizen.k; if (A.missed(t.x, t.z)) o.push('That is more than a kilometre from home, and nobody there knows about it. They will worry.'); if ((m.law[t.k] || 0) > 0) o.push('They are looking for you there.'); if (own !== undefined && own !== t.k && l.atWar(own, t.k)) o.push('Your realm is at war with them.'); if (l.units.some((u) => u.state === 'siege' && u.to === t.id)) o.push('An army stands before the town.'); if (P.way && P.way.sea) o.push('A boat takes you over the water.'); return o; }
  // Where one comes in: on the way there, near the first houses, on dry and open ground. [x, z]
  gate(t, way) {
    const l = this.l, w = this.H.w; l.ensure(t); const style = CULTURES[t.cul].style, S = standing(t).filter((b) => b.p > -1).flatMap((b) => solidsOf(b, t.seed, style)), n = way.p.length, a = Math.atan2(way.p[n - 3] - t.z, way.p[n - 4] - t.x), free = (x, z) => { const s = w.sample(x, z, 1); return s.water < s.h + 0.05 && !w.open(x, z) && Math.abs(x) < w.inner && Math.abs(z) < w.inner && !S.some((o) => gapTo(o, x, z).d < 1.4); };
    for (let i = 0; i < 400; i++) { const d = 15 + (i % 12) * 2.2, q = a + (i % 2 ? 1 : -1) * Math.floor(i / 12) * 0.12, x = t.x + Math.cos(q) * d, z = t.z + Math.sin(q) * d; if (free(x, z)) return [x, z]; } return [t.x + 4, t.z + 4];
  }
  // One sets out. show(f, line): draws how far one has come. Returns whether it came to that.
  async go(t, show = () => {}, wait = (ms) => new Promise((r) => setTimeout(r, ms))) {
    const H = this.H, a = H.app, P = this.plan(t); if (!P.ok) { H.say(P.why, true); return false; } const h = H.h, m = H.m, l = this.l, S = H.L.sky; this.busy = true; H.asleep = true; H.absence.leave(t.x, t.z, P.way.land + P.way.sea, P.hours.all); for (const [id, n] of P.food) m.take(id, n); H.hud.dark(true); a.sound.play('step', 0.6); await wait(750);
    const all = P.hours.all, N = clamp(Math.ceil(all / 2.5), 6, 60), ms = clamp(2300 + all / 24 * 900, 2300, 7000) / N; let said = -1, line = ''; for (let i = 1; i <= N; i++) { l.advance(all / N / HOURS_PER_YEAR, 0); S.update(all / N, 0.2, false); a.time = (a.time + all / N) % 24; const day = Math.floor(all * i / N / 24); if (day !== said && P.hours.nights) { said = day; line = NIGHTS[Math.floor(Math.random() * NIGHTS.length)]; } show(i / N, line, P); if (i % 4 === 0) a.sound.play('step', 0.25); await wait(ms); }
    this.busy = false; if (H.h !== h || H.m !== m) { H.asleep = false; return false; } const T = l.town(t.id), at = T ? this.gate(T, P.way) : [t.x, t.z]; if (H.r.visit.on) H.r.visit.leave(true); if (h.mode === 'fly') h.fly(false); h.place(...at); H.r.yaw = Math.atan2(-(t.x - h.x), -(t.z - h.z)); H.r.pitch = -0.06; H.r.near.x = undefined; H.r.eye = h.y; if (H.mount) { const q = H.mount.a; q.x = h.x; q.z = h.z; q.y = h.y; q.hx = 1e9; H.riding.sit(H.mount); } for (const q of H.hosts) if ((q.role === 'pet' && !q.post && !q.held) || q.role === 'friend') { q.x = h.x + (Math.random() - 0.5) * 5; q.z = h.z + (Math.random() - 0.5) * 5; q.hx = 1e9; }
    m.breath = m.maxBreath; m.mana = m.maxMana; m.hp = Math.min(m.maxHp, m.hp + P.hours.nights * 60 + all * 1.5); m.food = Math.max(m.food, 45); H.L.crowd.jump = true; H.asleep = false; H.hud.fresh(); H.hud.dark(false); H.say(T ? `${T.name}, after ${lasting(all)}.${P.food.length ? ` You ate ${menu(P.food)}.` : ''}` : `${t.name} is no more. There is only grass, and the place where the well was.`, !T); a.changed(); return true;
  }
}
