// What a diplomat does: gifts, pacts and peace between realms. A ruler listens to three arguments at the most, and which of
// them counts follows from what the ruler is known for. Rules only.
import { TRAITS } from '../life/names.js';
import { social } from '../life/races.js';
import { ITEMS } from './items.js';
import { clamp } from '../core/noise.js';
export const MISSIONS = { gift: { n: 'A gift for the', pay: 45, icon: 'necklace' }, pact: { n: 'Friendship with the', pay: 150, icon: 'treaty' }, peace: { n: 'Peace with the', pay: 210, icon: 'treaty' } };
export const ARGUMENTS = { trade: 'Speak of trade and full stores', honour: 'Speak of honour and great names', people: 'Speak of the people and their children', fear: 'Speak of the enemies you have in common' };
const LIKES = { bold: ['honour', 'people'], wise: ['people', 'fear'], kind: ['people', 'fear'], cruel: ['fear', 'people'], pious: ['people', 'trade'], builder: ['trade', 'honour'], idle: ['trade', 'honour'], restless: ['honour', 'trade'] }; // the best, and the worst
export const feelOf = (e) => (e.war ? 'At war' : e.ally ? 'Sworn friends' : e.v > 30 ? 'Friendly' : e.v > 8 ? 'Well disposed' : e.v > -12 ? 'Cool' : e.v > -40 ? 'Distrustful' : 'Hostile');
// How a realm thinks of the others: [{ k, e: { v, war, ally } }], the worst first
export const relations = (l, k) => l.realms.filter((q) => q.id !== k.id && social(q.cul)).map((q) => ({ k: q, e: l.tie(k.id, q.id) })).sort((a, b) => (b.e.war ? 1 : 0) - (a.e.war ? 1 : 0) || a.e.v - b.e.v);
// Something that this realm could use an envoy for. reach(town id): can one get there? Returns { m, b: realm, far: town, worth } or null
export function mission(l, k, r, reach, but = []) {
  const L = []; for (const { k: q, e } of relations(l, k)) { const c = l.town(q.capital); if (!c || but.includes(q.id) || !reach(c)) continue; const m = e.war ? 'peace' : e.ally ? null : e.v > 6 ? 'pact' : 'gift'; if (m) L.push([m === 'peace' ? 4 : m === 'pact' ? 2 : 1.6, { m, b: q.id, far: c.id, ...(m === 'gift' ? { worth: Math.round((22 + k.era * 14) * (0.8 + r() * 0.9)) } : {}) }]); } if (!L.length) return null; let s = L.reduce((a, e) => a + e[0], 0) * r(); for (const [w, e] of L) { s -= w; if (s <= 0) return e; } return L[0][1];
}
// One argument. o.said: those already used, o.faith: what has been gained so far. Returns { ok, end, d, best }
export function argue(l, o, id, m, fame, r) {
  const q = l.realm(o.b), e = l.tie(o.a, o.b), [best, worst] = LIKES[(q && q.rule && q.rule.trait) || 'wise'] || LIKES.wise; o.said = [...(o.said || []), id]; const d = (id === best ? 46 : id === worst ? -12 : 17) + r() * 12; o.faith = Math.round((o.faith || 0) + d); const need = (o.m === 'peace' ? 84 : 78) - clamp(e.v, -60, 60) * 0.25 - m.skill('speech') * 1.1 - fame * 0.22; const ok = o.faith >= need; return { ok, end: ok || o.said.length >= 3, d, best: id === best, left: 3 - o.said.length };
}
// What it leads to.
export function agree(l, o) {
  const A = l.realm(o.a), B = l.realm(o.b), c = B && l.town(B.capital); if (!A || !B) return false; if (o.m === 'peace') { if (!l.atWar(o.a, o.b)) return true; l.peace(o.a, o.b); l._tie(o.a, o.b).v = 12; return true; } const e = l._tie(o.a, o.b); if (o.m === 'pact') { e.ally = 1; e.v = Math.max(e.v, 58); if (c) l.tell('peace', `The ${A.name} and the ${B.name} swear friendship.`, c.x, c.z, true); return true; } return true;
}
export function present(l, o, item) { const e = l._tie(o.a, o.b); e.v = clamp(e.v + 14 + Math.min(18, ITEMS[item].v / 12), -100, 100); return e.v; }
export const refused = (l, o) => { const e = l._tie(o.a, o.b); e.v = clamp(e.v - 5, -100, 100); };
export const traitOf = (k) => (k && k.rule && TRAITS[k.rule.trait] ? TRAITS[k.rule.trait].name.replace(/^the /, '') : '');
// Is there still anything to talk about?
export const alive = (l, o) => { const B = l.realm(o.b), A = l.realm(o.a); return !!(A && B && l.town(B.capital)) && (o.m === 'peace' ? l.atWar(o.a, o.b) : !l.atWar(o.a, o.b)); };
