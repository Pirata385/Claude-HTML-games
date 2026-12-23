// The card with the next small thing to do, and the handbook with everything that can be done.
import { el, icon } from './dom.js';
import { CHAPTERS, Progress, chapterOf } from './steps.js';
import { saveSettings } from '../save/settings.js';
import { PAGES } from './handbook.js';
export class Guide {
  constructor(ui) { this.ui = ui; this.app = ui.app; this.p = new Progress(this.app.settings.guide); this.card = el('div', { class: 'toast guide', role: 'status', hidden: true }); this.t = 0; this.shown = ''; this.pause = 0; this.lit = null; }
  // How things stand, in the plain numbers that the steps look at.
  now() {
    const a = this.app, S = { mode: a.mode, on: false, mortal: false, x: 0, z: 0, D: 0, yaw: 0, strokes: 0, card: false, flow: 1, casts: 0, fly: false, speed: 0, heat: '', burnt: 0, claps: 0, wood: 0, bag: false, made: 0, met: 0, tasks: 0, inside: false, at: '', worlds: 0, plan: '', calls: a.sound.calls || 0 }, r = a.rider;
    if (a.mode === 'play' && a.world && a.living.life) {
      const g = a.god.goal; Object.assign(S, { x: g.x, z: g.z, D: g.D, yaw: g.yaw, strokes: a.tools.strokes || 0, card: !!this.ui.cardOf, flow: a.living.flow, casts: a.living.wrath.casts || 0, on: r.on }); if (r.on) { const h = r.hero, m = r.mortal; S.inside = r.visit.on; S.x = h.x; S.z = h.z; S.mortal = !!m; if (m) { S.wood = m.count('wood'); S.bag = !!(this.ui.modal && this.ui.modal.mine); S.made = m.xp.craft || 0; S.met = r.hands.talks || 0; S.tasks = m.quests.length + m.done; } else { S.fly = h.mode === 'fly'; S.speed = h.speed; S.heat = r.gods.kind.heatray; S.burnt = r.gods.heat.used; S.claps = r.gods.clap.no; S.hands = r.powers === r.hands; } }
    } else if (a.mode === 'space') { const C = a.cosmos; S.mode = C.hero ? 'void' : 'space'; S.yaw = C.goal.yaw; S.at = C.S.at || ''; S.worlds = Object.keys(C.S.seen).length; } else if (a.mode === 'bench') S.plan = this.ui.shop.plan ? JSON.stringify(this.ui.shop.plan) : ''; return S;
  }
  _keep() { this.app.settings.guide = this.p.text; saveSettings(this.app.settings); }
  skip(c) { this.p.skip(c); this._keep(); this.draw(null); }
  again() { this.p.again(); this._keep(); this.shown = ''; this.pause = 0; }
  off() { this.p.off(); this._keep(); this.draw(null); }
  // Whether the steps of a chapter are still to come; the long first hints stay away then.
  leads(c) { return this.p.at[c] !== 'x'; }
  tick(dt) {
    if (this.pause > 0) { this.pause -= dt; if (this.pause > 0) return; this.shown = ''; } if ((this.t -= dt) > 0) return; this.t = 0.2; const s = this.now(), c = chapterOf(s); if (s.mode === 'bench' && !s.plan) { this.draw(null); return; } if (s.on !== undefined && this.app.rider.coming) { this.draw(null); return; }
    const r = this.p.look(s); if (r) { this._keep(); this.app.sound.play('bless', 0.4, 0.5); if (r.end) { this.draw({ chapter: r.chapter, text: CHAPTERS[r.chapter].end, over: true }); this.pause = 6; } else { this.draw({ chapter: r.chapter, i: CHAPTERS[r.chapter].steps.indexOf(r.done), text: this._say(r.done), did: true }); this.pause = 0.9; } return; }
    const e = this.ui.modal || this.ui.hidden ? null : this.p.step(s); if (!e) { this.draw(null); return; } this.draw({ chapter: c, i: CHAPTERS[c].steps.indexOf(e), text: this._say(e), point: e.point });
  }
  _say(e) { return this.ui.root.classList.contains('touch') ? e.touch : e.keys; }
  // Marks the button that the step is about, in whatever screen it is right now.
  _point(q) { const b = q ? this.ui.layer.querySelector(q) : null; if (b === this.lit) return; if (this.lit) this.lit.classList.remove('beckon'); this.lit = b; if (b) b.classList.add('beckon'); }
  draw(o) {
    this._point(o && o.point); const key = o ? `${o.chapter}/${o.text}/${o.did ? 1 : 0}` : ''; if (key !== this.shown) {
      this.shown = key; this.card.hidden = !o; this.card.classList.toggle('on', !!o); if (o) { const C = CHAPTERS[o.chapter], n = C.steps.length, i = o.over ? n : o.i + (o.did ? 1 : 0); this.card.classList.toggle('did', !!o.did); this.card.replaceChildren(el('div', { class: 'gline' }, el('b', {}, C.name), el('span', { class: 'pips', 'aria-label': `${i} of ${n}` }, ...C.steps.map((_, k) => el('i', { class: k < i ? 'full' : '' }))), o.over ? '' : icon('close', 'Skip these steps', () => this.skip(o.chapter), { class: 'icon shutg' })), el('p', {}, o.text)); }
    } const high = o ? `${this.card.offsetHeight + 8}px` : ''; if (this.ui.note.style.marginTop !== high) this.ui.note.style.marginTop = high;
  }
  // ---- everything, on short pages
  book(at = 0) {
    const t = this.ui.root.classList.contains('touch'), page = el('div', { class: 'pages book' }), tabs = el('div', { class: 'chips leaves', role: 'tablist', 'aria-label': 'Pages' }), show = (i) => { [...tabs.children].forEach((b, k) => b.setAttribute('aria-selected', k === i ? 'true' : 'false')); page.scrollTop = 0; page.replaceChildren(...PAGES[i].parts.flatMap(([h, ...l]) => [el('h3', {}, h), ...l.map((q) => el('p', {}, typeof q === 'string' ? q : t ? q.touch : q.keys))])); };
    tabs.append(...PAGES.map((p, i) => el('button', { role: 'tab', onclick: () => show(i) }, p.name))); this.ui.dialog('tall handbook', 'Handbook', tabs, page, el('div', { class: 'end' }, el('button', { onclick: () => { this.ui.closeModal(); this.again(); this.ui.toast('The first steps are back. They appear as you play.'); } }, 'Show the first steps again'))); show(at);
  }
}
