// The lives one has in this world, as cards: who it is, what they are, and where they wait. From above, when the god comes down, and
// out of one body straight into another. Rules: mortal/lives.js; the way there: hero/rider.js (change).
import { Mortal } from '../mortal/self.js';
import { lived, endOf } from '../mortal/book.js';
import { MOST, others, full } from '../mortal/lives.js';
import { classOf } from '../mortal/classes.js';
import { titleOf } from '../life/races.js';
import { ICON } from './icons.js';
import { el } from './dom.js';
const GROUND = [150, 118, 84], SIZE = 64;
export class LivesUi {
  constructor(M) { this.M = M; this.ui = M.ui; this.app = M.app; }
  get S() { return this.M.L.stead.book; } get r() { return this.app.rider; }
  get me() { return this.r.on ? this.r.mortal : null; }
  // Is there room for one more?
  get full() { return full(this.S, this.me); }
  // What somebody is, in a few words.
  what(m) { const C = classOf(m); return `${m.sex ? 'Woman' : 'Man'} of ${Math.floor(m.age)}, ${C ? C.n : titleOf(this.M.job(m.job), m.cul)}`; }
  // ---- the cards
  // The picture is made after the page is there, one after the other.
  card(q, o = {}) { const c = el('canvas', { width: SIZE, height: SIZE, 'aria-hidden': 'true' }); this.queue.push([c, q]); return el('button', { class: 'life', 'data-life': String(q.uid), 'aria-current': o.now ? 'true' : null, disabled: !!o.now, onclick: () => this.pick(q) }, c, el('b', {}, q.name), el('span', {}, this.what(q)), el('span', { class: 'at' }, o.now ? 'You are here' : `Waits ${this.M._where(q)}`)); }
  _plain(ic, name, say, fn, off = false) { return el('button', { class: 'life plain', onclick: fn, disabled: off }, el('i', { html: ICON[ic] }), el('b', {}, name), el('span', {}, say)); }
  _faces() { const go = () => { const n = this.queue.shift(); if (!n || !n[0].isConnected) return; try { const L = n[2] || this.r.likeness(n[1]); this.app.living.portraits.person(n[0], L.dress, L.blood, GROUND, 1, 0, 0.8); } catch (e) { console.error(e); } requestAnimationFrame(go); }; requestAnimationFrame(go); }
  aged(q) { return lived(q, this.M.l.year).me; }
  list() { this.queue = []; const now = this.me; return [...(now ? [this.card(now.serialize(), { now: true })] : []), ...others(this.S, now).map((q) => this.card(this.aged(q)))]; }
  _new() { const no = this.full; return this._plain('mortal', 'A new life', no ? `${MOST} lives are as many as one world holds.` : 'Without powers: fight, trade, build, love, and die once.', () => { this._shut(); this.M.newLife(); }, no); }
  _past() { const P = this.S.past; return P.length ? el('details', { class: 'past' }, el('summary', {}, 'Past lives'), ...P.slice(0, 12).map((q) => el('p', {}, el('b', {}, q.name), `, died at ${q.age} ${endOf(q.by)}, year ${Math.floor(q.y)}. ${q.done} ${q.done === 1 ? 'task' : 'tasks'} done.`))) : null; }
  _shut() { this.M.wasLock = false; if (this.ui.modal) this.ui.modal.gone = null; this.ui.closeModal(); }
  // From above: into whom?
  come() {
    const ui = this.ui; ui.dialog('come wide', 'Come down', el('div', { class: 'lives' }, this._plain('body', 'The god', 'In a body, with flight, heat vision and strength. Nothing can hurt you.', () => { ui.closeModal(); ui.descendAs(); }), ...this.list(), this._new()), el('p', { class: 'note' }, 'To live the life of somebody who is already here, tap that person and choose “Live this life”.'), this._past()); ui.modal.mine = 'come'; this._faces();
  }
  // Out of a body that lives: into whom?
  change() {
    const r = this.r, H = this.M.H; if (!r.on || (this.ui.modal && this.ui.modal.mine === 'lives')) return; const no = r.mortal ? H.bound() : ''; if (no) { this.M.say(no, true); return; }
    this.M.sheet('lives', 'wide', 'Change life', el('div', { class: 'lives' }, ...this.list(), this._plain('body', 'The god', r.mortal ? 'Up again, above the world.' : 'Out of this body, above the world.', () => { this._shut(); r.rise(); }), this._new())); this._faces();
  }
  // One of them was chosen. What danger there was when the page was opened may have come since.
  pick(q) {
    const r = this.r, old = this.S.lives.find((e) => e.uid === q.uid); if (!old) return; const d = lived(old, this.M.l.year); if (r.on && r.mortal) { const no = this.M.H.bound(); if (no) { this._shut(); this.M.say(no, true); return; } } this._shut(); if (d.dead) { this.M.L.stead.lay(d.me, 'old age'); this.over(d.me, 'old age'); if (!r.on) this.app.god.set({ x: q.x, z: q.z, D: 40 }); return; } this.into(new Mortal(d.me), d.me.x, d.me.z);
  }
  // m: who, x, z: where. From above one comes down, from a body one goes over.
  into(m, x, z) { if (this.r.on) this.r.change(x, z, m); else this.r.descend(x, z, m); }
  // One of them has died while nobody was in that body.
  over(q, by) { this.ui.toast(`${q.name} died ${endOf(by)} ${this.M._where(q)}. There is a grave now.`, 7000); }
}
