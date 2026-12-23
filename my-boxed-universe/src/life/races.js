// Who lives in a world. Most peoples are human; a culture may belong to another race (race in names.js), and everything
// that sets that race apart is written here. A new race is one entry here and one culture there.
import { CULTURES } from './names.js';
export const RACES = {
  human: { id: 'human', name: 'Humans', one: 'Human', note: 'They settle, build, trade, quarrel and join their towns into realms.' },
  // apart: no realm but their own village, no roads, wars or treaties. era: what their houses are like. most: people in a
  // village, split: when a family leaves, family: how many it is. high: how much they love a height.
  // hp, dmg: against a human's. run, fly: metres per second. flyMost, runMost: with the best breath there is. lungs, airs: how much breath and how fast it comes back. fall: speed they land with unhurt. tough: share of a blow they feel.
  astran: { id: 'astran', name: 'Astranthropus', one: 'Astranthropus', note: 'Small villages in high and lonely places. They fly, run like the wind, lift what ten people could not, and want to be left alone.', apart: true, era: 2, family: 5, most: 32, split: 27, high: 1, hp: 4.5, dmg: 3, run: 13, fly: 58, soar: 10, fall: 40, tough: 0.3, age: 1.6, flyMost: 343, runMost: 456 / 3.6, lungs: 1.6, airs: 1.7 },
};
export const raceOf = (cul) => RACES[(CULTURES[cul] && CULTURES[cul].race) || 'human'];
export const isHuman = (cul) => raceOf(cul) === RACES.human;
// The culture of a race that is not human.
export const culOf = (id) => CULTURES.findIndex((c) => c.race === id);
export const HUMANS = CULTURES.map((_, i) => i).filter(isHuman);
export const families = (pop, R = RACES.astran) => Math.max(1, Math.round(pop / R.family));
// What people of a race call their trades.
const TITLES = { astran: { priest: 'stargazer', guard: 'warden', ruler: 'eldest', woodcutter: 'hauler', gatherer: 'forager' } };
export const titleOf = (job, cul) => (TITLES[raceOf(cul).id] || {})[job] || job;
