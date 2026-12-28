// The five steps of the temple: what a keeper of the elements teaches to an Azhuran with a single horn, and to nobody else.
// Each is a trial before the altar (trials.js), one a day, and each makes the arts of the element stronger and cheaper.
import { HOURS_PER_YEAR } from '../life/eras.js';
import { AFFINITY } from '../life/elements.js';
import { TREES } from './elements.js';
export const STEPS = [
  { n: 'The first step', kind: 'targets', most: 8, secs: 75, text: 'The element does not obey. It answers. Eight lights will come out of the crystals. Call them back, all of them, before the sand has run through.' },
  { n: 'The second step', kind: 'forms', secs: 40, text: 'Now it will ask you something. Those who took this step before you left their shadows here. Stand among them for forty seconds, and do not ask me which one was my teacher.' },
  { n: 'The third step', kind: 'targets', most: 14, secs: 75, quick: 1.5, text: 'Fourteen lights, and they have been told that you are coming.' },
  { n: 'The fourth step', kind: 'forms', secs: 70, text: 'The same shadows, for longer. They remember you, and they have talked about it.' },
  { n: 'The fifth step', kind: 'keeper', most: 0, secs: 0, text: 'There is one who has kept this element since before there were temples. No blade touches that one, and no other element does. Go and greet your elder.' },
];
const DAY = 24 / HOURS_PER_YEAR;
export const HP = 1500; // of the first keeper
export const chosen = (m) => !!(m && m.blood && m.blood.horns === 1);
export const stepOf = (m) => STEPS[m.trained || 0] || null;
// '' or what stands in the way: 'horns', 'done', 'rest' (one step a day)
export function mayStep(m, year) { if (!chosen(m)) return 'horns'; if (!stepOf(m)) return 'done'; return m.stepped !== undefined && Math.abs(year - m.stepped) < 0.8 * DAY ? 'rest' : ''; }
export function step(m, year) { if (!stepOf(m)) return 0; m.trained = (m.trained || 0) + 1; m.stepped = Math.round(year * 1000) / 1000; return m.trained; }
export const elOf = (m) => m.blood.els[0];
export const colourOf = (el) => (AFFINITY[el] || AFFINITY.light).c;
// What the first keeper answers with: nothing that would bring the roof down.
export const LAST_ARTS = { air: ['gust', 'airblades'], water: ['waterjet', 'freeze'], plant: ['thorns', 'spores'], earth: ['stonethrow', 'stoneskin'], fire: ['firestream', 'fireball'], light: ['flash', 'lightlance'], shadow: ['lifedrain', 'grasp'], plasma: ['arc', 'chargedbody'] };
export const answers = (el) => (LAST_ARTS[el] || TREES[el].slice(0, 2));
