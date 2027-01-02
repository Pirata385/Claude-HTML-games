// Somebody and a dragon. It eats for several and trusts nobody quickly: large meals, thrown from a little way off, while it
// is calm or too weak to be proud. Afterwards it carries its friend over land and through the air and breathes where told.
import { SPECIES } from '../creatures/species.js';
import { nameOf } from '../creatures/dragons.js';
import { progress } from './quests.js';
import { AFFINITY } from '../life/elements.js';
import { breathe, LAST } from '../life/breath.js';
import { ITEMS } from './items.js';
import { U } from '../render/shaders.js';
import { somebody } from '../life/hornfolk.js';
import { clamp } from '../core/noise.js';
const face = (dx, dz) => Math.atan2(-dx, dz), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), MEAT = ['meat', 'meat_cooked', 'fish_cooked', 'fish'], FAR = 24, AGAIN = 3.2; // AGAIN: seconds between two breaths on command
// How many pieces one meal is, and what it is worth. From 1 on it stays.
export const feast = (s) => clamp(Math.round(s.big), 2, 4);
export const trustOf = (s, skill, hurt, good) => Math.min(0.5, (1 + skill * 0.05) * (hurt ? 1.7 : 1) * (good ? 1.35 : 1) / (3.4 + s.fang * 0.29));
export const weak = (a, full) => a.hp !== undefined && a.hp < full * 0.5;
// What a breath does to a person besides the harm. push: metres a second, snare: seconds without a firm step, glare: blinded,
// gasp: share of the harm that is taken from their own breath, chill: puts them out.
export const scald = (el) => ({ air: { push: 5 }, water: { push: 2.5, chill: true }, plant: { snare: 1.2 }, earth: { push: 1.2, snare: 0.3 }, fire: { burn: true }, light: { glare: 1.6 }, shadow: { gasp: 1.2 }, plasma: { snare: 0.45, glare: 0.7 } })[el] || {};
const DOES = { fire: 'burn', water: 'drown', air: 'blow away', plant: 'pierce', earth: 'stone', light: 'blind', shadow: 'swallow', plasma: 'strike' }; // what a breath does to people, in the words of the law
export class Tamer {
  constructor(H) { this.H = H; }
  // What the act button offers near a dragon that is in front.
  offer(a, d) {
    if (somebody(a)) return null; const H = this.H, s = SPECIES[a.spec], n = feast(s), tired = weak(a, H.F.health(a)); if (d > FAR || a.up || (a.hate > 0 && !tired)) return null; const id = MEAT.find((k) => H.m.has(k, n)), name = s.name.toLowerCase(); if (!id) return MEAT.some((k) => H.m.has(k)) ? { t: `The ${name} wants ${n} pieces of meat or fish`, go: () => H.say(`A ${name} does not get up for less than ${n} pieces at once.`) } : null; return { t: `Throw ${n} ${ITEMS[id].n.toLowerCase()} to the ${name}`, go: () => this.feed(a, id, n, tired) };
  }
  feed(a, id, n, hurt) {
    const H = this.H, s = SPECIES[a.spec], m = H.m, name = s.name.toLowerCase(), h = H.h; m.take(id, n); H.act = { id: 'throw', a: 0 }; const D = Math.hypot(h.x - a.x, h.z - a.z) || 1, k = Math.min(0.6, (s.front + 1.5) / D), x = a.x + (h.x - a.x) * k, z = a.z + (h.z - a.z) * k; H.fx.emit('chip', x, Math.max(H.w.sample(x, z, 1).h, H.w.S.water) + 0.4, z, 4 + n, { speed: 1.5, up: 1, col: [190, 70, 60] }); H.app.sound.call(H.L._voice(s), 0.1); a.trust = (a.trust || 0) + trustOf(s, m.skill('hunting'), hurt, ITEMS[id].v > 6); if (a.herd) H.L.crowd.trusts.set(a.herd, [a.trust, H.L.life.year]); /* it remembers, for a few days */ Object.assign(a, { hate: 0, fear: 0, warn: 0, foe: null, wind: 0, prey: null, quiet: 40, plan: '', gasp: 0, blow: 0 }); a.sit = Math.max(a.sit || 0, 45); if (a.hp !== undefined) a.hp = Math.min(H.F.health(a), a.hp + H.F.health(a) * 0.06); if (a.fin) { a.plan = 'bask'; a.T = -14; a.goal = a.out = null; a.act = 'attack'; a.a = 0; } else H.L.crowd._go(a, a.x + (x - a.x) * 0.2, a.z + (z - a.z) * 0.2, 'eat', 4, face(x - a.x, z - a.z)); H.learn('hunting', 6); H.hud.fresh(); if (a.trust >= 1) { this.bond(a); return; } H.hud.work(a.trust); H.say(a.trust > 0.7 ? `The ${name} lowers its head and lets you come closer.` : a.trust > 0.4 ? `The ${name} eats and does not take its eyes off you.` : `The ${name} eats. It would eat you as well.`);
  }
  // It has made up its mind. The world loses a wild one, and the chronicle has a line about it.
  bond(a) { const H = this.H, h = a.herd, l = H.L.life, s = SPECIES[a.spec]; if (H.m.pets.length >= 6) { H.tame(a); return; } a.up = false; a.sit = 1e9; H.tame(a); if (!a.pet) return; for (const q of H.m.quests) if (progress(q, { k: 'kill', s: a.spec })) H._quest(q); /* it troubles nobody any more */ Object.assign(a.pet, { coat: a.coat, el: a.el }); if (h && !h.wild) { const i = l.herds.indexOf(h); if (i >= 0) l.herds.splice(i, 1); l.bodies.delete(h); } l.tell('beast', `${H.m.name} has won the trust of a ${nameOf(a.spec, a.coat, s.name)}.`, a.x, a.z, true); }
  // ---- on its back
  breath() { const H = this.H, q = H.mount; if (!q || !q.s.dragon) return false; const a = q.a; if (a.blow > 0 || a.cool > 0) return false; a.blow = LAST; a.gasp = 0; a.puff = 0; a.tick = 0; a.cool = LAST + AGAIN; a.act = 'breath'; a.a = 0; a.aim = H._look(); H.learn('sailing', 1.5); H.app.sound.call(H.L._voice(q.s), 0.22); return true; }
  // Every frame while it is ridden.
  ride(dt, q) {
    const H = this.H, a = q.a, h = H.h, s = q.s, C = H.L.crowd, air = h.mode === 'fly', g = H.w.sample(h.x, h.z, 1), up = h.y - Math.max(g.h, g.water), was = q.yaw === undefined ? a.yaw : q.yaw, spin = wrap(a.yaw - was) / Math.max(dt, 1e-3); q.yaw = a.yaw; a.cool = Math.max(0, (a.cool || 0) - dt); const to = air ? clamp(up / 3 + 0.2, 0, 1) : 0; a.air = clamp((a.air || 0) + clamp(to - (a.air || 0), -dt * 2.4, dt * 2.4), 0, 1); a.roll = (a.roll || 0) + ((air ? clamp(-spin * 0.5, -0.6, 0.6) : 0) - (a.roll || 0)) * Math.min(1, dt * 3); a.pitch = air ? clamp(-h.vy / Math.max(8, a.sp) * 0.75, -0.6, 0.55) : h.mode === 'swim' && h.sub ? clamp(-h.vy / Math.max(5, a.sp) * 0.9, -0.75, 0.75) : undefined; if (air) a.flap = h.vy > 0.8 || a.sp < 9 ? 1 : h.vy > -2 && Math.sin(h.t * 0.5) > -0.3 ? 0.7 : 0.12;
    if (air && s.wings && s.realm === 'land' && up < 0.9 && h.vy <= 0.5 && g.water < g.h + 0.4 && (H.r.pad.read().up < 0 || h.speed < 7)) { h.fly(false); }
    if (!(a.blow > 0)) { if (a.act === 'breath') a.act = ''; a.aim = null; return; } a.aim = H._look(); a.act = 'breath'; a.yaw += clamp(wrap(face(a.aim[0], a.aim[2]) - a.yaw), -dt * 2.5, dt * 2.5); breathe(C, a, dt); for (const b of C.list) if (b.type === 'p' && b.foe === a && !b.dead) { b.foe = null; if (!H.war(b) && b.role !== 'foe' && !(b.singed > h.t)) { b.singed = h.t + 6; H._crime(b.town || b.unit, 45, q.self ? `You ${DOES[a.el] || 'hurt'} ${b.who.name}.` : `Your dragon ${(DOES[a.el] || 'hurt').replace(/^\w+/, (v) => `${v}s`)} ${b.who.name}.`); } H.F.anger(b); }
  }
  // Somebody else's breath reaches the player.
  singe(a, d, el) { const H = this.H, h = H.h, e = scald(el), k = Math.hypot(h.x - a.x, h.z - a.z) || 1; if (e.push && !H.mount) { h.vx += (h.x - a.x) / k * e.push; h.vz += (h.z - a.z) / k * e.push; } if (e.snare) H.snare = Math.max(H.snare || 0, e.snare); if (e.glare) U.uFlash.value = Math.max(U.uFlash.value, e.glare); if (e.gasp) H.m.breath = Math.max(0, H.m.breath - d * e.gasp); const c = (AFFINITY[el] || {}).c; H.fx.emit(e.burn ? 'flame' : 'light', h.x, h.y + 1, h.z, 5, { spread: 0.4, speed: 2, scale: 0.9, life: 0.4, col: e.burn ? null : c }); if (e.burn) H.app.sound.play('sizzle', 0.4); }
}
