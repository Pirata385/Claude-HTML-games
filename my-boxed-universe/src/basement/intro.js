// The first seconds, which are the loading screen as well: the bulb comes on over a box on the workbench, the box opens, a little world grows out of it, and the name
// of the game stands beside it. A tap or a key goes on at once. Everything happens in the basement one plays in.
import * as THREE from 'three';
import { Box } from './box.js';
import { PreviewMesh } from './previewMesh.js';
import { little } from './little.js';
import { PN } from '../terrain/preview.js';
import { bulbAt } from '../render/sun.js';
import { homeD } from '../god/camera.js';
import { clamp, smooth, lerp } from '../core/noise.js';
const TURN = Math.PI / 4, NAME = ['My Boxed', 'Universe'], EARTH = [112, 78, 52];
// Seconds: the cord, the flaps, the world, the name, and the end. calm: from where it begins for whoever wants no motion.
export const AT = { light: 0.5, open: 1.15, grow: 1.75, aside: 2.2, name: 2.75, end: 6.4, calm: 4.2 };
// A bulb that is not quite sure at first.
export const glimmer = (t) => (t < 0 ? 0 : t < 0.07 ? 1 : t < 0.2 ? 0.12 : t < 0.27 ? 0.85 : t < 0.36 ? 0.3 : 1);
const swell = (t) => { const u = clamp(t, 0, 1) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; }; // a little too far, and back
export class Intro {
  constructor(app) {
    this.app = app; this.over = false; this.done = new Promise((ok) => { this.leave = ok; }); this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.t = this.calm ? AT.calm : 0; this.said = new Set(); if (this.calm) ['lamp', 'flaps', 'earth'].forEach((k) => this.said.add(k));
    const g = this.g = new THREE.Group(); g.rotation.y = -TURN; this.box = new Box(app.roomU); this.prev = new PreviewMesh(app.roomU); this.prev.last = { h: new Float32Array(PN * PN).fill(-0.08), c: new Uint8Array(PN * PN * 3).map((_, i) => EARTH[i % 3]) }; this.prev.show(little(), true); this.prev.morphing = false; g.add(this.box.group, this.prev.group); app.root.add(g); app.shellGroup.visible = false;
    this.el = document.createElement('div'); this.el.className = 'intro'; let n = 0; const h = document.createElement('h1'); h.setAttribute('aria-label', NAME.join(' ')); for (const w of NAME) { const l = document.createElement('span'); l.setAttribute('aria-hidden', 'true'); for (const c of w) { const b = document.createElement('i'); b.textContent = c === ' ' ? '\u00a0' : c; b.style.animationDelay = `${(n++ * 0.05).toFixed(2)}s`; l.append(b); } h.append(l); } this.el.append(h); document.body.append(this.el);
    this.key = (e) => { if (!e.repeat) this.skip(); }; this.el.addEventListener('pointerdown', () => this.skip()); window.addEventListener('keydown', this.key);
    if (window.AndroidApp) app.sound.start(); // elsewhere nothing may be heard before the first tap
  }
  _say(k, vol) { if (this.said.has(k)) return; this.said.add(k); this.app.sound.play(k, vol); }
  // Goes dark, lets the menu come, and is gone.
  skip() { if (this.over) return; this.over = true; window.removeEventListener('keydown', this.key); this.el.classList.add('dark'); setTimeout(() => { this.clear(); this.leave(); this.el.classList.add('away'); setTimeout(() => this.el.remove(), 800); }, 650); }
  clear() { const a = this.app; a.root.remove(this.g); this.prev.dispose(); for (const m of [this.box.shell, this.box.glass, this.box.cap, this.box.glow, this.box.cone]) m.geometry.dispose(); a.shellGroup.visible = true; a.shift = [0, 0]; }
  tick(dt) {
    const a = this.app, g = a.gfx, cam = g.cam, t = this.t += Math.min(dt, 0.05); /* nothing is missed while the machine is still busy */ if (t > AT.end) this.skip(); const ease = (from, to) => smooth(from, to, t), tall = window.innerWidth < window.innerHeight;
    if (t > AT.light) this._say('lamp', 0.5); if (t > AT.open) this._say('flaps', 0.5); if (t > AT.grow) this._say('earth', 1); if (t > AT.name) this.el.classList.add('on');
    // From close by and low, back and up; and to the side, where the name has room.
    const go = ease(0.2, AT.name + 0.6), side = ease(AT.aside, AT.name + 0.7), yaw = TURN + lerp(-0.5, 0.12, ease(0, AT.end * 0.9)), pitch = lerp(0.3, 0.62, go), d = lerp(homeD(cam) * 0.8, homeD(cam, tall ? 1 : 0.54, tall ? 0.62 : 0.84), go), y = lerp(0.12, 0.08, go); a.shift = tall ? [0, 0.34 * side] : [-0.52 * side, 0];
    cam.position.set(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d + y, Math.cos(yaw) * Math.cos(pitch) * d); cam.lookAt(0, y, 0); cam.near = 0.05; cam.far = 30; a._lens(cam); a.root.matrix.makeRotationY(TURN); a.root.matrixWorldNeedsUpdate = true;
    // The bulb still swings from the hand that pulled the cord.
    const on = glimmer(t - AT.light), s = bulbAt(12.2), ang = this.calm ? 0.12 : 0.12 + 0.34 * Math.exp(-Math.max(0, t - AT.light) * 0.55) * Math.sin((t - AT.light) * 2.7) * (t > AT.light ? 1 : 0); for (const k of ['sun', 'glow', 'glass']) s[k] = s[k].map((v) => v * on); s.on *= on; s.ember *= on; s.dir = [Math.sin(ang), Math.cos(ang)];
    const open = clamp((t - AT.open) / 1.5, 0, 1); this.box.shape(open, yaw); this.box.light(s, 0.9 * smooth(0.3, 0.9, open), 1); const up = swell((t - AT.grow) / 1.1); this.prev.u.uMorph.value = up; if (this.prev.trees) { this.prev.trees.visible = t > AT.grow + 0.35; this.prev.trees.scale.y = Math.max(0.01, swell((t - AT.grow - 0.35) / 0.8)); } this.prev.group.visible = open > 0.02;
    const ru = a.roomU, p = this.box.bulbPos; ru.uUnit.value = 1; ru.uRoomFog.value = 0; ru.uLampCol.value.forEach((c, i) => c.set(...(i === 1 ? s.sun : [0, 0, 0])).multiplyScalar(1.35)); ru.uLamp.value[1].set(p.x, p.y, p.z, 1); /* the group turns back what the room turns */
    g.skyU.uInside.value = 0; g.skyU.uNight.value = 0; g.postU.uVig.value = 0.75; g.r.info.reset(); g.frame((c, sky) => { sky(); g.r.render(a.root, c); });
  }
}
