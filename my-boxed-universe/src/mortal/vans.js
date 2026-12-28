// What caravans (life/caravans.js) have on the cart, what they pay, and what they give for what when no coins change hands.
// They bring what there is too much of where they come from, a little of everything else, and look for what people are short
// of where they are going. Rules only.
import { ITEMS } from './items.js';
import { marketOf, amountOf } from './market.js';
import { buyPrice, sellPrice, stockOf } from './trade.js';
import { bound, hoursTo, REST } from '../life/caravans.js';
import { clamp } from '../core/noise.js';
const market = (l, t) => { const k = l.realm(t.k); return marketOf(t, l.land.bio[l.land.cellOf(t.x, t.z)], k ? k.era : 0, l.year); };
export const eraOf = (l, u) => (l.realm(u.k) || { era: 0 }).era;
// The two towns that decide what is worth how much: { cheap: [id], dear: [id], from, to }
export function sidesOf(l, u) { const f = l.town(u.state === 'rest' && u.prev ? u.prev : u.from), t = bound(l, u) || null; const dear = t ? market(l, t).dear : [], cheap = f ? market(l, f).cheap.filter((id) => !dear.includes(id)) : []; return { cheap, dear, from: f || null, to: t }; }
// [[id, how many]]: the same for as long as it is on this way.
export function cartOf(l, u) { const S = sidesOf(l, u), e = eraOf(l, u), own = S.cheap.map((id) => [id, Math.max(1, Math.round(amountOf(S.from, id) * 0.5))]), had = new Set(own.map((q) => q[0])), odd = stockOf({ id: u.id }, { key: `van${u.id}.${u.nth || 0}`, job: 'trader' }, e, 1).filter(([id]) => ITEMS[id] && !had.has(id) && !S.dear.includes(id)); return [...own, ...odd.slice(0, 9)]; }
export const purseOf = (l, u) => 170 + eraOf(l, u) * 95;
// Coins for one of theirs, and what they pay for one of the player's.
export const asks = (S, id, tie, speech) => { const p = buyPrice(id, tie, speech); return S.cheap.includes(id) ? Math.max(1, Math.round(p * 0.76)) : Math.ceil(p); };
export function pays(S, id, tie, speech) { const I = ITEMS[id]; if (!I || I.k === 'quest' || I.issued || !I.v) return 0; return S.dear.includes(id) ? Math.max(1, Math.round(I.v * clamp(1.08 + tie * 0.0012 + speech * 0.003, 0.9, 1.3))) : S.cheap.includes(id) ? Math.floor(I.v * 0.34) : sellPrice(id, tie, speech); }
// ---- goods for goods. A thing counts for more than it would bring in coins: traders like to go home with a full cart.
export const counts = (S, id, tie, speech) => { const v = pays(S, id, tie, speech); return !v ? 0 : S.dear.includes(id) || S.cheap.includes(id) ? v : Math.round(Math.max(v, ITEMS[id].v * clamp(0.74 + tie * 0.001 + speech * 0.002, 0.6, 0.9)) * 10) / 10; };
export const total = (L, of) => Math.round(L.reduce((s, [id, n]) => s + of(id) * n, 0) * 10) / 10;
// Whether they shake hands on it. give, take: [[id, how many]]. Returns { ok, give, take, lacks: what is missing }
export function fair(S, give, take, tie, speech) { const g = total(give, (id) => counts(S, id, tie, speech)), t = total(take, (id) => asks(S, id, tie, speech)); return { ok: t > 0 && g >= t - 0.05, give: g, take: t, lacks: Math.max(0, Math.round((t - g) * 10) / 10) }; }
// ---- words
export const hours = (h) => { const n = Math.max(1, Math.round(h)); return n === 1 ? 'an hour' : n < 36 ? `${n} hours` : `${Math.round(n / 24)} days`; };
// Where a caravan is and where it goes, in one or two sentences.
export function wayWords(l, u) {
  const t = bound(l, u), f = l.town(u.from), h = t && hoursTo(l, u, t.id), on = t && h !== null ? `there in ${hours(h)}` : ''; if (u.state === 'rest') return `Rests in ${f ? f.name : 'the open'} for another ${hours(REST - u.t)}${t ? `, then goes to ${t.name}` : ''}.`;
  return `${u.state === 'broken' ? `A wheel is broken: another ${hours(u.snag ? u.snag[1] - u.t : 1)} until it turns again. ` : ''}From ${f ? f.name : 'far away'} to ${t ? t.name : 'nobody knows where'}${on ? `, ${on}` : ''}.`;
}
