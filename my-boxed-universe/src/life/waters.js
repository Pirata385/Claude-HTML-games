// What lives in which water. Nobody counts these creatures: where the depth, the warmth and the plants suit them they are
// there, in new boxes and in old ones. Every box has fish of its own besides those of Earth; they follow from its number, so
// they need no place in a save. Shoals (shoals.js), large beasts (wilds.js) and the line of an angler all ask here.
import { SPECIES, enroll, BEASTS } from '../creatures/species.js';
import { breed } from '../creatures/orders.js';
import { rootOf } from '../mortal/fish.js';
import { B } from '../world/biomes.js';
import { growth } from '../terrain/reef.js';
import { clamp, smooth } from '../core/noise.js';
import { hashInt, seedFrom } from '../core/rng.js';
// The fish of one world. Later additions come last, so that nobody becomes another fish.
const DEAL = ['reefkin', 'reefkin', 'shoalfin', 'brookfin', 'gloomfin', 'reefkin', 'brookfin', 'raywing', 'softarm', 'driftbell', 'gloomfin', 'reefkin', 'shoalfin', 'brookfin', 'gloomfin', 'softarm'];
export function nativeWaters({ seed, strange = 0, tag = 'n' }) { strange = Math.round(strange * 1000) / 1000; const out = [], names = new Set(); DEAL.forEach((order, i) => { for (let t = 0; t < 9; t++) { const q = breed(order, { seed: hashInt(seed, 7000 + i * 20 + t, 313), home: B.OCEAN, lands: { [B.OCEAN]: 1 }, strange, id: `${tag}-w${i}` }); if (names.has(q.f.name) && t < 8) continue; names.add(q.f.name); q.f.root = rootOf(order, hashInt(seed, 7000 + i * 20 + t, 313), strange); out.push(q); return; } }); return out; }
export const nightAt = (h) => h > 19.5 || h < 5.5;
const soft = (v, [a, b], e) => smooth(a - e, a + e, v) * (1 - smooth(b - e, b + e, v));
// How much one of them would like it here, 0: not at all. p: a place (see place), t: its wishes.
export function likes(t, p, hour = 12) {
  if (t.fresh ? p.salt && !t.both : !p.salt) return 0; if (p.d < t.d[0] || p.d > t.d[1] || (t.under && p.d < t.under)) return 0; let v = t.w * soft(p.warm, t.warm, 0.07) * clamp((p.d - t.d[0]) / (0.3 + t.d[0] * 0.2), 0.25, 1); if (t.love) v *= smooth(0.06, 0.4, p[t.love]) + (t.love === 'coral' ? 0.16 * p.kelp : 0); if (t.home === 'anemone') v *= smooth(0.05, 0.3, p.coral); if (!t.fresh && !t.love && !t.glow) v *= 1 - 0.55 * p.coral; if (t.fresh && p.salt) v *= 0.4; if (t.hour) v *= nightAt(hour) === (t.hour === 'night') ? 1.5 : 0.3; return v;
}
export class Waters {
  constructor(l) {
    this.l = l; const m = l.w.m, o = m.params.planet || {}, b = BEASTS[l.opt.beasts] || BEASTS.all, none = !b.natives && !b.eras.length; this.dead = !!(o.dead || o.molten || o.kind === 'lava' || l.w.dry) || (l.own && !(l.own.life > 0.02)); this.full = l.own ? clamp(0.3 + 0.8 * l.own.life, 0, 1) : 1; this.natives = this.dead ? [] : nativeWaters({ seed: hashInt(m.seed, 4242), strange: m.params.strange || 0, tag: l.tag }); enroll(this.natives);
    const now = b.eras.includes('Today'), past = !now && b.eras.some((e) => ['Triassic', 'Jurassic', 'Cretaceous', 'Ice Age'].includes(e)), earth = Object.values(SPECIES).filter((s) => s.teem && s.era === 'Today' && (now || (past && s.teem.old))); this.kinds = this.dead ? [] : [...earth, ...this.natives.map((q) => q.f)].filter((s) => !none || !s.teem.big).map((s) => ({ id: s.id, s, t: s.teem, at: [], salt: seedFrom(s.id) })); this.small = this.kinds.filter((e) => !e.t.big); this.big = this.kinds.filter((e) => e.t.big);
  }
  // Everything about the water at x, z that matters to a fish, or null on dry land. d: how deep.
  place(x, z) { const w = this.l.w; if (w.indoor) return null; const S = w.sample(x, z, 1), h = S.h, top = S.water, bank = S.bank, i = S.mi, d = top - h; if (!(d > 0.45)) return null; const warm = w.m.T[i] / 127, salt = top < 0.05 && !(bank > 0.02), g = growth(w, x, z, d, warm, salt); return { x, z, h, top, d, warm, salt, flow: bank > 0.02, ...g }; }
  // Who may be met there: [[kind, how likely], ...]. list: this.small, this.big or this.kinds.
  table(p, hour = 12, list = this.kinds) { const o = []; if (p) for (const e of list) { const v = likes(e.t, p, hour); if (v > 0.004) o.push([e, v]); } return o; }
  pick(t, u) { let s = 0; for (const q of t) s += q[1]; u *= s; for (const q of t) if ((u -= q[1]) <= 0) return q[0]; return t.length ? t[0][0] : null; }
  // Could it live in this box at all? Looks at a few hundred places once.
  known() { if (this._known) return this._known; const o = new Map(), H = this.l.w.inner - 10; for (let i = 0; i < 900; i++) { const x = ((hashInt(i, 1, 77) / 4294967296) * 2 - 1) * H, z = ((hashInt(i, 2, 77) / 4294967296) * 2 - 1) * H, p = this.place(x, z); if (!p) continue; for (const [e, v] of this.table(p)) o.set(e.id, (o.get(e.id) || 0) + v); } return (this._known = o); }
}
// One for every life, made when somebody first asks.
const all = new WeakMap();
export function watersOf(l) { let q = all.get(l); if (!q || q.stamp !== l.opt.beasts) { q = new Waters(l); q.stamp = l.opt.beasts; all.set(l, q); } return q; }
