// The player's children. They live among the people of a town, one after the other as numbers from KIN on, grow up six
// times as fast as the world grows old, and may have as many as two of the powers of a parent who is a god in a body.
import { personName } from '../life/names.js';
import { CULTURES } from '../life/names.js';
import { bloodOf, childBlood, cleanBlood, jobOf as rankWork } from '../life/azhuran.js';
import { nameOf, BODIES } from '../creatures/dragons.js';
import { raceOf } from '../life/races.js';
import { Rng } from '../core/rng.js';
import { humanAge } from '../life/ages.js';
const fin = Number.isFinite, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const WED = 8999; // the number of whoever the player has married, in the town of the player's house
export const KIN = 9000, MOST = 6, WAIT = 0.2, FAST = 6, GROWN = 18; // first number, children of one parent, years until one comes, how fast they grow, when they stand on their own feet
// What can be inherited. use: the power it is among those of the avatar (hero/powers.js); without it, it is simply there.
export const GIFTS = {
  strength: { n: 'Strength', note: 'Strikes far harder, bears more, and lifts trees and rocks.', shows: 'carries a cart home that the axle had left behind' },
  flight: { n: 'Flight', note: 'Flies, for as long as there is breath.', shows: 'is found asleep on a roof with no ladder near it' },
  speed: { n: 'Speed', note: 'Runs faster than any horse.', shows: 'is sent for water and is back before the door has closed' },
  heat: { n: 'Heat vision', note: 'Burns and cuts with a look.', use: 'heatray', cost: 5, drain: 7, shows: 'looks angrily at the soup, and it boils' },
  mind: { n: 'Mind', note: 'Lifts and throws what it looks at.', use: 'mind', cost: 10, drain: 2.5, shows: 'makes the cups dance on the table without touching them' },
  clap: { n: 'Thunderclap', note: 'A clap that knocks people over and breaks the ground.', use: 'clap', cost: 22, shows: 'claps in church, and every window breaks' },
  sky: { n: 'Lightning', note: 'Calls lightning where it looks.', use: 'sky', cost: 16, drain: 6, shows: 'cries in the garden, and it thunders out of a clear sky' },
  earth: { n: 'Earth', note: 'Makes the ground rise and fall.', use: 'earth', cost: 8, drain: 6, shows: 'stamps a foot, and a hill stands where there was none' },
};
const ALL = Object.keys(GIFTS);
// What a body with these gifts is like, for whoever walks among the crowd (life/starfolk.js, life/fight.js) or is played.
// soar, run: metres a second in the crowd; fly, flyMost, runMost, fall: for the player, as in life/races.js; lift: may carry trees
export function bodyOf(gifts) { const g = gifts || [], f = g.includes('flight'), s = g.includes('speed'), p = g.includes('strength'); if (!g.length) return null; return { heir: true, soar: f ? 11 : 0, hp: p ? 3.2 : 1.4, dmg: p ? 3 : 1.2, fly: f ? 58 : 0, flyMost: f ? 343 : 0, run: s ? 24 : 6.3, runMost: s ? 456 / 3.6 : 8.5, fall: f ? 40 : p ? 24 : 12.5, lift: p }; }
export const activeOf = (gifts) => (gifts || []).filter((g) => GIFTS[g] && GIFTS[g].use);
// from: the powers of the parent, 'all' for the avatar itself. Most children of the avatar have one or two, some have none.
export function inherit(from, r) { const l = from === 'all' ? ALL.slice() : ALL.filter((k) => Array.isArray(from) && from.includes(k)), o = []; if (!l.length) return o; const n = from === 'all' ? (r.next() < 0.12 ? 0 : r.next() < 0.45 ? 1 : 2) : l.reduce((s) => s + (r.next() < 0.5 ? 1 : 0), 0); while (o.length < Math.min(2, n) && l.length) o.push(l.splice(r.int(l.length), 1)[0]); return o; }
export const ageOf = (k, year) => { const d = Math.max(0, year - k.born); return d * FAST < GROWN ? d * FAST : GROWN + d - GROWN / FAST; };
export const numberOf = (key) => { const q = /^t(\d+)\.(\d+)$/.exec(key || ''); return q ? { town: +q[1], i: +q[2] } : null; };
export const keyOf = (k) => `t${k.town}.${KIN + k.no}`;
// What a grown child does all day. Those with a gift find work for it.
const jobOf = (k, age) => (age < 14 ? 'child' : humanAge(age, k.cul) > 58 ? 'elder' : k.gifts.includes('flight') || k.gifts.includes('heat') ? 'guard' : k.gifts.includes('strength') ? 'builder' : k.gifts.includes('earth') ? 'farmer' : ['gatherer', 'farmer', 'woodcutter', 'builder'][Math.floor(k.roll * 3.99)]);
const plain = (j) => (j === 'captain' ? 'guard' : j);
// Who carries the child: the player, if she is a woman and is not married to one, else the other.
export const bears = (m, w) => !!m.sex && !(w && w.sex);
export class Kin {
  constructor(book, life) { this.book = book; this.life = life; this.stage = new Map(); for (const k of life ? book.kids : []) if (!k.dead) this.stage.set(k, Math.floor(Math.min(GROWN, ageOf(k, life.year)) / 2)); }
  get list() { return this.book.kids; }
  of(uid) { return this.list.filter((k) => k.of === uid && !k.dead); }
  at(i) { return this.list.find((k) => k.no === i - KIN) || null; }
  // Everybody of the family in a town, as the crowd wants to see them.
  in(town) { return this.list.filter((k) => k.town === town && !k.dead).map((k) => KIN + k.no); }
  who(i) { const k = this.at(i); if (!k) return null; const age = ageOf(k, this.life.year), az = raceOf(k.cul).id === 'azhuran', blood = az ? k.blood || bloodOf(k.roll) : null; return { cul: k.cul, name: k.name, sex: k.sex, age, job: blood && age >= 14 && humanAge(age, k.cul) <= 58 && !k.gifts.length ? plain(rankWork(blood, k.roll, 3)) : jobOf(k, age), roll: k.roll, hearth: k.hearth, house: k.house, gifts: age >= 10 ? k.gifts : age >= 6 ? k.gifts.slice(0, 1) : [], kin: k.of, ...(blood ? { blood } : {}) }; }
  // May these two raise a child? Returns 'yes', 'soon' or why not.
  may(m, w, tie) { const y = this.life.year; if (this.book.due.some((d) => d.of === m.uid)) return 'soon'; if (!w || w.age < 18 || (!m.divine && m.age < 18)) return 'young'; { const own = bears(m, w), top = (hers) => (hers ? 55 : 65); if (humanAge(w.age, w.cul) > top(!own) || (!m.divine && humanAge(m.age, m.cul) > top(own))) return 'old'; } const l = this.of(m.uid); if (l.length >= MOST) return 'many'; if (l.some((k) => y - k.born < 0.5)) return 'little'; return tie < 60 ? 'tie' : 'yes'; }
  expect(m, key, w) { const at = numberOf(key); this.book.due.push({ of: m.uid, a: m.name, b: w.name, with: key, at: Math.round((this.life.year + WAIT) * 1000) / 1000, town: at ? at.town : w.town || 0, hearth: at ? at.i : 0, cul: w.cul === undefined ? null : w.cul, mine: m.divine ? null : m.cul, gifts: m.divine ? 'all' : (m.gifts || []).slice(), god: m.divine ? 1 : 0, ...(bears(m, w) ? { her: 1 } : {}), ...(m.blood || w.blood ? { blood: [m.blood || null, w.blood || null] } : {}) }); }
  // What the player carries under her heart: the record, or null. { at: the year in which it comes }
  carried(uid) { return this.book.due.find((d) => d.of === uid && d.her) || null; }
  // She is dead, and so is what she carried.
  mourn(uid) { const L = this.book.due; for (let i = L.length - 1; i >= 0; i--) if (L[i].of === uid && L[i].her) L.splice(i, 1); }
  // Children that arrive now: [record]. r: chance
  arrive(r) { const y = this.life.year, o = []; for (const d of this.book.due.slice()) { if (y < d.at) continue; this.book.due.splice(this.book.due.indexOf(d), 1); const t = this.life.town(d.town) || this.life.near(0, 0, 1e9)[0]; if (!t) continue; const cul = d.mine === null ? (d.cul === null ? t.cul : d.cul) : r.next() < 0.5 ? d.mine : d.cul === null ? t.cul : d.cul, sex = r.next() < 0.5 ? 0 : 1, k = { no: this.next(), name: personName(cul, r), sex, cul, roll: Math.round(r.next() * 1e4) / 1e4, born: d.at, of: d.of, a: d.a, b: d.b, with: d.with, town: t.id, hearth: d.hearth, house: null, gifts: inherit(d.gifts, r), god: d.god, seen: 0, ...(d.her ? { her: 1 } : {}) }; if (d.blood && raceOf(cul).id === 'azhuran') k.blood = childBlood(...d.blood, r, !!d.god); this.list.push(k); this.stage.set(k, 0); o.push(k); } return o; }
  next() { return this.list.reduce((m, k) => Math.max(m, k.no + 1), 0); }
  // Powers that show for the first time: [[record, gift]]
  shows() { const o = []; for (const k of this.list) { if (k.dead) continue; const age = ageOf(k, this.life.year), n = Math.min(k.gifts.length, age >= 10 ? 2 : age >= 6 ? 1 : 0); while (k.seen < n) o.push([k, k.gifts[k.seen++]]); } return o; }
  // Whose looks no longer fit their years: once every two years of a childhood, and at the powers.
  grew() { const o = []; for (const k of this.list) { if (k.dead) continue; const s = Math.floor(Math.min(GROWN, ageOf(k, this.life.year)) / 2), was = this.stage.get(k); if (was === s) continue; this.stage.set(k, s); if (was !== undefined) o.push(k); } return o; }
  // Those whose town is gone move to the nearest one; those who live in a house of the player's know its door. homes: Homes
  settle(homes) { for (const k of this.list) { if (k.dead) continue; if (!this.life.town(k.town)) { const t = this.life.towns.filter((q) => raceOf(q.cul) === raceOf(k.cul))[0] || this.life.towns[0]; if (t) { k.town = t.id; k.hearth = k.no; } } const h = homes && homes.list.find((q) => q.town === k.town && q.l > 0); k.house = h && ageOf(k, this.life.year) < GROWN + 4 ? h.s : null; } }
  // The oldest grown child, for whoever left something behind.
  heir(uid) { const y = this.life.year; return this.of(uid).filter((k) => ageOf(k, y) >= 16 && ageOf(k, y) < 75).sort((a, b) => a.born - b.born)[0] || null; }
}
// What the chronicle says.
export const birthOf = (k) => `${k.her ? `${k.god ? 'The goddess who walks among them' : k.a} has given birth to a ${k.sex ? 'girl' : 'boy'}, ${k.name}. The father is ${k.b}` : `${k.b} and ${k.god ? 'the god who walks among them' : k.a} have a child, ${k.name}`}${k.blood ? `. It will have ${COUNT[k.blood.horns]} horns` : ''}.`;
// The first time one of them turns, a small thing for the world and a great one for the house.
export const firstOf = (k) => { const b = k.blood; return `${k.name}, four years old, was ${/^[aeiou]/.test(nameOf(b.body, b.coat, BODIES[b.body].name)) ? 'an' : 'a'} ${nameOf(b.body, b.coat, BODIES[b.body].name)} today, as big as a pony, and ${['would not turn back before supper', 'chased its own tail until it fell over', 'set out to frighten the guards, who let themselves be frightened', 'got stuck in the door of the house'][Math.floor(k.roll * 3.99)]}.`; };
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
export const wonderOf = (k, g, age) => `${k.name}, ${Math.floor(age)} years old, ${GIFTS[g].shows}. ${GIFTS[g].n} comes from ${k.god ? 'the god in the family' : k.a}.`;
const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), gifts = (l) => (Array.isArray(l) ? [...new Set(l.filter((g) => GIFTS[g]))].slice(0, 2) : []);
export const cleanGifts = gifts;
export const cleanKids = (l) => (Array.isArray(l) ? l : []).filter((k) => k && fin(k.no) && k.name && fin(k.born) && fin(k.town) && fin(k.of)).slice(0, 40).map((k) => ({ no: clamp(Math.floor(k.no), 0, 9e5), name: text(k.name, 30), sex: k.sex ? 1 : 0, cul: clamp(Math.floor(k.cul) || 0, 0, CULTURES.length - 1), roll: fin(k.roll) ? clamp(k.roll, 0, 1) : 0.5, born: k.born, of: k.of, a: text(k.a, 40), b: text(k.b, 40), with: text(k.with, 40), town: k.town, hearth: fin(k.hearth) ? k.hearth : 0, house: fin(k.house) ? k.house : null, gifts: gifts(k.gifts), god: k.god ? 1 : 0, seen: clamp(Math.floor(k.seen) || 0, 0, 2), ...(cleanBlood(k.blood) ? { blood: cleanBlood(k.blood) } : {}), ...(k.dead ? { dead: k.dead } : {}), ...(k.her ? { her: 1 } : {}), ...(fin(k.realm) ? { realm: k.realm } : {}) }));
export const cleanDue = (l) => (Array.isArray(l) ? l : []).filter((d) => d && fin(d.at) && fin(d.of)).slice(0, 4).map((d) => ({ of: d.of, a: text(d.a, 40), b: text(d.b, 40), with: text(d.with, 40), at: d.at, town: fin(d.town) ? d.town : 0, hearth: fin(d.hearth) ? d.hearth : 0, cul: fin(d.cul) ? d.cul : null, mine: fin(d.mine) ? d.mine : null, gifts: d.gifts === 'all' ? 'all' : gifts(d.gifts), god: d.god ? 1 : 0, ...(d.her ? { her: 1 } : {}), ...(Array.isArray(d.blood) && d.blood.slice(0, 2).some(cleanBlood) ? { blood: [cleanBlood(d.blood[0]), cleanBlood(d.blood[1])] } : {}) }));
export const chance = () => new Rng(Math.floor(Math.random() * 1e9));
