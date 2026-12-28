// What is on the screen for whoever aims at things: the state of the machine one sits in, where its barrel really points while
// the turret is still turning, the glass of a rifle that has one, and the mark over somebody's head. Rules: mortal/war.js, mortal/skills.js.
import * as THREE from 'three';
import { el } from './dom.js';
import { glyph } from './glyphs.js';
import { ICON } from './icons.js';
import { MACHINES } from '../mortal/arsenal.js';
import { SPECIES } from '../creatures/species.js';
import { bent } from '../render/bend.js';
import { U } from '../render/shaders.js';
export class MachineUi {
  constructor(M) { this.M = M; this.v = new THREE.Vector3(); this.was = {}; }
  get H() { return this.M.H; } get app() { return this.M.app; }
  // The plate above the belt.
  plate() { this.was = {}; this.name = el('b', {}); this.bar = el('i', {}); this.main = el('span', { class: 'ammo' }); this.side = el('span', { class: 'ammo' }); this.hot = el('span', { class: 'ammo hot', hidden: true }); return (this.box = el('div', { class: 'machine', hidden: true, role: 'status' }, this.name, el('div', { class: 'hullbar', role: 'meter', 'aria-label': 'Hull' }, this.bar), el('p', {}, this.main, this.side, this.hot))); }
  // What lies over the picture: the glass, the point of the barrel, the mark.
  over() { this.glass = el('div', { class: 'scope', hidden: true, 'aria-hidden': 'true' }, el('i'), el('b')); this.gun = el('div', { class: 'gunmark', hidden: true, 'aria-hidden': 'true' }); this.prey = el('div', { class: 'preymark', hidden: true, 'aria-hidden': 'true' }); return [this.glass, this.gun, this.prey]; }
  // The large button and the shield, while one sits in a machine of war. Returns whether that is so.
  buttons(hit, block) { const W = this.H.arms, on = !!(W && W.on); if (!hit) return on; const q = on ? W.at.k : ''; if (this.set !== q) { this.set = q; if (on) { hit.innerHTML = glyph(W.M.main.ammo); block.innerHTML = glyph('bullet'); block.setAttribute('aria-label', 'Machine gun'); } else { block.innerHTML = ICON.block; block.setAttribute('aria-label', 'Block'); block.wyrm = undefined; this.M.fresh(); } } if (on) { hit.hidden = false; block.hidden = !MACHINES[q].side; } return on; }
  _at(n, x, y, z) { const v = bent(this.v.set(x, y * U.uVex.value, z)).project(this.app.gfx.cam), out = v.z > 1 || Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02; if (n.hidden !== out) n.hidden = out; if (!out) n.style.transform = `translate(${((v.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)}px,${((0.5 - v.y * 0.5) * window.innerHeight).toFixed(1)}px)`; }
  frame() {
    const H = this.H, W = H.arms, w = this.was; if (!this.box || !W) return; const t = W.on ? W.tally() : null; if (this.box.hidden !== !t) this.box.hidden = !t;
    if (t) { const h = Math.round(t.hull * 100), put = (n, k, s) => { if (w[k] !== s) { w[k] = s; n.textContent = s; n.hidden = !s; } }; if (w.h !== h) { w.h = h; this.bar.style.width = `${h}%`; this.box.classList.toggle('low', h < 25); this.bar.parentNode.setAttribute('aria-valuenow', h); } put(this.name, 'n', t.n); put(this.main, 'm', t.main); put(this.side, 's', t.side); put(this.hot, 'x', t.hot ? `${t.hot} special` : ''); const r = Math.round(t.ready * 30) / 30; if (w.r !== r) { w.r = r; this.main.style.setProperty('--r', r); } }
    if (this.gun) { if (W.on && W.goal && W.off > 0.03) { const P = W.pose(W.at), d = Math.min(120, Math.hypot(W.goal[0] - P.root[0], W.goal[2] - P.root[2])); this._at(this.gun, P.muzzle[0] + P.ahead[0] * d, P.muzzle[1] + P.ahead[1] * d, P.muzzle[2] + P.ahead[2] * d); } else if (!this.gun.hidden) this.gun.hidden = true; }
    if (this.prey) { const q = H.skills.aimed; if (q && !q.a.dead && !q.a.gone) this._at(this.prey, q.a.x, q.a.y + (q.a.type === 'b' ? SPECIES[q.a.spec].big * (q.a.size || 1) : 1.75) + 0.35, q.a.z); else if (!this.prey.hidden) this.prey.hidden = true; }
    if (this.glass) { const on = !!H.scoping; if (this.glass.hidden !== !on) { this.glass.hidden = !on; this.M.ui.layer.classList.toggle('scoped', on); } }
  }
}
