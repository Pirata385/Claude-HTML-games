// Work with a pick: stones on the grass, boulders full of ore, geodes and crystals, and holes in the ground. Whatever is
// used up falls to pieces and is gone. What the ground holds stands in ore.js, where the boulders lie in lodes.js.
import { ORES, PICKS, biteAt, rocky, yieldOf, takeOf, wreckOf } from './ore.js';
import { model, tintOf } from '../render/lodes.js';
import { KINDS } from '../render/deeps.js';
import { U } from '../render/shaders.js';
import { P } from '../plants/types.js';
const R = Math.random, ARM = 2.3, GREY = [122, 120, 122], BROWN = [122, 84, 52], ICE = [[110, 224, 236], [206, 140, 246], [140, 240, 164]], turnOf = (a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
export class Miner {
  constructor(H) { this.H = H; }
  // The boulder in front, if one is within reach. o: what the eyes rest on.
  sight(o) { const H = this.H, h = H.h, L = H.L.lodes; if (!L.list.length) return null; const c = H.app.gfx.cam.position, vex = U.uVex.value, me = [h.x, h.y + 1.2, h.z], D = [o.dir[0], o.dir[1] / vex, o.dir[2]], n = Math.hypot(...D), a = L.meet([c.x, c.y / vex, c.z], D.map((q) => q / n), o.t * n, me, ARM); if (a) return a.q; const e = [h.x, h.y + 1.6, h.z], v = [o.x - e[0], o.y - e[1], o.z - e[2]], l = Math.hypot(...v); if (l > 6 || l < 0.1) return null; const b = L.meet(e, v.map((q) => q / l), l, me, ARM); return b && b.q; }
  // Something breaks: its own shape comes apart, and the pieces lie about for a while.
  _burst(geo, x, y, z, o, col, n = 6) { const H = this.H, h = H.h, l = Math.hypot(h.x - x, h.z - z) || 1, v = [(h.x - x) / l * 1.5, 2, (h.z - z) / l * 1.5]; H._shatter(geo, { x, y, z, force: 0.5, life: 7, stone: col === GREY, ...o }, v, n); H.fx.emit('rock', x, y + 0.2, z, 16, { spread: 0.4, speed: 5, up: 3, scale: 0.8, col }); H.fx.emit('dust', x, y + 0.2, z, 6, { spread: 0.4, speed: 1.6, scale: 0.8 }); H.app.sound.play('crack', 0.7); H.app.sound.play('tap', 1); H.r.near.x = undefined; H.aimT = 0; }
  // Is there room for what a geode holds?
  _fits(id) { const m = this.H.m; return m.bag.length < m.room || m.bag.some((e) => e[0] === id && e[1] < 90); }
  // Is what is in the hand hard enough? If not, it is said, now and then. The avatar needs nothing but its hands.
  _tier(w) { return this.H.divine ? PICKS.length - 1 : w.mine ? w.tier : -1; }
  _hard(k, w) { const H = this.H, O = ORES[k], tier = this._tier(w); if (tier >= O.tier) return true; if (tier < 0) { if (!H.told2.bare) { H.told2.bare = 1; H.say(`${O.n}! Only a pick gets it out of the rock.`, true); } } else if (!(H.told2[k] > H.h.t)) { H.told2[k] = H.h.t + 6; H.say(`${O.n}! This pick is too soft. It takes one of ${PICKS[O.tier]}.`, true); } return false; }
  // ---- a stone on the grass, or a crystal that grew there, which is as hard as those below
  chip(q, w) {
    const H = this.H, need = 2.5, n = (H.wear.get(q.key) || 0) + (w.mine || (w.id ? 0.2 : 0.08)) * (H.divine ? 12 : 1); H.app.sound.play('tap', 1); H.fx.emit('spark', q.x, q.y + 0.4, q.z, 3, { speed: 2 }); H.fx.emit('rock', q.x, q.y + 0.4, q.z, 3, { speed: 3, up: 2, scale: 0.5, col: GREY }); if (q.type === P.CRYSTAL && !this._hard('crystal', w)) return; if (!w.mine && !H.told2.pick) { H.told2.pick = 1; H.say('A pick breaks stone faster.'); } if (n < need) { H.wear.set(q.key, n); H.hud.work(n / need); return; }
    H.wear.delete(q.key); H.hud.work(0); const p = H.app.terrain.propAt(q.x, q.z); if (!p) return; const s = H.L.woods.fell(p), ice = q.type === P.CRYSTAL; this._burst(s.make(), p.x, p.y, p.z, { q: turnOf(-p.rot), scale: p.scale * s.grow, tint: H.tone(p.tint), flesh: ice ? [150, 210, 224] : GREY, mid: ice ? 1.2 : 0.3 }, ice ? [150, 214, 230] : GREY); if (ice) H.give('crystal', 1 + Math.floor(R() * 2)); else { H.give('stone', 3 + Math.floor(R() * 3)); if (R() < 0.12) H.give('coal'); if (R() < 0.08) H.give('copper_ore'); } H.learn('mining', 4);
  }
  // ---- a boulder with ore in it. Every blow of the right pick brings some; a geode has to be broken first.
  strike(q, w) {
    const H = this.H, O = ORES[q.k], L = H.L.lodes, tier = this._tier(w), h = H.h, l = Math.hypot(h.x - q.X, h.y + 1.2 - q.y, h.z - q.Z) || 1, at = [q.X + (h.x - q.X) / l * q.r, q.y + (h.y + 1.2 - q.y) / l * q.r, q.Z + (h.z - q.Z) / l * q.r]; H.app.sound.play('tap', 1); H.fx.emit('spark', ...at, 4, { speed: 3 }); if (!this._hard(q.k, w)) return;
    H.L.struck = { q, t: 0.16 }; H.fx.emit('rock', ...at, 4, { speed: 3, up: 2, scale: 0.5, col: GREY }); H.fx.emit('spark', ...at, 5, { speed: 3, col: O.c }); let left; if (O.geode && !this._fits(q.k)) { H.say('Your bag is full.', true); return; } if (O.geode) left = L.take(q, (2 + tier) * (H.divine ? 3 : 1)); else { const got = H.give(q.k, Math.min(L.left(q), takeOf(q.k, tier, R, H.m.skill('mining') * 0.012) * (H.divine ? 3 : 1) + H.jobs.ore())); if (!got) return; /* no room in the bag: nothing is wasted */ left = L.take(q, got); }
    H.learn('mining', 2); H.app.changed(); if (left > 0) { H.hud.work(1 - left / q.full); return; } H.hud.work(0); this._burst(model(q.k, 2), q.X, q.y, q.Z, { q: turnOf(q.turn), scale: q.r, tint: tintOf(q).map((v) => v / 255), flesh: GREY, heart: [q.X, q.y, q.Z] }, GREY, 7); H.fx.emit('spark', q.X, q.y, q.Z, 12, { speed: 5, up: 2, col: O.c }); for (const [id, n] of wreckOf(q.k)) H.give(id, n); H.learn('mining', 5);
  }
  // ---- the great crystals of mines and halls
  crack(o, w) {
    const H = this.H, key = `${o.seed}:${o.i}`, p = o.p, n = (H.wear.get(key) || 0) + (w.mine || 0.15) * (H.divine ? 10 : 1); H.app.sound.play('tap', 1); H.fx.emit('spark', p.x, p.y + 0.6, p.z, 5, { speed: 3 }); if (n < 4) { H.wear.set(key, n); H.hud.work(n / 4); return; }
    const c = ICE[p.hue || 0]; H.hud.work(0); H.wear.delete(key); H.S.book.opened[key] = 1; p.gone = true; H.L.deeps.sig = ''; this._burst(KINDS.CRYSTAL(), p.x, p.y, p.z, { q: turnOf(p.yaw), scale: p.s, tint: c.map((v) => v / 255), flesh: c, mid: 0.5 }, c); H.give('crystal', 1 + Math.floor(R() * 2)); H.learn('mining', 8); H.app.changed();
  }
  // ---- one bite out of the ground. The hole stays, and what is left of the boulders beside it comes to light.
  dig(t, w) {
    const H = this.H, W = H.w, d = t.dir, b = biteAt([t.x, t.y, t.z], d, w.tier), { x, y, z, r } = b, dep = W.sample(x, z, 1).h0 - y, s = H.app.sound; if (y < W.floor + 2.5) { s.play('thud', 0.5); H.say('Cardboard. This is the bottom of the world.', true); return; } if (W.edits.ops.length > 9000) { H.say('The ground here will not take another hole.', true); return; } if (H.L.life.towns.some((q) => q.b && q.b.some((e) => e.p > 0 && Math.hypot(e.x - x, e.z - z) < 4.5))) { H.say('Not under somebody’s house.', true); return; }
    const hard = rocky(W, x, z, dep) > 0.5, col = hard ? GREY : BROWN, near = H.L.lodes.behind(x, y, z, r + 2.2); H._shape(`pick${Math.floor(H.h.t / 20)}`, (q) => { q.dig(x, y, z, r); }); s.play(hard ? 'tap' : 'dig', 1); H.fx.emit('rock', t.x, t.y, t.z, 6, { spread: 0.2, speed: 3, up: 2, scale: hard ? 0.7 : 0.5, col, push: [-d[0] * 2, 1, -d[2] * 2] }); H.fx.emit('dust', t.x, t.y, t.z, 3, { spread: 0.3, speed: 1, scale: 0.5, col: hard ? null : [150, 112, 76] });
    for (const [id, n] of yieldOf(hard ? 'stone' : 'soil', w.tier)) H.give(id, n + (hard ? H.jobs.ore() : 0)); H.learn('mining', hard ? 1 : 0.3);
    // A glint in the wall: something lies behind it, on that side.
    if (near && near.seen === undefined) H.L.lodes._look(near); if (near && !near.seen) { const v = [near.x - x, near.y - y, near.z - z], S = W.wrap ? W.m.side : 0; if (S) { v[0] -= S * Math.round(v[0] / S); v[2] -= S * Math.round(v[2] / S); } const l = Math.hypot(...v) || 1; H.fx.emit('light', x + v[0] / l * r * 0.8, y + v[1] / l * r * 0.8, z + v[2] / l * r * 0.8, 5, { spread: 0.25, scale: 0.8, up: 0.1, col: ORES[near.k].c }); const T = H.told2.glint || (H.told2.glint = new Set()), vein = near.id.replace(/\.\d+$/, ''); if (!T.has(vein)) { T.add(vein); H.say(`Something glitters behind the ${hard ? 'rock' : 'earth'}: ${ORES[near.k].n.toLowerCase()}.`); } }
  }
}
