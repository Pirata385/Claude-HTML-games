// Those who belong to the player come by now and then: husband or wife, and the children. Only in the town where they live,
// in the street or at home. They walk up, stand there for half a minute with a sign over their heads, and go again.
// They never stop anybody or open their mouths first; whoever talks to them meanwhile hears what they came for.
//   a.call: { t: seconds they still wait, near: they are there, late: seconds on the way, r: what they came for }
import { WED } from './kin.js';
import { inTown } from '../life/district.js';
import { NIGHT } from '../inside/folk.js';
import { SPECIES } from '../creatures/species.js';
import { TINY } from './small.js';
export const STAY = 30, CLOSE = 2.5, FIRST = [50, 110], NEXT = [170, 360]; // seconds beside the player, metres, seconds until the first and the next
const face = (dx, dz) => Math.atan2(-dx, dz), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), pick = (l, r) => l[Math.min(l.length - 1, Math.floor(r * l.length))], within = (l) => l[0] + Math.random() * (l[1] - l[0]);
export class Callers {
  constructor(H) { this.H = H; this.reset(); }
  reset() { this.hot = false; this.t = within(FIRST); this.now = null; this.last = null; }
  get V() { return this.H.r.visit; }
  mine(a) { const m = this.H.m; return a.i === WED && a.friendKey === m.spouse ? 'wed' : a.who && a.who.kin && a.who.kin === m.uid ? 'kid' : ''; }
  // Would it be a bad moment? The player fights, sleeps, flies, reads, or is somewhere else.
  busy() { const H = this.H, h = H.h; if (!H.m || !h || H.dying || H.asleep || H.dragon.on || h.boat || h.mode !== 'walk' || H.trials.on || (H.r.depth > 2 && !this.V.on)) return true; return H.L.crowd.list.some((a) => a.hate > 0 && !a.dead && Math.hypot(a.x - h.x, a.z - h.z) < 30 && Math.abs(a.y - h.y) < 6); }
  // Who could come just now.
  free() {
    const H = this.H, h = H.h, V = this.V, C = H.L.crowd, l = H.L.life, ok = (a) => this.mine(a) && a.type === 'p' && !a.game && !a.dead && !a.gone && !(a.fear > 0) && !(a.daze > 0) && !(a.stun > 0) && a.age >= 3; if (V.on) return V.folk.filter((a) => ok(a) && !a.goes && a.act !== 'sleep'); if (NIGHT(H.app.time)) return []; const t = l.towns.find((q) => inTown(q, h.x, h.z, 80)); if (!t || l.units.some((u) => u.state === 'siege' && u.to === t.id)) return []; return C.list.filter((a) => ok(a) && a.town === t && !a.role && !a.held && !a.v && !a.city && Math.hypot(a.x - h.x, a.z - h.z) < 110);
  }
  send(a) { a.call = { t: STAY, near: false, late: 0, r: Math.random() }; a.hide = false; a.there = false; a.route = null; if (a.act === 'inside') a.act = ''; if (a.role === 'home') { if (a.act === 'seat' && this.V.on) this.V._up(a); a.way = null; a.at = null; a.spot = null; } this.now = a; this.last = this.H._key(a); }
  // Something has happened: do not wait long.
  soon() { if (!this.now) this.t = Math.min(this.t, 4 + Math.random() * 7); this.hot = true; }
  // Back to the day.
  end(a = this.now) { if (a && a.call) { a.call = null; a.act = ''; if (a.role === 'home') { a.way = null; a.wait = 0.5; } else if (a.town && !a.dead && !a.gone) this.H.L.crowd._plan(a); } this.now = null; this.t = this.hot ? 12 + Math.random() * 14 : within(NEXT); }
  // The player listens: what they came for, or null.
  heard(a) { const c = a.call; if (!c) return null; this.end(a); return c; }
  update(dt) {
    const H = this.H, a = this.now; if (!H.m || !(dt > 0)) return; if (a) { const h = H.h, far = Math.hypot(a.x - h.x, a.z - h.z); if (a.dead || a.gone || !a.call) { this.now = null; this.t = Math.max(this.t, within(NEXT)); return; } if (this.busy() || far > 130 || (a.role === 'home') !== this.V.on || a.call.t <= 0 || a.call.late > 75) this.end(a); return; }
    if ((this.t -= dt) > 0) return; this.t = 6; if (this.busy() || H.app.ui.modal) return; const l = this.free(); if (!l.length) return; { const A = this.H.absence, w = A && A.next(l); if (w) { this.hot = true; this.send(w); return; } if (this.hot) { /* all has been said */ this.hot = false; this.t = within(NEXT); return; } } const o = l.filter((q) => H._key(q) !== this.last); this.send(pick(o.length ? o : l, Math.random()));
  }
  // One frame of somebody on the way in the street. Called by the crowd.
  walk(a, dt) {
    const h = this.H.h, c = this.H.L.crowd, q = a.call, d = Math.hypot(h.x - a.x, h.z - a.z); if (d > (q.near ? CLOSE + 1.6 : CLOSE)) { if (q.near && d > 9) q.near = false; if (!q.near) q.late += dt; a.act = ''; c._walk(a, h.x, h.z, d > 7 ? (a.kid ? 3.4 : 2.4) : a.kid ? 2 : 1.4, dt); return; } this._stand(a, dt, h, d); c._stand(a, dt);
  }
  _stand(a, dt, h) { const q = a.call; q.near = true; q.t -= dt; a.turnTo = face(h.x - a.x, h.z - a.z); /* a child cannot keep still */ const k = (STAY - q.t) % 7, act = a.kid && k > 5.6 ? 'cheer' : ''; if (a.act !== act) { a.act = act; a.a = 0; } }
  // The same at home, along the ways of the house. Called by the visit.
  indoors(a, dt, calm) {
    const V = this.V, h = this.H.h, q = a.call, d = Math.hypot(h.x - a.x, h.z - a.z), up = Math.abs(h.y - a.y) > 1.2; if (d > (q.near ? CLOSE + 1.2 : CLOSE - 0.4) || up || (!q.near && V.walled(a, h))) { q.near = false; q.late += dt; if ((q.look = (q.look || 0) - dt) <= 0) { q.look = 1.1; V._route(a, [h.x, h.y, h.z], true); } if (a.way && a.way.length) V._step(a, a.kid ? 2.4 : 1.5, dt); else { calm(); q.late += dt * 2; } return; } a.way = null; this._stand(a, dt, h); calm();
  }
  // The sign over the head of whoever waits, drawn with the other things of this moment.
  // Somebody at the counter of a workshop has the same mark over the head.
  sign(l) { const b = this.V.shop && this.V.trade.waiting, t0 = this.H.L.crowd.t; if (b) l.push({ k: 'CALL', x: b.x, y: b.y + (b.kid ? 1.5 : 2.12) + 0.06 * Math.sin(t0 * 3.2), z: b.z, yaw: t0 * 1.6, s: 0.62, out: 1 }); const a = this.now, h = this.H.h; if (!a || !a.call || a.hide || !h || Math.hypot(a.x - h.x, a.z - h.z) > 22) return; const t = this.H.L.crowd.t; l.push({ k: 'CALL', x: a.x, y: a.y + (a.kid ? 1.5 : 2.12) + 0.06 * Math.sin(t * 3.2) + (a.aloft || 0), z: a.z, yaw: t * 1.6, s: this.V.on ? 0.62 : 1, out: 1 }); }
}
// ---- what they came for. p: { age, sex }, c: { name, hour, hp, food: shares, pets, kids, house: their level, job }, r: 0..1
// Returns { t, brush?: the animal it wants to brush (yes, or yes and you come along), give?: [item or 'coins', how many], ask?: [[what the player may answer, what comes back, how much closer it brings them]] }
export function errand(kind, p, c, r) {
  const L = [], n = c.name, add = (k, q) => { for (let i = 0; i < k; i++) L.push(q); }, pet = c.pets && c.pets.length ? c.pets[Math.floor(r * 7919) % c.pets.length] : null, beast = pet && SPECIES[pet.s] ? SPECIES[pet.s].name.toLowerCase().replace(/^wild /, '') : '';
  if (kind === 'wed') {
    if (c.food < 0.45) add(9, { t: `You look thin, ${n}. I put this aside for you. Eat it now, where I can see it.`, give: ['bread', 2] }); if (c.hp < 0.5) add(9, { t: 'Show me that. No, the other side. Herbs first, great deeds later.', give: ['herb', 2] });
    add(2, { t: `I only wanted to see your face, ${n}. That is all. You can go on now.` }); add(2, { t: 'I had a free hour. I spent half of it looking for you. It was worth it.' }); add(2, { t: 'Will you be home tonight? I would like to know how many plates.', ask: [['I will be there', 'Then I will wait with the soup. It is the good one.', 4], ['I cannot promise', 'You never could. Take the thick coat, at least.', 0]] }); add(1, { t: 'The roof is dry, the neighbours are loud, and I missed you. In that order. No, the other way round.' }); add(1, { t: 'Somebody asked me today what you do all day. I said: ask the hole in the hill.', ask: [['Do you want to hear about it?', 'Yes. Leave out the part where you nearly died.', 5], ['Better not', 'That is what I thought. Be careful.', 1]] }); add(1, { t: 'I found this in the pocket of your other coat. I thought that you might want it back.', give: ['crystal', 1] });
    if (c.hope === 'her') { add(5, { t: `Sit for a moment, ${n}. The world can wait, and you carry two already.` }); add(4, { t: 'I have finished the cradle. It rocks. It also walks, a little, when one rocks it hard. I will see to that.' }); } else if (c.hope) { add(5, { t: 'It kicked! Quick, your hand. Here. ... Now it is asleep, of course. It knows you already.' }); add(4, { t: 'I wanted plums, and now that I have plums I do not want them. Would you like some plums?', give: ['berries', 4] }); }
    if (c.kids) add(3, { t: 'The little one asked for you the whole morning. I said that you are saving the world. Then I had to explain what a world is.' }); if (c.house && c.house < 3) add(1, { t: 'I have been thinking about the house. One more room would not hurt. I only say it.' }); if (pet) add(2, { t: `Your ${beast} looked at me the whole morning until I gave it half of my bread. ${pet.n} has you well trained.` }); if (c.hour > 17) add(2, { t: 'It is getting late. The bed is warm on one side only.' }); return pick(L, r);
  }
  if (p.age < TINY) { add(2, { t: 'I made this for you! It is a stone.', give: ['stone', 1] }); add(2, { t: 'Up! Up! Up!', ask: [['Pick up the little one', 'Higher! No, HIGHER! Now down. Again!', 6], ['Not now', 'Then later. Now is later. Up!', 0]] }); add(2, { t: 'Are you going away again?', ask: [['Not today', 'Good. Then I will hold your finger.', 5], ['Only for a little while', 'How long is a little while? Is it one sleep?', 2]] }); add(1, { t: 'I found a flower and it was for you, and then I ate it.' }); add(1, { t: 'I can hop! Look! That was hopping.' }); return pick(L, r); }
  if (p.age < 14) {
    add(2, { t: 'I found this! You can have it, if you want. I have another one at home.', give: [pick(['feather', 'berries', 'crystal', 'herb'], (r * 13) % 1), 1] }); add(2, { t: 'Watch! I can stand on one leg! Are you watching? You looked away. Again!', ask: [['I am watching', 'Eleven! Did you count? That was ELEVEN!', 5], ['Very good', 'You did not even look. But I heard it anyway.', 2]] }); add(2, { t: 'Will you teach me how to fight?', ask: [['One day, yes', 'I will get a stick. TWO sticks!', 5], ['When you are bigger', 'That is what everybody says. I was bigger yesterday, and nobody noticed.', 1]] }); add(2, { t: 'They say in the street that you fight monsters. Is it true?', ask: [['Yes, it is true', 'I KNEW it! I said so! Now I have to tell everybody again!', 5], ['Only small ones', 'How small? Show me with your hands. Oh. That is NOT small.', 4]] });
    add(1, { t: 'I had a bad dream, and you were not there. In the dream, I mean. That was the bad part.', ask: [['I am here now', 'Good. Stay a bit. I will not hold your hand. All right, a bit.', 6]] }); add(1, { t: 'Can you say something at home? I may have broken a cup. A small one. All of them.', ask: [['I will say that it was me', 'You are the best! I will never do it again. This week.', 6], ['Tell the truth', 'I was afraid that you would say that.', 2]] }); if (pet) add(3, { brush: pet, t: `Can I brush ${pet.n}? I am not afraid of ${beast === 'wolf' ? 'wolves' : `the ${beast}`}. Only a little. Of the front.`, ask: [['Of course', `${pet.n} likes me best, you will see!`, 5], ['Not alone', 'Then you have to come too. That is even better.', 4]] }); return pick(L, r);
  }
  add(2, { t: `I will not keep you, ${n}. I only wanted to know whether you are well. You never say it.`, ask: [['I am well', 'You would say that with an arrow in your back. But good.', 4], ['It was a hard week', 'Then sit down for a moment. I have time.', 6]] }); add(2, { t: 'I have some coins put aside, and you never think of yourself. Take this. Do not argue.', give: ['coins', 25] }); add(1, { t: 'Do you remember how you showed me the way to the river? I went there today. It is smaller than it was.' }); add(1, { t: 'People stop me in the street because of you. Mostly it is good. I wanted you to know that.' }); add(1, { t: 'I am trying to find out what I want to do with my life. What did you want, at my age?', ask: [['To see the world', 'And then you came back. I will remember that.', 5], ['To be left in peace', 'Ha! And look at you now.', 5]] }); return pick(L, r);
}
