// Setting out for another town, on paper: all realms and their towns with the days it takes and the food it needs, the last look before
// one leaves, and the map with a line that grows while one is under way.
import { el } from './dom.js';
import { BANNERS } from '../life/names.js';
import { lasting, daysOf } from '../mortal/travel.js';
import { ITEMS } from '../mortal/items.js';
import { clamp } from '../core/noise.js';
const rgb = (c) => `rgb(${c.join()})`, clock = (h) => `${String(Math.floor(h % 24)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;
export class TravelUi {
  constructor(M) { this.M = M; this.app = M.app; }
  get T() { return this.M.H.travel; }
  _how(w) { return w.no || (w.kind === 'ride' ? `On ${w.name}${w.air ? ', through the air' : ''}: ${w.v.toFixed(1)} metres a second.` : `${w.kind === 'wings' ? 'On your own wings' : 'On foot, at a run'}: ${w.v.toFixed(1)} metres a second.`); }
  _cost(P) { return P.hours ? `${daysOf(P.hours.all)[0].toUpperCase()}${daysOf(P.hours.all).slice(1)} (${lasting(P.hours.all)}), food for ${P.need}` : P.why; }
  // ---- every realm, the nearest first
  list() {
    const M = this.M, l = M.l, T = this.T, w = this.app.world, p = T.at, how = T.how(), no = T.refuse(), far = (t) => Math.hypot(w.way(p.x, t.x), w.way(p.z, t.z)), R = l.realms.map((k) => ({ k, L: l.townsOf(k.id).sort((a, b) => (b.id === k.capital) - (a.id === k.capital) || far(a) - far(b)) })).filter((q) => q.L.length); R.sort((a, b) => Math.min(...a.L.map(far)) - Math.min(...b.L.map(far))); const todo = [], row = (t, k) => { const b = el('button', { class: 'line trip', disabled: true, onclick: () => this.ask(t) }, el('span', { class: 'grow' }, el('b', {}, t.name, t.id === k.capital ? el('i', {}, ' capital') : ''), el('small', {}, '...'))); todo.push([b, t]); return b; };
    const body = el('div', { class: 'pages' }, el('p', { class: 'sum' }, no || this._how(how)), el('p', { class: 'note' }, el('span', {}, `You carry food for ${T.plan(R[0] ? R[0].L[0] : { id: -1, x: 0, z: 0 }).have}. `), 'Twelve hours a day you are on your way, the others you rest. A faster mount means fewer days and less to eat.'), ...R.flatMap(({ k, L }) => [el('h3', { class: 'realmhead', style: `--a:${rgb(BANNERS[k.color])}` }, el('button', { title: 'To the capital', onclick: () => { const c = l.town(k.capital) || L[0]; if (!T.here(c)) this.ask(c); } }, k.name)), ...L.map((t) => row(t, k))])); M.sheet('travel', 'tall travel', 'Travel', body);
    const run = () => { if (!body.isConnected) return; const t0 = performance.now(); while (todo.length && performance.now() - t0 < 7) { const [b, t] = todo.shift(), P = T.plan(t), s = b.querySelector('small'); s.textContent = this._cost(P); if (P.short) s.append(el('em', { class: 'short' }, ` You carry ${P.have}.`)); b.disabled = !!P.here || !P.hours; } if (todo.length) requestAnimationFrame(run); }; run();
  }
  // ---- for the card on the map. Returns the pieces, or nothing when it is no town.
  card(q) { const l = this.M.l, t = q.k === 'town' || q.k === 'capital' ? l.towns.find((e) => Math.hypot(this.app.world.way(e.x, q.x), this.app.world.way(e.z, q.z)) < 2) : null; if (!t) return null; const P = this.T.plan(t); if (P.here) return null; return { say: el('p', { class: P.short ? 'short' : '' }, `${this._cost(P)}.${P.short ? ` You carry ${P.have}.` : ''}`), go: el('button', { disabled: !P.hours, onclick: () => this.ask(t) }, 'Travel there') }; }
  // ---- the last look
  ask(t) {
    const M = this.M, T = this.T, P = T.plan(t), k = M.l.realm(t.k); if (!P.hours) { M.say(P.why, true); return; } const W = T.warnings(P), at = (this.app.time + P.hours.all) % 24, fits = el('div', { class: 'grid' }, ...(P.food || []).map(([id, n]) => M.slot(id, n, () => {})));
    M.sheet('travel', 'small travel', `To ${t.name}`, el('p', {}, `${t.id === (k && k.capital) ? 'Capital' : 'Town'} of the ${k ? k.name : 'nobody'}. ${Math.round(P.way.land + P.way.sea)} metres${P.how.air ? ' as the bird flies' : ''}. ${this._how(P.how)}`), el('div', { class: 'tripsum' }, el('div', {}, el('b', {}, daysOf(P.hours.all)), el('small', {}, `${lasting(P.hours.all)}, there at ${clock(at)}`)), el('div', { class: P.short ? 'short' : '' }, el('b', {}, `${P.have} / ${P.need}`), el('small', {}, 'food you carry, food you need'))),
      P.food && P.food.length ? el('p', { class: 'step' }, 'You will eat:') : '', P.food && P.food.length ? fits : '', P.short ? el('p', { class: 'note short' }, `Not enough for the way. ${P.need - P.have} more: ${this._advice(P.need - P.have)}.`) : '', !P.short && P.why ? el('p', { class: 'note short' }, P.why) : '', ...W.map((s) => el('p', { class: 'note' }, s)), el('div', { class: 'end' }, el('button', { onclick: () => this.list() }, 'Somewhere else'), el('button', { class: 'main', disabled: !P.ok, onclick: () => { M.close(); this.go(t); } }, 'Set out')));
  }
  _advice(n) { const f = (id) => { const k = Math.ceil(n / ITEMS[id].food); return `${k} ${ITEMS[id].n.toLowerCase()}`; }; return `${f('bread')}, or ${f('meat_cooked')}`; }
  // ---- under way
  async go(t) {
    const ui = this.app.ui, A = this.M.map, k = Math.min(2, window.devicePixelRatio || 1), c = el('canvas', { width: Math.round(420 * k), height: Math.round(250 * k), class: 'trekmap' }), day = el('b', {}), say = el('p', {}), box = el('div', { class: 'trek', role: 'status' }, el('h2', {}, `To ${t.name}`), c, day, say); const land = A._land(), S = this.app.world; const show = (f, line, P) => { if (!box.isConnected) ui.over.append(box); day.textContent = P.hours.nights ? `Day ${Math.floor(P.hours.all * f / 24 - 1e-6) + 1} of ${Math.ceil(P.hours.all / 24)}` : lasting(P.hours.all * Math.max(0.02, f)); say.textContent = line; land.step(30); this._line(c, P.way.p, f, A, k, S); };
    try { return await this.T.go(t, show); } finally { box.classList.add('off'); setTimeout(() => box.remove(), 700); }
  }
  // The map around the way, the way itself, and how far one has come.
  _line(c, p, f, A, k, w) {
    const g = c.getContext('2d'), W = c.width, H = c.height; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); } const v = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, s: clamp(Math.min(W / (x1 - x0 + 160), H / (z1 - z0 + 130)), 0.004, 3 * k) }, X = (x) => W / 2 + (x - v.x) * v.s, Y = (z) => H / 2 + (z - v.z) * v.s, px = A.px; A.px = k; g.imageSmoothingEnabled = v.s * w.m.side / A.n < 1; g.fillStyle = '#16232b'; g.fillRect(0, 0, W, H); const at = { ...v, x: w.at ? w.at(v.x) : v.x, z: w.at ? w.at(v.z) : v.z }; A._ground(g, W, H, at, A.land); A._paths(g, W, H, at, k); A.px = px;
    let all = 0; for (let i = 0; i < p.length - 2; i += 2) all += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); const left = all * f; g.lineCap = g.lineJoin = 'round'; const draw = (col, wide) => { let r = left, e = [p[0], p[1]]; g.beginPath(); g.moveTo(X(p[0]), Y(p[1])); for (let i = 0; i < p.length - 2 && r > 0; i += 2) { const d = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) || 1, q = Math.min(1, r / d); e = [p[i] + (p[i + 2] - p[i]) * q, p[i + 1] + (p[i + 3] - p[i + 1]) * q]; g.lineTo(X(e[0]), Y(e[1])); r -= d; } g.strokeStyle = col; g.lineWidth = wide * k; g.stroke(); return e; }; draw('#24160d', 7); const e = draw('#f0b23c', 3.6); for (const [x, z, s, col] of [[p[0], p[1], 5, '#f4e8cc'], [p[p.length - 2], p[p.length - 1], 7, '#d8452c'], [...e, 6, '#fff']]) { g.beginPath(); g.arc(X(x), Y(z), s * k, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 2.4 * k; g.strokeStyle = '#24160d'; g.stroke(); }
  }
}
