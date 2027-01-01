// The lives a player has in one world: up to eight, each kept where it was left with everything it has, while one of them or the god
// is being played. Each is a page of the book (book.js: lives), and uid says which is which. Pure rules.
export const MOST = 8;
// All but the one that is being played now. m: whoever that is, or null for the god
export const others = (book, m = null) => book.lives.filter((q) => !m || q.uid !== m.uid);
// Is there no room for another one?
export const full = (book, m = null) => others(book, m).length + (m && !m.divine ? 1 : 0) >= MOST;
// A life is put down: in place of its older page, or as a new one.
export function keep(book, o) { const i = book.lives.findIndex((q) => q.uid === o.uid); if (i >= 0) book.lives[i] = o; else book.lives.push(o); return o; }
// It is over, or it went to another world.
export function drop(book, uid) { book.lives = book.lives.filter((q) => q.uid !== uid); }
// ---- graves. An empty one makes room for a new one in time; one that still holds something stays until somebody has come for it.
export const GRAVES = 24, holds = (g) => !!((g.bag && g.bag.length) || g.gold > 0);
export function bury(book, g) { const L = book.graves; L.push(g); while (L.length > GRAVES) { const i = L.findIndex((q) => !holds(q)); if (i < 0 || i === L.length - 1) break; L.splice(i, 1); } return g; }
// ---- what may happen to one of them while nobody looks. Chances, 0..1.
// Something has come over the town: share: how many of its people it took, war: whether armour and a blade are of any help
// m: { guard: 0..1, dmg }
export const spared = (m) => (1 - 0.9 * Math.min(0.85, m.guard || 0)) * (34 / (28 + Math.max(6, m.dmg || 6)));
export const fate = (share, m, war) => Math.min(0.95, Math.max(0, share) * (war ? spared(m) : 1));
// Something has come down on a place: d: metres from its middle, r: how far it reaches, power: 0..1
export const struck = (d, r, power) => (d >= r ? 0 : Math.min(0.9, power * (1 - 0.55 * d / r) * 0.85));
// One month in a camp far from every town, with beasts of prey around. near: [[fang, how many]]
export const prowled = (near, m) => Math.min(0.08, near.reduce((s, [f, n]) => s + 0.002 * f * Math.min(6, n), 0)) * spared(m);
// What one of them died of, for a disaster that has no face.
export const BY = { meteor: 'the anger of the sky', lightning: 'the anger of the sky', fire: 'fire', quake: 'an earthquake', volcano: 'fire', tornado: 'a whirlwind', wave: 'drowning', dragon: 'a dragon', hero: 'the anger of the sky', heat: 'the anger of the sky' };
