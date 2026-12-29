// Before a mirror: somebody from head to foot on the left, to be turned round, and on the right hair, beard, body and clothes to
// choose from, each kind of hair as a small picture of oneself with it. Used by the avatar, by whoever is born, and by the mirror
// on the wall of a house.
import { SKIN } from '../life/names.js';
import { BODIES, HAIRS, BEARDS, HUES, OUTFITS, HEADS, CLOTHS, randomLook } from '../hero/look.js';
import { CLOTHES, PLACES } from '../craft/clothes.js';
import { Before } from '../hero/before.js';
import { el, icon } from './dom.js';
const rgb = (c) => `rgb(${c.map(Math.round).join()})`, FACE = 58, GROUND = [150, 118, 84], TABS = { hair: 'Hair', beard: 'Beard', body: 'Body', skin: 'Skin', clothes: 'Clothes' };
// What of the plain clothes and hats is still offered beside the wardrobe: the others have a better one there.
const PLAIN = [[0, OUTFITS[0]], [1, OUTFITS[1]], [2, OUTFITS[2]], [3, OUTFITS[3]], [4, OUTFITS[4]]], CROWNS = [0, 1, 3, 5, 6, 7].map((i) => [i, HEADS[i]]);
export class Stylist {
  constructor(ui) { this.ui = ui; this.on = false; }
  get app() { return this.ui.app; }
  // l: the look, changed as one chooses. o: { l, dress(l): what is worn with it, blood, live: the player stands there and is looked at,
  // parts: which of the tabs, change(k): something was chosen, hues: how many of the hair colours may be chosen }
  // Returns the stage and the pages, for a sheet of the class 'outfit salon'.
  build(o) {
    this.stop(); Object.assign(this, { hues: HUES.length, blood: null, parts: ['hair'], change: () => {}, ...o }); this.on = true; this.tab = this.parts[0]; this.spin = 0; this.queue = []; const r = this.app.rider; this.view = this.live && r.on ? new Before(r) : null; if (this.view) r.facing = this.view; const flat = !this.view || !this.view.room; this.twin = flat ? el('canvas', { class: 'twin', width: 230, height: 460, role: 'img', 'aria-label': 'How you look' }) : null;
    const turn = (n, t, d) => icon(n, t, () => { this.spin += d; }, { type: 'button' }); this.stage = el('div', { class: `dresser${flat ? ' flat' : ''}` }, this.twin, el('div', { class: 'undersome' }, turn('turnleft', 'Turn left', -0.8), turn('turnright', 'Turn right', 0.8)));
    let at = null; this.stage.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; at = e.clientX; this.stage.setPointerCapture(e.pointerId); }); this.stage.addEventListener('pointermove', (e) => { if (at === null) return; this.spin += (e.clientX - at) * 0.011; at = e.clientX; }); for (const n of ['pointerup', 'pointercancel']) this.stage.addEventListener(n, () => { at = null; });
    this.head = el('div', { class: 'choice tabs', role: 'tablist' }); this.body = el('div', { class: 'salonbody' }); this.faces = new Map(); this._tabs(); this.draw(); const go = () => { if (!this.on) return; this._frame(); this.loop = requestAnimationFrame(go); }; this.loop = requestAnimationFrame(go); return { stage: this.stage, head: this.head, body: this.body };
  }
  stop() { if (!this.on) return; this.on = false; cancelAnimationFrame(this.loop); if (this.view && this.app.rider.facing === this.view) this.app.rider.facing = false; this.view = null; this.queue = []; }
  _tabs() { this.head.hidden = this.parts.length < 2; this.head.replaceChildren(...this.parts.map((k) => el('button', { type: 'button', role: 'tab', 'aria-selected': k === this.tab ? 'true' : 'false', 'aria-checked': k === this.tab ? 'true' : 'false', onclick: () => { this.tab = k; this._tabs(); this.draw(); this.body.scrollTop = 0; } }, TABS[k]))); }
  only(parts) { this.parts = parts; if (!parts.includes(this.tab)) this.tab = parts[0]; this._tabs(); this.draw(); }
  // Something was chosen. what else has to be drawn again follows from it.
  put(k, v) { const l = this.l; if (k.includes('.')) { const [a, b] = k.split('.'); l[a] = { ...(l[a] || {}), [b]: v }; } else l[k] = v; this.change(k); this.draw(); }
  draw() { if (!this.tab) return; const y = this.body.scrollTop, had = document.activeElement && this.body.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null; this.queue = []; this.body.replaceChildren(...this[`_${this.tab}`]().filter(Boolean)); this.body.scrollTop = y; if (had) { const b = [...this.body.querySelectorAll('button')].find((e) => e.getAttribute('aria-label') === had); if (b) b.focus({ preventScroll: true }); } }
  dabs(label, k, list, now = this.l[k]) { return el('div', { class: 'field' }, el('span', { class: 'name' }, label), el('div', { class: 'dabs', role: 'radiogroup', 'aria-label': label }, ...list.map((c, i) => el('button', { type: 'button', role: 'radio', 'aria-checked': now === i ? 'true' : 'false', 'aria-label': `${label} ${i + 1}`, style: `--a:${rgb(c)}`, onclick: () => this.put(k, i) })))); }
  // One picture of oneself with each of them.
  grid(k, names) { const key = (i) => { const l = this.l; return `${k}${i}|${l.skin}|${l.hue}|${l.body}|${l.beard}|${k === 'beard' ? l.hair : ''}|${l.stars}|${this.tone || ''}`; }; return el('div', { class: 'faces', role: 'radiogroup', 'aria-label': TABS[k] }, ...names.map((n, i) => { const c = this.faces.get(key(i)) || el('canvas', { width: FACE, height: FACE, 'aria-hidden': 'true' }), b = el('button', { type: 'button', role: 'radio', 'aria-checked': (this.l[k] || 0) === i ? 'true' : 'false', 'aria-label': n, onclick: () => this.put(k, i) }, c, el('span', {}, n)); if (!c.done) this.queue.push([c, k, i, key(i)]); return b; })); }
  _hair() { return [this.grid('hair', HAIRS), this.dabs('Hair colour', 'hue', HUES.slice(0, this.hues))]; }
  _beard() { return [this.grid('beard', BEARDS), this.dabs('Hair colour', 'hue', HUES.slice(0, this.hues))]; }
  _skin() { return [this.dabs('Skin', 'skin', SKIN)]; }
  _body() { return [this.ui.choice('Body', BODIES.map((n, i) => [i, n]), this.l.body, (v) => this.put('body', v)), this.dabs('Skin', 'skin', SKIN)]; }
  // Every place on the body in turn: what it was given with the look, or a piece of the wardrobe in any colour.
  _clothes() {
    const l = this.l, on = l.on || {}, tone = l.tone || {}, of = (s) => Object.keys(CLOTHES).filter((id) => CLOTHES[id].on === s).map((id) => [id, CLOTHES[id].n]), row = (s, plain, now, pick) => this.ui.choice(PLACES[s], [...plain, ...of(s)], on[s] || now, pick, 'wrap'), colour = (s) => (on[s] && CLOTHES[on[s]].c ? this.dabs(`${CLOTHES[on[s]].n}, colour`, `tone.${s}`, CLOTHS, tone[s] === undefined ? l.main : tone[s]) : null), set = (s, v, plain) => { if (CLOTHES[v]) this.put(`on.${s}`, v); else { l.on = { ...on, [s]: '' }; plain(); } };
    return [row('top', PLAIN, l.outfit, (v) => set('top', v, () => this.put('outfit', v))), colour('top'), on.top ? null : this.dabs('Main colour', 'main', CLOTHS), row('legs', [['', 'Plain']], '', (v) => set('legs', v, () => this.put('on.legs', ''))), colour('legs'), on.legs === 'trousers' ? null : this.dabs('Second colour', 'second', CLOTHS), row('back', [['', 'Nothing'], ['cape', 'Cape']], l.cape ? 'cape' : '', (v) => set('back', v, () => this.put('cape', v === 'cape'))), colour('back'), row('head', CROWNS, l.head, (v) => set('head', v, () => this.put('head', v))), colour('head'), row('feet', [['', 'Plain boots']], '', (v) => set('feet', v, () => this.put('on.feet', '')))];
  }
  surprise() { const l = this.l, n = randomLook(); for (const k of Object.keys(n)) l[k] = n[k]; this.change('body'); this.draw(); }
  // ---- every picture: the stage, and two or three of the small faces
  _frame() {
    if (!this.stage.isConnected) { if (this.seen) this.stop(); return; } this.seen = true; const P = this.app.living.portraits; for (let n = 0; n < 2 && this.queue.length; n++) { const [c, k, i, key] = this.queue.shift(); P.person(c, this.dress({ ...this.l, [k]: i, on: { ...(this.l.on || {}), head: '' }, head: 0 }), this.blood, GROUND, 1, 0, 0.62); c.done = true; this.faces.set(key, c); if (this.faces.size > 90) this.faces.delete(this.faces.keys().next().value); }
    if (this.view) { const S = this.stage.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight; this.view.free = [S.left / W + 0.01, (S.top + 6) / H, S.width / W - 0.02, (S.height - 56) / H]; this.view.turn += (this.spin - this.view.turn) * 0.2; } if (this.twin) { const d = this.dress(this.l), k = `${this.spin.toFixed(2)}|${JSON.stringify(d)}`; if (this.twin.old !== k) { this.twin.old = k; P.figure(this.twin, { dress: d, blood: this.blood }, this.spin); } }
  }
}
