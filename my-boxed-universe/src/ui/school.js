// What one does at a school of magic: be taken in, take lessons, stand the trials. The rules are in mortal/academy.js, the
// trials in mortal/trials.js.
import { el } from './dom.js';
import { ELEMENTS, SPELLS, TREE, passive } from '../mortal/magic.js';
import { RANKS, TRIALS, enrol, study, may, nextRank, rankOf, taken, master } from '../mortal/academy.js';
import { raceOf } from '../life/races.js';
import { treesPage, ladder, summary, tint, SPELLSIGN } from './magic.js';
const pickOf = (l) => l[Math.floor(Math.random() * l.length)], ROMAN = ['', 'first', 'second', 'third'], DAYS = 4;
export class School {
  constructor(M) { this.M = M; this.at = ''; }
  get app() { return this.M.app; } get m() { return this.M.m; } get V() { return this.app.rider.visit; } get here() { return this.V.on && this.V.name === 'academy'; }
  // One of those who teach, awake.
  get teacher() { return this.here ? this.V.folk.find((a) => a.job === 'mage' && !a.dead && !a.gone && a.act !== 'sleep' && !(a.hate > 0)) || null : null; }
  // ---- in a talk. T: as in house.js
  asks(T) {
    const m = this.m, O = []; if (T.a.job !== 'mage' || !this.here || T.wanted) return O;
    if (!taken(m)) { O.push(T.btn('Teach me magic', () => T.say(raceOf(m.cul).id === 'azhuran' ? 'You carry your fire in the blood, and it is older than this house. If I put ours on top of it, one of the two breaks you. The books are open to you, all of them.' : 'You came down from where our magic only looks up to. It does not take root in your kind. I have tried it with somebody, and I do not talk about it. Read as much as you like.'), 'main')); return O; }
    const q = nextRank(m); if (!m.mage.rank) O.push(T.btn('I want to learn magic', () => this._welcome(T), 'main')); else { O.push(T.btn('Teach me something', () => this.board(T.a), 'main')); if (q && q.trial && q.ok) O.push(T.btn(`I am ready to become ${q.n === 'Apprentice' || q.n === 'Adept' ? 'an' : 'a'} ${q.n.toLowerCase()}`, () => this._trial(T, q), 'main')); }
    O.push(T.btn(m.mage.rank ? 'What do I need for the next rank?' : 'What is this place?', () => T.say(this.advice()))); return O;
  }
  advice() { const m = this.m, q = nextRank(m); if (!m.mage.rank) return `A school of magic. The well gives you two spells of its element. We teach ${Object.keys(SPELLS).length}, and how to do them properly. One begins as a novice, with one element, for ${RANKS[1].fee} coins.`; if (!q) return `You have come as far as we can take you for now, ${rankOf(m).n.toLowerCase()}. Deepen what you know. Half of magic is doing the same thing again.`; const T = TRIALS[q.trial]; return `${q.have < q.need ? `Practise until your Magic is ${q.need}. It is ${q.have} now. Every spell you cast teaches you a little, and so do the lights in the training hall.` : 'You have practised enough. Tell me when you are ready.'} Then comes ${T.n[0].toLowerCase()}${T.n.slice(1)}. It opens ${q.gives}.`; }
  _welcome(T) {
    const m = this.m; if (!m.divine && m.gold < RANKS[1].fee) { T.say(`It costs ${RANKS[1].fee} coins, and the first lesson is in it. The candles alone, you would not believe it. Come back when you have them.`); return; }
    T.say(`${RANKS[1].fee} coins, and the first lesson is in it. Which of the six do you want to begin with? The others will come later. They always do.`); T.opts.replaceChildren(el('div', { class: 'eight six' }, ...Object.keys(ELEMENTS).map((k) => el('button', { style: tint(k), 'data-el': k, onclick: () => { if (!enrol(m, k)) return; const first = TREE[k].find((e) => SPELLS[e].kind === 'attack'); this.at = k; this._lesson(first, 1, T.a, () => master(m, first)); } }, el('i', { html: SPELLSIGN[TREE[k][2]] }), el('span', {}, ELEMENTS[k].n)))), T.btn('Let me think about it', T.back));
  }
  // The blackboard: everything that is taught, and what it costs.
  board(a) {
    const m = this.m, M = this.M, body = el('div', { class: 'board' }), draw = () => body.replaceChildren(el('p', { class: 'sum' }, `${summary(m)} ${m.gold} coins, ${m.count('crystal')} crystal shards.`), ladder(m), ...treesPage(m, { at: this.at, pick: (k) => { this.at = k; draw(); }, change: draw, price: (k) => M.H.price(k), learn: (k) => this._ask(k, a, draw) })); draw(); M.sheet('school', 'tall self school', 'The school of magic', body, el('div', { class: 'end' }, el('button', { onclick: () => M.close() }, 'That is enough for today')));
  }
  _ask(k, a, draw) { const q = may(this.m, k); if (q.ok) { this._lesson(k, q.to, a, () => study(this.m, k)); return; } if (q.why === 'fee') this.app.ui.toast(`That takes ${q.fee.coins} coins and ${q.fee.crystal} crystal ${q.fee.crystal === 1 ? 'shard' : 'shards'}. Crystals grow in caves, and we sell some.`); draw(); }
  // Half a day goes by. Whoever begins in the evening sleeps here.
  async _lesson(k, to, a, done) {
    const app = this.app, M = this.M, H = M.H, m = this.m, l = M.l, S = SPELLS[k], late = app.time >= 16 || app.time < 4; M.close(); H.asleep = true; M.dark(true); app.sound.play('leaf', 0.5); await new Promise((r) => setTimeout(r, 900)); if (M.m !== m) { H.asleep = false; M.dark(false); return; } l.advance(1 / (DAYS * 2), 0); app.time = late ? 8 : app.time + 6; if (!m.divine) m.food = Math.max(Math.min(m.food, 20), m.food - 14); if (late) { m.hp = Math.min(m.maxHp, m.hp + 40); m.breath = m.maxBreath; } done(); m.mana = m.maxMana; H.learn('magic', 12); M.L.crowd.jump = true; if (this.V.on) this.V.morning(); await new Promise((r) => setTimeout(r, 350)); H.asleep = false; H.yearWas = l.year; M.dark(false); const h = app.rider.hero; if (h) M.L.fx.emit('light', h.x, h.y + 1, h.z, 40, { spread: 0.8, up: 2.2, scale: 1.2, col: ELEMENTS[S.el].c }); app.sound.play('bless', 0.9); M.fresh(); if (to > 1) M.say(`${S.n}, the ${ROMAN[to]} degree. It comes easier now, and hits harder.`, true); else M.learnt(k); if (late) M.say('It was late, and they gave you a bed in the dormitory.'); app.changed(); void a; void passive;
  }
  // ---- the trials
  _trial(T, q) { const X = TRIALS[q.trial]; T.say(`${X.n}. ${X.text}`); T.opts.replaceChildren(T.btn('Let us begin', () => { this.M.close(); this.hold(q.trial, T.a); }, 'main'), T.btn('Not today', T.back)); }
  // Leads the player into the training hall and begins. kind: as in trials.js
  hold(kind, who) { const V = this.V, H = this.M.H; if (!this.here) return; const go = () => { const A = V.hall.plan.rooms.find((e) => e.kind === 'arena'), h = this.app.rider.hero; if (V.seat) V.stand(); Object.assign(h, { x: V.hall.x, y: V.hall.y + 0.02, z: V.hall.z + A.z1 - 2.2, vx: 0, vy: 0, vz: 0 }); this.app.rider.yaw = 0; this.app.rider.pitch = 0; this.app.rider.near.x = undefined; H.trials.start(kind, who); }; if (H.trials.within()) H.trials.start(kind, who); else V.next = go; }
  // A rank has been reached.
  risen(r) { const M = this.M, m = this.m, R = RANKS[r], l = M.l, t = this.V.t; this.app.sound.play('bless', 1); const h = this.app.rider.hero; M.L.fx.emit('light', h.x, h.y + 1, h.z, 80, { spread: 1.2, up: 3, scale: 1.4, col: [255, 226, 150] }); l.tell('town', `${m.name} is now ${/^[aeio]/i.test(R.n) ? 'an' : 'a'} ${R.n.toLowerCase()} of the school of magic${t ? ` in ${t.name}` : ''}.`, h.x, h.z); M.fresh(); this.app.changed(); setTimeout(() => { if (M.m !== m || this.app.ui.modal) return; M.sheet('school', 'small', R.n, el('p', {}, pickOf(['“That will do. No, it was better than that. Sit down before you fall over.”', '“You are still standing. That was the trial.”', '“I have seen it done with less noise. But I have rarely seen it done.”'])), el('p', {}, `You are ${/^[aeio]/i.test(R.n) ? 'an' : 'a'} ${R.n.toLowerCase()} now. It opens ${R.gives}.`), el('div', { class: 'end' }, el('button', { class: 'main', onclick: () => M.close() }, 'Thank you'))); }, 700); }
}
