// The powers of Vesperite and Dawndosite. The first wakes at night, the other by day; then a heavy blow or a fully drawn bow
// does more than a blow. It costs breath and has to gather itself again. They run in the world of the arts (life/arts.js).
import { ITEMS } from './items.js';
import { somebody } from '../life/hornfolk.js';
import { SPECIES } from '../creatures/species.js';
import { clamp } from '../core/noise.js';
// n: name, tire: breath, cool: seconds until it is ready again, say: what it does, with a heavy blow (or a full draw)
export const FEATS = {
  sword_vesperite: { n: 'Nightstep', tire: 18, cool: 6, say: 'you step nine metres through the dark and cut down all in your way. A kill, and it is ready again.' },
  spear_vesperite: { n: 'Falling star', tire: 22, cool: 8, say: 'a star flies through whoever stands ahead, draws everybody near together and bursts.' },
  bow_vesperite: { n: 'Five stars', tire: 14, cool: 6, say: 'the arrow splits into five stars, and each finds an enemy of its own.' },
  sword_dawndosite: { n: 'Sunwave', tire: 18, cool: 6, say: 'a crescent of sunfire rolls eighteen metres ahead.' },
  spear_dawndosite: { n: 'Pillar of dawn', tire: 22, cool: 8, say: 'light falls where you look. It burns enemies, and heals you and your friends.' },
  bow_dawndosite: { n: 'Little sun', tire: 14, cool: 7, say: 'the arrow becomes a small sun that hangs in the air and shoots rays.' },
};
const VESP = [150, 214, 255], DEEP = [112, 92, 255], GOLD = [255, 206, 92], ROSE = [255, 158, 128], TAU = 6.2832, R = Math.random;
const flat = (d) => { const l = Math.hypot(d[0], d[2]) || 1; return [d[0] / l, 0, d[2] / l]; }, tall = (b) => (b.type === 'b' ? SPECIES[b.spec].big * (b.size || 1) : b.kid ? 1.1 : 1.75), thick = (b) => (b.type === 'b' ? SPECIES[b.spec].big * 0.34 * (b.size || 1) : 0.36), mid = (b) => [b.x, b.y + tall(b) * 0.55, b.z];
// How far a point is from the way between two others.
const beside = (p, a, b) => { const x = b[0] - a[0], z = b[2] - a[2], l = x * x + z * z, t = l > 1e-9 ? clamp(((p.x - a[0]) * x + (p.z - a[2]) * z) / l, 0, 1) : 0; return Math.hypot(a[0] + x * t - p.x, a[2] + z * t - p.z); };
export const awake = (I, light) => !!(I && I.hours && I.hours === light);
export class Feats {
  constructor(H) { this.H = H; this.wait = 0; this.of = 0; }
  clear() { this.wait = 0; this.of = 0; this.star = false; }
  get W() { return this.H.L.arts; }
  // The power of what is in the hand, if it is awake.
  get now() { const m = this.H.m, id = m && !m.formed && m.held; return id && FEATS[id] && awake(ITEMS[id], m.light) ? FEATS[id] : null; }
  // 0: ready, towards 1: just used.
  get left() { return this.of > 0 ? clamp(this.wait / this.of, 0, 1) : 0; }
  tick(dt) { if (this.wait <= 0) return; this.wait -= dt; if (this.wait > 0) return; this.wait = 0; const H = this.H, F = this.now; if (!F) return; const y = H.r.yaw, c = H.m.light === 'night' ? VESP : GOLD; H.fx.emit('light', H.h.x - Math.sin(y) * 0.5 + Math.cos(y) * 0.32, H.h.y + 1.2, H.h.z - Math.cos(y) * 0.5 - Math.sin(y) * 0.32, 10, { spread: 0.2, speed: 1.2, up: 0.6, scale: 0.8, col: c }); H.app.sound.play('lift', 0.25); }
  // Day and night change. Returns what there is to say.
  turn(light) { const m = this.H.m, on = [m.held, m.gear.body, m.gear.band].map((id) => ITEMS[id]).filter((I) => I && I.hours); if (!on.length) return ''; const up = on.filter((I) => I.hours === light); if (up.length) return light === 'night' ? 'Your Vesperite wakes with the night.' : 'Your Dawndosite wakes with the day.'; return light === 'night' ? 'Your Dawndosite goes dim until morning.' : 'Your Vesperite goes dim until evening.'; }
  _ready() { const H = this.H, F = this.now; if (!F || this.wait > 0 || H.r.visit.on || H.mount) return null; if (!H.m.tired(F.tire)) { H.hud.puff(); return null; } this.wait = this.of = F.cool; H.learn('blades', 3); H.app.god.shake = Math.max(H.app.god.shake || 0, 0.1); return F; }
  // A heavy blow with w. True when it became more than a blow.
  blow(w) { const id = w.id; if (!FEATS[id] || w.bow || !this._ready()) return false; const C = this.caller(); this[id](C, w, C.at()); return true; }
  // A fully drawn bow. True when the arrow is no arrow any more.
  loose(w) { if (!FEATS[w.id] || !w.bow || !this._ready()) return false; const C = this.caller(); this[w.id](C, w, C.at()); return true; }
  // Who calls, as the arts want to know it. Nobody who is at peace gets hurt, except whom one looks at.
  caller() {
    const H = this.H, m = H.m, h = H.h, t = H.aim(), far = t.sky || !(t.t < 400), eye = t.body && !t.body.dead ? t.body : null, C = { me: true, pure: false, id: 'feat', el: m.light === 'night' ? 'shadow' : 'light', k: 1, big: 1, a: null, mark: far ? null : { x: t.x, y: t.y, z: t.z, b: eye }, spare: (b) => !!(b.pet || b.self || b.kid || b.role === 'friend' || b.role === 'pet' || (somebody(b) && b.role !== 'foe' && !(b.hate > 0) && b !== eye)), gone: () => H.m !== m || H.dying > 0, at: () => { const d = H._look(); return { o: H.adept._hand(d), d, feet: [h.x, h.y, h.z] }; }, hit: (b, d, o) => H._hit(b, d, { ...o, w: null, feat: 1 }), heal: (v) => { m.hp = Math.min(m.maxHp, m.hp + v); } }; return C;
  }
  // Something that goes on for a while at a place c, which moves with the world. step(t, dt): false when it is over.
  _at(c, step) { const q = { t: 0, shift: (dx, dz) => { c[0] += dx; c[2] += dz; }, step: (dt) => step(q.t, dt) }; return this.W._add(q); }
  // Whom one means who looks at c: somebody just beside it, or the first who stands in the way there. feet: where one stands.
  _meant(C, c, feet) { const W = this.W, eye = C.mark && C.mark.b, d = (b, p) => Math.hypot(b.x - p[0], b.z - p[2]); if (eye && !C.spare(eye)) return eye; return W._near(C, c[0], c[1] + 0.9, c[2], 5).sort((p, q) => d(p, c) - d(q, c))[0] || W._all(C).filter((b) => Math.abs(b.y - feet[1]) < 5 && d(b, feet) > 1.5 && beside(b, feet, c) < 1.4 + thick(b)).sort((p, q) => d(p, feet) - d(q, feet))[0] || null; }
  // Where a shot goes: [direction, how far]. Without a mark straight ahead, most metres at most.
  _shot(C, { o, d, feet }, v, most) { const W = this.W, m = C.mark, c = m ? [m.x, m.y, m.z] : [0, 1, 2].map((i) => o[i] + d[i] * most), b = this._meant(C, [c[0], c[1] - 0.9, c[2]], feet); if (b) C.mark = { x: b.x, y: b.y, z: b.z, b }; const at = b ? mid(b) : c; return [W._to(C, o, d, v), clamp(Math.hypot(at[0] - o[0], at[1] - o[1], at[2] - o[2]), 3, most)]; }
  // Everything around is thrown back.
  _nova(C, c, y, r, dmg, col, o = {}) {
    const W = this.W, e = W.e; for (const b of W._near(C, c[0], y, c[2], r)) { const x = b.x - c[0], z = b.z - c[2], l = Math.hypot(x, z) || 1; W._hurt(C, b, dmg * (1 - 0.4 * Math.min(1, l / r)), { toss: [x / l * 5, 5, z / l * 5], stun: 0.8, push: 5, ...o }); } for (const k of col) { e.fx.emit('spark', c[0], y, c[2], 34, { speed: 11, up: 2, scale: 1.4, col: k }); e.fx.emit('light', c[0], y, c[2], 22, { spread: 0.5, speed: 7, scale: 1.4, col: k }); } e.fx.emit('dust', c[0], c[1] + 0.2, c[2], 22, { ring: 1, speed: 9, flat: true, scale: 0.9 }); e.sound('boom', 0.5, c[0], c[2]); e.sound('glass', 0.6, c[0], c[2]); if (e.shake) e.shake(c[0], c[2], 0.3); if (e.shine) e.shine([c[0], y, c[2]], r);
  }
  // ---- by night
  sword_vesperite(C, w, { feet, d }) {
    const H = this.H, h = H.h, W = this.W, e = W.e, f = flat(d), secs = 0.26, met = new Set(), way = [feet.slice()], q = { t: 0, shift: (dx, dz) => { for (const p of way) { p[0] += dx; p[2] += dz; } } }; h.vx = f[0] * 9 / secs; h.vz = f[2] * 9 / secs; h.dashT = secs; H.evade = Math.max(H.evade, secs + 0.18); H.soft = Math.max(H.soft || 0, 1.5); W._dusk(...feet, 24); e.sound('wind', 0.9, feet[0], feet[2]); e.sound('swing', 1, feet[0], feet[2]); if (H.r.fov) H.r.fov += 9;
    q.step = () => {
      const p = [h.x, h.y, h.z], was = way[way.length - 1], k = 1 - q.t / 0.75; if (q.t < secs + 0.12) {
        for (const b of W._all(C)) { if (met.has(b) || Math.abs(b.y - h.y) > 2.6 || beside(b, was, p) > 1.35 + thick(b)) continue; met.add(b); W._hurt(C, b, w.dmg * 1.9, { stun: 0.7 }); const c = mid(b); e.fx.ray([[c[0] - f[2] * 0.9, c[1] + 0.5, c[2] + f[0] * 0.9], [c[0] + f[2] * 0.9, c[1] - 0.4, c[2] - f[0] * 0.9]], 0.05, VESP, 0.22); e.fx.emit('spark', ...c, 12, { speed: 6, col: VESP }); e.sound('slice', 0.8, b.x, b.z); if (b.dead) this.wait = Math.min(this.wait, 0.3); }
        if (Math.hypot(p[0] - was[0], p[2] - was[2]) > 0.25) way.push(p); e.fx.emit('smoke', h.x, h.y + 0.9, h.z, 3, { spread: 0.4, speed: 1, scale: 0.8, col: [30, 24, 62], a: 2, life: 0.35 }); e.fx.emit('light', h.x, h.y + 1, h.z, 2, { spread: 0.4, scale: 0.9, col: R() < 0.5 ? VESP : DEEP }); if (e.glow) e.glow(h.x, h.y + 1, h.z);
      } /* the cut hangs in the air for a moment */ if (way.length > 1 && k > 0) { const l = way.map((v) => [v[0], v[1] + 1.05, v[2]]); e.fx.ray(l, 0.16 * k, DEEP, 0.03); e.fx.ray(l, 0.05 * k, [214, 255, 250], 0.03); } return k > 0;
    }; W._add(q);
  }
  spear_vesperite(C, w, P) {
    const W = this.W, e = W.e, v = 27, { o } = P, [D] = this._shot(C, P, v, 17), far = 17; e.sound('throw', 0.9, o[0], o[2]);
    /* once it has gone through somebody it stops soon after, among the others */ let t0 = 0; const S = { k: 'ORB', c: DEEP, s: 0.85, v, life: far / v, r: 0.6, dmg: w.dmg * 0.9, through: true, wet: true, o: () => { S.life = Math.min(S.life, t0 + 4.5 / v); return { stun: 0.4 }; }, trail: (p, dt) => { t0 += dt; e.fx.emit('light', ...p, dt * 90, { spread: 0.25, scale: 1.1, col: R() < 0.5 ? VESP : DEEP }); if (e.glow) e.glow(...p); }, end: (p) => {
      const c = [p[0], W._ground(p[0], p[1] + 0.3, p[2]), p[2]], T = 0.95; e.sound('charge', 0.5, c[0], c[2]); this._at(c, (t, dt) => {
        const y = c[1] + 1.1, f = t / T; if (t >= T) { this._nova(C, c, y, 4.4, w.dmg * 1.7, [VESP, DEEP]); return false; } for (const b of W._near(C, c[0], y, c[2], 7)) { W._draw(b, c, 9, dt, 5); b.flinch = Math.max(b.flinch || 0, 0.25); }
        for (let i = 0; i < 4; i++) { const a = R() * TAU, r = 1 + 5 * R(), x = Math.cos(a), z = Math.sin(a); e.fx.emit('light', c[0] + x * r, y + (R() - 0.5) * 2, c[2] + z * r, 1, { push: [-x * r * 2.2 - z * 2, 0, -z * r * 2.2 + x * 2], life: 0.3, scale: 0.8, col: R() < 0.5 ? VESP : DEEP }); } e.fx.emit('spark', c[0], y, c[2], dt * 60, { spread: 0.2 + 0.4 * f, speed: 1, scale: 1 + f, col: VESP }); if (e.glow) e.glow(c[0], y, c[2]); return true;
      });
    } }; W._shot(C, o, D, S);
  }
  bow_vesperite(C, w, { o, d }) {
    const W = this.W, e = W.e, seen = W._all(C).filter((b) => { const v = mid(b).map((q, i) => q - o[i]), l = Math.hypot(...v); return l < 45 && (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (l || 1) > 0.6 && W._free(o, v.map((q) => q / (l || 1)), l) > l - 1; }).sort((a, b) => Math.hypot(a.x - o[0], a.z - o[2]) - Math.hypot(b.x - o[0], b.z - o[2])), eye = C.mark && C.mark.b; if (eye && seen.includes(eye)) { seen.splice(seen.indexOf(eye), 1); seen.unshift(eye); } e.sound('bow', 0.8, o[0], o[2]); e.sound('glass', 0.4, o[0], o[2]);
    for (let i = 0; i < 5; i++) {
      const u = (i - 2) * 0.2, up = 0.16 * (2 - Math.abs(i - 2)), p = o.slice(), D = [d[0] * Math.cos(u) - d[2] * Math.sin(u), d[1] + up, d[0] * Math.sin(u) + d[2] * Math.cos(u)], v = D.map((q) => q * 30); let b = seen.length ? seen[i % seen.length] : null; const q = { t: 0, shift: (dx, dz) => { p[0] += dx; p[2] += dz; }, item: () => { const l = Math.hypot(v[0], v[2]) || 1e-6; return { k: 'SHARD', x: p[0], y: p[1], z: p[2], yaw: Math.atan2(v[0], v[2]), tilt: -v[1] / l, s: 0.95, c: i & 1 ? DEEP : VESP, out: 1 }; }, step: (dt) => {
        if (b && (b.dead || b.gone)) b = W._all(C).filter((a) => Math.hypot(a.x - p[0], a.z - p[2]) < 14 && a.hate > 0)[0] || null; if (b && q.t > 0.14) { const g = mid(b).map((c, j) => c - p[j]), l = Math.hypot(...g) || 1, k = 1 - Math.exp(-dt * 11); for (let j = 0; j < 3; j++) v[j] += (g[j] / l * 36 - v[j]) * k; }
        const n = Math.max(1, Math.ceil(Math.hypot(...v) * dt / 0.4)); for (let s = 0; s < n; s++) { const was = p.slice(); for (let j = 0; j < 3; j++) p[j] += v[j] * dt / n; if (e.density(...p) > 0 || W.stops(was, p) < 1) { e.fx.emit('spark', ...was, 8, { speed: 4, col: VESP }); return false; } for (const a of W._all(C)) if (Math.hypot(a.x - p[0], a.z - p[2]) < thick(a) + 0.35 && p[1] > a.y - 0.2 && p[1] < a.y + tall(a) + 0.3) { W._hurt(C, a, w.dmg * 0.6, { stun: 0.3 }); e.fx.emit('spark', ...p, 14, { speed: 5, scale: 1.2, col: VESP }); e.sound('glass', 0.35, p[0], p[2]); return false; } } e.fx.emit('light', ...p, dt * 70, { spread: 0.06, scale: 0.8, col: i & 1 ? DEEP : VESP }); return q.t < 2.4;
      } }; W._add(q);
    }
  }
  // ---- by day
  sword_dawndosite(C, w, { o, d }) {
    const W = this.W, e = W.e, v = 24, D = W._to(C, [o[0], o[1] - 0.2, o[2]], d, v), f = flat(D); e.sound('fire', 1, o[0], o[2]); e.sound('swing', 1, o[0], o[2]); let n = 0;
    W._shot(C, [o[0], o[1] - 0.2, o[2]], D, { k: 'BLADE', c: GOLD, s: 2.7, v, life: 18 / v, r: 1.45, dmg: w.dmg * 1.8, through: true, wet: true, o: { burn: true, push: 5, stun: 0.5 }, trail: (p, dt) => { for (let i = -2; i <= 2; i++) { const back = 0.28 * i * i, x = p[0] - f[2] * i * 0.62 - f[0] * back, z = p[2] + f[0] * i * 0.62 - f[2] * back; if (e.flame) e.flame(x, p[1] - 0.95, z, 1.5 - 0.22 * Math.abs(i), 0.7, 0.9, 11 + i); if (R() < dt * 26) e.fx.emit('blaze', x, p[1] - 0.2, z, 1, { spread: 0.2, speed: 1, scale: 1.4 }); } e.fx.emit('light', ...p, dt * 70, { spread: 1.2, scale: 1, col: R() < 0.6 ? GOLD : ROSE }); if (e.glow) e.glow(...p); if ((n += dt) > 0.1) { n = 0; e.sound('fire', 0.35, p[0], p[2]); } }, end: (p, hit) => { e.fx.emit('blaze', ...p, hit === 'rock' ? 34 : 14, { spread: 1.1, speed: 5, scale: 1.8 }); e.fx.emit('light', ...p, 20, { spread: 1, speed: 4, col: GOLD }); } });
  }
  spear_dawndosite(C, w, { o, d, feet }) {
    const W = this.W, e = W.e, m = C.mark, f = flat(d), l = m ? Math.hypot(m.x - feet[0], m.z - feet[2]) : 0, k = l > 28 ? 28 / l : 1, x = m ? feet[0] + (m.x - feet[0]) * k : feet[0] + f[0] * 9, z = m ? feet[2] + (m.z - feet[2]) * k : feet[2] + f[2] * 9, c = [x, W._ground(x, (m ? m.y : feet[1]) + 0.8, z), z], T = 2.9, wide = 2.8; let top = 2, tick = 0; const b0 = this._meant(C, c, feet); if (b0) { c[0] = b0.x; c[2] = b0.z; c[1] = W._ground(b0.x, b0.y + 0.8, b0.z); } while (top < 30 && e.density(c[0], c[1] + top, c[2]) <= 0) top += 1; e.sound('bless', 0.9, c[0], c[2]); e.sound('zap', 0.6, c[0], c[2]); if (e.shine) e.shine([c[0], c[1] + 1, c[2]], 5); void o;
    this._at(c, (t, dt) => {
      const a = Math.min(1, t * 6, (T - t) * 3); if (e.fx.pillar) e.fx.pillar(c[0], c[1] - 0.2, c[2], wide * (0.7 + 0.3 * a), top, Math.max(0, a), GOLD); e.fx.emit('light', c[0], c[1] + 0.2, c[2], dt * 80, { ring: wide * R(), up: 5, speed: 0.5, scale: 1, col: GOLD }); e.fx.emit('ember', c[0], c[1] + 0.2, c[2], dt * 30, { spread: wide, up: 3 }); if (e.glow) e.glow(c[0], c[1] + 1.5, c[2]);
      if ((tick -= dt) <= 0 && t < T - 0.2) { tick += 0.36; for (const b of W._near(C, c[0], c[1] + 0.9, c[2], wide)) W._hurt(C, b, w.dmg * 0.42, { burn: true, stun: 0.25 }); const H = this.H, h = H.h; let any = false; if (Math.hypot(h.x - c[0], h.z - c[2]) < wide + 0.4 && Math.abs(h.y - c[1]) < 4) { C.heal(5); any = true; } for (const b of e.crowd.list) if ((b.pet || b.role === 'friend') && !b.dead && b.hp !== undefined && Math.hypot(b.x - c[0], b.z - c[2]) < wide + 0.6) { b.hp = Math.min(e.crowd.fight.health(b), b.hp + 9); any = true; } if (any) e.fx.emit('light', c[0], c[1] + 1, c[2], 8, { spread: wide * 0.7, up: 1.5, scale: 1.2, col: [170, 255, 190] }); e.sound('sizzle', 0.35, c[0], c[2]); } return t < T;
    });
  }
  bow_dawndosite(C, w, P) {
    const W = this.W, e = W.e, v = 32, { o } = P, [D, far] = this._shot(C, P, v, 26); e.sound('bow', 0.8, o[0], o[2]); e.sound('fire', 0.6, o[0], o[2]);
    W._shot(C, o, D, { k: 'ORB', c: GOLD, s: 0.6, v, life: far / v, r: 0.3, dmg: w.dmg * 0.8, wet: true, o: { burn: true }, trail: (p, dt) => { e.fx.emit('blaze', ...p, dt * 60, { spread: 0.1, speed: 0.6 }); if (e.glow) e.glow(...p); }, end: (p) => {
      const c = [p[0], p[1], p[2]], g = W._ground(p[0], p[1] + 0.3, p[2]), T = 3.8; let y = p[1], tick = 0.35, up = Math.max(p[1], g + 2.4); while (up > p[1] && e.density(p[0], up + 0.6, p[2]) > 0) up -= 0.2; const q = this._at(c, (t, dt) => {
        y += (up - y) * (1 - Math.exp(-dt * 5)); if (t >= T) { this._nova(C, [c[0], g, c[2]], y - 0.8, 3.6, w.dmg * 0.9, [GOLD, ROSE], { burn: true }); return false; } e.fx.emit('light', c[0], y, c[2], dt * 40, { spread: 0.35, speed: 1.4, col: GOLD }); if (e.flame) e.flame(c[0], y - 0.55, c[2], 1.1, 1, 0.9, 7); if (e.glow) e.glow(c[0], y, c[2]);
        if ((tick -= dt) <= 0) { tick += 0.4; const from = [c[0], y, c[2]], l = W._near(C, c[0], y, c[2], 12).filter((b) => { const u = mid(b).map((k, j) => k - from[j]), n = Math.hypot(...u) || 1; return W._free(from, u.map((k) => k / n), n) > n - 0.8; }).sort((a, b) => Math.hypot(a.x - c[0], a.z - c[2]) - Math.hypot(b.x - c[0], b.z - c[2])).slice(0, 2); for (const b of l) { const to = mid(b); e.fx.ray([from, to], 0.075, GOLD, 0.16); e.fx.ray([from, to], 0.03, [255, 252, 230], 0.2); W._hurt(C, b, w.dmg * 0.26, { burn: true, stun: 0.15 }); e.fx.emit('ember', ...to, 6, { speed: 3 }); } if (l.length) e.sound('zap', 0.35, c[0], c[2]); } return true;
      }); q.item = () => ({ k: 'ORB', x: c[0], y, z: c[2], yaw: q.t * 2, tilt: 0, s: 1.25 + 0.1 * Math.sin(q.t * 9), c: GOLD, out: 1 });
    } });
  }
}
