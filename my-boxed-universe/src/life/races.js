// Who lives in a world. Most peoples are human; a culture may belong to another race (race in names.js), and everything
// that sets that race apart is written here. A new race is one entry here and one culture there.
import { CULTURES } from './names.js';
import { ERAS } from './eras.js';
export const RACES = {
  human: { id: 'human', name: 'Humans', one: 'Human', note: 'They settle, build, trade, quarrel and join their towns into realms.' },
  // apart: no realm but their own village, no roads or treaties, and wars of their own kind (conquest.js). era: what their houses are like. most: people in a
  // village, split: when a family leaves, family: how many it is. high: how much they love a height.
  // hp, dmg: against a human's. run, fly: metres per second. flyMost, runMost: with the best breath there is. lungs, airs: how much breath and how fast it comes back. fall: speed they land with unhurt. mend: how fast wounds close.  tough: share of a blow they feel.
  astran: { id: 'astran', name: 'Archaen', one: 'Archaen', note: 'Small villages in high and lonely places. They fly, run like the wind and lift what ten people could not, and they hold that whatever they can reach is theirs. Their legions come out of the sky; a town that falls is not burnt, it pays.', apart: true, era: 2, family: 5, most: 32, split: 27, high: 1, hp: 4.5, dmg: 3, run: 13, fly: 58, soar: 10, fall: 40, tough: 0.3, slow: 4.6, flyMost: 343, runMost: 456 / 3.6, lungs: 1.6, airs: 1.7, mend: 1.7 },
  // slow: how many years they take for one of a human's once they are grown (ages.js).
  // peaks: they build on heights and need little from the soil there. rails: do railways, factories and airfields come to them?
  // army: what one of their soldiers is worth. wings: how fast those fly who have some. eras: their own names for the ages.
  azhuran: { id: 'azhuran', name: 'Azhurans', one: 'Azhuran', note: 'Horns, a tail and claws, and a dragon in every one of them. Their realms stand on heights and in the mountains, and the number of horns says who rules.', peaks: true, rails: false, army: 1.35, high: 0.8, hp: 2.2, dmg: 1.8, run: 9, wings: 13, fly: 0, tough: 0.6, mend: 1.3, slow: 2.13, lungs: 1.25, airs: 1.3, eras: ['Age of Caves', 'Age of Embers', 'Age of Iron', 'Age of Towers', 'Age of Wings', 'Age of Crystal', 'Age of Light'] },
  // roams: a people of the plains whose villages wander until this age (nomads.js). herb: they eat nothing that had eyes. tall: against a human.
  // run, runMost: metres a second with no training and with all there is. heir: no trunks overhead and no regulator, only quick legs. swift: how fast those of the crowd are.
  hyran: { id: 'hyran', name: 'Hyrans', one: 'Hyran', note: 'Taller than humans, with the ears and the tail of a horse, and nobody on two legs outruns them. Their clans wander over the plains from one old place to the next, seven years in each, and build houses only when the Age of Castles comes. They eat what grows and fight with their feet.', roams: 3, herb: true, kicks: true, derby: true, tall: 1.1, heir: true, high: 0, hp: 1.15, dmg: 1.1, run: 40 / 3.6, runMost: 70 / 3.6, fly: 0, fall: 15, lungs: 1.25, airs: 1.35, tough: 1, swift: 1.8, eras: ['Age of the Long Walk', 'Age of Bronze Bells', 'Age of Iron Shoes', 'Age of Halls', 'Age of Powder', 'Age of Steam', 'Modern Age'] },
};
export const raceOf = (cul) => RACES[(CULTURES[cul] && CULTURES[cul].race) || 'human'];
export const isHuman = (cul) => raceOf(cul) === RACES.human;
// Somebody who eats nothing that had eyes does not swallow this. m: { cul }, I: the record of a dish
export const refuses = (cul, I) => !!(I && I.flesh && raceOf(cul).herb);
// Part of the world of realms: roads, trade, treaties and wars.
export const social = (cul) => !raceOf(cul).apart;
export const rails = (cul) => raceOf(cul).rails !== false && !raceOf(cul).apart;
// What the age a realm lives in is called there.
export const eraName = (k) => (raceOf(k.cul).eras || ERAS.map((e) => e.name))[k.era];
// The culture of a race that is not human.
export const culOf = (id) => CULTURES.findIndex((c) => c.race === id);
export const HUMANS = CULTURES.map((_, i) => i).filter(isHuman);
export const families = (pop, R = RACES.astran) => Math.max(1, Math.round(pop / R.family));
// What people of a race call their trades.
const TITLES = { azhuran: { ruler: 'monarch', noble: 'noble', chosen: 'chosen one', woodcutter: 'porter', gatherer: 'forager', priest: 'keeper of the elements' }, hyran: { ruler: 'pathfinder', priest: 'bell keeper', guard: 'outrider', soldier: 'outrider', captain: 'forerunner', gatherer: 'forager', woodcutter: 'gatherer of wood', elder: 'teller' }, astran: { priest: 'stargazer', guard: 'warden', soldier: 'legionary', captain: 'legate', ruler: 'eldest', woodcutter: 'hauler', gatherer: 'forager' } };
export const titleOf = (job, cul) => (TITLES[raceOf(cul).id] || {})[job] || job;
