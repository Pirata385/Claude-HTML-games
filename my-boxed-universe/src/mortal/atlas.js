// What stands on the map of whoever walks through a world: work, places heard of, home, realms and towns, the marks the
// player has made, and what lies about in between. Plain records without any drawing (ui/map.js).
import { SHIPS } from '../life/ships.js';
import { wayWords as shipWords } from '../life/fleets.js';
import { covesOf } from '../life/pirates.js';
import { wordsOf as orderWords } from './marque.js';
import { port } from '../life/seaways.js';
import { ITEMS } from './items.js';
import { WORK, siteOf } from './townwork.js';
import { masterOf } from '../life/conquest.js';
import { CROPS, placeOf, ripeOf, hoursLeft } from './fields.js';
import { goalOf, ready } from './quests.js';
import { realmOf } from './citizen.js';
import { hallOf } from '../life/halls.js';
import { firmsOf, titleOf, ageIn } from '../life/firms.js';
import { needs } from './stalls.js';
import { vans } from '../life/caravans.js';
import { wayWords, hours } from './vans.js';
import { placeOf as rideAt, driven } from '../life/couriers.js';
import { onWing } from './birds.js';
import { ELEMENTS } from './magic.js';
import { DEEP_KINDS } from '../world/deep.js';
import { INKS } from './pins.js';
import { HOURS } from '../life/calendar.js';
import { SPECIES } from '../creatures/species.js';
import { nameOf } from '../creatures/dragons.js';
import { lairOf } from '../life/brood.js';
import { AFFINITY } from '../life/elements.js';
import { holds } from './lives.js';
import { endOf } from './book.js';
export const NEAR = 14; // metres at which one has arrived
// What can be switched off on the map.
export const LAYERS = [['work', 'Work'], ['told', 'Told of'], ['home', 'Home'], ['realms', 'Realms'], ['shops', 'Shops'], ['road', 'On the road'], ['sea', 'At sea'], ['dragons', 'Dragons'], ['pins', 'Waypoints'], ['places', 'Places']];
const fin = Number.isFinite;
// m: the person, l: life, w: the world, S: what stands about (stead.js).
// Returns [{ k: kind, layer, x, z, n: name, s: a line about it, c: colour, big: how important, pin: the mark itself, quest }]
export function gather(m, l, w, S) {
  const o = [], put = (k, layer, x, z, n, s = '', more = {}) => { if (fin(x) && fin(z)) o.push({ k, layer, x: w.at ? w.at(x) : x, z: w.at ? w.at(z) : z, n, s, big: 1, ...more }); }, mine = realmOf(m, l), home = l.town(m.town), book = S.book || {}, count = (n) => Math.max(1, Math.round(n)).toLocaleString('en-US');
  for (const t of l.towns) { const k = l.realm(t.k), capital = !!k && k.capital === t.id, lord = masterOf(l, t), war = mine !== null && mine !== t.k && l.enemies(mine).some((q) => q.id === t.k), has = [hallOf(t, 'library') && 'a library', hallOf(t, 'academy') && 'a school of magic', port(l, t) && 'a harbour'].filter(Boolean); put(capital ? 'capital' : 'town', 'realms', t.x, t.z, t.name, `${k ? (capital ? `Capital of the ${k.name}` : `Town of the ${k.name}`) : 'A town of its own'}, ${count(t.pop)} people.${has.length ? ` Has ${has.length > 1 ? `${has.slice(0, -1).join(', ')} and ${has[has.length - 1]}` : has[0]}.` : ''}${lord ? ` It pays the Archaen of ${lord.name}.` : ''}${war ? ' At war with your realm.' : ''}${home === t ? ' You live here.' : ''}`, { realm: k ? k.id : null, color: k ? k.color : null, town: t.id, big: capital ? 3 : 2, war, home: home === t, ...(lord ? { under: lord.k } : {}) }); }
  for (const t of l.towns) { const L = firmsOf(t), e = L.length ? ageIn(l, t) : 0; for (const f of L) { const b = needs(f.id).filter((i) => ITEMS[i]).slice(0, 3).map((i) => ITEMS[i].n.toLowerCase()), s = titleOf(f, e); put('shop', 'shops', f.x, f.z, s[0].toUpperCase() + s.slice(1), `In ${t.name}. Pays well for ${b.slice(0, -1).join(', ')} and ${b[b.length - 1]}.`, { near: true }); } }
  for (const u of vans(l)) { const mine = (S.shops ? S.shops.list : []).flatMap((q) => q.orders).filter((e) => e.sent && e.sent.van === u.id); put('caravan', mine.length ? 'work' : 'road', u.x, u.z, mine.length ? 'A caravan with your goods' : 'Caravan', `${wayWords(l, u)}${mine.length ? ` It carries ${mine.map((e) => `${ITEMS[e.item].n.toLowerCase()} for ${(l.town(e.far) || {}).name || 'nobody'}`).join(' and ')}.` : ''}`, { big: mine.length ? 4 : 2, van: u.id }); }
  { const seen = (m.sea && m.sea.seen) || []; for (const c of covesOf(l)) if (seen.includes(`c${c.id}`)) put('cove', 'sea', c.x, c.z, c.name, 'A cove of pirates. Somebody there buys what no harbour office may see.', { big: 2, c: [226, 62, 58] }); for (const q of l.wrecks || []) if (seen.includes(`w${q.id}`)) put('wreck', 'sea', q.x, q.z, `The ${q.name}`, `${SHIPS[q.c].n} on the sea bed. ${q.left && q.left.length || q.gold ? 'Its hold has not been emptied.' : 'There is nothing left in it.'}`, { big: q.gold || (q.left || []).length ? 2 : 1, c: [150, 176, 168] }); const q = m.sea && m.sea.marque, o = q && q.order, t = o && o.to && l.town(o.to); if (t) { const b = port(l, t) || t; put('quest', 'work', b.x, b.z, orderWords(l, o)[0], 'An order of the realm.', { big: 4, quest: true }); } }
  for (const s of l.ships || []) { const k = l.realm(s.k), S = SHIPS[s.c], own = s.r === 'own' || s.mine, foe = mine !== null && k && l.atWar(mine, s.k); put('ship', own ? 'work' : 'sea', s.x, s.z, own ? `Your ship, the ${s.name}` : `The ${s.name}`, `${S.n} of ${s.r === 'pirate' ? 'pirates' : k ? `the ${k.name}` : 'free captains'}. ${shipWords(l, s)}`, { big: own ? 4 : s.r === 'trade' ? 1 : 2, ship: s.id, war: !!foe || s.r === 'pirate', c: s.r === 'pirate' ? [226, 62, 58] : s.r === 'war' ? [226, 226, 232] : undefined }); }
  // Those who ride with letters. What they carry of the player's: goods of a workshop, a parcel, or an answer for the letterbox.
  const Q = S.shops ? S.shops.list : [], loads = l.riders && l.riders.length ? [...Q.flatMap((q) => [...q.orders.filter((e) => e.sent && e.sent.ride !== undefined).map((e) => [e.sent.ride, `${e.n > 1 ? `${e.n} × ` : ''}${ITEMS[e.item].n.toLowerCase()} for ${e.who.name}`]), ...(q.mail || []).filter((e) => !e.in && e.ride !== undefined).map((e) => [e.ride, `a letter for ${q.name}`])]), ...(S.parcels ? S.parcels.list : []).filter((p) => !p.here).map((p) => [p.sent.ride, `${p.goods.length > 1 ? 'a parcel' : ITEMS[p.goods[0][0]].n.toLowerCase()} for ${p.for === 'gift' ? p.who.name : p.for === 'home' ? 'your house' : 'your workshop'}`])] : [];
  for (const r of l.riders || []) { if (r.lost || l.year < r.y0 || l.year >= r.y2) continue; const at = rideAt(l, r); if (!at) continue; const a = l.town(r.t), b = l.town(r.to), L = loads.filter((e) => e[0] === r.id).map((e) => e[1]), paper = L.length && L.every((e) => e.startsWith('a letter')); put(r.air ? 'wings' : driven(l, a) ? 'car' : 'rider', L.length ? 'work' : 'road', at.x, at.z, !L.length ? 'Courier' : paper ? 'A courier with a letter for you' : 'A courier with your goods', `${at.halt ? `At a door in ${b.name}, and then home to ${a.name}` : at.back ? `Home to ${a.name} from ${b.name}, there in ${hours((r.y2 - l.year) * HOURS)}` : `From ${a.name} to ${b.name}, there in ${hours((r.y1 - l.year) * HOURS)}`}.${L.length ? ` ${at.back && !paper ? 'Has carried' : 'Carries'} ${L.join(' and ')}.` : ''}`, { big: L.length ? 4 : 1, ride: r.id }); }
  // The wild dragons, where they are at this moment: one that is near has a body (life/wyrm.js), the others are where the world has them.
  for (const h of l.herds) { const s = SPECIES[h.s]; if (!s || !s.dragon) continue; const a = l.bodies && l.bodies.get(h), at = a && !a.dead ? a : h, L = lairOf(l, h), t = h.raid ? l.town(h.raid) : null, home = Math.hypot(w.way(at.x, L[0]), w.way(at.z, L[1])), n = nameOf(h.s, h.coat, s.name); put('dragon', 'dragons', at.x, at.z, n[0].toUpperCase() + n.slice(1), `${t ? `On its way to ${t.name}` : (!a && Math.hypot(h.tx - h.x, h.tz - h.z) > 25) || (a && a.up) ? (s.wings ? 'On the wing' : 'On the move') : home < 45 ? 'At its lair' : 'Away from its lair'}. ${AFFINITY[h.el] ? `Its breath is ${AFFINITY[h.el].n.toLowerCase()}.` : ''}`.trim(), { big: 3, wyrm: h.id, war: !!t, c: AFFINITY[h.el] ? AFFINITY[h.el].c : undefined }); }
  for (const u of l.units) if (u.kind === 'legion' && u.state !== 'home' && l.town(u.to)) put('legion', 'realms', u.x, u.z, `Legion of ${u.name}`, `${Math.round(u.n)} of the Archaen, ${u.state === 'siege' ? 'over' : 'on their way to'} ${l.town(u.to).name}.`, { big: 3 });
  for (const q of m.quests) { const g = goalOf(q, l, w); if (g) put('quest', 'work', g.x, g.z, q.title, ready(q, m) || q.done ? `Done. Go back to ${q.who} in ${q.tname}.` : q.text, { big: 4, quest: q.id }); }
  for (const q of m.marks) put('told', 'told', q.x, q.z, q.n, 'Somebody told you about it.', { big: 3, told: q });
  for (const q of S.homes ? S.homes.list : []) { const t = l.town(q.town); const pets = q.barn && q.barn.p >= 1 ? m.pets.filter((p) => p.barn === q.town).map((p) => p.n) : []; put(q.l ? 'house' : 'land', 'home', q.x, q.z, q.l ? 'Your house' : 'Your land', `${t ? `In ${t.name}.` : ''}${q.l ? '' : ' Nothing stands on it yet.'}${pets.length ? ` In the stable: ${pets.join(', ')}.` : ''}`.trim(), { big: 4 }); }
  for (const q of S.shops ? S.shops.list : []) { const t = l.town(q.town), n = q.orders.length; put('house', 'home', q.x, q.z, q.l ? q.name : 'Land for your workshop', `${t ? `In ${t.name}.` : ''}${q.l ? (n ? ` ${n} ${n === 1 ? 'order' : 'orders'} to finish.` : '') : ' Nothing stands on it yet.'}`.trim(), { big: 4 }); }
  if (S.shops && S.shops.post) { for (const q of S.shops.list) for (const e of q.orders) { if (e.sent) continue; if (e.k === 'site') { const b = siteOf(l, e); if (b) put('quest', 'work', b.x, b.z, `Build ${WORK[e.w].n}`, `For ${e.who.name}. ${e.pay} coins.`, { big: 4 }); } else if (e.far !== undefined && l.town(e.far)) { const t = l.town(e.far); put('quest', 'work', t.x, t.z, e.k === 'mission' ? `The ruler in ${t.name}` : `${ITEMS[e.item].n} for ${e.who.name}`, e.k === 'mission' ? 'You are expected.' : `Somebody in ${t.name} waits for it. ${e.pay} coins.`, { big: 4 }); } }
    for (const u of S.shops.post.out) put(u.kind === 'caravan' ? 'caravan' : 'rider', 'work', u.x, u.z, u.kind === 'caravan' ? 'A caravan with your goods' : u.name, u.kind === 'caravan' ? `${u.back ? 'On its way home from' : 'On its way to'} ${(l.town(u.to) || {}).name || 'nowhere'}.` : u.back ? `Brings you a letter from ${(l.town(u.to) || {}).name || 'far away'}.` : `Carries a parcel to ${(l.town(u.to) || {}).name || 'nowhere'}.`, { big: 2 }); }
  for (const q of S.shops ? S.shops.list : []) for (const f of q.fields || []) { const p = placeOf(l, q, f); if (p) put('land', 'home', p.x, p.z, 'Your field', !f.k ? 'Nothing is sown.' : ripeOf(f, l.year) >= 1 ? `The ${CROPS[f.k].n} can be brought in.` : `The ${CROPS[f.k].n} need${CROPS[f.k].n.endsWith('s') ? '' : 's'} another ${Math.max(1, Math.round(hoursLeft(f, l.year)))} hours.`, { big: 3 }); }
  for (const p of m.pets || []) if (p.fly && fin(m.x)) { const f = p.fly, at = onWing(l, w, f, m), t = l.town(f.to), n = t ? t.name : 'nowhere'; put('wings', 'work', at.x, at.z, p.n, `${at.back ? `Home to you from ${n}, there in ${hours((f.y2 - l.year) * HOURS)}. ${f.got ? 'Brings an answer.' : `Brings the ${ITEMS[f.item].n.toLowerCase()} back.`}` : `To ${n}, there in ${hours((f.y1 - l.year) * HOURS)}. Carries a letter and ${f.n > 1 ? `${f.n} × ` : ''}${ITEMS[f.item].n.toLowerCase()}.`}`, { big: 4, bird: f.y0 }); }
  for (const p of m.pets || []) if (p.wait) put('pet', 'home', p.wait.x, p.wait.z, p.n, 'Waits for you here.', { big: 3 });
  for (const q of book.placed || []) if (q.k === 'tent') put('tent', 'home', q.x, q.z, 'Your tent', 'You can sleep in it.', { big: 2 }); for (const q of book.graves || []) put('grave', 'home', q.x, q.z, `Grave of ${q.name}`, `${q.by ? `Died at ${Math.floor(q.age)}, ${endOf(q.by)}. ` : ''}${holds(q) ? 'What they carried is still there.' : ''}`.trim(), { big: holds(q) ? 4 : 1 }); if (m.recall) put('recall', 'home', m.recall.x, m.recall.z, 'Where Recall leads', 'Your spell brings you back here.', { big: 2 });
  for (const q of S.wells || []) if (q.seen || m.wells[q.id]) put('well', 'places', q.x, q.z, q.name[0].toUpperCase() + q.name.slice(1), `${ELEMENTS[q.el] ? ELEMENTS[q.el].n : 'Old'} magic.${m.wells[q.id] ? ' You have drunk from it.' : ''}`, { c: ELEMENTS[q.el] && ELEMENTS[q.el].c }); if (S.gate) put('gate', 'places', S.gate.x, S.gate.z, 'The old gate', 'It leads to other worlds.', { big: 2 });
  for (const d of w.deep ? w.deep.list : []) if (d.found && d.k !== 'city') put('deep', 'places', d.x, d.z, d.name || (DEEP_KINDS[d.k] || {}).name || 'A way down', d.empty ? 'Nobody is left down there.' : 'Somebody or something lives down there.');
  for (const q of m.pins) put('pin', 'pins', q.x, q.z, q.n || 'Waypoint', '', { pin: q, c: INKS[q.c], big: 5 }); return o;
}
// Where the name of a realm is written: among its towns, close to the largest.
export function realmsOn(l) { return l.realms.map((k) => { const T = l.townsOf(k.id); if (!T.length) return null; let x = 0, z = 0, s = 0; for (const t of T) { const v = Math.sqrt(t.pop + 1); x += t.x * v; z += t.z * v; s += v; } return { k, n: k.name, x: x / s, z: z / s, towns: T.length }; }).filter(Boolean); }
// The same thing a moment later: a sign that has moved on, but tells of the same cart, rider, bird, task or place.
export const same = (a, b) => { for (const k of ['pin', 'told', 'van', 'ride', 'bird', 'wyrm', 'quest']) if (a[k] !== undefined || b[k] !== undefined) return a[k] === b[k] && (k !== 'bird' || a.n === b.n); return a.k === b.k && a.n === b.n && (a.k === 'legion' || (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 1); };
// Where a compass should lead: [name, metres, reached]. course: { x, z, n }
export const headed = (course, h, w) => { const d = Math.hypot(w.way ? w.way(h.x, course.x) : course.x - h.x, w.way ? w.way(h.z, course.z) : course.z - h.z); return { d, there: d < NEAR }; };
