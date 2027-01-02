// Tame animals that do not follow just now. They wait about the place where they were told to (life/leisure.js), or stay in the stable
// beside a house. Out of reach nobody plays them: they are found where they were left. Kept with the animal itself:
//   p.wait: { x, y, z, yaw, c: under the ground }, p.barn: the town whose stable it lives in, p.home: the house it lives in
import { SPECIES } from '../creatures/species.js';
import { GENOMES } from '../creatures/genomes.js';
import { stalls } from '../inside/barn.js';
import { yardOf, around } from '../life/leisure.js';
import { cleanGroom, groomed } from './games.js';
import { cleanPack } from './pack.js';
import { cleanFly } from './birds.js';
import { eyes } from './gaze.js';
const NEAR = 105, FAR = 150, CALL = 60; // metres: from where on it is played, from where on no more, how far a call carries
// Beasts with paws sit down on their haunches, those with hoofs and heavy feet lie down.
export const sits = (id) => { const L = GENOMES[id] && GENOMES[id].legs; return !!L && L.length > 1 && L.every((q) => q.foot === 'paw') && !SPECIES[id].dragon; };
export class Keep {
  constructor(H) { this.H = H; }
  get w() { return this.H.w; }
  body(p) { return this.H.hosts.find((a) => a.pet === p && !a.gone) || null; }
  // The stable an animal lives in, if it still stands: { h, o }
  barn(p) { const h = p.barn !== undefined && this.H.S.homes.list.find((q) => q.town === p.barn); return h && h.barn && h.barn.p >= 1 ? { h, o: h.barn } : null; }
  // Where it belongs while it does not follow: { x, y, z, yaw, cave, kind }, or null.
  spot(p) {
    const w = this.w, h = this.H.h, near = (x, z) => [h.x + w.way(h.x, x), h.z + w.way(h.z, z)]; if (p.wait) { const [x, z] = near(p.wait.x, p.wait.z); return { x, z, y: p.wait.y, yaw: p.wait.yaw || 0, cave: !!p.wait.c, kind: 'wait' }; }
    const B = this.barn(p); if (!B) return null; const q = stalls(B.o, this.H.m.pets.filter((e) => e.barn === p.barn)).get(p), [x, z] = near(q[0], q[1]); return { x, z, y: w.sample(q[0], q[1], 1).h, yaw: q[2], cave: false, kind: 'barn' };
  }
  staying(p) { return !!p.fly /* on the wing with a letter */ || !!p.wait || p.barn !== undefined || p.home !== undefined; }
  // ---- orders
  post(p, a, s) { if (!a) return; if (a.game) this.H.games.stop(a.game); if (s && !a.post) a.since = this.H.L.crowd.t; a.post = s; a.stay = !!s; a.sits = sits(p.s); a.foe = null; a.hate = 0; a.lost = 0; a.enters = false; a.route = null; a.spree = null; if (!s && !a.wing) { a.act = ''; a.turnTo = null; } }
  // Sit down here, or there.
  wait(p, at = null) {
    const H = this.H, a = this.body(p); if (H.mount && H.mount.p === p) H.dismount(); const o = at || a || H.h, under = !!(a && a.cave) && !H.r.visit.on; delete p.barn; delete p.home; p.wait = { x: Math.round(o.x * 100) / 100, y: Math.round(o.y * 100) / 100, z: Math.round(o.z * 100) / 100, yaw: Math.round((a ? a.yaw : 0) * 100) / 100, ...(under ? { c: 1 } : {}) }; this.post(p, a, this.spot(p)); H.app.changed();
  }
  // Up and along again.
  come(p) { const H = this.H, a = this.body(p); delete p.wait; delete p.barn; delete p.home; if (a) { this.post(p, a, null); a.lies = false; if (H.r.visit.on && !a.cave) { /* it stands at the door until the player comes out */ a.waits = a.stay = true; } } else if (!H.r.visit.on) H._bring(p); H.app.changed(); }
  // Into the stable of house h. Whatever is close walks there by itself.
  stable(p, h) { const H = this.H, a = this.body(p); if (H.mount && H.mount.p === p) H.dismount(); if (a && a.lies) { a.lies = false; H.L.crowd.dismiss(a); } delete p.wait; delete p.home; p.barn = h.town; if (a && !a.gone) this.post(p, a, this.spot(p)); H.app.changed(); }
  // Can it hear a call? Those in a stable or far away have to be fetched.
  hears(p) { const s = this.spot(p), h = this.H.h; return !s || Math.hypot(s.x - h.x, s.z - h.z) < CALL; }
  // The stable is gone: they stand among what is left of it.
  lost(town) { const H = this.H; for (const p of H.m.pets) if (p.barn === town) { const a = this.body(p), h = H.S.homes.list.find((q) => q.town === town), o = a || (h ? { x: h.x + 5, z: h.z + 4 } : H.h); delete p.barn; this.wait(p, { x: o.x, z: o.z, y: this.w.sample(o.x, o.z, 1).h }); } }
  // Whoever should follow and has not been near for a while, or is nowhere at all, has lost its way: then it starts again beside the
  // player. Those who have a reason are left alone: no water for a serpent, a cave too narrow, somebody high up in the air.
  _astray(a, h) { const me = this.H.F.me, D = Math.hypot(a.x - h.x, a.y - h.y, a.z - h.z); if (!Number.isFinite(D + a.yaw)) return true; if (D < 75 || a.fin || a.dead || a.held || a.v || a.stun > 0 || h.mode === 'fly' || h.speed > 12 || !me || me.cave || me.aloft) { a.astray = 0; return false; } return (a.astray = (a.astray || 0) + 1) > 10; }
  // ---- once a second: who has to be here
  second() {
    const H = this.H, h = H.h, V = H.r.visit; if (!H.m || !h) return; for (const p of H.m.pets) { if (p.fly) continue;
      if (p.barn !== undefined && !this.barn(p)) { const q = H.S.homes.list.find((e) => e.town === p.barn); if (!q || !q.barn) { this.lost(p.barn); continue; } } if (H.mount && H.mount.p === p) continue; const s = this.spot(p); let a = this.body(p); if (!s) { if (a && !V.on && this._astray(a, h)) { H.L.crowd.dismiss(a); H.hosts = H.hosts.filter((q) => q !== a); a = null; } if (!a && !V.on && !this.staying(p)) H._bring(p); continue; } const d = Math.hypot(s.x - h.x, s.z - h.z);
      if (a) { if (!a.post || a.post.kind !== s.kind || Math.hypot(a.post.x - s.x, a.post.z - s.z) > 0.3) this.post(p, a, s); if (d > FAR && !V.on) { H.L.crowd.dismiss(a); H.hosts = H.hosts.filter((q) => q !== a); } } else if (d < NEAR && !V.on && !(H.r.depth > 3 && !s.cave)) { a = H._bring(p); if (!a) continue; const at = s.kind === 'wait' && !s.cave && around(s, yardOf(SPECIES[p.s]) * 0.7, (x, z) => this.w.sample(x, z, 1), null, Math.random, this.w.sample(s.x, s.z, 1).h); /* somewhere about its place */ Object.assign(a, { x: at ? at[0] : s.x, z: at ? at[1] : s.z, yaw: at ? Math.random() * 6.28 : s.yaw, cave: s.cave, hx: 1e9 }); a.y = s.cave ? s.y : this.w.sample(a.x, a.z, 1).h; if (SPECIES[p.s].realm === 'air') Object.assign(a, { wing: 'sit', air: 0, alt: 0, wait: 1 }); this.post(p, a, s); if (at) a.spree = { do: 'stand', t: Math.random() * 4 }; }
    }
  }
  // ---- what the second button does: { t, go } or null
  offer(f) {
    const H = this.H, h = H.h, m = H.m, V = H.r.visit; if (!m || !m.pets.length || h.boat || H.dragon.on || H.asleep || V.on) return null; const B = H.S.homes.stable(h.x, h.z, 7.5), q = H.mount; if (q && !q.self) { if (h.mode === 'fly' || h.mode === 'swim' || (!B && h.speed > 0.7)) return null; return B ? { t: `Leave ${q.p.n} in the stable`, go: () => { this.stable(q.p, B); H.say(`${q.p.n} walks to the hay.`); } } : null; /* telling it to wait is for whoever stands beside it */ }
    let b = null, best = 3.4; for (const p of m.pets) { const a = this.body(p); if (!a || a.dead || a.lies || a.onto) continue; const X = a.x - h.x, Z = a.z - h.z, l = Math.hypot(X, Z) || 1, d = Math.max(0, l - SPECIES[p.s].big * 0.5); if (Math.abs(a.y - h.y) > 3 || (l > 1.6 && (X * f[0] + Z * f[1]) / l < 0.35) || d >= best || !eyes(H, a.x, a.y, a.z, Math.max(0.35, SPECIES[p.s].big * 0.55), SPECIES[p.s].big * 1.25)) continue; best = d; b = p; } if (!b) return null; if (this.staying(b)) return { t: `Come along, ${b.n}`, go: () => { this.come(b); H.say(`${b.n} gets up.`); this._sound(b); } }; return B ? { t: `Leave ${b.n} in the stable`, go: () => { this.stable(b, B); H.say(`${b.n} walks to the hay.`); } } : { t: `${b.n}, wait here`, go: () => this.told(b) };
  }
  told(p) { const H = this.H; this.wait(p); H.say(`${p.n} ${sits(p.s) ? 'sits down' : 'lies down'} and waits.`); this._sound(p); if (!H.told2.wait) { H.told2.wait = 1; H.say('It stays about here until you fetch it. The page People shows the way.'); } }
  _sound(p) { this.H.app.sound.call(this.H.L._voice(SPECIES[p.s]), 0.1); }
  // In words, for the list of animals.
  words(p) { const w = groomed(p, this.H.L.life.year), s = this._where(p); return s && w ? `${s}. ${w}` : s || w; }
  _where(p) { if (p.fly) return this.H.birds.words(p); const H = this.H, t = H.L.life.town(p.barn !== undefined ? p.barn : p.home); if (p.wait) return 'Waits for you'; if (p.barn !== undefined) return `In your stable${t ? ` in ${t.name}` : ''}`; if (p.home !== undefined) return `Lives in your house${t ? ` in ${t.name}` : ''}`; return ''; }
}
// What a saved page may hold.
export function cleanPet(p) { cleanPack(p); const f = Number.isFinite, q = p.wait; if (p.born !== undefined && !(f(p.born) && p.full > 0.5 && p.full < 1.6)) { delete p.born; delete p.full; p.size = 1; } if (q !== undefined && !(q && [q.x, q.y, q.z].every(f))) delete p.wait; else if (q) p.wait = { x: q.x, y: q.y, z: q.z, yaw: f(q.yaw) ? q.yaw : 0, ...(q.c ? { c: 1 } : {}) }; if (p.barn !== undefined && !f(p.barn)) delete p.barn; if (p.home !== undefined && !f(p.home)) delete p.home; if (p.groom !== undefined) { p.groom = cleanGroom(p.groom); if (!p.groom) delete p.groom; } if (p.fly !== undefined) { p.fly = cleanFly(p.fly); if (!p.fly) delete p.fly; } return p; }
