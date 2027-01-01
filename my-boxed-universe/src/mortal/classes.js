// The classes. Nobody has to have one. Whoever does gets better at one way of fighting and worse at another, learns four
// techniques on the way from level 1 to 20, and wakes what lies in the gear of the class (regalia.js). Learnt from a master
// (masters.js); what one knows of another class is not forgotten. Rules and words; what a technique does is in skills.js.
//   m.cls: { id: the class or '', xp: { class: points }, hand: techniques within reach, souls: what a reaper carries }
import { ITEMS } from './items.js';
import { raceOf } from '../life/races.js';
import { clamp } from '../core/noise.js';
import { armourIn, metalOn, suitOf } from './suits.js';
import { YES } from './metals.js';
export const TOP = 20;
const at = (a, b) => (l) => a + (b - a) * (l - 1) / (TOP - 1); // from level 1 to level 20
const every = (dmg, rate) => Object.fromEntries(['blade', 'bow', 'gun', 'scythe', 'maul', 'fist', 'kick', 'staff', 'wrench', 'other'].map((k) => [k, rate ? { dmg, rate } : { dmg }]));
// era: the age it takes, gives and takes: in words, perks: like those of metals (metals.js), hand: what it makes of a kind of
// weapon (kindOf), hp: share of health, mend: share of what heals by itself. who: the only people that may learn it, rank: and
// the rank in the legion it takes. light: what is left of the speed of light weapons (isLight), free: whoever puts armour over it has nothing left of the class (laden)
export const CLASSES = {
  sword: { n: 'Swordfighter', c: [196, 60, 52], era: 1, say: 'Quick feet, one good blade, and a gift for being elsewhere.', gives: ['Swords hit harder and faster', 'You move faster', 'A perfect block forgives more'], takes: ['Bows and guns hit a third less, and slower'], perks: { fast: at(0.05, 0.1), block: at(0.08, 0.15), window: at(0.06, 0.12) }, hand: { blade: { dmg: at(1.1, 1.32), rate: at(0.94, 0.86) }, bow: { dmg: () => 0.65, rate: () => 1.25 }, gun: { dmg: () => 0.65, rate: () => 1.25 } }, tech: ['lunge', 'riposte', 'whirl', 'thousand'] },
  archer: { n: 'Archer', c: [84, 142, 74], era: 0, say: 'Sees first, shoots first, and is gone before anybody has turned around.', gives: ['Arrows hit harder', 'Bows are drawn faster', 'Foes and beasts notice you late'], takes: ['Less health', 'Blows from close by hit a quarter less'], perks: { sight: at(0.25, 0.4), draw: at(0.1, 0.22) }, hp: 0.84, hand: { bow: { dmg: at(1.12, 1.38) }, blade: { dmg: () => 0.75 }, scythe: { dmg: () => 0.75 }, other: { dmg: () => 0.75 } }, tech: ['triple', 'pin', 'rain', 'pierce'] },
  reaper: { n: 'Reaper', c: [120, 92, 186], era: 1, say: 'Takes what the fallen leave behind, and does not mean their boots.', gives: ['Scythes hit harder', 'Whoever falls leaves a soul: it heals you and feeds your techniques'], takes: ['Less health', 'Wounds hardly close by themselves'], perks: {}, hp: 0.82, mend: 0.25, hand: { scythe: { dmg: at(1.08, 1.32) } }, tech: ['harvest', 'pull', 'shroud', 'sentence'] },
  mage: { n: 'Battlemage', c: [92, 128, 222], era: 1, who: 'human', say: 'Does with a word what others do with a week and a ladder.', gives: ['More mana, and it comes back faster', 'Spells cost less and hit harder'], takes: ['Every weapon hits a third less', 'Metal armour gets in the way of your spells'], perks: { mana: at(20, 70), regen: at(0.2, 0.6), thrift: at(0.06, 0.18), art: at(0.1, 0.32) }, hp: 0.9, hand: { ...every(() => 0.66), staff: { dmg: at(1, 1.3) } }, tech: ['channel', 'twin', 'barrier', 'overload'] },
  peace: { n: 'Peacekeeper', c: [206, 168, 84], era: 0, who: 'astran', rank: 2, say: 'There is nothing peaceful about it. Afterwards it is very quiet.', gives: ['Fists and mauls hit much harder', 'Nothing holds you, and nothing throws you off your feet'], takes: ['Light weapons, from gauntlets and knives to spears, strike a quarter slower', 'Bows and guns are of no use in your hands'], light: 0.75, perks: { poise: () => 1, guard: at(0.03, 0.1) }, hand: { fist: { dmg: at(1.25, 1.6), rate: at(0.95, 0.85) }, maul: { dmg: at(1.12, 1.42) }, bow: { dmg: () => 0.3, rate: () => 1.4 }, gun: { dmg: () => 0.3, rate: () => 1.4 } }, tech: ['quake', 'grab', 'kneel', 'skyfall'] },
  bestial: { n: 'Bestial', c: [204, 92, 48], era: 0, who: 'azhuran', say: 'Has stopped telling the dragon inside to sit down.', gives: ['Claws tear much deeper', 'Arts of the blood hit harder', 'As a dragon you have more life and harder teeth'], takes: ['Whatever has a handle does almost nothing in your hands'], perks: { art: at(0.08, 0.26), wyrm: at(0.1, 0.35) }, hand: { ...every(() => 0.35, () => 1.2), claw: { dmg: at(1.35, 1.9), rate: at(0.94, 0.82) } }, tech: ['rend', 'roar', 'halfform', 'heart'] },
  bred: { n: 'Thoroughbred', c: [206, 134, 66], era: 0, who: 'hyran', free: 1, say: 'Was told not to run indoors, and has hardly been indoors since.', gives: ['Kicks hit much harder and come faster', 'You run a little faster', 'Every other blow comes a little faster too'], takes: ['In armour nothing of it is left, not even the techniques. Clothes, charms, bands and the garb of the class do not count as armour'], perks: { fast: at(0.04, 0.1), rate: at(0.03, 0.08) }, hand: { kick: { dmg: at(1.3, 1.85), rate: at(0.96, 0.88) } }, tech: ['buck', 'vault', 'stampede', 'gallop'] },
  reaver: { n: 'Skyreaver', c: [104, 192, 216], era: 0, who: 'harpin', say: 'Comes from above, and has usually been up there for a while.', gives: ['Spears hit harder and faster', 'In the air every blow grows with your speed', 'Dives hit harder, and your wings cost you less breath'], takes: ['On the ground every blow is a quarter weaker'], perks: { dive: at(0.1, 0.4), wings: at(0.1, 0.3) }, hand: { spear: { dmg: at(1.12, 1.4), rate: at(0.95, 0.86) } }, tech: ['stoop', 'impale', 'updraft', 'cascade'] },
  gunner: { n: 'Gunner', c: [128, 146, 96], era: 5, say: 'Breathes out, and somewhere far away something falls over.', gives: ['Guns hit harder and are loaded faster', 'Shots stay together, and carry further'], takes: ['Blows from close by hit a third less', 'Spells and arts cost more and hit less hard'], perks: { steady: at(0.2, 0.5), load: at(0.1, 0.3), range: at(0.1, 0.3), thrift: () => -0.35, art: () => -0.25 }, hand: { ...every(() => 0.67), bow: { dmg: () => 0.9 }, gun: { dmg: at(1.06, 1.24) } }, tech: ['burst', 'grenade', 'roll', 'mark'] },
  machine: { n: 'Machinist', c: [214, 140, 66], era: 5, say: 'Talks to engines. They answer.', gives: ['Machines of war are faster, stand more and hit harder', 'You can mend them wherever they stand'], takes: ['On foot every weapon but a wrench hits a third less', 'Less health'], perks: { plate: at(0.08, 0.28), drive: at(0.06, 0.25), cannon: at(0.12, 0.45), fix: at(0.05, 0.5) }, hp: 0.88, hand: { ...every(() => 0.67), wrench: { dmg: at(1, 1.2) } }, tech: ['repair', 'smoke', 'special', 'turret'] },
};
export const ORDER = Object.keys(CLASSES), OPENS = [1, 5, 10, 16];
// need: the kinds of weapon it takes, tire: breath, mana, form: also as a dragon, ride: also at the wheel of a machine of war, arrows,
// souls, takes: what it costs, cool: seconds until the next time
export const TECH = {
  lunge: { n: 'Lunge', need: 'blade', tire: 16, cool: 4.5, say: 'Six metres in a blink, and a cut for everybody on the way.' },
  riposte: { n: 'Counter', need: 'blade', tire: 12, cool: 8, say: 'Stand still for a moment. Whoever strikes you now, or shoots, gets it back more than twice over.' },
  whirl: { n: 'Whirl', need: 'blade', tire: 24, cool: 9, say: 'Two full turns. Nobody within three metres stays where they were.' },
  thousand: { n: 'A thousand cuts', need: 'blade', tire: 38, cool: 26, say: 'For two seconds you are everywhere before you. The last cut throws them off their feet. Until then blows hurt you half as much.' },
  triple: { n: 'Three arrows', need: 'bow', arrows: 3, tire: 14, cool: 5, say: 'Three arrows at once, for three different people if there are as many.' },
  pin: { n: 'Pinning arrow', need: 'bow', arrows: 1, tire: 12, cool: 10, say: 'Nails somebody to the spot for five seconds. The very large pull loose sooner.' },
  rain: { n: 'Rain of arrows', need: 'bow', arrows: 6, tire: 26, cool: 17, say: 'Six arrows up, and what comes down where you look is more than six.' },
  pierce: { n: 'Through and through', need: 'bow', arrows: 1, tire: 22, cool: 18, say: 'One arrow through everything on its line, walls and armour too.' },
  harvest: { n: 'Harvest', need: 'scythe', tire: 20, cool: 6, say: 'A full circle with the scythe. Everybody it touches heals you a little, and some leave a soul.' },
  pull: { n: 'Pull of souls', need: 'scythe', tire: 14, cool: 10, say: 'Takes hold of what is inside everybody before you, up to fourteen metres away. The rest follows.' },
  shroud: { n: 'Shroud of souls', souls: 2, most: 6, tire: 6, cool: 16, say: 'Up to six souls stand around you for a while. Each of them takes a blow meant for you.' },
  sentence: { n: 'Sentence', need: 'scythe', souls: 4, tire: 10, cool: 22, say: 'Whoever stands before you with less than a third of their health is done. The largest, with less than a sixth.' },
  channel: { n: 'Channel', tire: 0, cool: 20, say: 'Stand still for three seconds, and the magic of the place flows into you. A blow breaks it off.' },
  twin: { n: 'Twin spell', tire: 6, cool: 18, say: 'The next spell within ten seconds happens twice and is paid for once.' },
  barrier: { n: 'Barrier', tire: 8, mana: 20, cool: 24, say: 'A dome of light for eight seconds. Nobody comes in, and no arrow either. Your own spells go out.' },
  overload: { n: 'Overload', tire: 0, cool: 70, say: 'For ten seconds spells cost nothing, follow each other faster and hit half as hard again. Then you are empty, and magic takes its time to come back.' },
  quake: { n: 'Ground blow', need: ['fist', 'maul'], tire: 22, cool: 8, say: 'One blow at the ground. Whoever stood within six metres does not stand any more.' },
  grab: { n: 'Seize and throw', need: ['fist', 'maul'], tire: 18, cool: 9, say: 'Takes somebody by the collar and throws them where you look. Whoever stands there falls too. Nothing taller than a horse.' },
  kneel: { n: 'Kneel', tire: 20, cool: 26, say: 'One word, and everybody within fourteen metres is on their knees for four seconds. The very large only lower their heads.' },
  skyfall: { n: 'Fall from the sky', tire: 34, cool: 32, say: 'Straight up, and down again where you look, up to thirty-five metres away. Everything within eight metres of that lies on its back.' },
  rend: { n: 'Rend', need: ['claw'], tire: 18, cool: 6, form: 1, say: 'Three tears in a row, each a step further on. The wounds go on bleeding.' },
  roar: { n: 'Roar', tire: 14, cool: 18, form: 1, say: 'Whoever has less courage runs. Whoever has more forgets the next blow.' },
  halfform: { n: 'Half a dragon', need: ['claw'], tire: 20, cool: 45, say: 'For fifteen seconds half of it comes out: claws tear half as deep again, blows hurt you half as much, and your legs remember how to leap.' },
  heart: { n: 'Heart of the dragon', tire: 0, cool: 75, form: 1, say: 'The second heart beats. Half of your health comes back, for ten seconds your arts wait for nothing, and every claw carries your element.' },
  buck: { n: 'Double kick', need: 'kick', tire: 18, cool: 6, say: 'Down on both hands, and both legs out behind. Whoever stood around you lands somewhere else.' },
  vault: { n: 'Vault', need: 'kick', tire: 16, cool: 7, say: 'Eight metres through the air, one foot first. It goes over whatever is not worth stopping for.' },
  stampede: { n: 'Stampede', tire: 26, cool: 16, say: 'Thirty metres straight ahead. Whoever means you harm and stands in the way does not stand there any more.' },
  gallop: { n: 'Full gallop', tire: 8, cool: 60, say: 'For eight seconds up to a hundred and forty kilometres an hour, and every blow twice as fast. Keep running: whoever means you harm is kicked in passing, or simply run over.' },
  stoop: { n: 'Stoop', need: 'spear', tire: 14, cool: 7, say: 'Look at somebody below you, up to a hundred and twenty metres away, and fall on them. Wherever they run, the point comes along. From the ground it takes you up a little first.' },
  impale: { n: 'Impale', need: 'spear', tire: 18, cool: 13, say: 'The spear goes in and stays in, and whoever is on it comes along through the air until you strike once more. What the ground does then is its own affair. Nothing taller than a horse.' },
  updraft: { n: 'Updraft', tire: 20, cool: 14, say: 'One beat of both wings. It throws you up twenty-five metres, and whoever stood below lies on their back.' },
  cascade: { n: 'Chain stoop', need: 'spear', tire: 34, cool: 32, say: 'Down, up, and down again: up to six dives in a row, each on another enemy. Until the last one blows hurt you half as much.' },
  burst: { n: 'Burst', need: 'gun', tire: 6, cool: 6, say: 'Up to six rounds in half a second, all on the same spot. Slow guns manage three.' },
  grenade: { n: 'Grenade', takes: { powder: 2 }, tire: 10, cool: 13, say: 'Rolls a little, thinks for a moment, and then nobody within five metres stands.' },
  roll: { n: 'Combat roll', tire: 12, cool: 7, say: 'Six metres in any direction, and nothing hits you on the way. You come up with a loaded gun, and for four seconds no shot goes astray.' },
  mark: { n: 'Mark', tire: 8, cool: 28, say: 'Points at somebody, up to a hundred and fifty metres away. For fifteen seconds everything hits them two fifths harder, and your bullets find them. When they fall, the mark moves on to the next.' },
  repair: { n: 'Quick repair', takes: { iron: 2 }, tire: 14, cool: 14, ride: 1, say: 'More than a third of the hull is whole again, from inside or from beside it. Works on burnt-out ones too.' },
  smoke: { n: 'Smoke', takes: { coal: 1 }, tire: 8, cool: 22, ride: 1, say: 'A wall of smoke for twelve seconds. Whoever is not in it with you forgets where you were.' },
  special: { n: 'Special rounds', takes: { powder: 2 }, tire: 4, cool: 30, ride: 1, say: 'The next five shells, or twenty-five bullets, burst wider, hit half as hard again and set on fire.' },
  turret: { n: 'Turret', takes: { iron: 3 }, tire: 20, cool: 45, ride: 1, say: 'Sets up a gun on three legs that sees to everybody within twenty-four metres by itself, for half a minute.' },
};
for (const [c, C] of Object.entries(CLASSES)) C.tech.forEach((id, i) => { if (typeof TECH[id].need === 'string') TECH[id].need = [TECH[id].need]; TECH[id].id = id; TECH[id].cls = c; TECH[id].at = OPENS[i]; });
// ---- levels
export const needFor = (l) => Math.round(34 * Math.pow(l - 1, 1.65)), levelFor = (x) => { let l = 1; while (l < TOP && x >= needFor(l + 1)) l++; return l; };
export const classOf = (m) => (m && m.cls && CLASSES[m.cls.id]) || null, levelIn = (m, id = m.cls && m.cls.id) => (m.cls && CLASSES[id] ? levelFor(m.cls.xp[id] || 0) : 0);
export const partOf = (m) => { const l = levelIn(m), x = m.cls.xp[m.cls.id] || 0; return l >= TOP ? 1 : clamp((x - needFor(l)) / (needFor(l + 1) - needFor(l)), 0, 1); };
export const knows = (m, id) => !!TECH[id] && !!classOf(m) && TECH[id].cls === m.cls.id && levelIn(m) >= TECH[id].at;
// Points for the class. Returns { level, news: technique that opens with it } when a level was reached.
export function gain(m, n) { const C = classOf(m); if (!C || !(n > 0)) return null; const a = levelIn(m), x = m.cls.xp; x[m.cls.id] = Math.round(((x[m.cls.id] || 0) + n) * 10) / 10; const b = levelIn(m); if (b <= a) return null; m._pk = ''; const news = C.tech.find((id) => TECH[id].at > a && TECH[id].at <= b) || null; if (news && total(m) < 4 && !m.cls.hand.includes(news)) m.cls.hand.push(news); return { level: b, news }; }
// ---- the four places above the belt: techniques first, then arts or spells
const spells = (m) => (m.mage ? m.mage.hand.filter(Boolean) : []), own = (m) => (m.ready && m.ready.length ? m.ready.map((id) => ({ k: 'art', id })) : spells(m).map((id) => ({ k: 'spell', id })));
export const techs = (m) => (classOf(m) ? m.cls.hand.filter((id) => knows(m, id)) : []);
export const four = (m) => [...techs(m).map((id) => ({ k: 'tech', id })), ...own(m)].slice(0, 4);
export const total = (m) => techs(m).length + own(m).length, roomFor = (m) => 4 - techs(m).length; // places that are left for arts and spells
// Makes room for one more of those that keep says: the last one of the other kind goes.
export function yieldTo(m, keep) { while (total(m) > 4) { if (keep === 'tech' && m.ready && m.ready.length) m.ready.pop(); else if (keep === 'tech' && spells(m).length) { const h = m.mage.hand; for (let i = 3; i >= 0; i--) if (h[i]) { h[i] = null; break; } } else if (m.cls && m.cls.hand.length) { if (keep === 'tech') m.cls.hand.shift(); else m.cls.hand.pop(); } else break; } }
// Puts a technique within reach, or away. Returns whether it is there now.
export function arm(m, id) { if (!knows(m, id)) return false; const h = m.cls.hand, i = h.indexOf(id); if (i >= 0) { h.splice(i, 1); return false; } h.push(id); yieldTo(m, 'tech'); return true; }
// ---- what a class makes of its person
export function kindOf(I) { return !I ? 'other' : I.kick ? 'kick' : I.glove || !I.id ? (I.wyrm ? 'wyrm' : I.claw ? 'claw' : 'fist') : I.maul ? 'maul' : I.staff ? 'staff' : I.wrench ? 'wrench' : I.gun ? 'gun' : I.bow ? 'bow' : I.reaps ? 'scythe' : I.hold === 'SWORD' ? 'blade' : I.hold === 'SPEAR' ? 'spear' : 'other'; }
// What is quick in one hand: gauntlets, claws, blades, staves, clubs and spears. Mauls, great blades and scythes are heavy, and so are axes and picks; bare hands are no weapon.
export const isLight = (I) => !!(I && I.id) && !I.bow && !I.gun && !I.wyrm && I.rate < 0.7;
// Whose empty hands are left alone, because the feet do it.
export const kicks = (m) => (!m.divine && !!raceOf(m.cul).kicks) || !!(m.cls && m.cls.id === 'bred');
// Armour over somebody who has to be free for what they do. The garb of the class is no armour, and neither is anything else one wears.
export const laden = (m) => { const C = classOf(m), I = C && C.free ? armourIn(m.gear).find((q) => q.cls !== m.cls.id) : null; return !!I; };
export function handOf(m, I) { const C = laden(m) ? null : classOf(m), K = kindOf(I), slow = C && C.light && isLight(I) ? C.light : 1, h = C && C.hand && (C.hand[K] || (['fist', 'kick', 'claw', 'maul', 'staff', 'wrench', 'spear'].includes(K) && C.hand.other)), l = C ? levelIn(m) : 0; return h ? { dmg: h.dmg ? h.dmg(l) : 1, rate: (h.rate ? h.rate(l) : 1) / slow } : { dmg: 1, rate: 1 / slow }; }
// What the air does to a blow of somebody who fights with wings: nothing for anybody else. v: metres a second. A shot stays a shot.
export const windOf = (m, air, v, I) => { if (!m.cls || m.cls.id !== 'reaver') return 1; if (!air) return 0.75; return I && (I.bow || I.gun) ? 1 : 1 + at(0.5, 1.1)(levelIn(m)) * Math.min(v || 0, 106) / 47; };
export const WHOLE = 0.25;
// Its perks, and those that sleep in its gear for everybody else.
export function traits(m) {
  const C = classOf(m); if (!C) return null; if (laden(m)) return {}; const o = {}, l = levelIn(m), add = (k, v) => { o[k] = (o[k] || 0) + v; }; for (const [k, f] of Object.entries(C.perks)) add(k, f(l)); const more = suitOf(m.gear) === `k:${m.cls.id}` ? 1 + WHOLE : 1; /* in the whole dress of the class everything of it does more */ for (const id of new Set([m.held, m.gear.body, m.gear.aide, m.gear.head, m.gear.legs, m.gear.feet])) { const I = ITEMS[id]; if (I && I.cls === m.cls.id && I.own) for (const [k, v] of Object.entries(I.own)) add(k, v > 0 && !YES.has(k) ? v * more : v); }
  if (m.wild > 0) add('fast', 0.25);
  if (m.cls.id === 'mage') { const iron = metalOn(m.gear); if (iron) { add('thrift', -0.3 * iron); add('art', -0.25 * iron); } } /* iron does not like it */ return o;
}
export const healthOf = (m) => { const C = classOf(m); return (C && C.hp) || 1; }, mendOf = (m) => { const C = classOf(m); return C && C.mend !== undefined ? C.mend : 1; };
export const soulsMost = (m) => (m.cls && m.cls.id === 'reaper' ? 4 + Math.floor(levelIn(m) / 4) + Math.floor((m.perks && m.perks.souls) || 0) : 0);
// ---- to take one up, to change, to leave
export const CHANGE = 400; // coins for the next class; the first one is free
export const blank = () => ({ id: '', xp: {}, hand: [], souls: 0 }); // last: the one that was given up, if any
// Returns '' or why not: 'same', 'race', 'rank', 'era', 'young', 'gold'
export function may(m, id, era = 9) { const C = CLASSES[id]; if (!C) return 'none'; if (m.cls && m.cls.id === id) return 'same'; if (C.who && !m.divine && raceOf(m.cul).id !== C.who) return 'race'; if (C.rank && !m.divine && !(m.career && m.career.a === 'legion' && m.career.r >= C.rank)) return 'rank'; if (C.era > era) return 'era'; if (m.age < 14 && !m.divine) return 'young'; if (tested(m, id) && m.gold < CHANGE && !m.divine) return 'gold'; return ''; }
// Whoever has had another class has to show a new master what they can do. Laying it down first does not help, and taking the same one up again needs nothing.
export const before = (m) => (m.cls && (m.cls.id || m.cls.last)) || '', tested = (m, id) => !!before(m) && before(m) !== id;
export function take(m, id) { const was = tested(m, id), c = m.cls || blank(); if (was && !m.divine) m.gold = Math.max(0, m.gold - CHANGE); c.id = id; delete c.last; c.xp[id] = c.xp[id] || 0; c.souls = 0; c.hand = []; m.cls = c; m._pk = ''; const l = levelIn(m); for (const t of CLASSES[id].tech) if (TECH[t].at <= l && (total(m) < 4 || !c.hand.length)) { c.hand.push(t); yieldTo(m, 'tech'); } m.hp = Math.min(m.hp, m.maxHp); return m.cls; }
export function quit(m) { if (!m.cls || !m.cls.id) return; m.cls.last = m.cls.id; m.cls.id = ''; m.cls.hand = []; m.cls.souls = 0; m._pk = ''; }
export function cleanClass(c) {
  if (!c || typeof c !== 'object') return null; const o = blank(), x = c.xp && typeof c.xp === 'object' ? c.xp : {}; o.id = CLASSES[c.id] ? c.id : ''; if (!o.id && CLASSES[c.last]) o.last = c.last; for (const id of ORDER) if (Number.isFinite(x[id]) && x[id] >= 0) o.xp[id] = Math.min(1e6, x[id]); if (o.id && o.xp[o.id] === undefined) o.xp[o.id] = 0; o.hand = o.id ? [...new Set(Array.isArray(c.hand) ? c.hand : [])].filter((id) => TECH[id] && TECH[id].cls === o.id && TECH[id].at <= levelFor(o.xp[o.id])).slice(0, 4) : []; o.souls = clamp(Number.isFinite(c.souls) ? c.souls : 0, 0, 40); return o.id || o.last || Object.keys(o.xp).length ? o : null;
}
