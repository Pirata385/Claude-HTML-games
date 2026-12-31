// The player at the runs of the Hyrans (life/derby.js). A man of that people may line up with the others and run to the bell
// and back; what the women bring him afterwards is up to them. A woman may bring one of the runners something herself. All
// others watch. Nobody rides, flies or gallops in a run.
import { ITEMS } from './items.js';
import { LEN, dayOf, holds, runDay } from '../life/derby.js';
import { raceOf, refuses } from '../life/races.js';
import { classOf } from './classes.js';
import { giftOf, wayTo } from './talk.js';
import { textOf } from '../books/own.js';
import { el } from '../ui/dom.js';
import { DAYS } from '../life/calendar.js';
import { eyes } from './gaze.js';
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'], pick = (l, r = Math.random()) => l[Math.min(l.length - 1, Math.floor(r * l.length))], GRACE = 5.2;
export const nth = (n) => NTH[n - 1] || `${n}th`;
// How far somebody at (x, z) is along a track, and how far beside it.
export const onTrack = (R, x, z) => [(x - R.x) * R.f[0] + (z - R.z) * R.f[1], (z - R.z) * R.f[0] - (x - R.x) * R.f[1]];
const BRINGS = ['You fell over your own feet at the bell. I have never seen anybody do it so well. Here.', 'You were not the fastest. You were the only one who smiled.', 'This is for you. Do not say anything clever now, or I take it back.', 'My sister says I must not. So here.', 'I have looked at your ears the whole time. I mean, at the run.', 'Eat something. You run as if nobody had cooked for you.'], WON = ['Everybody saw it. I only want to be the first who says it.', 'You ran as if somebody had left the gate open. Here, this is for the winner.'];
export class Runner {
  constructor(H) { this.H = H; this.begin(); }
  begin() { this.on = null; this.told = new Set(); if (this.D) this.D.mine = null; }
  get D() { return this.H.L && this.H.L.crowd.derby; }
  // Whether this body is one of those who run, and one of those who choose.
  get runs() { const m = this.H.m; return !!m && raceOf(m.cul).derby && m.sex === 0 && m.age >= 14; }
  get picks() { const m = this.H.m; return !!m && raceOf(m.cul).derby && m.sex === 1 && m.age >= 14; }
  near(r) { const h = this.H.h; let o = null, best = r; for (const S of this.D.on.values()) { const d = Math.hypot(S.R.x - h.x, S.R.z - h.z); if (d < best) { best = d; o = S; } } return o; }
  // What keeps somebody from running fairly, in words, or ''
  foul() { const H = this.H, h = H.h, m = H.m; return H.divine ? 'Against a god? They would rather look on.' : h.mount || h.boat || H.arms.on ? 'On your own feet, or not at all.' : h.mode === 'fly' ? 'That is not running. That is leaving.' : m.formed ? 'They have all taken two steps back.' : m.gallop > 0 || H.skills.charge ? 'That was a gallop. It does not count, says everybody who has never learnt one.' : ''; }
  // ---- the button
  offer() {
    const H = this.H, h = H.h; if (this.on || !this.D || H.mount || h.boat || h.mode !== 'walk' || H.divine) return null;
    { const c = H.L.crowd; for (const a of c.list) { const g = a.gift; if (!g || g.m !== -1 || !g.near || g.taken || Math.hypot(a.x - h.x, a.z - h.z) > 3 || !eyes(H, a.x, a.y, a.z, 0.45, 1.9)) continue; return { t: `Take what ${a.who.name} brings`, go: () => this._take(a, g), hot: true }; } }
    const S = this.near(GRACE); if (!S || !(S.state === 'gather' || (S.state === 'set' && S.T < -1.2))) return null; if (!this.runs) { if (!this.told.has(S.d)) { this.told.add(S.d); H.say(this.picks ? 'The men run. Afterwards everybody brings something to the one she liked, and that is not always the fastest.' : 'Only the men of the clan run here. Looking on costs nothing.'); } return null; } if (this.foul()) return null; return { t: 'Run with them', go: () => this.join(S) };
  }
  join(S) { const H = this.H, m = H.m; this.on = { S, at: 'line', warn: 0 }; if (S.state === 'gather') this.D.call(S, 8); this.D.mine = { t: S.t, T: 0, name: m.name, like: (key) => m.tie(key) }; H.say('To the bell and back. Wait behind the gate for the horn.', true); H.app.sound.play('tap', 0.6); }
  leave(t) { if (this.on && this.D && this.D.mine && !this.D.mine.T) this.D.mine = null; this.on = null; if (t) this.H.say(t, true); }
  // What happens at the track: 'gather', 'set', 3, 2, 1, 'go', 'first' or 'done'
  heard(k, S) {
    const H = this.H, h = H.h, o = this.on && this.on.S === S ? this.on : null, d = Math.hypot(S.R.x - h.x, S.R.z - h.z); if (k === 'gather' && d < 170) H.say(`${S.t.name} is gathering at the track. They run at three.`); if (d > 120) return; if (o && (k === 3 || k === 2 || k === 1)) H.say(String(k), true); if (k === 'go') { if (o) { const [s] = onTrack(S.R, h.x, h.z); o.at = s > 1.4 ? 'early' : 'out'; H.say(o.at === 'early' ? 'Too early. Back to the gate first!' : 'Go!', true); } else if (d < 60) H.say('And they are off.'); }
    if (k === 'done') { const w = S.order[0], me = S.order.findIndex((q) => q.i === -1); if (o || me >= 0) this.on = null; if (w && me !== 0 && d < 100) H.say(`${w.name} was the first back${me > 0 ? `, and you were the ${nth(me + 1)} of ${S.order.length}` : ''}.`); }
  }
  update(dt) {
    const o = this.on; if (!o) return; const H = this.H, h = H.h, S = o.S; if (S.state === 'after' || !this.D.on.has(S.t.id)) { this.on = null; return; } const [s, e] = onTrack(S.R, h.x, h.z), F = o.at === 'line' ? (h.mount ? this.foul() : '') : this.foul(); if (F) { this.leave(F); return; } if (Math.abs(e) > 22 || s < -30 || s > LEN + 30) { this.leave(o.at === 'line' ? 'They run without you, then.' : 'You have left the track. They run on without you.'); return; }
    if ((o.warn -= dt) < 0 && o.at === 'line' && s > 1.4 && S.state === 'set') { o.warn = 2.5; H.say('Behind the gate.'); } if (o.at === 'early' && s < 0.4) { o.at = 'out'; H.say('Now go!', true); }
    if (o.at === 'out' && s > LEN - 2.4 && Math.abs(e) < 8) { o.at = 'back'; H.say('The bell! And back again.', true); this.D._bell(S); } else if (o.at === 'back' && s < 0.3 && Math.abs(e) < 9) this._home(S);
  }
  _home(S) { const H = this.H, m = H.m, place = S.order.length + 1, all = S.field.length + 1; this.D.mine.T = S.T; this.on = null; H.app.sound.play('bless', place === 1 ? 0.9 : 0.4); H.say(place === 1 ? `First, in ${S.T.toFixed(1)} seconds!` : `${nth(place)[0].toUpperCase()}${nth(place).slice(1)} of ${all}, in ${S.T.toFixed(1)} seconds.`, true); H.learn('breath', place === 1 ? 14 : 7); const C = classOf(m); if (C && m.cls.id === 'bred') H.skills.earn(place === 1 ? 40 : 15); if (place === 1) H.fx.emit('light', H.h.x, H.h.y + 1, H.h.z, 30, { spread: 0.8, up: 2, speed: 1.2, col: [255, 214, 120] }); }
  _take(a, g) { const H = this.H, m = H.m, key = H._key(a), won = g.first; g.taken = true; H.give(g.what, 1); m.bond(key, 12, { who: H.known(a) }); H.say(`${a.who.name}: “${pick(won ? WON : BRINGS)}”`, true); H.app.sound.play('leaf', 0.6); H.app.changed(); }
  // ---- in a talk: when they run, who teaches it, and a present for one of them
  asks(T) {
    const { a, key, p, town: t, say, btn, opts, back, tie } = T, H = this.H, l = H.L.life, m = H.m, O = []; if (!t || !raceOf(t.cul).derby || a.unit || T.wanted || p.age < 12) return O; const D = this.D, S = D && D.of(t), i = S ? S.field.findIndex((q) => q.key === key) : -1;
    if (S && S.state === 'after' && i >= 0 && this.picks && !S.mine && !p.kid) O.push(btn('I saw you run. This is for you', () => { const L = [...new Set(m.bag.map((e) => e[0]))].filter((id) => ITEMS[id].k !== 'quest' && !textOf(id) && !refuses(t.cul, ITEMS[id])); if (!L.length) { say('With empty hands? That is new.'); back(); return; } say(pick(['For me? But I only ran as I always do.', 'I did not see you watching. I did see you watching.'], p.roll)); opts.replaceChildren(el('div', { class: 'grid' }, ...L.map((id) => H.hud.slot(id, m.spare(id), () => { S.mine = key; const v = Math.max(6, giftOf(p, id)); m.take(id, 1); m.bond(key, Math.round(v * 1.5) + 6, { who: H.known(a) }); H.learn('speech', 3); if (id === 'garland') { a.wreath = true; a.dk = ''; } H.r.redress(); H.hud.fresh(); H.app.changed(); say(tie() > 45 ? pick(['The others will talk about this until spring. Let them. Will you sit beside me tonight?', 'I ran the last ten metres looking at you. That is why I lost them.'], p.roll) : pick(['Thank you. I shall say that I won it, and you must not contradict me.', S.order[0] && S.order[0].key !== key ? `Nobody has ever given me anything for coming in behind ${S.order[0].i < 0 ? 'you' : S.order[0].name}. Thank you.` : 'They all looked at the bell. You looked at me. Thank you.'], p.roll)); back(); }))), btn('Keep everything', back)); }, 'main'));
    if (holds(t)) O.push(btn('When do you run?', () => { const R = D && D.tracks.get(t.id), at = R || { x: t.x, z: t.z }, now = dayOf(l), h = H.app.time; let d = now + (runDay(now) && h > 15 ? 1 : 0), n = 0; while (!runDay(d) && n++ < DAYS) d++; const w = d - now; const who = H.masters._person('bred', t.seed, t.cul, l.realm(t.k), 2).who.name; say(`${S && S.state !== 'after' ? 'Now! What are you still doing here?' : w ? `${w === 1 ? 'Tomorrow' : `In ${w} days`}, at three in the afternoon.` : h < 15 ? 'Today, at three in the afternoon.' : 'Today, and you have missed it.'} To the bell and back, twice a year, in summer and in autumn.${R ? ` The gate is ${wayTo(H.h, at)}.` : ''} Whoever wants to learn it properly asks ${who}, who keeps the track.`); if (R) { m.course = { x: Math.round(R.x), z: Math.round(R.z), n: 'The track' }; H.hud.goalT = 0; } back(); })); return O;
  }
}
