// Whoever a task speaks of is there. Work is given because of the state of the world (quests.js, career.js), but the world
// goes on: herds move away, bandits break camp, an army is elsewhere, and a small town never had a guard. Once a second this
// looks at everything the player has agreed to, and what is missing at the place of the task comes there.
import { SPECIES } from '../creatures/species.js';
import { raceOf } from '../life/races.js';
import { personName } from '../life/names.js';
import { starOf } from '../life/hornfolk.js';
import { dweller } from '../life/people.js';
import { Rng, hashInt } from '../core/rng.js';
import { humanAge } from '../life/ages.js';
export const ARMED = new Set(['guard', 'soldier', 'archer', 'captain']);
const SEEN = 95, OVER = 130, FAR = 1500, HIGH = 140; // how near one has to come, where they are counted, how far a herd may be, and too high to be there
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// What an open task still asks for: { k: 'men', x, z, n, town or unit, fits(a) }, { k: 'herd', s, h, x, z, n },
// { k: 'camp', id, x, z, name }, { k: 'lair', deep } or { k: 'chest', deep }. Null when nothing has to be there for it.
export function needOf(q, l) {
  if (!q || q.done) return null; const n = Math.max(1, (q.n || 1) - (q.got || 0)), T = q.to === undefined ? null : l.town(q.to), of = (a) => a.town || a.unit || {};
  const home = (t) => ({ k: 'men', x: t.x, z: t.z, n, town: t, fits: (a) => a.town === t && (ARMED.has(a.job) || !!a.fought) }), host = (t, k) => { const r = l.realm(k); return r ? { k: 'men', x: t.x, z: t.z, n, unit: { k, cul: r.cul, kind: raceOf(r.cul).apart ? 'legion' : 'army' }, fits: (a) => of(a).k === k && !!a.unit } : null; };
  switch (q.k) {
    case 'subdue': return T && q.got < q.n ? home(T) : null; case 'march': return T && T.k === q.foe ? home(T) : null; case 'defend': return T ? host(T, q.foe) : null; case 'war': return T ? (T.k === q.b ? home(T) : host(T, q.b)) : null;
    case 'hunt': case 'duel': return SPECIES[q.s] && Number.isFinite(q.x) ? { k: 'herd', s: q.s, h: q.h === undefined ? q.hid : q.h, x: q.x, z: q.z, n } : null; case 'camp': return { k: 'camp', id: q.camp, x: q.x, z: q.z, name: q.title }; case 'lair': return { k: 'lair', deep: q.deep }; case 'relic': return { k: 'chest', deep: q.deep }; default: return null;
  }
}
// How many are still to be beaten: a number, or 0 when it is done or when nobody has to be.
export const leftOf = (q) => (q && !q.done && ['subdue', 'march', 'defend', 'war', 'hunt', 'duel', 'camp', 'lair'].includes(q.k) ? Math.max(0, (q.n || 1) - (q.got || 0)) : 0);
// The beasts of a hunt: the herd that was meant, or another of its kind that is not too far away, and never fewer than asked for.
export function drive(l, w) {
  const near = l.herds.filter((h) => h.s === w.s && dist(h, w) < FAR).sort((a, b) => (b.id === w.h) - (a.id === w.h) || dist(a, w) - dist(b, w)), h = near.find((q) => q.id === w.h && q.n >= 0.5) || near.find((q) => q.n >= 0.5) || near[0]; if (!h) return l.addHerd(w.s, w.x, w.z, w.n); if (h.n < w.n) h.n = w.n; return h;
}
// A camp that has moved on in the meantime, as it was: the same captain by the same road.
export function bandAt(w, cul = 0) {
  const r = new Rng(hashInt(String(w.id).split('').reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7), 818)), m = 3 + r.int(3), men = [], first = String(w.name || '').split('’')[0] || personName(cul, r); for (let i = 0; i < m; i++) { const q = i / m * 6.28 + r.next(), d = 2.4 + r.next() * 2; men.push({ k: i ? (r.next() < 0.3 ? 'archer' : 'bandit') : 'captain', x: Math.round((w.x + Math.cos(q) * d) * 100) / 100, z: Math.round((w.z + Math.sin(q) * d) * 100) / 100, sex: r.int(2), roll: Math.round(r.next() * 100) / 100, name: i ? personName(cul, r) : first }); } return { id: w.id, x: w.x, z: w.z, cul, name: w.name || `${first}’s band`, men };
}
export class Foes {
  constructor(H) { this.H = H; this.begin(); }
  begin() { this.sent = []; this.short = new Map(); this.no = 0; }
  // Everything the player has agreed to and not yet done.
  get tasks() { const m = this.H.m, c = m && m.career; return m ? [...m.quests, ...(c && c.order ? [c.order] : [])].filter((q) => !q.done) : []; }
  second() {
    const H = this.H, h = H.h, l = H.L.life, C = H.L.crowd; if (!H.m || !h || !l) return; const T = this.tasks, ids = new Set(T.filter((q) => needOf(q, l)).map((q) => q.id)); /* a town that has given up is over, too */
    this.sent = this.sent.filter((a) => { if (a.dead || a.gone || !C.list.includes(a)) return false; const over = !ids.has(a.task); if (over) a.hate = Math.min(a.hate || 0, 1); if (!(over ? !(a.hate > 0) : dist(a, h) > OVER * 1.5)) return true; C.dismiss(a); return false; });
    for (const q of T) { const w = needOf(q, l); if (!w) continue; if (w.k === 'herd') drive(l, w); else if (w.k === 'camp') this._camp(w); else if (w.k === 'lair') this._lair(w); else if (w.k === 'chest') this._chest(w); else this._men(q, w); }
  }
  // Those who are asked for and can be met: neither asleep behind a door nor somewhere else.
  met(w) { return this.H.L.crowd.list.filter((a) => a.type === 'p' && !a.dead && !a.gone && !a.hide && !a.kid && a.role !== 'friend' && w.fits(a) && dist(a, w) < OVER); }
  _men(q, w) {
    const H = this.H, h = H.h, w0 = H.w, high = h.y - w0.sample(h.x, h.z, 1).h; if (H.r.visit.on || H.r.depth > 4 || high > HIGH || dist(h, w) > SEEN) { this.short.delete(q.id); return; } const miss = w.n - this.met(w).length; if (miss <= 0) { this.short.delete(q.id); return; }
    const k = (this.short.get(q.id) || 0) + 1; this.short.set(q.id, k); if (k < 3) return; /* the street needs a moment to fill */ let n = 0; for (let i = 0; i < miss; i++) if (this._one(q, w)) n++; if (n && w.unit && !this.told) { this.told = true; H.say(`They are at the gates of ${H.L.life.town(q.to).name}.`, true); } this.short.set(q.id, 0);
  }
  // One of them: a townsman who takes up a weapon, or somebody of the army that is coming.
  _one(q, w) {
    const H = this.H, h = H.h, l = H.L.life, at = this._place(w); if (!at) return null; const no = ++this.no, t = w.town, k = l.realm(t ? t.k : w.unit.k), bow = no % 4 === 0; let who = null, i = 200 + no % 40; for (let e = 0; e < 60; e++) { const p = dweller(l, t || { seed: (k ? k.id : 1) * 97 + no, cul: w.unit.cul, k: w.unit.k, pop: 50, id: -1, plan: null }, 200 + (no * 7 + e) % 400); if (p.age >= 17 && humanAge(p.age, p.cul) < 56) { who = p; i = 200 + (no * 7 + e) % 400; break; } } if (!who) return null;
    const job = t ? (bow ? 'archer' : 'guard') : bow ? 'archer' : 'soldier', cul = who.cul === undefined ? (t || w.unit).cul : who.cul, a = H.host({ type: 'p', role: 'foe', job, i, task: q.id, ...(t ? { town: t } : { unit: w.unit }), who: { ...who, job, cul }, age: who.age, x: at[0], z: at[1], lair: at.slice(), roam: 7, sight: t ? 22 : 60 }), R = raceOf(cul);
    if (a.who.blood) { a.star = starOf(a.who.blood); a.aloft = 0; } else if (R.fly) { a.star = R; a.aloft = 0; } if (!t) a.hate = 60; this.sent.push(a); return a;
  }
  // Dry ground between the houses, not under the nose of the player. Whoever comes from outside comes towards the player.
  _place(w) {
    const H = this.H, h = H.h, W = H.w, l = H.L.life, T = w.town || l.near(w.x, w.z, 200)[0], m = T && H.L.crowd.ways ? H.L.crowd.ways.map(T) : null, c = w.town ? w : h; for (let i = 0; i < 60; i++) {
      const a = Math.random() * 6.283, d = w.town ? 6 + Math.random() * 30 : 24 + Math.random() * 12; let x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (m && m.has(x, z)) { const p = m.snap(x, z, 12); if (!p) continue; [x, z] = p; } if (Math.hypot(x - h.x, z - h.z) < (i < 30 ? 15 : 8) || Math.abs(x) > W.inner - 4 || Math.abs(z) > W.inner - 4) continue; const s = W.sample(x, z, 1); if (s.water > s.h - 0.3 || (W.open && W.open(x, z)) || [2, -2].some((e) => Math.abs(W.sample(x + e, z, 1).h - s.h) > 1.6)) continue; return [x, z];
    } return null;
  }
  // The bandits are where the task says, and so is their captain, whatever has befallen them without the player.
  _camp(w) {
    const S = this.H.S, L = this.H.lairs.get(w.id); if (!S.camps.some((c) => c.id === w.id && dist(c, w) < 40)) { const l = this.H.L.life, t = l.towns.slice().sort((a, b) => dist(a, w) - dist(b, w))[0]; S.camps = S.camps.filter((c) => c.id !== w.id); S.camps.push(L && L.camp && dist(L.camp, w) < 40 ? L.camp : bandAt(w, t ? t.cul : 0)); if (L && !(L.camp && dist(L.camp, w) < 40)) this.H.lairs.delete(w.id); delete S.book.done[w.id]; S.v++; } this._chief(w.id);
  }
  _lair(w) { const D = this.H.w.deep, b = D && D.all.find((q) => q.d.seed === w.deep), id = `d${w.deep}`; if (!b) return; if (b.d.empty) { delete b.d.empty; delete this.H.S.book.empty[w.deep]; this.H.lairs.delete(id); } this._chief(id); }
  // A chest that the player had opened long before anybody asked for what is in it.
  _chest(w) { const D = this.H.w.deep, b = D && D.all.find((q) => q.d.seed === w.deep), O = this.H.S.book.opened; if (b) b.props.forEach((p, i) => { if (p.k === 'CHEST') delete O[`${w.deep}:${i}`]; }); }
  // Whoever leads them and died of something else has a successor.
  _chief(id) { const H = this.H, L = H.lairs.get(id); if (!L) return; const i = L.men.findIndex((q) => q.chief || q.k === 'captain'), q = L.men[i]; if (!q || !q.dead) return; for (const a of H.L.crowd.list) if (a.lairKey === id && a.no === i) { if (!a.dead) return; a.lairKey = a.no = undefined; } q.dead = q.in = false; q.ref = undefined; }
}
