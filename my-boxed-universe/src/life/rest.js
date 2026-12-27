// Beasts that somebody in a body has met do not go out like lamps. Once they are out of sight and some way off, time stops
// for them: nobody moves or draws them, and they are found where they were left, however much later. Their herd waits too.
import { SPECIES } from '../creatures/species.js';
import { clamp } from '../core/noise.js';
export const NEAR = 45, MOST = 400; // metres within which life goes on behind one's back, how many are kept waiting
// How far off beasts are looked for. R: how far the crowd reaches.
export const reachOf = (s, R, wild) => (wild ? clamp(52 + s.big * 42, 60, R * 1.15) : R * (0.75 + Math.min(1.6, s.big * 0.16)));
// How far off those are still shown whom one has met.
export const sightOf = (a, R) => reachOf(SPECIES[a.spec], R, a.herd && a.herd.wild) * 1.6;
export class Rest {
  constructor(crowd) { this.c = crowd; this.all = new Map(); }
  // Those this is about: no dragons (there is one of each, and it goes its rounds), nobody's pets, nobody in another form.
  ours(a) { return a.type === 'b' && !a.own && !a.role && !a.az && !SPECIES[a.spec].dragon; }
  _calm(a) { return !a.dead && !a.gone && !a.held && !a.v && !(a.hate > 0) && !(a.fear > 0) && !a.prey && !(a.stun > 0) && !(a.flinch > 0) && !(a.ablaze > 0); }
  _far(a, x, z) { const w = this.c.life.w; return Math.hypot(w.way(x, a.x), w.way(z, a.z)); }
  lay(a) { this.all.set(a.key, a); if (a.herd && a.herd.wild) a.herd.met = true; }
  wake(a) { this.all.delete(a.key); a.hx = 1e9; a.lag = 0; a.fade = 1; a.unseen = undefined; this.c.list.push(a); }
  // Somebody took over another number of the herd (crowd.vacate).
  renamed(a, was) { if (this.all.delete(was)) this.all.set(a.key, a); }
  // After everybody was counted: who may rest, who is close enough to go on. want: who should be here by the count
  sift(want, x, z) {
    const c = this.c, w = c.life.w; for (let i = c.list.length - 1; i >= 0; i--) { const a = c.list[i]; if (!this.ours(a)) continue; if (a.unseen === false) a.met = true; if (a.unseen !== true || !this._calm(a) || this._far(a, x, z) < NEAR) continue; if (a.met) { c.list.splice(i, 1); this.lay(a); } else if (!want.has(a.key)) a.gone = 0.001; }
    for (const a of [...this.all.values()]) { if (w.wrap) { a.x = x + w.way(x, a.x); a.z = z + w.way(z, a.z); } if (!c.below && !c.within && this._far(a, x, z) < NEAR - 5) this.wake(a); }
    if (this.all.size > MOST) for (const a of [...this.all.values()].sort((p, q) => this._far(q, x, z) - this._far(p, x, z)).slice(0, this.all.size - MOST)) this.drop(a); this.herds();
  }
  // A herd stays where its beasts wait, unless some of it are awake.
  herds() { const L = this.c.life, up = new Set(this.c.list.map((a) => a.herd)), still = new Set(); for (const a of this.all.values()) if (a.herd && !up.has(a.herd)) still.add(a.herd); L.resting = still; }
  // Their patch of the wild may be forgotten again (wilds.js).
  _free(a) { if (a.herd && a.herd.wild) a.herd.met = false; }
  drop(a) { this._free(a); this.all.delete(a.key); if (this.c.byKey.get(a.key) === a) this.c.byKey.delete(a.key); }
  // The whole crowd is out of reach (high up in the air): those who were met wait as well.
  allDown() { for (const a of this.c.list) if (this.ours(a) && !a.dead && !a.gone) { if (a.unseen === false) a.met = true; if (a.met) this.lay(a); } }
  // Those who come into view go on at once. sees(a): is it in the picture, and large enough to be drawn?
  look(sees) { if (!this.all.size || this.c.within || this.c.below) return; for (const a of [...this.all.values()]) if (sees(a)) this.wake(a); }
  shift(dx, dz) { for (const a of this.all.values()) { a.x += dx; a.z += dz; if (a.tx !== undefined) { a.tx += dx; a.tz += dz; } a.hx = 1e9; a.tree = a.lookAt = undefined; a.there = false; } }
  // Nobody walks the land any more.
  end() { for (const a of [...this.all.values()]) { this._free(a); this.wake(a); } if (this.c.life) this.c.life.resting = null; }
}
