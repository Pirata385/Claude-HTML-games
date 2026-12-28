// What a keeper of the elements says to somebody with a single horn, and the way to the altar. Rules: mortal/temple.js, the
// trials themselves: mortal/trials.js.
import { chosen, stepOf, mayStep, STEPS, elOf } from '../mortal/temple.js';
import { MIGHT, CHEAP } from '../mortal/elements.js';
import { AFFINITY } from '../life/elements.js';
import { raceOf } from '../life/races.js';
import { el } from './dom.js';
const pickOf = (l, r = Math.random()) => l[Math.min(l.length - 1, Math.floor(r * l.length))];
export class TempleUi {
  constructor(M) { this.M = M; }
  get m() { return this.M.m; } get H() { return this.M.H; } get V() { return this.M.app.rider.visit; }
  get here() { return this.V.on && this.V.name === 'sanctum'; }
  asks(T) { if (!T.town || T.a.job !== 'priest' || raceOf(T.town.cul).id !== 'azhuran' || T.wanted || !chosen(this.m)) return []; return [T.btn('Teach me what my horn is for', () => this._ask(T), stepOf(this.m) ? 'main' : '')]; }
  _ask(T) {
    const m = this.m, own = AFFINITY[elOf(m)].n.toLowerCase(), n = m.trained || 0, S = stepOf(m), why = mayStep(m, this.M.l.year); if (why === 'done') { T.say(pickOf([`Five steps. There are no others. Now it is ${own} that learns from you.`, 'I have nothing left to teach. If you want to do me a favour, tell me what the first keeper looked like.'], T.p.roll)); return; }
    if (why === 'rest') { T.say('One step a day. The first keeper who took two of them is the scorch mark by the door.'); return; } if (!this.here) { T.say(n ? 'Before the altar, not here. The element does not like the street.' : `One horn. I felt you coming before the dogs did. There are five steps before the altar, and nobody but you may take them. Come to the temple, and we will see how well ${own} knows you.`); return; }
    T.say(`${n ? '' : 'One horn. Then it is true. '}${S.n}. ${S.text}`); T.opts.replaceChildren(T.btn('I am ready', () => { this.M.close(); this.hold(T.a); }, 'main'), T.btn('Not today', T.back));
  }
  // The step that may be taken today, or null.
  get may() { return this.m && !mayStep(this.m, this.M.l.year) ? stepOf(this.m) : null; }
  // Nobody has to be there: the altar itself will do.
  altar() { const S = this.may; if (!S) return; this.M.sheet('service', 'small', S.n, el('p', {}, this.m.trained ? 'The crystals begin to hum as you kneel.' : 'You kneel, and your horn grows warm. Words are cut into the stone, very old ones, and you can read them.'), el('p', { class: 'said' }, S.text), el('div', { class: 'end' }, el('button', { onclick: () => this.M.close() }, 'Not today'), el('button', { class: 'main', onclick: () => { this.M.close(); this.hold(null); } }, 'I am ready'))); }
  // Leads the player before the altar and begins.
  hold(who) {
    const V = this.V, H = this.H, S = stepOf(this.m); if (!this.here || !S || mayStep(this.m, this.M.l.year)) return; const go = () => { const A = H.trials.arena, h = this.M.app.rider.hero; if (V.seat) V.stand(); Object.assign(h, { x: V.hall.x, y: V.hall.y + 0.02, z: V.hall.z + A.z1 - 2.4, vx: 0, vy: 0, vz: 0 }); this.M.app.rider.yaw = 0; this.M.app.rider.pitch = 0; this.M.app.rider.near.x = undefined; H.trials.start(S.kind, who, S); }; if (H.trials.within()) H.trials.start(S.kind, who, S); else V.next = go;
  }
  // On the page of the arts
  line() { const m = this.m, n = m.trained || 0; if (!chosen(m)) return ''; return n ? `${n} of ${STEPS.length} steps of the temple taken: your arts are ${Math.round(MIGHT * n * 100)}% stronger and cost ${Math.round(CHEAP * n * 100)}% less.` : 'With a single horn you may take the five steps of a temple of the elements. Ask its keeper.'; }
}
