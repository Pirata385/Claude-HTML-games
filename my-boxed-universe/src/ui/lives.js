// The lives one has in this world, as cards: who it is, what they are, and where they wait. From above, when the god comes down, and
// out of one body straight into another. Rules: mortal/lives.js; the way there: hero/rider.js (change).
import { Mortal } from '../mortal/self.js';
import { lived, endOf } from '../mortal/book.js';
import { MOST, others, full } from '../mortal/lives.js';
import { classOf } from '../mortal/classes.js';
import { ITEMS } from '../mortal/items.js';
import { titleOf } from '../life/races.js';
import { saveSettings } from '../save/settings.js';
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
  card(q, o = {}) { const c = el('canvas', { width: SIZE, height: SIZE, 'aria-hidden': 'true' }); this.queue.push([c, q]); return el('button', { class: 'life', 'data-life': String(q.uid), 'aria-current': o.now ? 'true' : null, disabled: !!o.now, onclick: () => this.pick(q) }, c, el('b', {}, q.name), el('span', {}, this.what(q)), el('span', { class: 'at' }, o.now ? 'You are here' : `${o.away ? 'Put away safely' : 'Waits'} ${this.M._where(q)}`)); }
  _plain(ic, name, say, fn, off = false) { return el('button', { class: 'life plain', onclick: fn, disabled: off }, el('i', { html: ICON[ic] }), el('b', {}, name), el('span', {}, say)); }
  _faces() { const go = () => { const n = this.queue.shift(); if (!n || !n[0].isConnected) return; try { const L = n[2] || this.r.likeness(n[1]); this.app.living.portraits.person(n[0], L.dress, L.blood, GROUND, 1, 0, 0.8); } catch (e) { console.error(e); } requestAnimationFrame(go); }; requestAnimationFrame(go); }
  aged(q) { return lived(q, this.M.l.year).me; }
  list() { this.queue = []; const now = this.me; return [...(now ? [this.card(now.serialize(), { now: true })] : []), ...others(this.S, now).map((q) => this.card(this.aged(q), { away: !!q.away }))]; }
  _new() { const no = this.full; return this._plain('mortal', 'A new life', no ? `${MOST} lives are as many as one world holds.` : 'Without powers: fight, trade, build, love, and die once.', () => { this._shut(); this.M.newLife(); }, no); }
  _past() { const P = this.S.past; return P.length ? el('details', { class: 'past' }, el('summary', {}, 'Past lives'), ...P.slice(0, 12).map((q) => el('p', {}, el('b', {}, q.name), `, died at ${q.age} ${endOf(q.by)}, year ${Math.floor(q.y)}. ${q.done} ${q.done === 1 ? 'task' : 'tasks'} done.`))) : null; }
  _shut() { this.M.wasLock = false; if (this.ui.modal) this.ui.modal.gone = null; this.ui.closeModal(); }
  // What becomes of the life one goes out of: it lives on in the world, or is out of it until one comes back. The last answer is kept.
  meanwhile(short = false) {
    const a = this.app, n = this.me.name, note = el('p', { class: 'note', role: 'status' }), say = () => { note.textContent = a.settings.safe ? `Out of the world until you come back: nobody meets ${n}, no time passes, and nothing can happen to ${n} or the animals.` : `${n} lives on as one of the people, grows older, and can be hurt or die like anybody else.`; }; say();
    return el('div', { class: 'meanwhile' }, this.ui.choice(`Meanwhile, ${n}`, [['world', 'stays in the world'], ['safe', 'is put away safely']], a.settings.safe ? 'safe' : 'world', (v) => { a.settings.safe = v === 'safe'; saveSettings(a.settings); say(); }), short ? '' : note);
  }
  // From above: into whom?
  come() {
    const ui = this.ui; ui.dialog('come wide', 'Come down', el('div', { class: 'lives' }, this._plain('body', 'The god', 'In a body, with flight, heat vision and strength. Nothing can hurt you.', () => { ui.closeModal(); ui.descendAs(); }), ...this.list(), this._new()), el('p', { class: 'note' }, 'To live the life of somebody who is already here, tap that person and choose “Live this life”.'), this._past()); ui.modal.mine = 'come'; this._faces();
  }
  // Out of a body that lives: into whom?
  change() {
    const r = this.r, H = this.M.H; if (!r.on || (this.ui.modal && this.ui.modal.mine === 'lives')) return; const no = r.mortal ? H.bound() : ''; if (no) { this.M.say(no, true); return; }
    this.M.sheet('lives', 'wide', 'Change life', el('div', { class: 'lives' }, ...this.list(), this._plain('body', 'The god', r.mortal ? 'Up again, above the world.' : 'Out of this body, above the world.', () => { this._shut(); r.rise(); }), this._new()), r.mortal ? this.meanwhile() : ''); this._faces();
  }
  // One of them was chosen. What danger there was when the page was opened may have come since.
  // at: where that body is at this moment, if it was the body that was chosen. From the list one comes back to where one left.
  pick(q, at = null) {
    const r = this.r, old = this.S.lives.find((e) => e.uid === q.uid); if (!old) return; const d = lived(old, this.M.l.year); if (r.on && r.mortal) { const no = this.M.H.bound(); if (no) { this._shut(); this.M.say(no, true); return; } } this._shut(); if (d.dead) { const B = this.M.L.stead; B.lay(d.me, 'old age'); this.over(d.me, 'old age', B.book.graves[B.book.graves.length - 1]); if (!r.on) this.app.god.set({ x: q.x, z: q.z, D: 40 }); return; } const p = at || d.me; this.into(new Mortal(d.me), p.x, p.z);
  }
  // m: who, x, z: where. From above one comes down, from a body one goes over.
  into(m, x, z) { if (this.r.on) this.r.change(x, z, m); else this.r.descend(x, z, m); }
  // ---- one life meets another
  // a: the body out there. What is given goes into that bag, and waits there for whoever comes back to it.
  talk(a) {
    const M = this.M, m = this.r.mortal, q = this.S.lives.find((e) => e.uid === a.soul); if (!q || !m) return; if (a.daze > 0) { M.say(`${q.name} points at both ears. Not a word gets through.`, true); return; } const C = M.L.crowd, h = this.r.hero; if (a.role === 'home') { a.heed = 9; a.wake = true; } else if (a.camp) a.heed = 9; else C._go(a, a.x, a.z, 'talk', 9, Math.atan2(-(h.x - a.x), h.z - a.z));
    const line = el('p', { class: 'speech', role: 'status' }), opts = el('div', { class: 'opts' }), say = (t) => { line.textContent = t; }, btn = (t, fn, cls = '') => el('button', { class: cls, onclick: fn }, t), one = (l) => l[Math.floor(Math.random() * l.length)], night = this.app.time > 21 || this.app.time < 5.5;
    const give = () => {
      const L = [...new Set(m.bag.map((e) => e[0]))].filter((i) => ITEMS[i].k !== 'quest'); if (!L.length && !m.gold) { say('You have nothing either? Then we share that.'); return; } say('Put it in my bag. I will keep it for you. For us.');
      const hand = (i) => { const you = new Mortal(q), n = Math.min(64, m.spare(i)), w = m.worn[i] || 0, k = you.add(i, n, w); if (!k) { say('My bag is full.'); return; } m.take(i, k); q.bag = you.bag; q.worn = you.worn; this.r.redress(); M.fresh(); this.app.changed(); this.app.sound.play('tap', 0.5); give(); say(`${ITEMS[i].n}${k > 1 ? ` × ${k}` : ''}. I have it.`); }, coins = (n) => { m.gold -= n; q.gold = (q.gold || 0) + n; M.fresh(); this.app.changed(); this.app.sound.play('tap', 0.5); give(); say(`${n} coins. I have them.`); };
      opts.replaceChildren(el('div', { class: 'grid' }, ...L.map((i) => M.slot(i, m.spare(i), () => hand(i)))), ...[10, 100, 1000].filter((n) => m.gold >= n).map((n) => btn(`Give ${n.toLocaleString('en')} coins`, () => coins(n))), btn('That is all', back));
    };
    const back = () => { opts.replaceChildren(btn('I have something for you', give), btn('Live this life', () => { const at = a.role === 'home' ? null : a; M.close(); this.pick(q, at); }, 'main'), btn('Goodbye', () => M.close())); };
    M.sheet('talk', 'talk', q.name, el('div', { class: 'whohead' }, el('span', {}, this.what(this.aged(q)))), line, opts, this.meanwhile(true)); say(one([`${m.name}. I know how you stand when you want something. I stand the same way.`, 'It is strange to look at you. Like a mirror that has had a different week.', `You have been away for a while. I have been ${a.camp ? 'keeping the fire going' : night ? 'sleeping, mostly' : 'living, mostly'}.`, 'Everything is where you left it. I have touched nothing but the bread, and then I put it back.'])); back(); this.app.sound.play('step', 0.3);
  }
  // ---- one of them has died while nobody was in that body
  // q: who, by: of what, g: the grave. A tap leads there: on the map, or with the eye of the god.
  over(q, by, g = null) { this.news = this.news || []; this.news.push([q, by, g]); if (this.news.length === 1) this._tell(); }
  _tell() {
    const n = this.news[0]; if (!n) return; const [q, by, g] = n, where = this.M._where(q); this.app.sound.play('bell', 0.5); this.ui.toast(`${q.name} died ${where}, ${endOf(by)}. Tap to see the grave.`, 9000, () => this.grave(g || q)); clearTimeout(this.tellT); this.tellT = setTimeout(() => { this.news.shift(); this._tell(); }, 7000);
  }
  grave(g) { this.ui.note.classList.remove('on'); if (this.r.on && this.M.m) { if (this.ui.modal) this.M.close(); this.M.map.open({ to: g, k: 'grave' }); } else if (!this.r.on && !this.r.coming) { this.app.living.follow = null; this.app.god.set({ x: g.x, z: g.z, D: 26, pitch: 0.6 }); } }
}
