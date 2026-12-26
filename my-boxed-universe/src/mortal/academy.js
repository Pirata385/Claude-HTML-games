// The school of magic: what somebody has learned there, how far one has come, and what the next step asks for. Rules only; the
// house stands in life/halls.js, the trials are held by mortal/trials.js, and ui/school.js talks about it all.
//   m.mage: { rank, el: the element one began with, lv: { spell: how well }, on: passive spells that are awake,
//             hand: four spells within reach }   m.recall: { x, y, z } where Recall leads, in this world
import { SPELLS, ELEMENTS, TREE, passive } from './magic.js';
import { raceOf } from '../life/races.js';
export const RANKS = [
  { n: '', on: 1, mana: 0 }, { n: 'Novice', fee: 60, magic: 0, on: 1, mana: 10, gives: 'attack, defence and the lasting gift of one element' }, { n: 'Apprentice', magic: 5, trial: 'targets', on: 1, mana: 20, gives: 'attack and defence of all six elements' }, { n: 'Adept', magic: 12, trial: 'forms', on: 2, mana: 35, gives: 'the useful spells and the lasting gifts of all elements, the second degree, and two gifts at a time' },
  { n: 'Mage', magic: 20, on: 3, mana: 55 }, { n: 'Archmage', magic: 30, on: 4, mana: 80 },
];
export const OPEN = 3, DEGREE = 2; // how far the school goes for now: the highest rank and the highest degree of a spell
export const TRIALS = { targets: { n: 'The trial of the moving lights', text: 'Ten lights drift through the hall. Put them out with magic before the sand has run through. Your strength does not run dry in there.', secs: 75, most: 10 }, forms: { n: 'The trial of the conjured', text: 'They are not alive, but their blows are real. Stay on your feet for one minute. We step in before anything worse happens.', secs: 60 } };
export const newMage = () => ({ rank: 0, el: '', lv: {}, on: [], hand: [null, null, null, null] });
const fin = Number.isFinite, real = (k) => typeof k === 'string' && !!SPELLS[k];
// spells: what the person knows
export function cleanMage(q, spells = []) {
  const o = newMage(); if (!q || typeof q !== 'object') { /* a life from before there were schools */ spells.filter((k) => real(k) && !passive(k)).slice(0, 4).forEach((k, i) => { o.hand[i] = k; }); return o; } o.rank = Math.max(0, Math.min(RANKS.length - 1, Math.floor(fin(q.rank) ? q.rank : 0))); o.el = ELEMENTS[q.el] ? q.el : ''; for (const [k, v] of Object.entries(q.lv && typeof q.lv === 'object' ? q.lv : {})) if (spells.includes(k) && fin(v) && v > 1) o.lv[k] = Math.min(3, Math.floor(v)); o.on = [...new Set(Array.isArray(q.on) ? q.on : [])].filter((k) => real(k) && passive(k) && spells.includes(k)).slice(0, RANKS[o.rank].on); (Array.isArray(q.hand) ? q.hand : []).slice(0, 4).forEach((k, i) => { if (real(k) && !passive(k) && spells.includes(k) && !o.hand.includes(k)) o.hand[i] = k; }); return o;
}
export const rankOf = (m) => RANKS[m.mage ? m.mage.rank : 0];
// Whom the school takes in. A god in a body may learn whatever it likes.
export const taken = (m) => !!m.divine || raceOf(m.cul).id === 'human';
export const levelIn = (m, k) => (m.spells.includes(k) ? (m.mage && m.mage.lv[k]) || 1 : 0);
// From which rank on a spell is taught. own: is it of the element one began with?
export const rankFor = (k, own) => { const S = SPELLS[k]; return !S.school ? (own ? 1 : 2) + (S.cost > 20 ? 1 : 0) /* those of the wells; the dear ones later */ : S.kind === 'attack' || S.kind === 'defence' ? (own ? 1 : 2) : S.kind === 'passive' && own ? 1 : 3; };
export const feeOf = (k, level) => { const S = SPELLS[k], b = { attack: [60, 1], defence: [70, 1], utility: [95, 2], passive: [130, 3] }[S.kind] || [80, 2]; return level > 1 ? { coins: Math.round(b[0] * 1.8), crystal: b[1] + 2 } : { coins: b[0], crystal: b[1] }; };
// May this person learn a spell, or the next degree of it, here and now? Returns { ok, to: the degree, fee, why }
//   why: 'known' all there is, 'kin' not a human, 'rank' or 'degree' with need: the rank it takes, 'fee' too poor
export function may(m, k) {
  const S = SPELLS[k], G = m.mage || newMage(), had = levelIn(m, k), to = had + 1, no = (why, o = {}) => ({ ok: false, to, why, ...o }); if (!S || !taken(m)) return no('kin'); if (S.kind === 'passive' ? had : had >= DEGREE) return no('known'); const need = had ? 3 : rankFor(k, G.el === S.el); if (G.rank < need) return no(had ? 'degree' : 'rank', { need }); const fee = feeOf(k, to); if (!m.divine && (m.gold < fee.coins || !m.has('crystal', fee.crystal))) return no('fee', { fee }); return { ok: true, to, fee };
}
// A lesson. Returns the degree that has been reached, or 0.
export function study(m, k) {
  const q = may(m, k); if (!q.ok) return 0; if (!m.divine) { m.gold -= q.fee.coins; m.take('crystal', q.fee.crystal); } master(m, k, q.to); return q.to;
}
// Knows it from now on, wherever that comes from.
export function master(m, k, to = 1) { const G = m.mage = m.mage || newMage(); if (!m.spells.includes(k)) { m.spells.push(k); if (passive(k)) { if (G.on.length < RANKS[G.rank].on) G.on.push(k); } else { const i = G.hand.indexOf(null); if (i >= 0) G.hand[i] = k; m.spell = k; m.hot = 'spell'; } } if (to > 1) G.lv[k] = to; m._pk = ''; }
// What stands before the next rank: { rank, need: magic, have, trial, ok } or null at the top.
export function nextRank(m) { const G = m.mage || newMage(), r = G.rank + 1, R = RANKS[r]; if (!R || r > OPEN) return null; const have = m.skill('magic'); return { rank: r, n: R.n, need: R.magic, have, fee: R.fee || 0, trial: R.trial || '', gives: R.gives, ok: have >= R.magic && (m.divine || m.gold >= (R.fee || 0)) }; }
export function enrol(m, el) { const q = nextRank(m); if (!taken(m) || !q || q.rank !== 1 || !q.ok || !ELEMENTS[el]) return false; if (!m.divine) m.gold -= q.fee; const G = m.mage = m.mage || newMage(); G.rank = 1; G.el = el; m._pk = ''; return true; }
export function promote(m) { const q = nextRank(m); if (!q || q.rank < 2 || q.have < q.need) return 0; m.mage.rank = q.rank; m._pk = ''; return q.rank; }
// Puts a lasting gift to sleep or wakes it. The one that has been awake longest makes room.
export function wake(m, k) { const G = m.mage; if (!G || !passive(k) || !m.spells.includes(k)) return false; const i = G.on.indexOf(k); if (i >= 0) G.on.splice(i, 1); else { while (G.on.length >= RANKS[G.rank].on) G.on.shift(); G.on.push(k); } m._pk = ''; return true; }
// Four spells within reach. i: which place, or the first free one.
export function reach(m, k, i = -1) { const G = m.mage, had = G.hand.indexOf(k); if (had >= 0 && (i < 0 || i === had)) { G.hand[had] = null; return false; } if (passive(k) || !m.spells.includes(k)) return false; if (had >= 0) G.hand[had] = null; let at = i; if (at < 0) at = G.hand.indexOf(null); if (at < 0) { G.hand.shift(); G.hand.push(k); } else G.hand[at] = k; return true; }
export const gifts = (m) => (m.mage ? m.mage.on.map((k) => SPELLS[k].perk) : []);
export { TREE };
